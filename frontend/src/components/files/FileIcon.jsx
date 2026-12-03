import { Archive, File, FileText, Film, Folder, Image, Music } from 'lucide-react'
import { cn } from '../../utils/format'

// One icon and colour per file category (the category comes from the API).
export const CATEGORY_META = {
  image: { label: 'Images', icon: Image, tile: 'bg-sky-50 text-sky-700', bar: '#0284c7' },
  document: { label: 'Documents', icon: FileText, tile: 'bg-blue-50 text-blue-700', bar: '#1d4ed8' },
  video: { label: 'Videos', icon: Film, tile: 'bg-violet-50 text-violet-700', bar: '#6d28d9' },
  audio: { label: 'Audio', icon: Music, tile: 'bg-teal-50 text-teal-700', bar: '#0f766e' },
  archive: { label: 'Archives', icon: Archive, tile: 'bg-amber-50 text-amber-700', bar: '#b45309' },
  other: { label: 'Other', icon: File, tile: 'bg-slate-100 text-slate-600', bar: '#64748b' },
}

export const CATEGORY_OPTIONS = Object.entries(CATEGORY_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}))

export default function FileIcon({ category = 'other', folder = false, className }) {
  const meta = CATEGORY_META[category] || CATEGORY_META.other
  const Icon = folder ? Folder : meta.icon
  return (
    <span
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
        folder ? 'bg-navy-50 text-navy-700' : meta.tile,
        className,
      )}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
  )
}
