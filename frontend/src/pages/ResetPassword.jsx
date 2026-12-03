import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../components/ui/Button'
import { Alert } from '../components/ui/Feedback'
import Input from '../components/ui/Input'
import usePageTitle from '../hooks/usePageTitle'
import { resetPassword } from '../services/authService'
import { getErrorMessage, validatePassword } from '../utils/format'

export default function ResetPassword() {
  usePageTitle('Choose a new password')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const problem = validatePassword(password)
    if (problem) {
      setError(problem)
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await resetPassword(token, password)
      navigate('/login', {
        replace: true,
        state: { message: 'Your password has been reset. Log in with the new password.' },
      })
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  if (!token) {
    return (
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reset link not valid</h1>
        <div className="mt-6">
          <Alert>This reset link is incomplete. Request a new one.</Alert>
        </div>
        <p className="mt-6 text-sm">
          <Link to="/forgot-password" className="link">
            Request a new reset link
          </Link>
        </p>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Choose a new password</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        After the change, every device is logged out and you log in again.
      </p>
      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        {error && <Alert>{error}</Alert>}
        <Input
          label="New password"
          type="password"
          name="new-password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          hint="At least 8 characters, with a letter and a number."
          required
        />
        <Input
          label="Confirm new password"
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          required
        />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Reset password
        </Button>
      </form>
    </div>
  )
}
