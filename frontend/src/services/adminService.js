import api from './api'

// Mirrors backend/app/routers/admin.py

const clean = (params) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== null && value !== undefined && value !== ''),
  )

export const getStats = () => api.get('/admin/stats').then((r) => r.data)

export const getUsers = (params = {}) =>
  api.get('/admin/users', { params: clean(params) }).then((r) => r.data)

// changes: { is_active?, role?, storage_quota_mb? }
export const updateUser = (userId, changes) =>
  api.patch(`/admin/users/${userId}`, changes).then((r) => r.data)

export const getActivity = (params = {}) =>
  api.get('/admin/activity', { params: clean(params) }).then((r) => r.data)

export const getSettings = () => api.get('/admin/settings').then((r) => r.data)

export const updateSettings = (settings) => api.put('/admin/settings', settings).then((r) => r.data)
