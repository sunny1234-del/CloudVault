import { cn, formatBytes, percent } from '../../utils/format'
import { CATEGORY_META } from '../files/FileIcon'

export function StatCard({ icon: Icon, label, value, detail, tone = 'navy' }) {
  const tones = {
    navy: 'bg-navy-50 text-navy-700',
    blue: 'bg-blue-50 text-blue-700',
    sky: 'bg-sky-50 text-sky-700',
    green: 'bg-green-50 text-green-700',
    amber: 'bg-amber-50 text-amber-700',
  }
  return (
    <div className="card flex items-start gap-4 p-5">
      <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', tones[tone])}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-slate-600">{label}</p>
        <p className="mt-0.5 truncate text-2xl font-bold tracking-tight text-navy-900">{value}</p>
        {detail && <p className="mt-0.5 truncate text-xs text-slate-600">{detail}</p>}
      </div>
    </div>
  )
}

// Donut chart drawn with SVG. The same numbers are also given as text below
// the ring, so the information never depends on the graphic alone.
export function StorageRing({ usedBytes, quotaBytes }) {
  const used = percent(usedBytes, quotaBytes)
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const colour = used >= 90 ? '#b91c1c' : used >= 75 ? '#b45309' : '#1d4ed8'

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-40 w-40">
        <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" role="img" aria-label={`${used}% of storage used`}>
          <circle cx="64" cy="64" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="12" />
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke={colour}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - used / 100)}
            className="transition-[stroke-dashoffset] duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold tracking-tight text-navy-900">{used}%</span>
          <span className="text-xs text-slate-600">used</span>
        </div>
      </div>
      <p className="mt-4 text-sm text-slate-700">
        <span className="font-semibold text-navy-900">{formatBytes(usedBytes)}</span> of{' '}
        {formatBytes(quotaBytes)}
      </p>
      <p className="text-sm text-slate-600">
        {formatBytes(Math.max(0, quotaBytes - usedBytes))} available
      </p>
    </div>
  )
}

// One stacked bar plus a legend with the exact figures per file type.
export function CategoryBreakdown({ categories }) {
  const total = categories.reduce((sum, category) => sum + category.bytes, 0)
  const visible = categories.filter((category) => category.count > 0)

  if (visible.length === 0) {
    return <p className="text-sm text-slate-600">Upload a file to see what uses your storage.</p>
  }

  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200" aria-hidden="true">
        {visible.map((category) => (
          <div
            key={category.category}
            style={{
              width: `${total > 0 ? (category.bytes / total) * 100 : 0}%`,
              backgroundColor: CATEGORY_META[category.category].bar,
            }}
          />
        ))}
      </div>
      <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {visible.map((category) => (
          <li key={category.category} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: CATEGORY_META[category.category].bar }}
                aria-hidden="true"
              />
              <span className="truncate text-slate-800">{CATEGORY_META[category.category].label}</span>
              <span className="text-slate-500">({category.count})</span>
            </span>
            <span className="shrink-0 font-medium text-slate-900">{formatBytes(category.bytes)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
