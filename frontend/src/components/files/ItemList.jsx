import { cn, formatBytes, formatDate } from '../../utils/format'
import ActionMenu from '../ui/ActionMenu'
import FileIcon from './FileIcon'

/*
  The shared list used on My Files, Shared pages and Trash.

  rows: [{
    key, kind: 'file' | 'folder', name, category,
    sizeBytes, date, secondary (small text under the name),
    extra (node shown in the middle column), onOpen, actions: [...]
  }]

  Desktop shows columns. On small screens size and date move under the name,
  so nothing needs horizontal scrolling.
*/
export default function ItemList({ rows, dateLabel = 'Added', extraLabel }) {
  return (
    <div className="card">
      <div
        className={cn(
          'hidden border-b border-slate-200 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-600 md:grid md:items-center md:gap-4',
          extraLabel
            ? 'md:grid-cols-[minmax(0,1fr)_180px_96px_120px_40px]'
            : 'md:grid-cols-[minmax(0,1fr)_96px_120px_40px]',
        )}
        aria-hidden="true"
      >
        <span>Name</span>
        {extraLabel && <span>{extraLabel}</span>}
        <span>Size</span>
        <span>{dateLabel}</span>
        <span />
      </div>

      <ul className="divide-y divide-slate-100">
        {rows.map((row) => (
          <li
            key={row.key}
            className={cn(
              'grid grid-cols-[minmax(0,1fr)_40px] items-center gap-3 px-4 py-2.5 md:gap-4',
              extraLabel
                ? 'md:grid-cols-[minmax(0,1fr)_180px_96px_120px_40px]'
                : 'md:grid-cols-[minmax(0,1fr)_96px_120px_40px]',
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <FileIcon category={row.category} folder={row.kind === 'folder'} />
              <div className="min-w-0">
                {row.onOpen ? (
                  <button
                    type="button"
                    onClick={row.onOpen}
                    className="block max-w-full truncate rounded text-left text-sm font-medium text-slate-900 hover:text-blue-700 hover:underline"
                  >
                    {row.name}
                  </button>
                ) : (
                  <p className="truncate text-sm font-medium text-slate-900">{row.name}</p>
                )}
                <p className="truncate text-xs text-slate-600">
                  {row.secondary}
                  <span className="md:hidden">
                    {row.secondary ? ' · ' : ''}
                    {row.kind === 'folder' ? 'Folder' : formatBytes(row.sizeBytes)}
                    {row.date ? ` · ${formatDate(row.date)}` : ''}
                  </span>
                </p>
                {row.extra && <div className="mt-1 md:hidden">{row.extra}</div>}
              </div>
            </div>

            {extraLabel && <div className="hidden min-w-0 md:block">{row.extra}</div>}
            <span className="hidden text-sm text-slate-600 md:block">
              {row.kind === 'folder' ? 'Folder' : formatBytes(row.sizeBytes)}
            </span>
            <span className="hidden text-sm text-slate-600 md:block">{formatDate(row.date)}</span>
            <div className="flex justify-end">
              <ActionMenu items={row.actions || []} label={`Actions for ${row.name}`} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
