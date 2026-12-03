import { useEffect, useMemo, useState } from 'react'
import { Folder, HardDrive } from 'lucide-react'
import * as folderService from '../../services/folderService'
import { cn, getErrorMessage } from '../../utils/format'
import Button from '../ui/Button'
import { Alert } from '../ui/Feedback'
import Modal from '../ui/Modal'
import { SectionLoader } from '../ui/Spinner'

function Row({ id, name, depth, icon: Icon, selected, onSelect }) {
  const active = selected === id
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(id)}
        aria-pressed={active}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-lg py-2.5 pr-3 text-left text-sm',
          active ? 'bg-blue-50 font-semibold text-blue-800' : 'text-slate-800 hover:bg-slate-50',
        )}
        style={{ paddingLeft: `${12 + depth * 20}px` }}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{name}</span>
      </button>
    </li>
  )
}

/*
  Pick a destination folder.
  item: { kind: 'file' | 'folder', id, name, parentId }
  onMove(destinationId | null) may be async. null means the root ("My Files").
*/
export default function MoveModal({ open, onClose, item, onMove }) {
  const [folders, setFolders] = useState([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setSelected(item?.parentId ?? null)
    setLoading(true)
    folderService
      .getFolderTree()
      .then(setFolders)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [open, item])

  // Turn the flat list into indented rows. A folder cannot be moved into
  // itself or into one of its own sub-folders, so that branch is left out.
  const rows = useMemo(() => {
    const byParent = new Map()
    for (const folder of folders) {
      const key = folder.parent_id || 'root'
      if (!byParent.has(key)) byParent.set(key, [])
      byParent.get(key).push(folder)
    }
    const result = []
    function walk(parentKey, depth) {
      for (const folder of byParent.get(parentKey) || []) {
        if (item?.kind === 'folder' && folder.id === item.id) continue
        result.push({ ...folder, depth })
        walk(folder.id, depth + 1)
      }
    }
    walk('root', 1)
    return result
  }, [folders, item])

  async function handleMove() {
    setBusy(true)
    setError('')
    try {
      await onMove(selected)
      onClose()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const unchanged = selected === (item?.parentId ?? null)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Move "${item?.name || ''}"`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={handleMove} loading={busy} disabled={loading || unchanged}>
            Move here
          </Button>
        </>
      }
    >
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {loading ? (
        <SectionLoader label="Loading folders" />
      ) : (
        <ul className="max-h-72 space-y-0.5 overflow-y-auto" aria-label="Destination folder">
          <Row id={null} name="My Files" depth={0} icon={HardDrive} selected={selected} onSelect={setSelected} />
          {rows.map((folder) => (
            <Row
              key={folder.id}
              id={folder.id}
              name={folder.name}
              depth={folder.depth}
              icon={Folder}
              selected={selected}
              onSelect={setSelected}
            />
          ))}
        </ul>
      )}
    </Modal>
  )
}
