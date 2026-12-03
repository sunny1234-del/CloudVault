import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Eye, Pencil, RefreshCw, Users, X } from 'lucide-react'
import FilePreviewModal from '../components/files/FilePreviewModal'
import ItemList from '../components/files/ItemList'
import NameModal from '../components/files/NameModal'
import { Badge, EmptyState, ErrorState, PageHeader } from '../components/ui/Feedback'
import { SectionLoader } from '../components/ui/Spinner'
import usePageTitle from '../hooks/usePageTitle'
import useToast from '../hooks/useToast'
import * as fileService from '../services/fileService'
import * as sharingService from '../services/sharingService'
import { getErrorMessage } from '../utils/format'

export default function SharedWithMe() {
  usePageTitle('Shared With Me')
  const toast = useToast()
  const replaceInputRef = useRef(null)
  const replaceTargetRef = useRef(null)
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const [renaming, setRenaming] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      setItems(await sharingService.getSharedWithMe())
    } catch (err) {
      setError(getErrorMessage(err, 'Shared files could not be loaded.'))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function run(action, successMessage) {
    try {
      await action()
      if (successMessage) toast.success(successMessage)
      await load()
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  async function handleDownload(file) {
    try {
      await fileService.downloadFile(file)
    } catch (err) {
      toast.error(getErrorMessage(err, 'The download failed.'))
    }
  }

  async function handleReplaceSelected(event) {
    const selected = event.target.files?.[0]
    const target = replaceTargetRef.current
    event.target.value = ''
    if (!selected || !target) return
    await run(
      () => fileService.replaceFileContent(target.id, selected),
      `The content of "${target.name}" was replaced.`,
    )
  }

  // The menu only offers what the permission allows. The API enforces the
  // same rule again, so hiding a button here is never the only protection.
  const rows = (items || []).map(({ share_id: shareId, permission, shared_at: sharedAt, file, owner }) => {
    const canEdit = permission === 'editor'
    return {
      key: shareId,
      kind: 'file',
      name: file.name,
      category: file.category,
      sizeBytes: file.size_bytes,
      date: sharedAt,
      secondary: `From ${owner.full_name} (${owner.email})`,
      extra: <Badge tone={canEdit ? 'blue' : 'neutral'}>{canEdit ? 'Editor' : 'Viewer'}</Badge>,
      onOpen: file.preview_kind ? () => setPreview(file) : () => handleDownload(file),
      actions: [
        { label: 'Preview', icon: Eye, hidden: !file.preview_kind, onClick: () => setPreview(file) },
        { label: 'Download', icon: Download, onClick: () => handleDownload(file) },
        { label: 'Rename', icon: Pencil, hidden: !canEdit, onClick: () => setRenaming(file) },
        {
          label: 'Replace content',
          icon: RefreshCw,
          hidden: !canEdit,
          onClick: () => {
            replaceTargetRef.current = file
            replaceInputRef.current?.click()
          },
        },
        {
          label: 'Remove from my list',
          icon: X,
          danger: true,
          onClick: () =>
            run(() => sharingService.revokeShare(shareId), `"${file.name}" removed from your list.`),
        },
      ],
    }
  })

  return (
    <>
      <PageHeader
        title="Shared With Me"
        description="Files other people have shared with you. Your permission decides what you can do."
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
            icon={Users}
            title="Nothing has been shared with you yet"
            message="When someone shares a file with your email address, it appears here."
          />
        </div>
      ) : (
        <ItemList rows={rows} dateLabel="Shared" extraLabel="Permission" />
      )}

      <input
        ref={replaceInputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleReplaceSelected}
      />

      <NameModal
        open={Boolean(renaming)}
        onClose={() => setRenaming(null)}
        title="Rename file"
        label="New name"
        initialValue={renaming?.name || ''}
        submitLabel="Rename"
        onSubmit={async (name) => {
          await fileService.renameFile(renaming.id, name)
          toast.success('Renamed.')
          await load()
        }}
      />

      <FilePreviewModal open={Boolean(preview)} onClose={() => setPreview(null)} file={preview} />
    </>
  )
}
