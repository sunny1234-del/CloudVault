import axios from 'axios'

/*
  The one Axios instance used by every service file.

  - The access token is kept in memory only (a variable in this module). It is
    never written to localStorage, so a script injected into the page cannot
    read it from storage.
  - The refresh token lives in an httpOnly cookie that JavaScript cannot see.
    "withCredentials" tells the browser to send that cookie to the API.
*/
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
})

let accessToken = null
let onSessionExpired = () => {}

export function setAccessToken(token) {
  accessToken = token
}

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler
}

// Only one refresh request may run at a time. Refresh tokens are single-use,
// so two parallel refresh calls would make the second one fail.
let refreshPromise = null

export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = api
      .post('/auth/refresh')
      .then((response) => {
        accessToken = response.data.access_token
        return response.data
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

// When a request fails with 401 (access token expired), get a new token once
// and repeat the original request. The user notices nothing.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const isAuthCall = original?.url?.startsWith('/auth/')

    if (error.response?.status === 401 && original && !isAuthCall && !original._retried) {
      original._retried = true
      try {
        await refreshSession()
      } catch {
        accessToken = null
        onSessionExpired()
        return Promise.reject(error)
      }
      return api(original)
    }
    return Promise.reject(error)
  },
)

export default api
