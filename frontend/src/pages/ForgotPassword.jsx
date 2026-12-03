import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import { Alert } from '../components/ui/Feedback'
import Input from '../components/ui/Input'
import usePageTitle from '../hooks/usePageTitle'
import { forgotPassword } from '../services/authService'
import { getErrorMessage } from '../utils/format'

export default function ForgotPassword() {
  usePageTitle('Reset your password')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await forgotPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Reset your password</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Enter the email you registered with and we will send a reset link.
      </p>

      {sent ? (
        <div className="mt-8 space-y-5">
          <Alert tone="success">
            If an account exists for {email.trim()}, a reset link is on its way. The link works for
            30 minutes.
          </Alert>
          <Alert tone="info">
            Running locally? Email is not connected in development. The reset link is printed in the
            backend terminal instead.
          </Alert>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
          {error && <Alert>{error}</Alert>}
          <Input
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            Send reset link
          </Button>
        </form>
      )}

      <p className="mt-6 text-sm">
        <Link to="/login" className="link">
          Back to log in
        </Link>
      </p>
    </div>
  )
}
