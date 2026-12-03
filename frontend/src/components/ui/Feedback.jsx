import { Info } from 'lucide-react'
import { cn } from '../../utils/format'
import Button from './Button'

const BADGE_TONES = {
  neutral: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-50 text-blue-800',
  green: 'bg-green-50 text-green-800',
  amber: 'bg-amber-50 text-amber-800',
  red: 'bg-red-50 text-red-800',
  navy: 'bg-navy-900 text-white',
}

export function Badge({ tone = 'neutral', children, className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

// Shown when a list has nothing in it yet: says why and what to do next.
export function EmptyState({ icon: Icon, title, message, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      {Icon && (
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-50 text-navy-700">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </span>
      )}
      <h2 className="text-base font-semibold">{title}</h2>
      {message && <p className="mt-1 max-w-sm text-sm leading-6 text-slate-600">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

// Shown when loading a section failed, with a way to try again.
export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center" role="alert">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-700">
        <Info className="h-7 w-7" aria-hidden="true" />
      </span>
      <h2 className="text-base font-semibold">This could not be loaded</h2>
      <p className="mt-1 max-w-sm text-sm leading-6 text-slate-600">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

// Inline message inside forms
export function Alert({ tone = 'error', children }) {
  const tones = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-green-200 bg-green-50 text-green-800',
    info: 'border-blue-200 bg-blue-50 text-blue-900',
  }
  return (
    <div
      className={cn('rounded-lg border px-3.5 py-3 text-sm leading-6', tones[tone])}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}

export function ProgressBar({ value, tone = 'blue', label, className, track = 'bg-slate-200' }) {
  const tones = { blue: 'bg-blue-700', amber: 'bg-amber-600', red: 'bg-red-700', sky: 'bg-sky-400' }
  const safe = Math.max(0, Math.min(100, value))
  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full', track, className)}
      role="progressbar"
      aria-valuenow={safe}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-300', tones[tone])}
        style={{ width: `${safe}%` }}
      />
    </div>
  )
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
