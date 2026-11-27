import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Download, ExternalLink, X } from 'lucide-react'

interface ShareModalProps {
  isOpen: boolean
  previewUrl: string | null
  getPngBlob: () => Promise<Blob | null>
  onClose: () => void
}

function getTodayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function ShareModal({
  isOpen,
  previewUrl,
  getPngBlob,
  onClose,
}: ShareModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [copiedAndOpened, setCopiedAndOpened] = useState(false)
  const [clipboardError, setClipboardError] = useState<string | null>(null)
  const [isWorking, setIsWorking] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  const handleClose = () => {
    setCopiedAndOpened(false)
    setClipboardError(null)
    onClose()
  }

  const handleCopyAndOpenWhatsApp = async () => {
    setIsWorking(true)
    setClipboardError(null)

    try {
      const blob = await getPngBlob()
      if (!blob) {
        setClipboardError('Could not prepare your drawing. Try Download Picture instead.')
        setIsWorking(false)
        return
      }

      if (
        typeof navigator.clipboard?.write === 'function' &&
        typeof ClipboardItem !== 'undefined'
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob }),
        ])
      } else {
        throw new Error('Clipboard image write is not supported')
      }

      window.open('https://web.whatsapp.com/', '_blank', 'noopener,noreferrer')
      setCopiedAndOpened(true)
    } catch {
      setClipboardError(
        'Clipboard access was blocked by the browser. Use "Download Picture" below to save and attach your drawing.',
      )
    } finally {
      setIsWorking(false)
    }
  }

  const handleDownload = async () => {
    const blob = await getPngBlob()
    if (!blob) return

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `doodle-${getTodayDateString()}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="share-modal-title"
      onCancel={(e) => {
        e.preventDefault()
        handleClose()
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          handleClose()
        }
      }}
      className="m-auto w-[min(94vw,30rem)] rounded-3xl bg-white p-0 shadow-2xl border-2 border-slate-200 backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs overflow-hidden"
    >
      <div className="flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-sky-50/80">
          <h2
            id="share-modal-title"
            className="text-xl font-extrabold text-slate-800"
          >
            Share Your Doodle
          </h2>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close share dialog"
            className="min-h-11 min-w-11 rounded-2xl bg-white hover:bg-slate-100 active:scale-95 text-slate-700 border border-slate-200 inline-flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-4">
          {previewUrl && (
            <div className="aspect-video w-full rounded-2xl border-2 border-slate-200 bg-white overflow-hidden flex items-center justify-center">
              <img
                src={previewUrl}
                alt="Preview of your drawing"
                className="w-full h-full object-contain"
              />
            </div>
          )}

          {copiedAndOpened && (
            <div
              role="status"
              className="rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 text-emerald-950"
            >
              <div className="flex items-center gap-2 font-extrabold text-sm mb-1.5">
                <CheckCircle2
                  className="w-5 h-5 text-emerald-600 shrink-0"
                  aria-hidden="true"
                />
                <span>Copied! Ready to paste in WhatsApp:</span>
              </div>
              <p className="text-sm font-semibold leading-relaxed">
                1. Pick a chat in WhatsApp. 2. Press <kbd className="px-1.5 py-0.5 rounded bg-white border border-emerald-300 text-xs font-bold">Ctrl + V</kbd> to paste your drawing!
              </p>
            </div>
          )}

          {clipboardError && (
            <div
              role="alert"
              className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-3.5 text-amber-950 text-sm font-semibold"
            >
              {clipboardError}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={isWorking}
              onClick={handleCopyAndOpenWhatsApp}
              className="min-h-12 w-full px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] disabled:opacity-60 text-white font-extrabold text-base inline-flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer"
            >
              <ExternalLink className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Copy &amp; Open WhatsApp Web</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="min-h-12 w-full px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-[0.99] text-slate-800 font-bold text-sm inline-flex items-center justify-center gap-2 border border-slate-200 transition cursor-pointer"
            >
              <Download className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Download Picture</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
