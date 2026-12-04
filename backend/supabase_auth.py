"""Server-only Telegram -> Supabase Auth bridge. Never import in the frontend."""
import hashlib
import hmac
import os
import time

import httpx
from fastapi import HTTPException


def enabled():
    return os.getenv('AUTH_PROVIDER', 'telegram') == 'supabase'


def request(method, path, *, admin=False, bearer=None, payload=None):
    url = os.environ['SUPABASE_URL'].rstrip('/')
    key = os.environ['SUPABASE_SERVICE_ROLE_KEY'] if admin else os.environ['SUPABASE_ANON_KEY']
    headers = {'apikey': key, 'Authorization': 'Bearer ' + (bearer or key)}
    try:
        response = httpx.request(method, url + '/auth/v1/' + path, headers=headers, json=payload, timeout=15)
    except httpx.HTTPError:
        raise HTTPException(503, 'Сервис авторизации временно недоступен') from None
    if method == 'DELETE' and response.status_code == 404:
        return {}
    if not response.is_success:
        # Never return upstream payloads: they may contain credentials or user data.
        raise HTTPException(401 if response.status_code in (400, 401, 403) and not admin else 503,
                            'Не удалось подтвердить сессию' if not admin else 'Ошибка настройки Supabase Auth')
    return response.json() if response.content else {}


def sign_in(tid, name, avatar, username, auth_id=None):
    if not tid.isdecimal():
        raise HTTPException(401, 'В production доступен только вход через Telegram')
    secret = os.environ['SUPABASE_TELEGRAM_SECRET']
    if len(secret) < 32:
        raise RuntimeError('SUPABASE_TELEGRAM_SECRET must contain at least 32 characters')
    password = hmac.new(secret.encode(), ('telegram:' + tid).encode(), hashlib.sha256).hexdigest() + 'aA1!'
    email = 'tg-' + tid + '@telegram.gnome-alone.invalid'
    metadata = {'full_name': name, 'avatar_url': avatar, 'username': username}
    if auth_id:
        request('PUT', 'admin/users/' + str(auth_id), admin=True,
                payload={'user_metadata': metadata})
    else:
        result = request('POST', 'admin/users', admin=True,
                         payload={'email': email, 'password': password, 'email_confirm': True,
                                  'app_metadata': {'telegram_id': tid}, 'user_metadata': metadata})
        auth_id = result['id']
    try:
        result = request('POST', 'token?grant_type=password', payload={'email': email, 'password': password})
    except HTTPException as error:
        if error.status_code != 401:
            raise
        # Recover after an operator rotates the bridge secret. Only called after
        # verifying fresh Telegram initData, never during refresh/token validation.
        request('PUT', 'admin/users/' + str(auth_id), admin=True,
                payload={'email': email, 'email_confirm': True, 'password': password})
        result = request('POST', 'token?grant_type=password', payload={'email': email, 'password': password})
    if result['user']['id'] != str(auth_id) or result['user'].get('app_metadata', {}).get('telegram_id') != tid:
        raise HTTPException(401, 'Telegram-аккаунт не соответствует сессии')
    return str(auth_id), session(result)


def session(result):
    return {'token': result['access_token'], 'refresh_token': result['refresh_token'],
            'expires': result.get('expires_at') or int(time.time()) + result['expires_in']}


def identity(token):
    if not token:
        raise HTTPException(401, 'Откройте приложение через Telegram')
    return request('GET', 'user', bearer=token)


def refresh(token):
    return request('POST', 'token?grant_type=refresh_token', payload={'refresh_token': token})


def delete_user(auth_id):
    request('DELETE', 'admin/users/' + str(auth_id), admin=True)
