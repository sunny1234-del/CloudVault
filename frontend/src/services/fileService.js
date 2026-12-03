import api from './api'

// Mirrors backend/app/routers/files.py

export function uploadFile(file, folderId, onProgress) {
  const form = new FormData()
  form.append('files', file)
  if (folderId) form.append('folder_id', folderId)
  return api
    .post('/files/upload', form, {
      onUploadProgress: (event) => {
        if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
      },
    })
    .then((r) => r.data)
}

export function replaceFileContent(fileId, file) {
  const form = new FormData()
  form.append('file', file)
  return api.put(`/files/${fileId}/content`, form).then((r) => r.data)
}

export const renameFile = (fileId, name) =>
  api.patch(`/files/${fileId}`, { name }).then((r) => r.data)

// folderId null means "move to the root"
export const moveFile = (fileId, folderId) =>
  api.patch(`/files/${fileId}`, { folder_id: folderId }).then((r) => r.data)

export const trashFile = (fileId) => api.delete(`/files/${fileId}`).then((r) => r.data)

export const restoreFile = (fileId) => api.post(`/files/${fileId}/restore`).then((r) => r.data)

export const deleteFilePermanently = (fileId) => api.delete(`/files/${fileId}/permanent`)

export const getTrash = () => api.get('/trash').then((r) => r.data)

export const emptyTrash = () => api.delete('/trash').then((r) => r.data)

/*
  Get a URL the browser can use for this file.

  - With S3 storage the API returns a short-lived presigned URL.
  - With local storage the bytes are fetched through the API (with the access
    token) and wrapped in a temporary "blob:" URL. Call release() when done.
*/
export async function getFileUrl(fileId, disposition = 'attachment') {
  const { data } = await api.get(`/files/${fileId}/link`, { params: { disposition } })
  if (data.url) {
    return { url: data.url, release: () => {} }
  }
  const path = disposition === 'inline' ? 'preview' : 'download'
  const response = await api.get(`/files/${fileId}/${path}`, { responseType: 'blob' })
  const url = URL.createObjectURL(response.data)
  return { url, release: () => URL.revokeObjectURL(url) }
}

export async function downloadFile(file) {
  const { url, release } = await getFileUrl(file.id, 'attachment')
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(release, 30_000)
}
