import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import useToast from '../../hooks/useToast'
import { downloadFile, getFileUrl } from '../../services/fileService'
import { formatBytes, formatDate, getErrorMessage } from '../../utils/format'
import Button from '../ui/Button'
import { ErrorState } from '../ui/Feedback'
import Modal from '../ui/Modal'
import { SectionLoader } from '../ui/Spinner'

const MAX_TEXT_CHARACTERS = 200_000

/*
  Shows a file inline when the API says it is safe to preview
  (file.preview_kind is image, pdf, text, audio or video).
*/
export default function FilePreviewModal({ open, onClose, file }) {
  const toast = useToast()
  const [state, setState] = useState({ status: 'idle', url: '', text: '', error: '' })

  useEffect(() => {
    if (!open || !file) return undefined
    let cancelled = false
    let release = () => {}
    setState({ status: 'loading', url: '', text: '', error: '' })

    async function load() {
      try {
        const result = await getFileUrl(file.id, 'inline')
        release = result.release
        let text = ''
        if (file.preview_kind === 'text') {
          const response = await fetch(result.url)
          text = (await response.text()).slice(0, MAX_TEXT_CHARACTERS)
        }
        if (cancelled) {
          release()
          return
        }
        setState({ status: 'ready', url: result.url, text, error: '' })
      } catch (err) {
        if (!cancelled) {
          setState({
            status: 'error',
            url: '',
            text: '',
            error: getErrorMessage(err, 'The preview could not be loaded.'),
          })
        }
      }
    }
    load()

    return () => {
      cancelled = true
      release()
    }
  }, [open, file])

  async function handleDownload() {
    try {
      await downloadFile(file)
    } catch (err) {
      toast.error(getErrorMessage(err, 'The download failed.'))
    }
  }

  function renderBody() {
    if (state.status === 'loading' || state.status === 'idle') {
      return <SectionLoader label="Loading preview" />
    }
    if (state.status === 'error') return <ErrorState message={state.error} />

    switch (file.preview_kind) {
      case 'image':
        return (
          <img
            src={state.url}
            alt={`Preview of ${file.name}`}
            className="mx-auto max-h-[65vh] max-w-full rounded-lg object-contain"
          />
        )
      case 'pdf':
        return (
          <iframe
            src={state.url}
            title={`Preview of ${file.name}`}
            className="h-[65vh] w-full rounded-lg border border-slate-200"
          />
        )
      case 'text':
        return (
          <pre className="max-h-[65vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-800">
            {state.text || '(This file is empty.)'}
          </pre>
        )
      case 'audio':
        return (
          <audio src={state.url} controls className="w-full">
            Your browser cannot play this audio file.
          </audio>
        )
      case 'video':
        return (
          <video src={state.url} controls className="max-h-[65vh] w-full rounded-lg bg-black">
            Your browser cannot play this video file.
          </video>
        )
      default:
        return <ErrorState message="This file type cannot be previewed. Download it instead." />
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={file?.name || 'Preview'}
      size="xl"
      footer={
        <>
          <p className="mr-auto self-center text-sm text-slate-600">
            {file ? `${formatBytes(file.size_bytes)} · Added ${formatDate(file.created_at)}` : ''}
          </p>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button icon={Download} onClick={handleDownload}>
            Download
          </Button>
        </>
      }
    >
      {file && renderBody()}
    </Modal>
  )
}
