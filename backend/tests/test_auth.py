import hashlib
import hmac
import json
import time
from urllib.parse import urlencode

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from backend import main


def test_telegram_identity_and_argon2_sessions(monkeypatch):
    engine = create_engine('sqlite://', connect_args={'check_same_thread': False}, poolclass=StaticPool)
    monkeypatch.setattr(main, 'engine', engine)
    monkeypatch.setattr(main, 'TOKEN', 'test-token-not-a-real-secret')
    monkeypatch.setenv('DEV_AUTH', 'false')
    main.Base.metadata.create_all(engine)
    client = TestClient(main.app)
    def signed(name, age=0, telegram_id=56789):
        values = {'auth_date': str(int(time.time()) - age), 'user': json.dumps({'id': telegram_id, 'first_name': name, 'last_name': 'Snow', 'username': 'snow_gnome', 'photo_url': 'https://example.com/avatar.jpg'})}
        check = '\n'.join(f'{k}={v}' for k, v in sorted(values.items()))
        secret = hmac.new(b'WebAppData', main.TOKEN.encode(), hashlib.sha256).digest()
        values['hash'] = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
        return urlencode(values)
    assert client.post('/api/auth', json={'dev_id': '56789'}).status_code == 401
    assert client.post('/api/auth', json={'init_data': signed('Name', 7200)}).status_code == 401
    raw = client.post('/api/auth', json={'init_data': signed('First')}).json()['token']
    headers = {'Authorization': 'Bearer ' + raw}
    first = client.get('/api/me', headers=headers).json()
    assert first['telegram_linked'] is True
    assert first['name'] == 'First Snow' and first['username'] == 'snow_gnome'
    with Session(engine) as s:
        proof = s.scalar(select(main.SessionProof))
        assert proof.digest.startswith('$argon2id$')
        assert raw not in proof.digest and main.session_hasher.verify(proof.digest, raw)
    assert client.post('/api/auth/resume', headers=headers, json={'init_data': signed('Resumed')}).status_code == 200
    assert client.get('/api/me', headers=headers).json()['name'] == 'Resumed Snow'
    assert client.post('/api/auth/resume', headers=headers, json={'init_data': signed('Other', telegram_id=99999)}).status_code == 401
    assert client.post('/api/auth/resume', headers=headers, json={'init_data': signed('Expired', age=7200)}).status_code == 401
    with Session(engine) as s:
        from sqlalchemy import func
        assert s.scalar(select(func.count()).select_from(main.Login)) == 1
        assert s.scalar(select(func.count()).select_from(main.User)) == 1
        login = s.get(main.Login, hashlib.sha256(raw.encode()).hexdigest())
        login.expires = int(time.time()) - 1
        s.commit()
    assert client.post('/api/auth/resume', headers=headers, json={'init_data': signed('Valid')}).status_code == 401
    second = client.post('/api/auth', json={'init_data': signed('Updated')}).json()['token']
    updated = client.get('/api/me', headers={'Authorization': 'Bearer ' + second}).json()
    assert updated['id'] == first['id'] and updated['name'] == 'Updated Snow'
    assert client.get('/api/me', headers={'Authorization': 'Bearer ' + raw + 'forged'}).status_code == 401
    assert client.delete('/api/me', headers={'Authorization': 'Bearer ' + second}).status_code == 200
    assert client.get('/api/me', headers={'Authorization': 'Bearer ' + second}).status_code == 401
