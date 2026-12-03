import api from './api'

// Mirrors backend/app/routers/sharing.py

export const getFileShares = (fileId) => api.get(`/files/${fileId}/shares`).then((r) => r.data)

export const shareFile = (fileId, email, permission) =>
  api.post(`/files/${fileId}/shares`, { email, permission }).then((r) => r.data)

export const updateShare = (shareId, permission) =>
  api.patch(`/shares/${shareId}`, { permission }).then((r) => r.data)

export const revokeShare = (shareId) => api.delete(`/shares/${shareId}`)

export const getSharedWithMe = () => api.get('/shares/with-me').then((r) => r.data)

export const getSharedByMe = () => api.get('/shares/by-me').then((r) => r.data)
