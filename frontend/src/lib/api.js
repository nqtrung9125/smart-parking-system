export const API_BASE_URL = import.meta.env.MODE === 'demo' ? '' :
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5181'

let authHandlers = null

export function setAuthHandlers(handlers) {
  authHandlers = handlers
}

export async function api(path, { method = 'GET', body, token, signal, _retried = false } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    signal,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })

  if (response.status === 401 && token && !_retried &&
    !path.startsWith('/api/auth/') && !path.startsWith('/api/security/authenticator')) {
    const nextToken = authHandlers?.refreshAccessToken ? await authHandlers.refreshAccessToken(token) : null
    if (nextToken) {
      return api(path, { method, body, token: nextToken, signal, _retried: true })
    }
    authHandlers?.onUnauthorized?.()
  }

  if (response.status === 204) return null
  const raw = await response.text()
  let data = raw
  try { data = raw ? JSON.parse(raw) : null } catch { /* Some API errors are plain text. */ }
  if (!response.ok) {
    const detail = typeof data === 'string' ? data :
      Object.values(data?.errors || {}).flat().join(' ') || data?.detail || data?.title
    let message = detail || `Yêu cầu thất bại (${response.status}).`
    if (response.status === 429) message = 'Bạn thao tác quá nhanh. Hãy thử lại sau một phút.'
    if (response.status >= 500) {
      const traceId = typeof data?.traceId === 'string' && /^[\w:-]{1,100}$/.test(data.traceId) ? data.traceId : null
      message = 'Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.' + (traceId ? ` Mã lỗi ${traceId}.` : '')
    }
    const error = new Error(message)
    error.status = response.status
    if (response.status < 500) error.detail = data?.detail
    throw error
  }
  return data
}
