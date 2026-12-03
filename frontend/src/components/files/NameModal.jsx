import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../utils/format'
import Button from '../ui/Button'
import { Alert } from '../ui/Feedback'
import Input from '../ui/Input'
import Modal from '../ui/Modal'

// One dialog for "New folder" and "Rename". `onSubmit(name)` may be async.
export default function NameModal({ open, onClose, title, label, initialValue = '', submitLabel, onSubmit }) {
  const [name, setName] = useState(initialValue)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setName(initialValue)
      setError('')
    }
  }, [open, initialValue])

  async function handleSubmit(event) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Please enter a name.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSubmit(trimmed)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <Alert>{error}</Alert>}
        <Input
          label={label}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={255}
          autoComplete="off"
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
