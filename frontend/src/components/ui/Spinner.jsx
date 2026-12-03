import { cn } from '../../utils/format'

export default function Spinner({ className }) {
  return (
    <span
      className={cn(
        'inline-block h-5 w-5 animate-spin rounded-full border-2 border-current border-r-transparent',
        className,
      )}
      aria-hidden="true"
    />
  )
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center text-blue-700" role="status">
      <Spinner className="h-8 w-8" />
      <span className="sr-only">Loading</span>
    </div>
  )
}

// Loading state for a section of a page
export function SectionLoader({ label = 'Loading' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-slate-600" role="status">
      <Spinner className="text-blue-700" />
      <span className="text-sm">{label}</span>
    </div>
  )
}
