import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, File, Folder, HardDrive, Upload, Users } from 'lucide-react'
import { CategoryBreakdown, StatCard, StorageRing } from '../components/dashboard/Widgets'
import FileIcon from '../components/files/FileIcon'
import FilePreviewModal from '../components/files/FilePreviewModal'
import UploadPanel from '../components/files/UploadPanel'
import { EmptyState, ErrorState, PageHeader } from '../components/ui/Feedback'
import { SectionLoader } from '../components/ui/Spinner'
import useAuth from '../hooks/useAuth'
import usePageTitle from '../hooks/usePageTitle'
import useToast from '../hooks/useToast'
import { downloadFile } from '../services/fileService'
import { getDashboard } from '../services/userService'
import { formatBytes, formatDate, getErrorMessage } from '../utils/format'

export default function Dashboard() {
  usePageTitle('Dashboard')
  const { user } = useAuth()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      setData(await getDashboard())
    } catch (err) {
      setError(getErrorMessage(err, 'Your dashboard could not be loaded.'))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function openFile(file) {
    if (file.preview_kind) {
      setPreview(file)
      return
    }
    try {
      await downloadFile(file)
    } catch (err) {
      toast.error(getErrorMessage(err, 'The download failed.'))
    }
  }

  const firstName = user.full_name.split(' ')[0]

  return (
    <>
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="A summary of your storage and your latest uploads."
        actions={<UploadPanel compact onUploaded={load} />}
      />

      {error ? (
        <div className="card">
          <ErrorState message={error} onRetry={load} />
        </div>
      ) : !data ? (
        <SectionLoader label="Loading your dashboard" />
      ) : (
        <div className="space-y-6">
          <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={HardDrive}
              label="Storage used"
              value={formatBytes(data.storage_used_bytes)}
              detail={`of ${formatBytes(data.storage_quota_bytes)}`}
              tone="blue"
            />
            <StatCard
              icon={Upload}
              label="Available storage"
              value={formatBytes(Math.max(0, data.storage_quota_bytes - data.storage_used_bytes))}
              detail="Free space left"
              tone="green"
            />
            <StatCard
              icon={File}
              label="Total files"
              value={data.total_files}
              detail={`${data.total_folders} ${data.total_folders === 1 ? 'folder' : 'folders'}`}
              tone="navy"
            />
            <StatCard
              icon={Users}
              label="Shared with me"
              value={data.shared_with_me}
              detail={`${data.shared_by_me} shared by me`}
              tone="sky"
            />
          </section>

          <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
            <section className="card p-6" aria-labelledby="storage-heading">
              <h2 id="storage-heading" className="mb-5 text-base font-semibold">
                Storage usage
              </h2>
              <StorageRing usedBytes={data.storage_used_bytes} quotaBytes={data.storage_quota_bytes} />
            </section>

            <section className="card p-6" aria-labelledby="types-heading">
              <h2 id="types-heading" className="mb-5 text-base font-semibold">
                Storage by file type
              </h2>
              <CategoryBreakdown categories={data.usage_by_category} />
              {data.trashed_items > 0 && (
                <p className="mt-5 rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
                  {data.trashed_items} {data.trashed_items === 1 ? 'file is' : 'files are'} in Trash
                  and still use storage.{' '}
                  <Link to="/trash" className="font-semibold underline underline-offset-4">
                    Review Trash
                  </Link>
                </p>
              )}
            </section>
          </div>

          <section className="card" aria-labelledby="recent-heading">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <h2 id="recent-heading" className="text-base font-semibold">
                Recent uploads
              </h2>
              <Link to="/files" className="link inline-flex items-center gap-1 text-sm">
                All files <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            {data.recent_files.length === 0 ? (
              <EmptyState
                icon={Folder}
                title="No files yet"
                message="Use the Upload files button above to add your first file."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.recent_files.map((file) => (
                  <li key={file.id} className="flex items-center gap-3 px-6 py-3">
                    <FileIcon category={file.category} />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openFile(file)}
                        className="block max-w-full truncate rounded text-left text-sm font-medium text-slate-900 hover:text-blue-700 hover:underline"
                      >
                        {file.name}
                      </button>
                      <p className="text-xs text-slate-600">
                        {formatBytes(file.size_bytes)} · {formatDate(file.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <FilePreviewModal open={Boolean(preview)} onClose={() => setPreview(null)} file={preview} />
    </>
  )
}
