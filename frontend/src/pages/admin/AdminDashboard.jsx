import { useCallback, useEffect, useState } from 'react'
import { Activity, File, HardDrive, Share2, UserCheck, Users } from 'lucide-react'
import { CategoryBreakdown, StatCard } from '../../components/dashboard/Widgets'
import Button from '../../components/ui/Button'
import { Badge, EmptyState, ErrorState, PageHeader, ProgressBar } from '../../components/ui/Feedback'
import { SectionLoader } from '../../components/ui/Spinner'
import usePageTitle from '../../hooks/usePageTitle'
import * as adminService from '../../services/adminService'
import { formatBytes, formatDateTime, getErrorMessage, percent } from '../../utils/format'

const ACTION_FILTERS = [
  { value: '', label: 'All activity' },
  { value: 'user.', label: 'Accounts and logins' },
  { value: 'file.', label: 'Files' },
  { value: 'folder.', label: 'Folders' },
  { value: 'share.', label: 'Sharing' },
  { value: 'admin.', label: 'Admin changes' },
]

const ACTION_LABELS = {
  'user.register': 'Registered',
  'user.login': 'Logged in',
  'user.login_failed': 'Failed login',
  'user.logout': 'Logged out',
  'user.password_changed': 'Changed password',
  'user.password_reset': 'Reset password',
  'user.password_reset_requested': 'Requested password reset',
  'user.profile_updated': 'Updated profile',
  'user.refresh_token_reuse': 'Session token reuse detected',
  'file.upload': 'Uploaded file',
  'file.download': 'Downloaded file',
  'file.rename': 'Renamed file',
  'file.move': 'Moved file',
  'file.replace': 'Replaced file content',
  'file.trash': 'Moved file to Trash',
  'file.restore': 'Restored file',
  'file.delete': 'Deleted file forever',
  'folder.create': 'Created folder',
  'folder.rename': 'Renamed folder',
  'folder.move': 'Moved folder',
  'folder.trash': 'Moved folder to Trash',
  'folder.restore': 'Restored folder',
  'folder.delete': 'Deleted folder forever',
  'share.create': 'Shared file',
  'share.update': 'Changed share permission',
  'share.revoke': 'Removed share',
  'trash.empty': 'Emptied Trash',
  'admin.user_update': 'Admin changed a user',
  'admin.settings_update': 'Admin changed settings',
}

function toneFor(action) {
  if (action.includes('failed') || action.includes('reuse')) return 'red'
  if (action.startsWith('admin.')) return 'navy'
  if (action.includes('delete') || action.includes('trash')) return 'amber'
  return 'neutral'
}

function describe(entry) {
  const details = entry.details || {}
  return details.name || details.email || details.shared_with || ''
}

function ActivityFeed() {
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const pageSize = 12

  const load = useCallback(async () => {
    setError('')
    try {
      setData(await adminService.getActivity({ action, page, page_size: pageSize }))
    } catch (err) {
      setError(getErrorMessage(err, 'Activity could not be loaded.'))
    }
  }, [action, page])

  useEffect(() => {
    load()
  }, [load])

  const totalPages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1

  return (
    <section className="card" aria-labelledby="activity-heading">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="activity-heading" className="text-base font-semibold">
          Platform activity
        </h2>
        <select
          value={action}
          onChange={(event) => {
            setAction(event.target.value)
            setPage(1)
          }}
          aria-label="Filter activity"
          className="input h-10 py-0 sm:w-56"
        >
          {ACTION_FILTERS.map((filter) => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data ? (
        <SectionLoader label="Loading activity" />
      ) : data.items.length === 0 ? (
        <EmptyState icon={Activity} title="No activity yet" message="Actions appear here as people use CloudVault." />
      ) : (
        <>
          <ul className="divide-y divide-slate-100">
            {data.items.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-1 px-6 py-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-900">
                    <Badge tone={toneFor(entry.action)} className="mr-2">
                      {ACTION_LABELS[entry.action] || entry.action}
                    </Badge>
                    <span className="break-words">{describe(entry)}</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-600">
                    {entry.user_email || 'Unknown or deleted user'}
                    {entry.ip_address ? ` · ${entry.ip_address}` : ''}
                  </p>
                </div>
                <time dateTime={entry.created_at} className="shrink-0 text-xs text-slate-600">
                  {formatDateTime(entry.created_at)}
                </time>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-6 py-3">
            <p className="text-sm text-slate-600">
              Page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

export default function AdminDashboard() {
  usePageTitle('Admin Dashboard')
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      setStats(await adminService.getStats())
    } catch (err) {
      setError(getErrorMessage(err, 'Platform statistics could not be loaded.'))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const allocated = stats ? percent(stats.total_storage_used_bytes, stats.total_quota_bytes) : 0

  return (
    <>
      <PageHeader
        title="Admin Dashboard"
        description="Platform-wide users, files, storage and recent activity."
      />

      <div className="space-y-6">
        {error ? (
          <div className="card">
            <ErrorState message={error} onRetry={load} />
          </div>
        ) : !stats ? (
          <SectionLoader label="Loading statistics" />
        ) : (
          <>
            <section aria-label="Platform summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                icon={Users}
                label="Registered users"
                value={stats.total_users}
                detail={`${stats.new_users_7d} new in the last 7 days`}
                tone="navy"
              />
              <StatCard
                icon={UserCheck}
                label="Active accounts"
                value={stats.active_users}
                detail={`${stats.total_users - stats.active_users} deactivated · ${stats.admin_users} admin`}
                tone="green"
              />
              <StatCard
                icon={File}
                label="Files stored"
                value={stats.total_files}
                detail={`${stats.uploads_7d} uploaded in the last 7 days`}
                tone="blue"
              />
              <StatCard
                icon={Share2}
                label="Active shares"
                value={stats.total_shares}
                detail="Files shared between users"
                tone="sky"
              />
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="card p-6" aria-labelledby="consumption-heading">
                <h2 id="consumption-heading" className="flex items-center gap-2 text-base font-semibold">
                  <HardDrive className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  Total storage consumption
                </h2>
                <p className="mt-4 text-3xl font-bold tracking-tight text-navy-900">
                  {formatBytes(stats.total_storage_used_bytes)}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {allocated}% of the {formatBytes(stats.total_quota_bytes)} allocated to all users
                </p>
                <ProgressBar className="mt-4" value={allocated} label="Share of allocated storage in use" />
              </section>

              <section className="card p-6" aria-labelledby="platform-types-heading">
                <h2 id="platform-types-heading" className="mb-5 text-base font-semibold">
                  Storage by file type
                </h2>
                <CategoryBreakdown categories={stats.usage_by_category} />
              </section>
            </div>
          </>
        )}

        <ActivityFeed />
      </div>
    </>
  )
}
