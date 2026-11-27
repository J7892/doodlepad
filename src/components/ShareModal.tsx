import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Printer,
  Share,
  X,
} from 'lucide-react'

interface ShareModalProps {
  isOpen: boolean
  previewUrl: string | null
  getPngBlob: () => Promise<Blob | null>
  onPrint: () => void
  onClose: () => void
}

function getTodayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  const isStandardIos = /iPad|iPhone|iPod/.test(ua)
  const isIpadOs =
    navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return isStandardIos || isIpadOs
}

export function ShareModal({
  isOpen,
  previewUrl,
  getPngBlob,
  onPrint,
  onClose,
}: ShareModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [copiedAndOpened, setCopiedAndOpened] = useState(false)
  const [copiedImageOnly, setCopiedImageOnly] = useState(false)
  const [clipboardError, setClipboardError] = useState<string | null>(null)
  const [isWorking, setIsWorking] = useState(false)
  const [preparedFile, setPreparedFile] = useState<File | null>(null)

  const isIos = isIosDevice()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  // Pre-generate the PNG File when the modal opens so navigator.share()
  // can run synchronously inside the tap gesture without expiring on iOS.
  useEffect(() => {
    if (!isOpen) return

    let cancelled = false
    getPngBlob().then((blob) => {
      if (cancelled || !blob) return
      const file = new File([blob], `doodle-${getTodayDateString()}.png`, {
        type: 'image/png',
      })
      setPreparedFile(file)
    })

    return () => {
      cancelled = true
    }
  }, [isOpen, getPngBlob])

  const handleClose = () => {
    setPreparedFile(null)
    setCopiedAndOpened(false)
    setCopiedImageOnly(false)
    setClipboardError(null)
    onClose()
  }

  const canShareFiles = Boolean(
    preparedFile &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      navigator.canShare?.({ files: [preparedFile] }),
  )

  const handleNativeShare = async () => {
    setClipboardError(null)
    setCopiedImageOnly(false)

    try {
      let fileToShare = preparedFile
      if (!fileToShare) {
        const blob = await getPngBlob()
        if (!blob) {
          setClipboardError(
            'Could not prepare your drawing. Try Download Picture instead.',
          )
          return
        }
        fileToShare = new File([blob], `doodle-${getTodayDateString()}.png`, {
          type: 'image/png',
        })
      }

      if (
        typeof navigator.share === 'function' &&
        navigator.canShare?.({ files: [fileToShare] })
      ) {
        await navigator.share({
          files: [fileToShare],
          title: 'My Doodle',
        })
      } else {
        setClipboardError(
          'System share sheet is unavailable here. Use Copy Image or Download Picture below.',
        )
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return
      }
      setClipboardError(
        'Could not open the share sheet. Try Copy Image or Download Picture below.',
      )
    }
  }

  const handleCopyImage = async () => {
    setIsWorking(true)
    setClipboardError(null)
    setCopiedAndOpened(false)
    setCopiedImageOnly(false)

    try {
      if (
        typeof navigator.clipboard?.write !== 'function' ||
        typeof ClipboardItem === 'undefined'
      ) {
        throw new Error('Clipboard image write is not supported')
      }

      // Pass Promise<Blob> directly into ClipboardItem so iOS Safari preserves the user gesture
      const blobPromise = preparedFile
        ? Promise.resolve(preparedFile)
        : getPngBlob().then((blob) => {
            if (!blob) throw new Error('Could not export image')
            return blob
          })

      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blobPromise }),
      ])
      setCopiedImageOnly(true)
    } catch {
      setClipboardError(
        'Clipboard access was blocked by the browser. Use Share / Save Image or Download Picture instead.',
      )
    } finally {
      setIsWorking(false)
    }
  }

  const handleCopyAndOpenWhatsApp = async () => {
    setIsWorking(true)
    setClipboardError(null)
    setCopiedImageOnly(false)

    try {
      const blob = preparedFile ?? (await getPngBlob())
      if (!blob) {
        setClipboardError(
          'Could not prepare your drawing. Try Download Picture instead.',
        )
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
    const blob = preparedFile ?? (await getPngBlob())
    if (!blob) return

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `doodle-${getTodayDateString()}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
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
      className="m-auto w-[min(92vw,24rem)] rounded-2xl bg-white p-0 shadow-2xl border-2 border-slate-200 backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs overflow-hidden"
    >
      <div className="flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 bg-sky-50/80">
          <h2
            id="share-modal-title"
            className="text-base font-extrabold text-slate-800"
          >
            Share Your Doodle
          </h2>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close share dialog"
            className="min-h-9 min-w-9 rounded-xl bg-white hover:bg-slate-100 active:scale-95 text-slate-700 border border-slate-200 inline-flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 flex flex-col gap-3">
          {previewUrl && (
            <div className="aspect-video w-full rounded-xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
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
              className="rounded-xl bg-emerald-50 border border-emerald-300 p-3 text-emerald-950"
            >
              <div className="flex items-center gap-1.5 font-extrabold text-xs mb-1">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-600 shrink-0"
                  aria-hidden="true"
                />
                <span>Copied! Ready to paste in WhatsApp:</span>
              </div>
              <p className="text-xs font-semibold leading-relaxed">
                1. Pick a chat in WhatsApp. 2. Press{' '}
                <kbd className="px-1 py-0.5 rounded bg-white border border-emerald-300 text-[11px] font-bold">
                  Ctrl + V
                </kbd>{' '}
                to paste your drawing!
              </p>
            </div>
          )}

          {copiedImageOnly && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 border border-emerald-300 p-3 text-emerald-950 flex items-center gap-2 font-bold text-xs"
            >
              <CheckCircle2
                className="w-4 h-4 text-emerald-600 shrink-0"
                aria-hidden="true"
              />
              <span>Copied drawing to clipboard!</span>
            </div>
          )}

          {clipboardError && (
            <div
              role="alert"
              className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-amber-950 text-xs font-semibold"
            >
              {clipboardError}
            </div>
          )}

          <div className="flex flex-col gap-2">
            {isIos ? (
              <>
                <button
                  type="button"
                  disabled={!preparedFile && !canShareFiles}
                  onClick={handleNativeShare}
                  className="min-h-10 w-full px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 active:scale-[0.99] disabled:opacity-60 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <Share className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Share / Save Image</span>
                </button>

                <button
                  type="button"
                  disabled={isWorking}
                  onClick={handleCopyImage}
                  className="min-h-10 w-full px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] disabled:opacity-60 text-white font-bold text-xs inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Copy Image</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isWorking}
                  onClick={handleCopyAndOpenWhatsApp}
                  className="min-h-10 w-full px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] disabled:opacity-60 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <ExternalLink
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Copy &amp; Open WhatsApp Web</span>
                </button>

                {canShareFiles && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="min-h-10 w-full px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 active:scale-[0.99] text-white font-bold text-xs inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                  >
                    <Share className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Share to App...</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleDownload}
              className="min-h-10 w-full px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.99] text-slate-800 font-bold text-xs inline-flex items-center justify-center gap-2 border border-slate-200 transition cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download Picture</span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleClose()
                onPrint()
              }}
              className="min-h-10 w-full px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-[0.99] text-slate-800 font-bold text-xs inline-flex items-center justify-center gap-2 border border-slate-200 transition cursor-pointer"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Print Drawing</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
