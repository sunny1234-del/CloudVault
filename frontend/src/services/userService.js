import api from './api'

// Mirrors backend/app/routers/users.py

export const getMe = () => api.get('/users/me').then((r) => r.data)

export const updateMe = (fullName) =>
  api.patch('/users/me', { full_name: fullName }).then((r) => r.data)

export const changePassword = (currentPassword, newPassword) =>
  api
    .post('/users/me/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    })
    .then((r) => r.data)

export const getDashboard = () => api.get('/users/me/dashboard').then((r) => r.data)
