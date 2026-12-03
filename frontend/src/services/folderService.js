import api from './api'

// Mirrors backend/app/routers/folders.py

// params: { folder_id, search, type, sort_by, order }. Empty values are left out.
export function getContents(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== null && value !== undefined && value !== ''),
  )
  return api.get('/folders/contents', { params: clean }).then((r) => r.data)
}

export const getFolderTree = () => api.get('/folders/tree').then((r) => r.data)

export const createFolder = (name, parentId) =>
  api.post('/folders', { name, parent_id: parentId || null }).then((r) => r.data)

export const renameFolder = (folderId, name) =>
  api.patch(`/folders/${folderId}`, { name }).then((r) => r.data)

// parentId null means "move to the root"
export const moveFolder = (folderId, parentId) =>
  api.patch(`/folders/${folderId}`, { parent_id: parentId }).then((r) => r.data)

export const trashFolder = (folderId) => api.delete(`/folders/${folderId}`).then((r) => r.data)

export const restoreFolder = (folderId) =>
  api.post(`/folders/${folderId}/restore`).then((r) => r.data)

export const deleteFolderPermanently = (folderId) => api.delete(`/folders/${folderId}/permanent`)
