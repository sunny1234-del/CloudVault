import { useCallback, useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import useToast from '../../hooks/useToast'
import * as sharingService from '../../services/sharingService'
import { getErrorMessage, initials } from '../../utils/format'
import Button from '../ui/Button'
import { Alert } from '../ui/Feedback'
import Input from '../ui/Input'
import Modal from '../ui/Modal'
import { SectionLoader } from '../ui/Spinner'

const PERMISSIONS = [
  { value: 'viewer', label: 'Viewer', help: 'Can view and download' },
  { value: 'editor', label: 'Editor', help: 'Can also rename and replace the content' },
]

export function PermissionSelect({ value, onChange, label = 'Permission', id, disabled }) {
  return (
    <select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      aria-label={id ? undefined : label}
      className="input h-11 w-auto py-0 pr-8"
    >
      {PERMISSIONS.map((permission) => (
        <option key={permission.value} value={permission.value}>
          {permission.label}
        </option>
      ))}
    </select>
  )
}

// Share one file with registered users and manage who already has access.
export default function ShareModal({ open, onClose, file, onChanged }) {
  const toast = useToast()
  const [shares, setShares] = useState([])
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [permission, setPermission] = useState('viewer')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!file) return
    setLoading(true)
    try {
      setShares(await sharingService.getFileShares(file.id))
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [file])

  useEffect(() => {
    if (open) {
      setEmail('')
      setPermission('viewer')
      setError('')
      load()
    }
  }, [open, load])

  async function handleShare(event) {
    event.preventDefault()
    if (!email.trim()) {
      setError('Enter the email address of a registered CloudVault user.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await sharingService.shareFile(file.id, email.trim(), permission)
      toast.success(`Shared with ${email.trim()}.`)
      setEmail('')
      await load()
      onChanged?.()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handlePermissionChange(share, next) {
    try {
      await sharingService.updateShare(share.id, next)
      setShares((current) => current.map((s) => (s.id === share.id ? { ...s, permission: next } : s)))
      onChanged?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  async function handleRevoke(share) {
    try {
      await sharingService.revokeShare(share.id)
      setShares((current) => current.filter((s) => s.id !== share.id))
      toast.success(`Access removed for ${share.user.email}.`)
      onChanged?.()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Share "${file?.name || ''}"`}>
      <form onSubmit={handleShare} className="space-y-3" noValidate>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input
            className="flex-1"
            label="Email of a registered user"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            autoComplete="off"
          />
          <PermissionSelect value={permission} onChange={setPermission} />
          <Button type="submit" loading={busy}>
            Share
          </Button>
        </div>
        <p className="text-sm text-slate-600">
          {PERMISSIONS.find((p) => p.value === permission).label}:{' '}
          {PERMISSIONS.find((p) => p.value === permission).help.toLowerCase()}.
        </p>
      </form>

      <h3 className="mb-2 mt-6 text-sm font-semibold">People with access</h3>
      {loading ? (
        <SectionLoader label="Loading" />
      ) : shares.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-3.5 py-3 text-sm text-slate-600">
          Only you can see this file.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {shares.map((share) => (
            <li key={share.id} className="flex items-center gap-3 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-100 text-xs font-semibold text-navy-800">
                {initials(share.user.full_name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{share.user.full_name}</p>
                <p className="truncate text-sm text-slate-600">{share.user.email}</p>
              </div>
              <PermissionSelect
                value={share.permission}
                onChange={(next) => handlePermissionChange(share, next)}
                label={`Permission for ${share.user.email}`}
              />
              <button
                type="button"
                onClick={() => handleRevoke(share)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                aria-label={`Remove access for ${share.user.email}`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
