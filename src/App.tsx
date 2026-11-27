import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Brush,
  Check,
  Circle,
  Diamond,
  Eraser,
  FilePlus2,
  Grid3x3,
  Heart,
  Highlighter,
  Images,
  MessageCircle,
  Minus,
  Octagon,
  PaintBucket,
  Palette,
  PenTool,
  Plus,
  Redo2,
  Shapes,
  Share2,
  Sparkles,
  Square,
  Star,
  Sticker,
  Trash2,
  Triangle,
  Type,
  Undo2,
} from 'lucide-react'
import {
  DrawingCanvas,
  type DrawingCanvasHandle,
  type DrawingTool,
  type PaperStyle,
  type StampSizeId,
  type TextSizeId,
} from './components/DrawingCanvas'
import { GalleryModal } from './components/GalleryModal'
import { ShareModal } from './components/ShareModal'
import type { ShapeFillMode, ShapeType } from './utils/drawShapes'
import {
  deleteDrawing,
  getAllDrawings,
  saveDrawing,
  type SavedDrawing,
} from './utils/storage'

interface BrushSizeOption {
  id: 'sm' | 'md' | 'lg' | 'xl'
  label: string
  value: number
  dotClass: string
}

interface ColorOption {
  id: string
  label: string
  hex: string
}

interface ShapeOption {
  id: ShapeType
  label: string
  icon: typeof Square
}

const TOOLS: {
  id: DrawingTool
  label: string
  icon: typeof PenTool
  activeClasses: string
}[] = [
  {
    id: 'pen',
    label: 'Pen',
    icon: PenTool,
    activeClasses: 'bg-sky-500 text-white border-sky-600 shadow-sm',
  },
  {
    id: 'marker',
    label: 'Marker',
    icon: Brush,
    activeClasses: 'bg-amber-400 text-slate-900 border-amber-500 shadow-sm',
  },
  {
    id: 'highlighter',
    label: 'Highlighter',
    icon: Highlighter,
    activeClasses: 'bg-lime-400 text-slate-900 border-lime-500 shadow-sm',
  },
  {
    id: 'chalk',
    label: 'Chalk',
    icon: Sparkles,
    activeClasses: 'bg-violet-500 text-white border-violet-600 shadow-sm',
  },
  {
    id: 'fill',
    label: 'Fill',
    icon: PaintBucket,
    activeClasses: 'bg-cyan-500 text-white border-cyan-600 shadow-sm',
  },
  {
    id: 'stamp',
    label: 'Stickers',
    icon: Sticker,
    activeClasses: 'bg-pink-500 text-white border-pink-600 shadow-sm',
  },
  {
    id: 'shape',
    label: 'Shapes',
    icon: Shapes,
    activeClasses: 'bg-indigo-500 text-white border-indigo-600 shadow-sm',
  },
  {
    id: 'text',
    label: 'Text',
    icon: Type,
    activeClasses: 'bg-teal-500 text-white border-teal-600 shadow-sm',
  },
  {
    id: 'eraser',
    label: 'Eraser',
    icon: Eraser,
    activeClasses: 'bg-rose-500 text-white border-rose-600 shadow-sm',
  },
]

const QUICK_SHAPES: ShapeOption[] = [
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'square', label: 'Square', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'triangle', label: 'Triangle', icon: Triangle },
]

const MORE_SHAPES: ShapeOption[] = [
  { id: 'star', label: 'Star', icon: Star },
  { id: 'arrow', label: 'Big Arrow', icon: ArrowRight },
  { id: 'octagon', label: 'Octagon', icon: Octagon },
  { id: 'heart', label: 'Heart', icon: Heart },
  { id: 'diamond', label: 'Diamond', icon: Diamond },
  { id: 'speech-bubble', label: 'Speech Bubble', icon: MessageCircle },
]

const TEXT_SIZES: { id: TextSizeId; label: string; short: string }[] = [
  { id: 'sm', label: 'Small text', short: 'S' },
  { id: 'md', label: 'Medium text', short: 'M' },
  { id: 'lg', label: 'Large text', short: 'L' },
]

const STAMPS: { emoji: string; label: string }[] = [
  { emoji: '⭐', label: 'Star' },
  { emoji: '🌟', label: 'Sparkle Star' },
  { emoji: '😊', label: 'Smiley' },
  { emoji: '😎', label: 'Cool Smiley' },
  { emoji: '🐶', label: 'Puppy' },
  { emoji: '🐱', label: 'Kitty' },
  { emoji: '🦄', label: 'Unicorn' },
  { emoji: '🐸', label: 'Frog' },
  { emoji: '🚀', label: 'Rocket' },
  { emoji: '🌈', label: 'Rainbow' },
]

const STAMP_SIZES: { id: StampSizeId; label: string; short: string }[] = [
  { id: 'sm', label: 'Small sticker', short: 'S' },
  { id: 'md', label: 'Medium sticker', short: 'M' },
  { id: 'lg', label: 'Large sticker', short: 'L' },
]

const PAPER_STYLES: { id: PaperStyle; label: string }[] = [
  { id: 'plain', label: 'Plain White' },
  { id: 'lined', label: 'Lined Paper' },
  { id: 'dots', label: 'Dot Grid' },
]

const BRUSH_SIZES: BrushSizeOption[] = [
  { id: 'sm', label: 'Small', value: 4, dotClass: 'w-1.5 h-1.5' },
  { id: 'md', label: 'Medium', value: 10, dotClass: 'w-2.5 h-2.5' },
  { id: 'lg', label: 'Large', value: 20, dotClass: 'w-4 h-4' },
  { id: 'xl', label: 'Jumbo', value: 36, dotClass: 'w-5.5 h-5.5' },
]

const MAIN_COLORS: ColorOption[] = [
  { id: 'black', label: 'Black', hex: '#111827' },
  { id: 'red', label: 'Red', hex: '#ef4444' },
  { id: 'orange', label: 'Orange', hex: '#f97316' },
  { id: 'yellow', label: 'Yellow', hex: '#facc15' },
  { id: 'green', label: 'Green', hex: '#22c55e' },
  { id: 'blue', label: 'Blue', hex: '#3b82f6' },
  { id: 'purple', label: 'Purple', hex: '#a855f7' },
]

const EXPANDED_COLORS: ColorOption[] = [
  // Pastels
  { id: 'pastel-pink', label: 'Baby Pink', hex: '#fbcfe8' },
  { id: 'pastel-peach', label: 'Peach', hex: '#fed7aa' },
  { id: 'pastel-yellow', label: 'Butter Yellow', hex: '#fef08a' },
  { id: 'pastel-mint', label: 'Mint', hex: '#bbf7d0' },
  { id: 'pastel-sky', label: 'Sky Pastel', hex: '#bae6fd' },
  { id: 'pastel-lavender', label: 'Lavender', hex: '#ddd6fe' },
  // Skin tones
  { id: 'skin-porcelain', label: 'Porcelain', hex: '#fde6d8' },
  { id: 'skin-ivory', label: 'Warm Ivory', hex: '#f5cfa0' },
  { id: 'skin-sand', label: 'Sand', hex: '#d9a066' },
  { id: 'skin-caramel', label: 'Caramel', hex: '#b57644' },
  { id: 'skin-chestnut', label: 'Chestnut', hex: '#844d28' },
  { id: 'skin-espresso', label: 'Espresso', hex: '#4e2a17' },
  // Neons
  { id: 'neon-pink', label: 'Neon Pink', hex: '#ff2e93' },
  { id: 'neon-orange', label: 'Neon Orange', hex: '#ff6b00' },
  { id: 'neon-yellow', label: 'Neon Yellow', hex: '#eaff00' },
  { id: 'neon-lime', label: 'Neon Lime', hex: '#39ff14' },
  { id: 'neon-cyan', label: 'Electric Cyan', hex: '#00f0ff' },
  { id: 'neon-violet', label: 'Neon Violet', hex: '#b026ff' },
  // Rich & Nature tones
  { id: 'rich-coral', label: 'Coral', hex: '#fb7185' },
  { id: 'rich-terracotta', label: 'Terracotta', hex: '#c2410c' },
  { id: 'rich-forest', label: 'Forest Green', hex: '#15803d' },
  { id: 'rich-teal', label: 'Teal', hex: '#0d9488' },
  { id: 'rich-navy', label: 'Navy Blue', hex: '#1d4ed8' },
  { id: 'rich-plum', label: 'Plum', hex: '#7e22ce' },
  // Neutrals & Grays
  { id: 'neutral-white', label: 'White', hex: '#ffffff' },
  { id: 'neutral-silver', label: 'Silver', hex: '#cbd5e1' },
  { id: 'neutral-gray', label: 'Slate Gray', hex: '#64748b' },
  { id: 'neutral-charcoal', label: 'Charcoal', hex: '#334155' },
  { id: 'neutral-brown', label: 'Cocoa Brown', hex: '#78350f' },
  { id: 'neutral-jet', label: 'Jet Black', hex: '#000000' },
]

export function App() {
  const canvasHandleRef = useRef<DrawingCanvasHandle>(null)
  const colorPopoverRef = useRef<HTMLDivElement>(null)
  const shapesPopoverRef = useRef<HTMLDivElement>(null)
  const paperPopoverRef = useRef<HTMLDivElement>(null)
  const clearDialogRef = useRef<HTMLDialogElement>(null)
  const autoSaveTimerRef = useRef<number | null>(null)

  const [activeTool, setActiveTool] = useState<DrawingTool>('pen')
  const [thickness, setThickness] = useState<number>(10)
  const [activeColor, setActiveColor] = useState<string>(MAIN_COLORS[0].hex)
  const [shapeType, setShapeType] = useState<ShapeType>('square')
  const [shapeFillMode, setShapeFillMode] = useState<ShapeFillMode>('outline')
  const [textSize, setTextSize] = useState<TextSizeId>('md')
  const [stampEmoji, setStampEmoji] = useState<string>(STAMPS[0].emoji)
  const [stampSize, setStampSize] = useState<StampSizeId>('md')
  const [paperStyle, setPaperStyle] = useState<PaperStyle>('plain')
  const [isSubBarOpen, setIsSubBarOpen] = useState<boolean>(false)
  const [canUndo, setCanUndo] = useState<boolean>(false)
  const [canRedo, setCanRedo] = useState<boolean>(false)

  const [drawings, setDrawings] = useState<SavedDrawing[]>([])
  const [activeDrawingId, setActiveDrawingId] = useState<string>(() =>
    crypto.randomUUID(),
  )
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>(
    'idle',
  )
  const [isGalleryOpen, setIsGalleryOpen] = useState<boolean>(false)
  const [isShareOpen, setIsShareOpen] = useState<boolean>(false)
  const [sharePreviewUrl, setSharePreviewUrl] = useState<string | null>(null)
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState<boolean>(false)

  const activeDrawingIdRef = useRef(activeDrawingId)
  const drawingsRef = useRef(drawings)
  useEffect(() => {
    activeDrawingIdRef.current = activeDrawingId
  }, [activeDrawingId])
  useEffect(() => {
    drawingsRef.current = drawings
  }, [drawings])

  // Load most recent drawing on initial mount
  useEffect(() => {
    let cancelled = false
    getAllDrawings().then(async (saved) => {
      if (cancelled) return
      setDrawings(saved)
      if (saved.length > 0) {
        const latest = saved[0]
        setActiveDrawingId(latest.id)
        await canvasHandleRef.current?.loadDataUrl(latest.dataUrl)
        setSaveState('saved')
      }
    })
    return () => {
      cancelled = true
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current)
      }
    }
  }, [])

  const persistCurrentDrawing = useCallback(async () => {
    const exported = canvasHandleRef.current?.exportDrawing()
    if (!exported) return

    const currentId = activeDrawingIdRef.current
    const existing = drawingsRef.current.find((d) => d.id === currentId)
    const nextDrawing: SavedDrawing = {
      id: currentId,
      title:
        existing?.title ?? `Doodle ${drawingsRef.current.length + 1}`,
      updatedAt: Date.now(),
      dataUrl: exported.dataUrl,
      thumbnailUrl: exported.thumbnailUrl,
    }

    await saveDrawing(nextDrawing)
    setDrawings((prev) => {
      const filtered = prev.filter((d) => d.id !== nextDrawing.id)
      return [nextDrawing, ...filtered].sort(
        (a, b) => b.updatedAt - a.updatedAt,
      )
    })
    setSaveState('saved')
  }, [])

  const flushAutoSave = useCallback(async () => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current)
      autoSaveTimerRef.current = null
      await persistCurrentDrawing()
    }
  }, [persistCurrentDrawing])

  const scheduleAutoSave = useCallback(() => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current)
    }
    setSaveState('saving')

    autoSaveTimerRef.current = window.setTimeout(async () => {
      autoSaveTimerRef.current = null
      await persistCurrentDrawing()
    }, 1000)
  }, [persistCurrentDrawing])

  const handleNewDrawing = useCallback(async () => {
    await flushAutoSave()
    const newId = crypto.randomUUID()
    setActiveDrawingId(newId)
    setSaveState('idle')
    canvasHandleRef.current?.clearCanvas()
  }, [flushAutoSave])

  const handleSelectDrawing = useCallback(
    async (drawing: SavedDrawing) => {
      await flushAutoSave()
      setActiveDrawingId(drawing.id)
      await canvasHandleRef.current?.loadDataUrl(drawing.dataUrl)
      setSaveState('saved')
    },
    [flushAutoSave],
  )

  const handleRenameDrawing = useCallback(async (id: string, newTitle: string) => {
    const target = drawingsRef.current.find((d) => d.id === id)
    if (!target) return
    const updated: SavedDrawing = { ...target, title: newTitle }
    await saveDrawing(updated)
    setDrawings((prev) => prev.map((d) => (d.id === id ? updated : d)))
  }, [])

  const handleDeleteDrawing = useCallback(async (id: string) => {
    await deleteDrawing(id)
    setDrawings((prev) => prev.filter((d) => d.id !== id))
    if (activeDrawingIdRef.current === id) {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current)
        autoSaveTimerRef.current = null
      }
      setActiveDrawingId(crypto.randomUUID())
      setSaveState('idle')
      canvasHandleRef.current?.clearCanvas()
    }
  }, [])

  useEffect(() => {
    const dialog = clearDialogRef.current
    if (!dialog) return
    if (isClearConfirmOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isClearConfirmOpen && dialog.open) {
      dialog.close()
    }
  }, [isClearConfirmOpen])

  const handleOpenShare = () => {
    const exported = canvasHandleRef.current?.exportDrawing()
    setSharePreviewUrl(exported?.dataUrl ?? null)
    setIsShareOpen(true)
  }

  const handleConfirmClear = () => {
    setIsClearConfirmOpen(false)
    canvasHandleRef.current?.clearCanvas(true)
  }

  const selectColor = (hex: string) => {
    setActiveColor(hex)
    if (activeTool === 'eraser') {
      setActiveTool('pen')
    }
  }

  // Keyboard shortcuts: Ctrl/Cmd+Z for Undo, Ctrl+Y or Ctrl/Cmd+Shift+Z for Redo
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        (target as HTMLInputElement).type !== 'range'
      ) {
        return
      }

      if (!(e.metaKey || e.ctrlKey) || e.altKey) return

      const key = e.key.toLowerCase()
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault()
        canvasHandleRef.current?.undo()
      } else if ((key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey)) {
        e.preventDefault()
        canvasHandleRef.current?.redo()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const isMainColor = MAIN_COLORS.some(
    (c) => c.hex.toLowerCase() === activeColor.toLowerCase(),
  )
  const isMoreShapeActive = MORE_SHAPES.some((s) => s.id === shapeType)

  return (
    <div className="h-dvh w-screen overflow-hidden select-none flex flex-col bg-slate-100">
      {/* Top Bar */}
      <header
        className="shrink-0 bg-white/95 border-b border-slate-200 px-2.5 sm:px-3.5 py-1.5 flex items-center justify-between gap-1.5"
        style={{
          paddingTop: 'max(0.375rem, env(safe-area-inset-top, 0px))',
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        {/* Left: Brand + Gallery + New */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1.5 pr-0.5 sm:pr-1.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-white shadow-sm">
              <Palette className="w-5 h-5" aria-hidden="true" />
            </span>
            <h1 className="hidden md:block text-lg font-extrabold tracking-tight text-slate-800">
              DoodlePad
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setIsGalleryOpen(true)}
            aria-label="My Drawings"
            className="min-h-9 min-w-9 px-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 active:scale-95 text-amber-900 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Images className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">My Drawings</span>
          </button>

          <button
            type="button"
            onClick={handleNewDrawing}
            aria-label="New Drawing"
            className="min-h-9 min-w-9 px-2.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 active:scale-95 text-emerald-900 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">New</span>
          </button>

          <button
            type="button"
            onClick={() => setIsClearConfirmOpen(true)}
            aria-label="Clear Canvas"
            className="min-h-9 min-w-9 px-2.5 rounded-xl bg-rose-100 hover:bg-rose-200 active:scale-95 text-rose-900 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Clear</span>
          </button>

          <button
            type="button"
            popoverTarget="paper-style-popover"
            aria-label="Paper Background"
            className={`min-h-9 min-w-9 px-2.5 rounded-xl active:scale-95 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
              paperStyle !== 'plain'
                ? 'bg-sky-100 text-sky-900 ring-2 ring-sky-400'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Grid3x3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Paper</span>
          </button>

          <div
            ref={paperPopoverRef}
            id="paper-style-popover"
            popover="auto"
            aria-label="Paper background options"
            className="rounded-2xl bg-white p-2.5 shadow-2xl border-2 border-slate-200 w-48"
          >
            <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wide px-2 mb-1.5">
              Paper Style
            </p>
            <div className="flex flex-col gap-1">
              {PAPER_STYLES.map((style) => {
                const isSelected = paperStyle === style.id
                return (
                  <button
                    key={style.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setPaperStyle(style.id)
                      paperPopoverRef.current?.hidePopover()
                    }}
                    className={`min-h-9 px-2.5 rounded-xl font-bold text-xs text-left flex items-center justify-between transition cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500 text-white'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span>{style.label}</span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {/* Center/Right: Saved indicator, Undo, Redo, Share */}
        <div className="flex items-center gap-1.5">
          {saveState === 'saved' && (
            <span
              aria-live="polite"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200"
            >
              <Check className="w-3 h-3" aria-hidden="true" />
              <span>Saved</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => canvasHandleRef.current?.undo()}
            disabled={!canUndo}
            aria-label="Undo"
            className="min-h-9 min-w-9 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
          >
            <Undo2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={() => canvasHandleRef.current?.redo()}
            disabled={!canRedo}
            aria-label="Redo"
            className="min-h-9 min-w-9 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1 transition cursor-pointer"
          >
            <Redo2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Redo</span>
          </button>

          <button
            type="button"
            onClick={handleOpenShare}
            aria-label="Share"
            className="min-h-9 min-w-9 px-3 rounded-xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </header>

      {/* Central White Drawing Area */}
      <main
        onPointerDownCapture={() => {
          if (isSubBarOpen) setIsSubBarOpen(false)
        }}
        className="relative flex-1 min-h-0 p-1 sm:p-1.5 flex"
      >
        <DrawingCanvas
          ref={canvasHandleRef}
          tool={activeTool}
          color={activeColor}
          thickness={thickness}
          shapeType={shapeType}
          shapeFillMode={shapeFillMode}
          textSize={textSize}
          stampEmoji={stampEmoji}
          stampSize={stampSize}
          paperStyle={paperStyle}
          onTextSizeChange={setTextSize}
          onHistoryChange={(nextUndo, nextRedo) => {
            setCanUndo(nextUndo)
            setCanRedo(nextRedo)
          }}
          onCanvasChange={scheduleAutoSave}
        />
      </main>

      {/* Bottom Dock + Floating Contextual Sub-Bar */}
      <div className="relative shrink-0">
        {isSubBarOpen &&
          (activeTool === 'shape' ||
            activeTool === 'text' ||
            activeTool === 'stamp') && (
          <div
            aria-label={
              activeTool === 'shape'
                ? 'Shape options'
                : activeTool === 'text'
                  ? 'Text options'
                  : 'Sticker options'
            }
            className="absolute bottom-full left-0 right-0 z-20 bg-indigo-50/95 backdrop-blur-xs border-t border-indigo-200/80 shadow-md px-2.5 sm:px-4 py-1.5"
          >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {activeTool === 'shape' && (
              <>
                <div
                  role="group"
                  aria-label="Basic shapes"
                  className="flex items-center gap-1"
                >
                  {QUICK_SHAPES.map((shape) => {
                    const Icon = shape.icon
                    const isSelected = shapeType === shape.id
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        aria-label={shape.label}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setShapeType(shape.id)
                          setIsSubBarOpen(false)
                        }}
                        className={`min-h-9 min-w-9 px-2.5 rounded-xl border-2 font-bold text-xs inline-flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-500 text-white border-indigo-600 shadow-sm'
                            : 'bg-white hover:bg-indigo-100 text-slate-700 border-indigo-200'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">{shape.label}</span>
                      </button>
                    )
                  })}

                  <button
                    type="button"
                    popoverTarget="more-shapes-popover"
                    aria-label="More shapes"
                    className={`min-h-9 min-w-9 px-2.5 rounded-xl border-2 font-bold text-xs inline-flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer ${
                      isMoreShapeActive
                        ? 'bg-indigo-500 text-white border-indigo-600 shadow-sm'
                        : 'bg-white hover:bg-indigo-100 text-slate-700 border-indigo-200'
                    }`}
                  >
                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>More Shapes</span>
                  </button>

                  <div
                    ref={shapesPopoverRef}
                    id="more-shapes-popover"
                    popover="auto"
                    aria-label="More shapes palette"
                    className="dock-popover rounded-2xl bg-white p-3 shadow-2xl border-2 border-slate-200 w-[min(90vw,16.5rem)]"
                  >
                    <p className="text-xs font-extrabold text-slate-800 mb-2">
                      More Shapes
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {MORE_SHAPES.map((shape) => {
                        const Icon = shape.icon
                        const isSelected = shapeType === shape.id
                        return (
                          <button
                            key={shape.id}
                            type="button"
                            aria-label={shape.label}
                            aria-pressed={isSelected}
                            onClick={() => {
                              setShapeType(shape.id)
                              shapesPopoverRef.current?.hidePopover()
                              setIsSubBarOpen(false)
                            }}
                            className={`min-h-11 px-1.5 py-1.5 rounded-xl border-2 font-bold text-[11px] flex flex-col items-center justify-center gap-0.5 transition active:scale-95 cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-500 text-white border-indigo-600 shadow-sm'
                                : 'bg-slate-50 hover:bg-indigo-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            <Icon
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{shape.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <div
                  role="group"
                  aria-label="Shape fill mode"
                  className="flex items-center gap-1 bg-white p-0.5 rounded-xl border border-indigo-200"
                >
                  <button
                    type="button"
                    aria-pressed={shapeFillMode === 'outline'}
                    onClick={() => setShapeFillMode('outline')}
                    className={`min-h-8 px-2.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                      shapeFillMode === 'outline'
                        ? 'bg-indigo-500 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Outline
                  </button>
                  <button
                    type="button"
                    aria-pressed={shapeFillMode === 'filled'}
                    onClick={() => setShapeFillMode('filled')}
                    className={`min-h-8 px-2.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                      shapeFillMode === 'filled'
                        ? 'bg-indigo-500 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Filled
                  </button>
                </div>
              </>
            )}

            {activeTool === 'text' && (
              <div
                role="group"
                aria-label="Text size"
                className="flex items-center gap-1.5"
              >
                <span className="text-xs font-bold text-teal-900">
                  Text Size:
                </span>
                {TEXT_SIZES.map((sz) => {
                  const isSelected = textSize === sz.id
                  return (
                    <button
                      key={sz.id}
                      type="button"
                      aria-label={sz.label}
                      aria-pressed={isSelected}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setTextSize(sz.id)
                        setIsSubBarOpen(false)
                      }}
                      className={`min-h-9 min-w-9 px-2.5 rounded-xl border-2 font-extrabold text-xs transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'bg-teal-500 text-white border-teal-600 shadow-sm'
                          : 'bg-white hover:bg-teal-100 text-slate-700 border-teal-200'
                      }`}
                    >
                      {sz.short}
                    </button>
                  )
                })}
                <span className="hidden sm:inline text-xs font-semibold text-teal-800 ml-1">
                  Tap canvas to type!
                </span>
              </div>
            )}

            {activeTool === 'stamp' && (
              <>
                <div
                  role="group"
                  aria-label="Stickers"
                  className="flex items-center gap-1 flex-wrap justify-center"
                >
                  {STAMPS.map((stamp) => {
                    const isSelected = stampEmoji === stamp.emoji
                    return (
                      <button
                        key={stamp.emoji}
                        type="button"
                        aria-label={stamp.label}
                        aria-pressed={isSelected}
                        onClick={() => {
                          setStampEmoji(stamp.emoji)
                          setIsSubBarOpen(false)
                        }}
                        className={`min-h-9 min-w-9 rounded-xl border-2 text-lg inline-flex items-center justify-center transition active:scale-95 cursor-pointer ${
                          isSelected
                            ? 'bg-pink-500 border-pink-600 shadow-sm scale-105'
                            : 'bg-white hover:bg-pink-50 border-pink-200'
                        }`}
                      >
                        <span aria-hidden="true">{stamp.emoji}</span>
                      </button>
                    )
                  })}
                </div>

                <div
                  role="group"
                  aria-label="Sticker size"
                  className="flex items-center gap-1 bg-white p-0.5 rounded-xl border border-pink-200"
                >
                  {STAMP_SIZES.map((sz) => {
                    const isSelected = stampSize === sz.id
                    return (
                      <button
                        key={sz.id}
                        type="button"
                        aria-label={sz.label}
                        aria-pressed={isSelected}
                        onClick={() => setStampSize(sz.id)}
                        className={`min-h-8 min-w-8 px-2 rounded-lg font-extrabold text-xs transition cursor-pointer ${
                          isSelected
                            ? 'bg-pink-500 text-white shadow-xs'
                            : 'text-slate-700 hover:bg-pink-50'
                        }`}
                      >
                        {sz.short}
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Bottom Dock */}
      <footer
        aria-label="Drawing tools"
        className="bg-white/95 border-t border-slate-200 px-2.5 sm:px-3.5 py-1.5"
        style={{
          paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(0.625rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(0.625rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="max-w-7xl mx-auto flex flex-nowrap overflow-x-auto sm:overflow-visible sm:flex-wrap items-center justify-start sm:justify-center xl:justify-between gap-2">
          {/* Tools */}
          <div
            role="group"
            aria-label="Tools"
            className="flex items-center gap-1 shrink-0"
          >
            {TOOLS.map((tool) => {
              const Icon = tool.icon
              const isSelected = activeTool === tool.id
              const hasSubBar =
                tool.id === 'shape' ||
                tool.id === 'text' ||
                tool.id === 'stamp'
              return (
                <button
                  key={tool.id}
                  type="button"
                  aria-label={tool.label}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (hasSubBar) {
                      if (activeTool === tool.id) {
                        setIsSubBarOpen((prev) => !prev)
                      } else {
                        setActiveTool(tool.id)
                        setIsSubBarOpen(true)
                      }
                    } else {
                      setActiveTool(tool.id)
                      setIsSubBarOpen(false)
                    }
                  }}
                  className={`min-h-9 min-w-9 px-2.5 rounded-xl border-2 font-bold text-xs inline-flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer ${
                    isSelected
                      ? tool.activeClasses
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {tool.id === 'stamp' && isSelected ? (
                    <span className="text-base leading-none" aria-hidden="true">
                      {stampEmoji}
                    </span>
                  ) : (
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden md:inline">{tool.label}</span>
                </button>
              )
            })}
          </div>

          {/* Thickness Selector: 4 Visual Dots + Fine Slider */}
          <div
            role="group"
            aria-label="Brush thickness"
            className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0"
          >
            <div className="flex items-center gap-0.5">
              {BRUSH_SIZES.map((size) => {
                const isSelected = thickness === size.value
                return (
                  <button
                    key={size.id}
                    type="button"
                    aria-label={`${size.label} thickness`}
                    aria-pressed={isSelected}
                    onClick={() => setThickness(size.value)}
                    className={`min-h-8 min-w-8 rounded-lg inline-flex items-center justify-center transition active:scale-95 cursor-pointer ${
                      isSelected
                        ? 'bg-white shadow-sm ring-2 ring-sky-500'
                        : 'hover:bg-white/70'
                    }`}
                  >
                    <span
                      className={`${size.dotClass} rounded-full border border-slate-300 block`}
                      style={{
                        backgroundColor:
                          activeTool === 'eraser' ? '#94a3b8' : activeColor,
                      }}
                      aria-hidden="true"
                    />
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-1.5 px-1.5">
              <label htmlFor="thickness-slider" className="sr-only">
                Fine brush thickness
              </label>
              <input
                id="thickness-slider"
                type="range"
                min={2}
                max={48}
                step={1}
                value={thickness}
                onChange={(e) => setThickness(Number(e.target.value))}
                className="w-20 sm:w-24 min-h-8 accent-sky-500 cursor-pointer"
              />
              <span className="text-[11px] font-bold text-slate-600 w-6 text-right tabular-nums">
                {thickness}
              </span>
            </div>
          </div>

          {/* Color Toolbar: 7 Main Swatches + Multicolor "+" Popover Trigger */}
          <div
            role="group"
            aria-label="Colors"
            className="flex items-center gap-1.5 shrink-0"
          >
            {MAIN_COLORS.map((color) => {
              const isSelected =
                activeColor.toLowerCase() === color.hex.toLowerCase() &&
                activeTool !== 'eraser'
              return (
                <button
                  key={color.id}
                  type="button"
                  aria-label={color.label}
                  aria-pressed={isSelected}
                  onClick={() => selectColor(color.hex)}
                  className={`min-h-8 min-w-8 sm:min-h-9 sm:min-w-9 rounded-full transition active:scale-95 cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'ring-3 ring-sky-500 ring-offset-1 scale-105'
                      : 'ring-2 ring-slate-200 hover:scale-105'
                  }`}
                  style={{ backgroundColor: color.hex }}
                />
              )
            })}

            <button
              type="button"
              popoverTarget="color-palette-popover"
              aria-label="More colors"
              className={`min-h-8 min-w-8 sm:min-h-9 sm:min-w-9 rounded-full transition active:scale-95 cursor-pointer inline-flex items-center justify-center text-white shadow-sm ${
                !isMainColor && activeTool !== 'eraser'
                  ? 'ring-3 ring-sky-500 ring-offset-1 scale-105'
                  : 'ring-2 ring-slate-200 hover:scale-105'
              }`}
              style={{
                background:
                  'conic-gradient(#ef4444, #f97316, #facc15, #22c55e, #3b82f6, #a855f7, #ec4899, #ef4444)',
              }}
            >
              <span className="w-5 h-5 rounded-full bg-white/90 text-slate-800 inline-flex items-center justify-center shadow-xs">
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              </span>
            </button>

            {/* Floating Expanded Color Palette Popover */}
            <div
              ref={colorPopoverRef}
              id="color-palette-popover"
              popover="auto"
              aria-label="More colors palette"
              className="dock-popover rounded-2xl bg-white p-3 shadow-2xl border-2 border-slate-200 w-[min(90vw,18rem)]"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold text-slate-800">
                  Pick a Color
                </span>
                <span
                  className="w-5 h-5 rounded-full border-2 border-slate-200 shadow-xs"
                  style={{ backgroundColor: activeColor }}
                  aria-hidden="true"
                />
              </div>

              <div className="grid grid-cols-6 gap-1.5 mb-3">
                {EXPANDED_COLORS.map((color) => {
                  const isSelected =
                    activeColor.toLowerCase() === color.hex.toLowerCase() &&
                    activeTool !== 'eraser'
                  return (
                    <button
                      key={color.id}
                      type="button"
                      aria-label={color.label}
                      aria-pressed={isSelected}
                      onClick={() => {
                        selectColor(color.hex)
                        colorPopoverRef.current?.hidePopover()
                      }}
                      className={`min-h-8 min-w-8 rounded-full transition active:scale-95 cursor-pointer ${
                        isSelected
                          ? 'ring-3 ring-sky-500 ring-offset-1 scale-105'
                          : 'ring-2 ring-slate-200 hover:scale-105'
                      }`}
                      style={{ backgroundColor: color.hex }}
                    />
                  )
                })}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200">
                <label
                  htmlFor="custom-color-wheel"
                  className="text-xs font-bold text-slate-700"
                >
                  Custom Color
                </label>
                <input
                  id="custom-color-wheel"
                  type="color"
                  value={activeColor}
                  onChange={(e) => selectColor(e.target.value)}
                  className="min-h-8 min-w-12 p-0.5 rounded-lg border-2 border-slate-200 bg-white cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </footer>
      </div>

      <GalleryModal
        isOpen={isGalleryOpen}
        drawings={drawings}
        activeDrawingId={activeDrawingId}
        onClose={() => setIsGalleryOpen(false)}
        onSelectDrawing={handleSelectDrawing}
        onNewDrawing={handleNewDrawing}
        onRenameDrawing={handleRenameDrawing}
        onDeleteDrawing={handleDeleteDrawing}
      />

      <ShareModal
        isOpen={isShareOpen}
        previewUrl={sharePreviewUrl}
        getPngBlob={() =>
          canvasHandleRef.current?.exportPngBlob() ?? Promise.resolve(null)
        }
        onClose={() => setIsShareOpen(false)}
      />

      <dialog
        ref={clearDialogRef}
        aria-labelledby="clear-dialog-title"
        onCancel={(e) => {
          e.preventDefault()
          setIsClearConfirmOpen(false)
        }}
        onClick={(e) => {
          if (e.target === clearDialogRef.current) {
            setIsClearConfirmOpen(false)
          }
        }}
        className="m-auto w-[min(88vw,19rem)] rounded-2xl bg-white p-4 shadow-2xl border-2 border-slate-200 backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs text-center"
      >
        <h2
          id="clear-dialog-title"
          className="text-base font-extrabold text-slate-800 mb-1.5"
        >
          Clear Canvas?
        </h2>
        <p className="text-xs text-slate-600 mb-4">
          This will erase your current drawing. You can still tap Undo to bring
          it back!
        </p>
        <div className="flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsClearConfirmOpen(false)}
            className="min-h-9 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmClear}
            className="min-h-9 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-sm transition cursor-pointer"
          >
            Yes, Clear
          </button>
        </div>
      </dialog>
    </div>
  )
}

export default App
