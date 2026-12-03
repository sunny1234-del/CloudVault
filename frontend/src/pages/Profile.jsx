import { useState } from 'react'
import Button from '../components/ui/Button'
import { Alert, Badge, PageHeader, ProgressBar } from '../components/ui/Feedback'
import Input from '../components/ui/Input'
import useAuth from '../hooks/useAuth'
import usePageTitle from '../hooks/usePageTitle'
import useToast from '../hooks/useToast'
import * as userService from '../services/userService'
import { formatBytes, formatDate, formatDateTime, getErrorMessage, percent, validatePassword } from '../utils/format'

function ProfileForm() {
  const { user, setUser } = useAuth()
  const toast = useToast()
  const [fullName, setFullName] = useState(user.full_name)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (fullName.trim().length < 2) {
      setError('Enter your full name.')
      return
    }
    setBusy(true)
    setError('')
    try {
      setUser(await userService.updateMe(fullName.trim()))
      toast.success('Profile updated.')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-6" aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="text-base font-semibold">
        Profile details
      </h2>
      <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
        {error && <Alert>{error}</Alert>}
        <Input
          label="Full name"
          name="name"
          autoComplete="name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
        />
        <Input
          label="Email"
          type="email"
          value={user.email}
          disabled
          readOnly
          hint="Your email is your login and cannot be changed here."
        />
        <Button type="submit" loading={busy} disabled={fullName.trim() === user.full_name}>
          Save changes
        </Button>
      </form>
    </section>
  )
}

function PasswordForm() {
  const toast = useToast()
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const setField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.current) {
      setError('Enter your current password.')
      return
    }
    const problem = validatePassword(form.next)
    if (problem) {
      setError(problem)
      return
    }
    if (form.next !== form.confirm) {
      setError('The two new passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await userService.changePassword(form.current, form.next)
      setForm({ current: '', next: '', confirm: '' })
      toast.success('Password changed. Other devices have been logged out.')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-6" aria-labelledby="password-heading">
      <h2 id="password-heading" className="text-base font-semibold">
        Change password
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">
        Changing your password logs out every other device.
      </p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
        {error && <Alert>{error}</Alert>}
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={form.current}
          onChange={setField('current')}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          value={form.next}
          onChange={setField('next')}
          hint="At least 8 characters, with a letter and a number."
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={setField('confirm')}
        />
        <Button type="submit" loading={busy}>
          Change password
        </Button>
      </form>
    </section>
  )
}

export default function Profile() {
  usePageTitle('Profile & Settings')
  const { user } = useAuth()
  const used = percent(user.storage_used_bytes, user.storage_quota_bytes)

  const facts = [
    { label: 'Role', value: <Badge tone={user.role === 'admin' ? 'navy' : 'neutral'}>{user.role === 'admin' ? 'Admin' : 'User'}</Badge> },
    { label: 'Member since', value: formatDate(user.created_at) },
    { label: 'Last login', value: formatDateTime(user.last_login_at) || 'Not recorded' },
  ]

  return (
    <>
      <PageHeader
        title="Profile & Settings"
        description="Manage your account details, password and storage."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <ProfileForm />
          <PasswordForm />
        </div>

        <div className="space-y-6">
          <section className="card p-6" aria-labelledby="account-heading">
            <h2 id="account-heading" className="text-base font-semibold">
              Account information
            </h2>
            <dl className="mt-4 divide-y divide-slate-100">
              {facts.map((fact) => (
                <div key={fact.label} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <dt className="text-slate-600">{fact.label}</dt>
                  <dd className="text-right font-medium text-slate-900">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="card p-6" aria-labelledby="usage-heading">
            <h2 id="usage-heading" className="text-base font-semibold">
              Storage usage
            </h2>
            <p className="mt-4 text-2xl font-bold tracking-tight text-navy-900">
              {formatBytes(user.storage_used_bytes)}
              <span className="text-sm font-normal text-slate-600">
                {' '}
                of {formatBytes(user.storage_quota_bytes)}
              </span>
            </p>
            <ProgressBar
              className="mt-3"
              value={used}
              tone={used >= 90 ? 'red' : used >= 75 ? 'amber' : 'blue'}
              label="Storage used"
            />
            <p className="mt-2 text-sm text-slate-600">
              {used}% used. Files in Trash are included until they are deleted forever.
            </p>
          </section>
        </div>
      </div>
    </>
  )
}
