import { Cloud } from 'lucide-react'
import { cn } from '../../utils/format'

// tone "light" is for dark backgrounds, "dark" for light backgrounds.
export default function Logo({ tone = 'dark', className }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-xl',
          tone === 'light' ? 'bg-white/10 text-sky-400' : 'bg-navy-900 text-sky-400',
        )}
      >
        <Cloud className="h-5 w-5" aria-hidden="true" />
      </span>
      <span
        className={cn(
          'text-lg font-bold tracking-tight',
          tone === 'light' ? 'text-white' : 'text-navy-900',
        )}
      >
        CloudVault
      </span>
    </span>
  )
}
