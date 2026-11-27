import { useEffect, useRef, useState } from 'react'
import { Check, FilePlus2, Pencil, Trash2, X } from 'lucide-react'
import type { SavedDrawing } from '../utils/storage'

interface GalleryModalProps {
  isOpen: boolean
  drawings: SavedDrawing[]
  activeDrawingId: string
  onClose: () => void
  onSelectDrawing: (drawing: SavedDrawing) => void
  onNewDrawing: () => void
  onRenameDrawing: (id: string, newTitle: string) => void
  onDeleteDrawing: (id: string) => void
}

function formatUpdatedAt(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp))
}

export function GalleryModal({
  isOpen,
  drawings,
  activeDrawingId,
  onClose,
  onSelectDrawing,
  onNewDrawing,
  onRenameDrawing,
  onDeleteDrawing,
}: GalleryModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState<string>('')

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
    setConfirmDeleteId(null)
    setEditingId(null)
    onClose()
  }

  const commitRename = (id: string) => {
    const trimmed = editingTitle.trim()
    setEditingId(null)
    if (trimmed) {
      onRenameDrawing(id, trimmed)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="gallery-title"
      onCancel={(e) => {
        e.preventDefault()
        handleClose()
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          handleClose()
        }
      }}
      className="m-auto w-[min(94vw,56rem)] max-h-[86dvh] rounded-3xl bg-white p-0 shadow-2xl border-2 border-slate-200 backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs overflow-hidden"
    >
      <div className="flex flex-col max-h-[86dvh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-amber-50/70">
          <h2
            id="gallery-title"
            className="text-xl font-extrabold text-slate-800"
          >
            My Drawings
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteId(null)
                setEditingId(null)
                onNewDrawing()
                onClose()
              }}
              className="min-h-11 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-bold text-sm inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <FilePlus2 className="w-5 h-5" aria-hidden="true" />
              <span>New Drawing</span>
            </button>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close gallery"
              className="min-h-11 min-w-11 rounded-2xl bg-white hover:bg-slate-100 active:scale-95 text-slate-700 border border-slate-200 inline-flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Gallery Grid */}
        <div className="p-5 overflow-y-auto flex-1">
          {drawings.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-lg font-bold text-slate-500 mb-2">
                No saved drawings yet!
              </p>
              <p className="text-sm text-slate-400">
                Start doodling on the canvas and your art will save automatically.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {drawings.map((drawing) => {
                const isActive = drawing.id === activeDrawingId
                const isConfirming = confirmDeleteId === drawing.id
                const isEditing = editingId === drawing.id

                return (
                  <div
                    key={drawing.id}
                    className={`relative rounded-2xl border-2 bg-slate-50 overflow-hidden transition ${
                      isActive
                        ? 'border-sky-500 ring-2 ring-sky-200'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDeleteId(null)
                        setEditingId(null)
                        onSelectDrawing(drawing)
                        onClose()
                      }}
                      className="w-full text-left block cursor-pointer focus-visible:outline-offset-[-3px]"
                    >
                      <div className="aspect-video w-full bg-white border-b border-slate-200 overflow-hidden flex items-center justify-center">
                        <img
                          src={drawing.thumbnailUrl || drawing.dataUrl}
                          alt={drawing.title}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </button>

                    <div className="p-3 flex items-center justify-between gap-2">
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-1.5 min-w-0">
                          <input
                            type="text"
                            aria-label="Drawing title"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                commitRename(drawing.id)
                              } else if (e.key === 'Escape') {
                                e.preventDefault()
                                setEditingId(null)
                              }
                            }}
                            className="min-w-0 flex-1 min-h-11 px-2.5 rounded-xl border-2 border-sky-400 bg-white text-sm font-bold text-slate-800"
                          />
                          <button
                            type="button"
                            aria-label="Save title"
                            onClick={() => commitRename(drawing.id)}
                            className="min-h-11 min-w-11 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Check className="w-5 h-5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-sm text-slate-800 truncate">
                              {drawing.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {formatUpdatedAt(drawing.updatedAt)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Rename ${drawing.title}`}
                              onClick={() => {
                                setEditingId(drawing.id)
                                setEditingTitle(drawing.title)
                              }}
                              className="min-h-11 min-w-11 rounded-xl bg-white hover:bg-sky-50 text-slate-600 border border-slate-200 inline-flex items-center justify-center shadow-xs transition active:scale-95 cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              aria-label={`Delete ${drawing.title}`}
                              onClick={() => setConfirmDeleteId(drawing.id)}
                              className="min-h-11 min-w-11 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 inline-flex items-center justify-center shadow-xs transition active:scale-95 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>

                    {isConfirming && (
                      <div
                        role="alertdialog"
                        aria-label={`Confirm delete ${drawing.title}`}
                        className="absolute inset-0 bg-white/95 backdrop-blur-xs p-4 flex flex-col items-center justify-center gap-3 text-center"
                      >
                        <p className="text-sm font-extrabold text-slate-800">
                          Are you sure?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null)
                              onDeleteDrawing(drawing.id)
                            }}
                            className="min-h-11 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-sm transition cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-11 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-sm transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </dialog>
  )
}
