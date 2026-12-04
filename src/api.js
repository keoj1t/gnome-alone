let token = '', storageKey = '', refreshToken = '', expires = 0, refreshing = null
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')
const read = key => { try { return localStorage.getItem(key) } catch { return null } }
const write = (key, value) => { try { localStorage.setItem(key, value) } catch {} }
export function clearLogin() {
  token = ''
  refreshToken = ''; expires = 0
  try { if (storageKey) localStorage.removeItem(storageKey); sessionStorage.removeItem('santa-token') } catch {}
}
function saveSession(result) {
  token = result.token; refreshToken = result.refresh_token || ''; expires = result.expires
  write(storageKey, JSON.stringify({ token, refresh_token: refreshToken, expires }))
}
async function refreshSession() {
  if (!refreshing) refreshing = api('/auth/refresh', 'POST', { refresh_token: refreshToken }, false)
    .then(saveSession).finally(() => { refreshing = null })
  return refreshing
}
export async function api(path, method = 'GET', data, retry = true) {
  if (retry && refreshToken && expires * 1000 < Date.now() + 30000) await refreshSession()
  const response = await fetch(API_BASE + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: data === undefined ? undefined : JSON.stringify(data) })
  if (response.status === 401 && retry && refreshToken) {
    await refreshSession()
    return api(path, method, data, false)
  }
  const result = await response.json().catch(() => { throw new Error('Сервер недоступен. Попробуйте ещё раз через несколько секунд.') })
  if (!response.ok) {
    const error = new Error(typeof result.detail === 'string' ? result.detail : 'Проверьте заполненные поля')
    error.status = response.status
    throw error
  }
  return result
}
export async function login() {
  const init_data = window.Telegram?.WebApp?.initData || ''
  const dev_id = new URLSearchParams(location.search).get('dev') || '1'
  // The untrusted Telegram ID is only a cache namespace. The server verifies identity.
  let id = window.Telegram?.WebApp?.initDataUnsafe?.user?.id
  try { if (!id && init_data) id = JSON.parse(new URLSearchParams(init_data).get('user')).id } catch {}
  storageKey = 'santa-session-v2:' + (init_data ? 'tg:' + (id || 'unknown') : 'dev:' + dev_id)
  let cached
  try { cached = JSON.parse(read(storageKey) || 'null') } catch {}
  if (cached?.token && (cached.refresh_token || cached.expires * 1000 > Date.now())) {
    token = cached.token; refreshToken = cached.refresh_token || ''; expires = cached.expires
    try {
      const resumed = await api('/auth/resume', 'POST', { init_data, dev_id })
      if (resumed.expires) expires = resumed.expires
      write(storageKey, JSON.stringify({ token, refresh_token: refreshToken, expires }))
      return
    } catch (e) {
      if (e.status !== 401) throw e
      clearLogin()
    }
  }
  const result = await api('/auth', 'POST', { init_data, dev_id })
  saveSession(result)
}
