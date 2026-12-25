import { useCallback, useEffect, useRef, useState } from 'react'
import { api, setAuthHandlers } from '../lib/api'
import { AuthContext } from './context'

const storageKey = 'smart-parking-token'
const refreshKey = 'smart-parking-refresh-token'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(storageKey))
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [startupError, setStartupError] = useState('')
  const hydratedTokenRef = useRef(null)
  const refreshPromiseRef = useRef(null)

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(storageKey)
    sessionStorage.removeItem(refreshKey)
    hydratedTokenRef.current = null
    setToken(null)
    setUser(null)
    setStartupError('')
    setReady(true)
  }, [])

  const refreshAccessToken = useCallback(async (failedToken) => {
    const current = sessionStorage.getItem(storageKey)
    if (current && current !== failedToken) return current
    if (refreshPromiseRef.current) return refreshPromiseRef.current

    const refreshToken = sessionStorage.getItem(refreshKey)
    if (!refreshToken) return null

    const pending = api('/api/auth/refresh', { method: 'POST', body: { refreshToken } })
      .then((next) => {
        if (!next?.accessToken) return null
        sessionStorage.setItem(storageKey, next.accessToken)
        if (next.refreshToken) sessionStorage.setItem(refreshKey, next.refreshToken)
        hydratedTokenRef.current = next.accessToken
        setToken(next.accessToken)
        return next.accessToken
      })
      .catch(() => null)
      .finally(() => { refreshPromiseRef.current = null })

    refreshPromiseRef.current = pending
    return pending
  }, [])

  useEffect(() => {
    setAuthHandlers({ refreshAccessToken, onUnauthorized: clearSession })
    return () => setAuthHandlers(null)
  }, [refreshAccessToken, clearSession])

  useEffect(() => {
    if (!token) return
    if (hydratedTokenRef.current === token) {
      setReady(true)
      return
    }
    let active = true
    setStartupError('')
    api('/api/me', { token })
      .then((profile) => {
        if (active) {
          hydratedTokenRef.current = token
          setUser(profile)
          setStartupError('')
        }
      })
      .catch((error) => {
        if (!active) return
        if (error.status === 401) clearSession()
        else setStartupError(error.message || 'Không thể tải thông tin tài khoản.')
      })
      .finally(() => { if (active) setReady(true) })
    return () => { active = false }
  }, [token, clearSession])

  async function login(email, password, secondFactor) {
    const result = await api('/api/auth/login?useCookies=false', { method: 'POST', body: { email, password, ...secondFactor } })
    const profile = await api('/api/me', { token: result.accessToken })
    sessionStorage.setItem(storageKey, result.accessToken)
    if (result.refreshToken) sessionStorage.setItem(refreshKey, result.refreshToken)
    else sessionStorage.removeItem(refreshKey)
    hydratedTokenRef.current = result.accessToken
    setUser(profile)
    setToken(result.accessToken)
    setStartupError('')
    setReady(true)
    return profile
  }

  async function register(email, password, profile) {
    await api('/api/accounts', { method: 'POST', body: { email, password, profile } })
    return login(email, password)
  }

  function logout() {
    clearSession()
  }

  function retryProfile() {
    hydratedTokenRef.current = null
    setStartupError('')
    setReady(false)
    const current = sessionStorage.getItem(storageKey)
    if (!current) {
      clearSession()
      return
    }
    api('/api/me', { token: current })
      .then((profile) => {
        hydratedTokenRef.current = current
        setUser(profile)
        setToken(current)
      })
      .catch((error) => {
        if (error.status === 401) clearSession()
        else setStartupError(error.message || 'Không thể tải thông tin tài khoản.')
      })
      .finally(() => setReady(true))
  }

  return <AuthContext.Provider value={{ token, user, ready: ready || !token, login, register, logout, setProfile: setUser }}>
    {token && !user && startupError ? <main className="page-wrap">
      <div className="panel">
        <h1>Không thể kết nối máy chủ</h1>
        <p role="alert">{startupError}</p>
        <div className="payment-actions">
          <button type="button" className="button main-button" onClick={retryProfile}>Thử lại</button>
          <button type="button" className="button light-button" onClick={logout}>Đăng xuất</button>
        </div>
      </div>
    </main> : children}
  </AuthContext.Provider>
}

