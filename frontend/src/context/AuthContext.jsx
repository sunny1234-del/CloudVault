import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import { refreshSession, setAccessToken, setSessionExpiredHandler } from '../services/api'
import * as authService from '../services/authService'
import * as userService from '../services/userService'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // "loading" is true while we check whether a previous session can be restored.
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setSessionExpiredHandler(() => setUser(null))

    // After a page reload the in-memory access token is gone. The httpOnly
    // refresh cookie is still there, so ask the API for a new access token.
    refreshSession()
      .then((data) => {
        if (active) setUser(data.user)
      })
      .catch(() => {
        // No valid session: the user simply stays logged out.
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await authService.login({ email, password })
    setAccessToken(data.access_token)
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (fullName, email, password) => {
  return authService.register({
    full_name: fullName,
    email,
    password,
  })
  }, [])

  const verifyEmail = useCallback(async (email, otp) => {
  const data = await authService.verifyEmail(email, otp)
  setAccessToken(data.access_token)
  setUser(data.user)
  return data.user
}, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } catch {
      // Even if the request fails, clear the local session.
    }
    setAccessToken(null)
    setUser(null)
  }, [])

  // Re-read the account (for example after an upload changes storage usage).
  const refreshUser = useCallback(async () => {
    try {
      setUser(await userService.getMe())
    } catch {
      // Ignored: the 401 handler deals with expired sessions.
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      refreshUser,
      setUser,
      verifyEmail,
    }),
    [user, loading, login, register, verifyEmail, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
