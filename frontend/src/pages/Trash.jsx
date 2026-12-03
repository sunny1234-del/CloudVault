import { useCallback, useEffect, useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import ItemList from '../components/files/ItemList'
import Button from '../components/ui/Button'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import { Alert, EmptyState, ErrorState, PageHeader } from '../components/ui/Feedback'
import { SectionLoader } from '../components/ui/Spinner'
import useAuth from '../hooks/useAuth'
import usePageTitle from '../hooks/usePageTitle'
import useToast from '../hooks/useToast'
import * as fileService from '../services/fileService'
import * as folderService from '../services/folderService'
import { getErrorMessage } from '../utils/format'

export default function Trash() {
  usePageTitle('Trash')
  const toast = useToast()
  const { refreshUser } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  // confirm: { kind: 'file' | 'folder' | 'all', item? }
  const [confirm, setConfirm] = useState(null)

  const load = useCallback(async () => {
    setError('')
    try {
      setData(await fileService.getTrash())
    } catch (err) {
      setError(getErrorMessage(err, 'Trash could not be loaded.'))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function run(action, successMessage) {
    try {
      await action()
      toast.success(successMessage)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
    await load()
    refreshUser()
  }

  function confirmAction() {
    if (confirm.kind === 'all') {
      return run(() => fileService.emptyTrash(), 'Trash emptied.')
    }
    if (confirm.kind === 'folder') {
      return run(
        () => folderService.deleteFolderPermanently(confirm.item.id),
        `"${confirm.item.name}" was permanently deleted.`,
      )
    }
    return run(
      () => fileService.deleteFilePermanently(confirm.item.id),
      `"${confirm.item.name}" was permanently deleted.`,
    )
  }

  const rows = [
    ...(data?.folders || []).map((folder) => ({
      key: `folder-${folder.id}`,
      kind: 'folder',
      name: folder.name,
      date: folder.deleted_at,
      secondary: 'Folder and everything inside it',
      actions: [
        {
          label: 'Restore',
          icon: RotateCcw,
          onClick: () =>
            run(() => folderService.restoreFolder(folder.id), `"${folder.name}" was restored.`),
        },
        {
          label: 'Delete forever',
          icon: Trash2,
          danger: true,
          onClick: () => setConfirm({ kind: 'folder', item: folder }),
        },
      ],
    })),
    ...(data?.files || []).map((file) => ({
      key: `file-${file.id}`,
      kind: 'file',
      name: file.name,
      category: file.category,
      sizeBytes: file.size_bytes,
      date: file.deleted_at,
      actions: [
        {
          label: 'Restore',
          icon: RotateCcw,
          onClick: () => run(() => fileService.restoreFile(file.id), `"${file.name}" was restored.`),
        },
        {
          label: 'Delete forever',
          icon: Trash2,
          danger: true,
          onClick: () => setConfirm({ kind: 'file', item: file }),
        },
      ],
    })),
  ]

  return (
    <>
      <PageHeader
        title="Trash"
        description="Restore items you deleted by mistake, or delete them forever to free storage."
        actions={
          rows.length > 0 && (
            <Button variant="danger" icon={Trash2} onClick={() => setConfirm({ kind: 'all' })}>
              Empty Trash
            </Button>
          )
        }
      />

      {error ? (
        <div className="card">
          <ErrorState message={error} onRetry={load} />
        </div>
      ) : data === null ? (
        <SectionLoader label="Loading Trash" />
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Trash2}
            title="Trash is empty"
            message="Deleted files and folders appear here before they are removed for good."
          />
        </div>
      ) : (
        <div className="space-y-4">
          <Alert tone="info">
            Items in Trash still count toward your storage. They are deleted automatically after{' '}
            {data.retention_days} days.
          </Alert>
          <ItemList rows={rows} dateLabel="Deleted" />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={confirmAction}
        title={confirm?.kind === 'all' ? 'Empty Trash?' : 'Delete forever?'}
        message={
          confirm?.kind === 'all'
            ? 'Every item in Trash will be permanently deleted. This cannot be undone.'
            : `"${confirm?.item?.name || ''}" will be permanently deleted. This cannot be undone.`
        }
        confirmLabel={confirm?.kind === 'all' ? 'Empty Trash' : 'Delete forever'}
        danger
      />
    </>
  )
}
