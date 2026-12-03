import api from './api'

// Mirrors backend/app/routers/auth.py

export const register = (payload) =>
  api.post('/auth/register', payload).then((r) => r.data)

export const login = (payload) =>
  api.post('/auth/login', payload).then((r) => r.data)

export const logout = () =>
  api.post('/auth/logout').then((r) => r.data)

export const forgotPassword = (email) =>
  api.post('/auth/forgot-password', { email }).then((r) => r.data)

export const resetPassword = (token, newPassword) =>
  api.post('/auth/reset-password', {
    token,
    new_password: newPassword,
  }).then((r) => r.data)

// Email verification
export const verifyEmail = (email, otp) =>
  api.post('/auth/verify-email', { email, otp }).then((r) => r.data)

export const resendVerification = (email) =>
  api.post('/auth/resend-verification', { email }).then((r) => r.data)
