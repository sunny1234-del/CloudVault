
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import { Alert } from '../components/ui/Feedback'
import Input from '../components/ui/Input'
import useAuth from '../hooks/useAuth'
import usePageTitle from '../hooks/usePageTitle'
import { resendVerification } from '../services/authService'
import { getErrorMessage, validatePassword } from '../utils/format'

export default function Register() {
  usePageTitle('Create an account')

  const { register, verifyEmail } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState('register')
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirm: '',
  })
  const [otp, setOtp] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const setField = (field) => (event) => {
    setForm((current) => ({
      ...current,
      [field]: event.target.value,
    }))
  }

  function validate() {
    const next = {}

    if (form.fullName.trim().length < 2) {
      next.fullName = 'Enter your full name.'
    }

    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      next.email = 'Enter a valid email address.'
    }

    const passwordError = validatePassword(form.password)
    if (passwordError) {
      next.password = passwordError
    }

    if (form.confirm !== form.password) {
      next.confirm = 'The two passwords do not match.'
    }

    return next
  }

  async function handleRegister(event) {
    event.preventDefault()

    const found = validate()
    setErrors(found)
    setFormError('')
    setSuccessMessage('')

    if (Object.keys(found).length > 0) return

    setBusy(true)

    try {
      const result = await register(
        form.fullName.trim(),
        form.email.trim(),
        form.password
      )

      setStep('verify')
      setSuccessMessage(
        result?.message ||
          'A six-digit verification code has been sent to your email.'
      )
    } catch (err) {
      setFormError(
        getErrorMessage(err, 'Registration failed. Please try again.')
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleVerify(event) {
    event.preventDefault()

    setFormError('')
    setSuccessMessage('')

    if (!/^\d{6}$/.test(otp)) {
      setFormError('Enter the complete six-digit verification code.')
      return
    }

    setBusy(true)

    try {
      await verifyEmail(form.email.trim(), otp)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setFormError(
        getErrorMessage(err, 'Verification failed. Please check your code.')
      )
    } finally {
      setBusy(false)
    }
  }

  async function handleResend() {
    setFormError('')
    setSuccessMessage('')
    setBusy(true)

    try {
     const result = await resendVerification(form.email.trim())
      setSuccessMessage(
        result?.message || 'If verification is required, a new code has been sent.'
      )
      setOtp('')
    } catch (err) {
      setFormError(
        getErrorMessage(err, 'Could not resend the code. Please try again.')
      )
    } finally {
      setBusy(false)
    }
  }

  function handleChangeEmail() {
    setStep('register')
    setOtp('')
    setFormError('')
    setSuccessMessage('')
  }

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">
        {step === 'register' ? 'Create your account' : 'Verify your email'}
      </h1>

      <p className="mt-2 text-sm leading-6 text-slate-600">
        {step === 'register' ? (
          <>
            Already registered?{' '}
            <Link to="/login" className="link">
              Log in
            </Link>
          </>
        ) : (
          <>
            We sent a six-digit verification code to{' '}
            <span className="font-medium text-slate-900">
              {form.email}
            </span>
          </>
        )}
      </p>

      {step === 'register' ? (
        <form
          onSubmit={handleRegister}
          className="mt-8 space-y-5"
          noValidate
        >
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

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={busy}
          >
            Create account
          </Button>
        </form>
      ) : (
        <form
          onSubmit={handleVerify}
          className="mt-8 space-y-5"
          noValidate
        >
          {successMessage && <Alert>{successMessage}</Alert>}
          {formError && <Alert>{formError}</Alert>}

          <Input
            label="Six-digit verification code"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(event) =>
              setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
            }
            hint="Enter the code sent to your email address."
            required
          />

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={busy}
            disabled={otp.length !== 6 || busy}
          >
            Verify email
          </Button>

          <div className="flex flex-col items-center gap-3 text-sm">
            <button
              type="button"
              onClick={handleResend}
              disabled={busy}
              className="link disabled:opacity-50"
            >
              Resend verification code
            </button>

            <button
              type="button"
              onClick={handleChangeEmail}
              disabled={busy}
              className="text-slate-500 hover:text-slate-900 disabled:opacity-50"
            >
              Change email or registration details
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
