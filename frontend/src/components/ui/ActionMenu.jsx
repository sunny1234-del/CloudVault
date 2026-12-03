import { useEffect, useRef, useState } from 'react'
import { EllipsisVertical } from 'lucide-react'
import { cn } from '../../utils/format'

/*
  A small "more actions" dropdown.
  items: [{ label, icon, onClick, danger?, hidden? }]
*/
export default function ActionMenu({ items, label = 'More actions' }) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const visibleItems = items.filter((item) => !item.hidden)

  useEffect(() => {
    if (!open) return undefined
    function handlePointer(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false)
    }
    function handleKey(event) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  if (visibleItems.length === 0) return null

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
      >
        <EllipsisVertical className="h-5 w-5" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-raised"
        >
          {visibleItems.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                item.onClick()
              }}
              className={cn(
                'flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-slate-50',
                item.danger ? 'text-red-700' : 'text-slate-800',
              )}
            >
              {item.icon && <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
