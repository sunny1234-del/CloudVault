import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import { Alert } from '../components/ui/Feedback'
import Input from '../components/ui/Input'
import useAuth from '../hooks/useAuth'
import usePageTitle from '../hooks/usePageTitle'
import { getErrorMessage } from '../utils/format'

export default function Login() {
  usePageTitle('Log in')
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await login(email.trim(), password)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed. Please try again.'))
      setBusy(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Log in to CloudVault</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        New here?{' '}
        <Link to="/register" className="link">
          Create an account
        </Link>
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        {location.state?.message && <Alert tone="success">{location.state.message}</Alert>}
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
        <div>
          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" className="link text-sm">
              Forgot your password?
            </Link>
          </div>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Log in
        </Button>
      </form>
    </div>
  )
}
