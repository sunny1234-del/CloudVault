import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import { Alert } from '../components/ui/Feedback'
import Input from '../components/ui/Input'
import useAuth from '../hooks/useAuth'
import usePageTitle from '../hooks/usePageTitle'
import { getErrorMessage, validatePassword } from '../utils/format'

export default function Register() {
  usePageTitle('Create an account')
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const setField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  function validate() {
    const next = {}
    if (form.fullName.trim().length < 2) next.fullName = 'Enter your full name.'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Enter a valid email address.'
    const passwordError = validatePassword(form.password)
    if (passwordError) next.password = passwordError
    if (form.confirm !== form.password) next.confirm = 'The two passwords do not match.'
    return next
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    setFormError('')
    if (Object.keys(found).length > 0) return

    setBusy(true)
    try {
      await register(form.fullName.trim(), form.email.trim(), form.password)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setFormError(getErrorMessage(err, 'Registration failed. Please try again.'))
      setBusy(false)
    }
  }

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Create your account</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Already registered?{' '}
        <Link to="/login" className="link">
          Log in
        </Link>
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
        {formError && <Alert>{formError}</Alert>}
        <Input
          label="Full name"
          name="name"
          autoComplete="name"
          value={form.fullName}
          onChange={setField('fullName')}
          error={errors.fullName}
          required
        />
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          value={form.email}
          onChange={setField('email')}
          error={errors.email}
          required
        />
        <Input
          label="Password"
          type="password"
          name="new-password"
          autoComplete="new-password"
          value={form.password}
          onChange={setField('password')}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
          required
        />
        <Input
          label="Confirm password"
          type="password"
          name="confirm-password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={setField('confirm')}
          error={errors.confirm}
          required
        />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Create account
        </Button>
      </form>
    </div>
  )
}
