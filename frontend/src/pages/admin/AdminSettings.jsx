import { useCallback, useEffect, useState } from 'react'
import Button from '../../components/ui/Button'
import { Alert, ErrorState, PageHeader } from '../../components/ui/Feedback'
import Input from '../../components/ui/Input'
import { SectionLoader } from '../../components/ui/Spinner'
import usePageTitle from '../../hooks/usePageTitle'
import useToast from '../../hooks/useToast'
import * as adminService from '../../services/adminService'
import { getErrorMessage } from '../../utils/format'

const toList = (text) =>
  text
    .split(/[\s,]+/)
    .map((part) => part.trim().toLowerCase().replace(/^\./, ''))
    .filter(Boolean)

export default function AdminSettings() {
  usePageTitle('Upload Settings')
  const toast = useToast()
  const [form, setForm] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const fill = (settings) =>
    setForm({
      maxUpload: String(settings.max_upload_size_mb),
      defaultQuota: String(settings.default_user_quota_mb),
      blocked: settings.blocked_extensions.join(', '),
      allowed: settings.allowed_extensions.join(', '),
    })

  const load = useCallback(async () => {
    setLoadError('')
    try {
      fill(await adminService.getSettings())
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Settings could not be loaded.'))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const setField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  async function handleSubmit(event) {
    event.preventDefault()
    const maxUpload = Number(form.maxUpload)
    const defaultQuota = Number(form.defaultQuota)
    if (!Number.isInteger(maxUpload) || maxUpload < 1 || maxUpload > 5120) {
      setError('Maximum file size must be a whole number between 1 and 5120 MB.')
      return
    }
    if (!Number.isInteger(defaultQuota) || defaultQuota < 1) {
      setError('Default quota must be a whole number of MB, at least 1.')
      return
    }
    setBusy(true)
    setError('')
    try {
      fill(
        await adminService.updateSettings({
          max_upload_size_mb: maxUpload,
          default_user_quota_mb: defaultQuota,
          blocked_extensions: toList(form.blocked),
          allowed_extensions: toList(form.allowed),
        }),
      )
      toast.success('Settings saved. They apply to the next upload.')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Upload Settings"
        description="Limits and file type rules for the whole platform. Changes apply immediately, with no restart."
      />

      {loadError ? (
        <div className="card">
          <ErrorState message={loadError} onRetry={load} />
        </div>
      ) : !form ? (
        <SectionLoader label="Loading settings" />
      ) : (
        <form onSubmit={handleSubmit} className="card max-w-2xl space-y-6 p-6" noValidate>
          {error && <Alert>{error}</Alert>}

          <div className="grid gap-5 sm:grid-cols-2">
            <Input
              label="Maximum file size (MB)"
              type="number"
              min="1"
              max="5120"
              step="1"
              inputMode="numeric"
              value={form.maxUpload}
              onChange={setField('maxUpload')}
              hint="The largest single file a user can upload."
            />
            <Input
              label="Default quota for new users (MB)"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={form.defaultQuota}
              onChange={setField('defaultQuota')}
              hint="1024 MB = 1 GB. Existing users keep their quota."
            />
          </div>

          <Input
            label="Blocked file extensions"
            value={form.blocked}
            onChange={setField('blocked')}
            placeholder="exe, bat, sh"
            hint="Separate with commas. Files with these extensions are always rejected."
            autoComplete="off"
          />
          <Input
            label="Allowed file extensions (optional)"
            value={form.allowed}
            onChange={setField('allowed')}
            placeholder="Leave empty to allow every type that is not blocked"
            hint="If you list extensions here, only those can be uploaded."
            autoComplete="off"
          />

          <Button type="submit" loading={busy}>
            Save settings
          </Button>
        </form>
      )}
    </>
  )
}
