import { useRef, useState } from 'react'
import { Check, Upload, X } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { uploadFile } from '../../services/fileService'
import { cn, formatBytes, getErrorMessage } from '../../utils/format'
import Button from '../ui/Button'
import { ProgressBar } from '../ui/Feedback'

/*
  Upload button + drag-and-drop area + progress list.

  Files are sent one request at a time so each one shows its own progress and
  one failure does not stop the others. All rules (size, type, quota) are
  enforced by the API; the size check here only gives faster feedback.
*/
export default function UploadPanel({ folderId = null, onUploaded, compact = false }) {
  const { user, refreshUser } = useAuth()
  const toast = useToast()
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState(false)

  function update(id, changes) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...changes } : item)))
  }

  async function handleFiles(fileList) {
    const files = [...fileList]
    if (files.length === 0 || busy) return

    const remaining = user ? user.storage_quota_bytes - user.storage_used_bytes : Infinity
    const queue = files.map((file, index) => ({
      id: `${Date.now()}-${index}`,
      file,
      name: file.name,
      size: file.size,
      progress: 0,
      status: file.size > remaining ? 'error' : 'waiting',
      message: file.size > remaining ? 'Not enough storage space left.' : '',
    }))
    setItems(queue)
    setBusy(true)

    let uploaded = 0
    for (const item of queue) {
      if (item.status === 'error') continue
      update(item.id, { status: 'uploading' })
      try {
        const result = await uploadFile(item.file, folderId, (progress) =>
          update(item.id, { progress }),
        )
        const storedName = result.uploaded[0]?.name
        update(item.id, {
          status: 'done',
          progress: 100,
          message: storedName && storedName !== item.name ? `Saved as "${storedName}"` : '',
        })
        uploaded += 1
      } catch (err) {
        update(item.id, { status: 'error', message: getErrorMessage(err, 'Upload failed.') })
      }
    }

    setBusy(false)
    if (inputRef.current) inputRef.current.value = ''
    if (uploaded > 0) {
      toast.success(uploaded === 1 ? '1 file uploaded.' : `${uploaded} files uploaded.`)
      refreshUser()
      onUploaded?.()
    }
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    handleFiles(event.dataTransfer.files)
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => handleFiles(event.target.files)}
      />

      {compact ? (
        <Button icon={Upload} onClick={() => inputRef.current?.click()} loading={busy}>
          Upload files
        </Button>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={cn(
            'flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors duration-150',
            dragging ? 'border-blue-600 bg-blue-50' : 'border-slate-300 bg-white',
          )}
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-50 text-navy-700">
            <Upload className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Drag files here to upload</p>
            <p className="mt-0.5 text-sm text-slate-600">or choose them from your device</p>
          </div>
          <Button variant="secondary" onClick={() => inputRef.current?.click()} loading={busy}>
            Choose files
          </Button>
        </div>
      )}

      {items.length > 0 && (
        <div className={cn('card mt-4 p-4', compact && 'w-full sm:w-96')}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">{busy ? 'Uploading' : 'Upload finished'}</h2>
            {!busy && (
              <button
                type="button"
                onClick={() => setItems([])}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                aria-label="Clear upload list"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-slate-800">{item.name}</span>
                  <span className="shrink-0 text-slate-600">
                    {item.status === 'done' ? (
                      <span className="inline-flex items-center gap-1 text-green-700">
                        <Check className="h-4 w-4" aria-hidden="true" /> Done
                      </span>
                    ) : item.status === 'error' ? (
                      <span className="text-red-700">Failed</span>
                    ) : (
                      formatBytes(item.size)
                    )}
                  </span>
                </div>
                {(item.status === 'uploading' || item.status === 'waiting') && (
                  <ProgressBar
                    className="mt-1.5"
                    value={item.progress}
                    label={`Upload progress for ${item.name}`}
                  />
                )}
                {item.message && (
                  <p
                    className={cn(
                      'mt-1 text-sm',
                      item.status === 'error' ? 'text-red-700' : 'text-slate-600',
                    )}
                  >
                    {item.message}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
