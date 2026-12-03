import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Eye, Share2, UserX } from 'lucide-react'
import FilePreviewModal from '../components/files/FilePreviewModal'
import ItemList from '../components/files/ItemList'
import ShareModal from '../components/files/ShareModal'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { Badge, EmptyState, ErrorState, PageHeader } from '../components/ui/Feedback'
import { SectionLoader } from '../components/ui/Spinner'
import usePageTitle from '../hooks/usePageTitle'
import useToast from '../hooks/useToast'
import * as fileService from '../services/fileService'
import * as sharingService from '../services/sharingService'
import { getErrorMessage } from '../utils/format'

export default function SharedByMe() {
  usePageTitle('Shared By Me')
  const toast = useToast()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [sharing, setSharing] = useState(null)
  const [preview, setPreview] = useState(null)
  const [stopping, setStopping] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      setItems(await sharingService.getSharedByMe())
    } catch (err) {
      setError(getErrorMessage(err, 'Shared files could not be loaded.'))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleDownload(file) {
    try {
      await fileService.downloadFile(file)
    } catch (err) {
      toast.error(getErrorMessage(err, 'The download failed.'))
    }
  }

  async function stopSharing({ file, shares }) {
    try {
      await Promise.all(shares.map((share) => sharingService.revokeShare(share.id)))
      toast.success(`"${file.name}" is no longer shared.`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
    await load()
  }

  const rows = (items || []).map((item) => {
    const { file, shares } = item
    return {
      key: file.id,
      kind: 'file',
      name: file.name,
      category: file.category,
      sizeBytes: file.size_bytes,
      date: shares[shares.length - 1].created_at,
      secondary: shares.map((share) => share.user.email).join(', '),
      extra: (
        <div className="flex flex-wrap gap-1.5">
          {shares.slice(0, 2).map((share) => (
            <Badge key={share.id} tone={share.permission === 'editor' ? 'blue' : 'neutral'}>
              <span className="max-w-[92px] truncate">{share.user.full_name.split(' ')[0]}</span>
              <span className="ml-1 opacity-80">· {share.permission === 'editor' ? 'Editor' : 'Viewer'}</span>
            </Badge>
          ))}
          {shares.length > 2 && <Badge>+{shares.length - 2} more</Badge>}
        </div>
      ),
      onOpen: () => setSharing(file),
      actions: [
        { label: 'Manage access', icon: Share2, onClick: () => setSharing(file) },
        { label: 'Preview', icon: Eye, hidden: !file.preview_kind, onClick: () => setPreview(file) },
        { label: 'Download', icon: Download, onClick: () => handleDownload(file) },
        { label: 'Stop sharing', icon: UserX, danger: true, onClick: () => setStopping(item) },
      ],
    }
  })

  return (
    <>
      <PageHeader
        title="Shared By Me"
        description="Your files that other people can open. Change a permission or remove access at any time."
      />

      {error ? (
        <div className="card">
          <ErrorState message={error} onRetry={load} />
        </div>
      ) : items === null ? (
        <SectionLoader label="Loading shared files" />
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Share2}
            title="You have not shared any files"
            message="Open My Files, choose Share on a file and enter the email of a registered user."
            action={
              <Button as={Link} to="/files">
                Go to My Files
              </Button>
            }
          />
        </div>
      ) : (
        <ItemList rows={rows} dateLabel="Last shared" extraLabel="Shared with" />
      )}

      <ShareModal
        open={Boolean(sharing)}
        onClose={() => setSharing(null)}
        file={sharing}
        onChanged={load}
      />

      <FilePreviewModal open={Boolean(preview)} onClose={() => setPreview(null)} file={preview} />

      <ConfirmDialog
        open={Boolean(stopping)}
        onClose={() => setStopping(null)}
        onConfirm={() => stopSharing(stopping)}
        title="Stop sharing this file?"
        message={
          stopping
            ? `${stopping.shares.length} ${stopping.shares.length === 1 ? 'person loses' : 'people lose'} access to "${stopping.file.name}" immediately.`
            : ''
        }
        confirmLabel="Stop sharing"
        danger
      />
    </>
  )
}
