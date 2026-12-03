import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ChevronRight,
  Download,
  Eye,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Pencil,
  RefreshCw,
  Search,
  Share2,
  Trash2,
} from 'lucide-react'
import { CATEGORY_OPTIONS } from '../components/files/FileIcon'
import FilePreviewModal from '../components/files/FilePreviewModal'
import ItemList from '../components/files/ItemList'
import MoveModal from '../components/files/MoveModal'
import NameModal from '../components/files/NameModal'
import ShareModal from '../components/files/ShareModal'
import UploadPanel from '../components/files/UploadPanel'
import Button from '../components/ui/Button'
import { EmptyState, ErrorState, PageHeader } from '../components/ui/Feedback'
import { SectionLoader } from '../components/ui/Spinner'
import useAuth from '../hooks/useAuth'
import useDebounce from '../hooks/useDebounce'
import usePageTitle from '../hooks/usePageTitle'
import useToast from '../hooks/useToast'
import * as fileService from '../services/fileService'
import * as folderService from '../services/folderService'
import { getErrorMessage } from '../utils/format'

const SORT_OPTIONS = [
  { value: 'name:asc', label: 'Name (A to Z)' },
  { value: 'name:desc', label: 'Name (Z to A)' },
  { value: 'date:desc', label: 'Newest first' },
  { value: 'date:asc', label: 'Oldest first' },
  { value: 'size:desc', label: 'Largest first' },
  { value: 'size:asc', label: 'Smallest first' },
]

export default function MyFiles() {
  const { folderId = null } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { refreshUser } = useAuth()
  const replaceInputRef = useRef(null)
  const replaceTargetRef = useRef(null)

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState('')
  const [sort, setSort] = useState('name:asc')
  // dialog: { type: 'newFolder' | 'rename' | 'move' | 'share' | 'preview', item }
  const [dialog, setDialog] = useState(null)

  const debouncedSearch = useDebounce(search.trim())
  usePageTitle(data?.folder ? data.folder.name : 'My Files')

  const load = useCallback(async () => {
    const [sortBy, order] = sort.split(':')
    setError('')
    try {
      const result = await folderService.getContents({
        folder_id: folderId,
        search: debouncedSearch,
        type,
        sort_by: sortBy,
        order,
      })
      setData(result)
    } catch (err) {
      setError(getErrorMessage(err, 'Your files could not be loaded.'))
    } finally {
      setLoading(false)
    }
  }, [folderId, debouncedSearch, type, sort])

  useEffect(() => {
    setLoading(true)
    load()
  }, [load])

  // Leaving a folder clears the search so the new folder shows its own content.
  useEffect(() => {
    setSearch('')
    setType('')
  }, [folderId])

  const closeDialog = () => setDialog(null)
  const openFolder = (id) => navigate(id ? `/files/folder/${id}` : '/files')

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

  function startReplace(file) {
    replaceTargetRef.current = file
    replaceInputRef.current?.click()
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
    refreshUser()
  }

  const searching = Boolean(data?.searching)
  const folderRows = (data?.folders || []).map((folder) => ({
    key: `folder-${folder.id}`,
    kind: 'folder',
    name: folder.name,
    date: folder.created_at,
    onOpen: () => openFolder(folder.id),
    actions: [
      { label: 'Open', icon: FolderOpen, onClick: () => openFolder(folder.id) },
      { label: 'Rename', icon: Pencil, onClick: () => setDialog({ type: 'rename', item: { kind: 'folder', ...folder } }) },
      {
        label: 'Move',
        icon: FolderInput,
        onClick: () =>
          setDialog({
            type: 'move',
            item: { kind: 'folder', id: folder.id, name: folder.name, parentId: folder.parent_id },
          }),
      },
      {
        label: 'Move to Trash',
        icon: Trash2,
        danger: true,
        onClick: () =>
          run(() => folderService.trashFolder(folder.id), `"${folder.name}" moved to Trash.`),
      },
    ],
  }))

  const fileRows = (data?.files || []).map((file) => ({
    key: `file-${file.id}`,
    kind: 'file',
    name: file.name,
    category: file.category,
    sizeBytes: file.size_bytes,
    date: file.created_at,
    onOpen: file.preview_kind
      ? () => setDialog({ type: 'preview', item: file })
      : () => handleDownload(file),
    actions: [
      {
        label: 'Preview',
        icon: Eye,
        hidden: !file.preview_kind,
        onClick: () => setDialog({ type: 'preview', item: file }),
      },
      { label: 'Download', icon: Download, onClick: () => handleDownload(file) },
      { label: 'Share', icon: Share2, onClick: () => setDialog({ type: 'share', item: file }) },
      { label: 'Rename', icon: Pencil, onClick: () => setDialog({ type: 'rename', item: { kind: 'file', ...file } }) },
      {
        label: 'Move',
        icon: FolderInput,
        onClick: () =>
          setDialog({
            type: 'move',
            item: { kind: 'file', id: file.id, name: file.name, parentId: file.folder_id },
          }),
      },
      { label: 'Replace content', icon: RefreshCw, onClick: () => startReplace(file) },
      {
        label: 'Move to Trash',
        icon: Trash2,
        danger: true,
        onClick: () => run(() => fileService.trashFile(file.id), `"${file.name}" moved to Trash.`),
      },
    ],
  }))
  const rows = [...folderRows, ...fileRows]

  const renameItem = dialog?.type === 'rename' ? dialog.item : null
  const moveItem = dialog?.type === 'move' ? dialog.item : null

  return (
    <>
      <PageHeader
        title={data?.folder ? data.folder.name : 'My Files'}
        description="Upload, organise, preview and share your files."
        actions={
          <Button variant="secondary" icon={FolderPlus} onClick={() => setDialog({ type: 'newFolder' })}>
            New folder
          </Button>
        }
      />

      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex flex-wrap items-center gap-1 text-sm">
          <li>
            <Link
              to="/files"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-slate-700 hover:bg-slate-200/60 hover:text-navy-900"
              aria-current={folderId ? undefined : 'page'}
            >
              <HardDrive className="h-4 w-4" aria-hidden="true" />
              My Files
            </Link>
          </li>
          {(data?.breadcrumbs || []).map((crumb, index, list) => (
            <li key={crumb.id} className="flex items-center gap-1">
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <Link
                to={`/files/folder/${crumb.id}`}
                className="max-w-[180px] truncate rounded-md px-2 py-1 font-medium text-slate-700 hover:bg-slate-200/60 hover:text-navy-900"
                aria-current={index === list.length - 1 ? 'page' : undefined}
              >
                {crumb.name}
              </Link>
            </li>
          ))}
        </ol>
      </nav>

      <UploadPanel folderId={folderId} onUploaded={load} />

      <div className="mb-4 mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search all your files"
            aria-label="Search all your files"
            className="input h-11 pl-9"
          />
        </div>
        <select
          value={type}
          onChange={(event) => setType(event.target.value)}
          aria-label="Filter by file type"
          className="input h-11 py-0 sm:w-44"
        >
          <option value="">All file types</option>
          {CATEGORY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value)}
          aria-label="Sort files"
          className="input h-11 py-0 sm:w-44"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {searching && !loading && !error && (
        <p className="mb-3 text-sm text-slate-600" role="status">
          {rows.length === 1 ? '1 result' : `${rows.length} results`} across all your folders.
        </p>
      )}

      {loading ? (
        <SectionLoader label="Loading your files" />
      ) : error ? (
        <div className="card">
          <ErrorState message={error} onRetry={load} />
        </div>
      ) : rows.length === 0 ? (
        <div className="card">
          {searching ? (
            <EmptyState
              icon={Search}
              title="No files match"
              message="Try a different word, or clear the search and the type filter."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('')
                    setType('')
                  }}
                >
                  Clear search
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Folder}
              title="This folder is empty"
              message="Drag files into the box above, or create a folder to start organising."
            />
          )}
        </div>
      ) : (
        <ItemList rows={rows} />
      )}

      {/* Hidden picker used by "Replace content" */}
      <input
        ref={replaceInputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleReplaceSelected}
      />

      <NameModal
        open={dialog?.type === 'newFolder'}
        onClose={closeDialog}
        title="New folder"
        label="Folder name"
        submitLabel="Create folder"
        onSubmit={async (name) => {
          await folderService.createFolder(name, folderId)
          toast.success(`Folder "${name}" created.`)
          await load()
        }}
      />

      <NameModal
        open={Boolean(renameItem)}
        onClose={closeDialog}
        title={renameItem?.kind === 'folder' ? 'Rename folder' : 'Rename file'}
        label="New name"
        initialValue={renameItem?.name || ''}
        submitLabel="Rename"
        onSubmit={async (name) => {
          if (renameItem.kind === 'folder') await folderService.renameFolder(renameItem.id, name)
          else await fileService.renameFile(renameItem.id, name)
          toast.success('Renamed.')
          await load()
        }}
      />

      <MoveModal
        open={Boolean(moveItem)}
        onClose={closeDialog}
        item={moveItem}
        onMove={async (destinationId) => {
          if (moveItem.kind === 'folder') await folderService.moveFolder(moveItem.id, destinationId)
          else await fileService.moveFile(moveItem.id, destinationId)
          toast.success(`"${moveItem.name}" moved.`)
          await load()
        }}
      />

      <ShareModal
        open={dialog?.type === 'share'}
        onClose={closeDialog}
        file={dialog?.type === 'share' ? dialog.item : null}
      />

      <FilePreviewModal
        open={dialog?.type === 'preview'}
        onClose={closeDialog}
        file={dialog?.type === 'preview' ? dialog.item : null}
      />
    </>
  )
}
