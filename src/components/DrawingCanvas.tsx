import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from 'react'
import { Check, RotateCcw } from 'lucide-react'
import {
  drawShape,
  type ShapeFillMode,
  type ShapeType,
} from '../utils/drawShapes'
import { floodFillCanvas } from '../utils/floodFill'

export type DrawingTool =
  | 'pen'
  | 'calligraphy'
  | 'marker'
  | 'highlighter'
  | 'chalk'
  | 'eraser'
  | 'fill'
  | 'stamp'
  | 'shape'
  | 'text'

export type TextSizeId = 'sm' | 'md' | 'lg'
export type StampSizeId = 'sm' | 'md' | 'lg'
export type PaperStyle = 'plain' | 'lined' | 'dots' | 'graph'

const TEXT_SIZE_PX: Record<TextSizeId, number> = {
  sm: 22,
  md: 34,
  lg: 50,
}

const STAMP_SIZE_PX: Record<StampSizeId, number> = {
  sm: 44,
  md: 72,
  lg: 108,
}

export interface DrawingCanvasHandle {
  undo: () => void
  redo: () => void
  exportDrawing: () => {
    dataUrl: string
    previewUrl: string
    thumbnailUrl: string
  } | null
  exportPngBlob: () => Promise<Blob | null>
  loadDataUrl: (dataUrl: string) => Promise<void>
  clearCanvas: (preserveHistory?: boolean) => void
}

interface HistoryEntry {
  url: string
  cssWidth: number
  cssHeight: number
}

interface Point {
  x: number
  y: number
}

interface FloatingTextState {
  x: number
  y: number
  value: string
}

interface DrawingCanvasProps {
  ref?: Ref<DrawingCanvasHandle>
  tool: DrawingTool
  color: string
  thickness: number
  shapeType: ShapeType
  shapeFillMode: ShapeFillMode
  textSize: TextSizeId
  stampEmoji: string
  stampSize: StampSizeId
  paperStyle: PaperStyle
  onTextSizeChange?: (size: TextSizeId) => void
  onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void
  onCanvasChange?: () => void
}

const MAX_HISTORY = 30
const KID_FONT_FAMILY =
  "ui-rounded, 'SF Pro Rounded', 'Comic Sans MS', system-ui, -apple-system, sans-serif"

export function DrawingCanvas({
  ref,
  tool,
  color,
  thickness,
  shapeType,
  shapeFillMode,
  textSize,
  stampEmoji,
  stampSize,
  paperStyle,
  onTextSizeChange,
  onHistoryChange,
  onCanvasChange,
}: DrawingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const snapshotCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const backingCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const textInputRef = useRef<HTMLInputElement>(null)

  const isDrawingRef = useRef(false)
  const activePointerIdRef = useRef<number | null>(null)
  const hasDrawnRef = useRef(false)
  const touchPointersRef = useRef<Map<number, Point>>(new Map())
  const isPinchingRef = useRef(false)
  const pinchPrevRef = useRef<{ dist: number; mid: Point } | null>(null)
  const pointsRef = useRef<Point[]>([])
  const penWidthsRef = useRef<number[]>([])
  const penLastTimeRef = useRef<number>(0)
  const penSmoothedVelocityRef = useRef<number>(0)
  const penStrokeDistanceRef = useRef<number>(0)
  const shapeStartRef = useRef<Point | null>(null)
  const shapeEndRef = useRef<Point | null>(null)
  const lastPointerPosRef = useRef<Point | null>(null)
  const isPointerInsideRef = useRef(false)
  const activeDrawKeyRef = useRef<'shift' | 'd' | null>(null)
  const [isKeyDrawing, setIsKeyDrawing] = useState(false)
  const cssSizeRef = useRef<{ width: number; height: number }>({
    width: 0,
    height: 0,
  })
  const [containerSize, setContainerSize] = useState<{
    width: number
    height: number
  }>({ width: 0, height: 0 })
  const [canvasCssSize, setCanvasCssSize] = useState<{
    width: number
    height: number
  }>({ width: 0, height: 0 })
  const [isCoarseDevice, setIsCoarseDevice] = useState<boolean>(false)
  const [viewTransform, setViewTransform] = useState<{
    userScale: number
    panX: number
    panY: number
  }>({ userScale: 1, panX: 0, panY: 0 })
  const viewTransformRef = useRef(viewTransform)
  useEffect(() => {
    viewTransformRef.current = viewTransform
  }, [viewTransform])

  const [floatingText, setFloatingText] = useState<FloatingTextState | null>(
    null,
  )

  const historyRef = useRef<HistoryEntry[]>([])
  const historyIndexRef = useRef<number>(-1)
  const restoreSeqRef = useRef<number>(0)
  const onHistoryChangeRef = useRef(onHistoryChange)
  const onCanvasChangeRef = useRef(onCanvasChange)

  useEffect(() => {
    onHistoryChangeRef.current = onHistoryChange
  }, [onHistoryChange])

  useEffect(() => {
    onCanvasChangeRef.current = onCanvasChange
  }, [onCanvasChange])

  const drawPaperOverlay = (
    targetCtx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    style: PaperStyle,
  ) => {
    if (style === 'plain') return
    targetCtx.save()
    targetCtx.globalCompositeOperation = 'multiply'

    if (style === 'lined') {
      targetCtx.strokeStyle = 'rgba(147, 197, 253, 0.55)'
      targetCtx.lineWidth = 1
      for (let y = 36; y < cssH; y += 36) {
        targetCtx.beginPath()
        targetCtx.moveTo(0, y)
        targetCtx.lineTo(cssW, y)
        targetCtx.stroke()
      }
    } else if (style === 'dots') {
      targetCtx.fillStyle = 'rgba(148, 163, 184, 0.55)'
      for (let y = 14; y < cssH; y += 28) {
        for (let x = 14; x < cssW; x += 28) {
          targetCtx.beginPath()
          targetCtx.arc(x, y, 1.5, 0, Math.PI * 2)
          targetCtx.fill()
        }
      }
    } else if (style === 'graph') {
      targetCtx.strokeStyle = 'rgba(147, 197, 253, 0.5)'
      targetCtx.lineWidth = 1
      for (let x = 28; x < cssW; x += 28) {
        targetCtx.beginPath()
        targetCtx.moveTo(x, 0)
        targetCtx.lineTo(x, cssH)
        targetCtx.stroke()
      }
      for (let y = 28; y < cssH; y += 28) {
        targetCtx.beginPath()
        targetCtx.moveTo(0, y)
        targetCtx.lineTo(cssW, y)
        targetCtx.stroke()
      }
    }

    targetCtx.restore()
  }

  const notifyHistory = () => {
    const idx = historyIndexRef.current
    const len = historyRef.current.length
    onHistoryChangeRef.current?.(idx > 0, idx >= 0 && idx < len - 1)
  }

  const pushHistory = (notifyChange = true) => {
    const canvas = canvasRef.current
    if (!canvas || canvas.width === 0 || canvas.height === 0) return

    const dpr = window.devicePixelRatio || 1
    const snapshotUrl = canvas.toDataURL('image/png')
    const entry: HistoryEntry = {
      url: snapshotUrl,
      cssWidth: cssSizeRef.current.width || canvas.width / dpr,
      cssHeight: cssSizeRef.current.height || canvas.height / dpr,
    }
    const nextHistory = historyRef.current.slice(0, historyIndexRef.current + 1)
    nextHistory.push(entry)

    if (nextHistory.length > MAX_HISTORY) {
      nextHistory.shift()
    }

    historyRef.current = nextHistory
    historyIndexRef.current = nextHistory.length - 1
    notifyHistory()
    if (notifyChange) {
      hasDrawnRef.current = true
      onCanvasChangeRef.current?.()
    }
  }

  const restoreHistorySnapshot = (
    entry: HistoryEntry,
    notifyChangeAfterLoad = false,
  ) => {
    const seq = ++restoreSeqRef.current
    const img = new Image()
    img.onload = () => {
      if (seq !== restoreSeqRef.current) return
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return

      const dpr = window.devicePixelRatio || 1
      const targetCssW = cssSizeRef.current.width || canvas.width / dpr
      const targetCssH = cssSizeRef.current.height || canvas.height / dpr

      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, targetCssW, targetCssH)
      ctx.drawImage(img, 0, 0, entry.cssWidth, entry.cssHeight)
      ctx.restore()
      backingCanvasRef.current = null
      if (notifyChangeAfterLoad) {
        onCanvasChangeRef.current?.()
      }
    }
    img.src = entry.url
  }

  useImperativeHandle(ref, () => ({
    undo: () => {
      if (historyIndexRef.current <= 0) return
      historyIndexRef.current -= 1
      restoreHistorySnapshot(historyRef.current[historyIndexRef.current], true)
      notifyHistory()
    },
    redo: () => {
      if (historyIndexRef.current >= historyRef.current.length - 1) return
      historyIndexRef.current += 1
      restoreHistorySnapshot(historyRef.current[historyIndexRef.current], true)
      notifyHistory()
    },
    exportDrawing: () => {
      const canvas = canvasRef.current
      if (!canvas || canvas.width === 0 || canvas.height === 0) return null

      const dataUrl = canvas.toDataURL('image/png')
      const dpr = window.devicePixelRatio || 1
      const cssW = cssSizeRef.current.width || canvas.width / dpr
      const cssH = cssSizeRef.current.height || canvas.height / dpr

      let previewUrl = dataUrl
      if (paperStyle !== 'plain') {
        const previewCanvas = document.createElement('canvas')
        previewCanvas.width = canvas.width
        previewCanvas.height = canvas.height
        const pCtx = previewCanvas.getContext('2d')
        if (pCtx) {
          pCtx.fillStyle = '#ffffff'
          pCtx.fillRect(0, 0, previewCanvas.width, previewCanvas.height)
          pCtx.drawImage(canvas, 0, 0)
          pCtx.scale(dpr, dpr)
          drawPaperOverlay(pCtx, cssW, cssH, paperStyle)
          previewUrl = previewCanvas.toDataURL('image/png')
        }
      }

      const maxThumbWidth = 360
      const scale = Math.min(1, maxThumbWidth / canvas.width)
      const thumbW = Math.max(1, Math.round(canvas.width * scale))
      const thumbH = Math.max(1, Math.round(canvas.height * scale))
      const thumbCanvas = document.createElement('canvas')
      thumbCanvas.width = thumbW
      thumbCanvas.height = thumbH
      const thumbCtx = thumbCanvas.getContext('2d')
      if (thumbCtx) {
        thumbCtx.fillStyle = '#ffffff'
        thumbCtx.fillRect(0, 0, thumbW, thumbH)
        thumbCtx.drawImage(canvas, 0, 0, thumbW, thumbH)
        if (paperStyle !== 'plain') {
          thumbCtx.save()
          thumbCtx.scale(thumbW / cssW, thumbH / cssH)
          drawPaperOverlay(thumbCtx, cssW, cssH, paperStyle)
          thumbCtx.restore()
        }
      }
      const thumbnailUrl = thumbCanvas.toDataURL('image/webp', 0.82)

      return { dataUrl, previewUrl, thumbnailUrl }
    },
    exportPngBlob: () =>
      new Promise((resolve) => {
        const canvas = canvasRef.current
        if (!canvas || canvas.width === 0 || canvas.height === 0) {
          resolve(null)
          return
        }
        const exportCanvas = document.createElement('canvas')
        exportCanvas.width = canvas.width
        exportCanvas.height = canvas.height
        const exportCtx = exportCanvas.getContext('2d')
        if (!exportCtx) {
          resolve(null)
          return
        }
        exportCtx.fillStyle = '#ffffff'
        exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height)
        exportCtx.drawImage(canvas, 0, 0)

        if (paperStyle !== 'plain') {
          const dpr = window.devicePixelRatio || 1
          exportCtx.save()
          exportCtx.scale(dpr, dpr)
          drawPaperOverlay(
            exportCtx,
            exportCanvas.width / dpr,
            exportCanvas.height / dpr,
            paperStyle,
          )
          exportCtx.restore()
        }

        exportCanvas.toBlob((blob) => resolve(blob), 'image/png')
      }),
    loadDataUrl: (dataUrl: string) =>
      new Promise((resolve) => {
        const seq = ++restoreSeqRef.current
        const img = new Image()
        img.onload = () => {
          if (seq !== restoreSeqRef.current) {
            resolve()
            return
          }
          const canvas = canvasRef.current
          const ctx = canvas?.getContext('2d')
          if (!canvas || !ctx) {
            resolve()
            return
          }
          const { width: cssWidth, height: cssHeight } = cssSizeRef.current
          const dpr = window.devicePixelRatio || 1
          const targetCssW = cssWidth || canvas.width / dpr
          const targetCssH = cssHeight || canvas.height / dpr

          ctx.save()
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, targetCssW, targetCssH)

          const scale = Math.min(
            targetCssW / img.width,
            targetCssH / img.height,
          )
          const drawW = img.width * scale
          const drawH = img.height * scale
          const offsetX = (targetCssW - drawW) / 2
          const offsetY = (targetCssH - drawH) / 2
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH)
          ctx.restore()
          backingCanvasRef.current = null
          hasDrawnRef.current = true

          historyRef.current = []
          historyIndexRef.current = -1
          pushHistory(false)
          resolve()
        }
        img.onerror = () => resolve()
        img.src = dataUrl
      }),
    clearCanvas: (preserveHistory = false) => {
      restoreSeqRef.current += 1
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return

      const { width: cssWidth, height: cssHeight } = cssSizeRef.current
      const dpr = window.devicePixelRatio || 1
      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(
        0,
        0,
        cssWidth || canvas.width / dpr,
        cssHeight || canvas.height / dpr,
      )
      ctx.restore()
      backingCanvasRef.current = null

      setFloatingText(null)
      if (preserveHistory) {
        pushHistory(true)
      } else {
        hasDrawnRef.current = false
        setViewTransform({ userScale: 1, panX: 0, panY: 0 })
        historyRef.current = []
        historyIndexRef.current = -1
        pushHistory(false)
      }
    },
  }))

  // Focus floating text input when it opens
  useEffect(() => {
    if (tool === 'text' && floatingText) {
      textInputRef.current?.focus()
    }
  }, [tool, floatingText])

  // Handle high-DPI scaling and resize without wiping the current drawing
  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const resizeCanvas = () => {
      if (window.matchMedia?.('print').matches) return
      const rect = container.getBoundingClientRect()
      const cssWidth = Math.max(1, Math.floor(rect.width))
      const cssHeight = Math.max(1, Math.floor(rect.height))
      setContainerSize({ width: cssWidth, height: cssHeight })

      const isCoarsePointer =
        window.matchMedia?.('(pointer: coarse)').matches ?? false
      setIsCoarseDevice(isCoarsePointer)
      const prevWidth = cssSizeRef.current.width
      const prevHeight = cssSizeRef.current.height

      // On touch devices with active artwork, lock the logical canvas dimensions
      // across portrait/landscape rotations and contain-fit it so nothing clips.
      if (
        hasDrawnRef.current &&
        isCoarsePointer &&
        canvas.width > 0 &&
        canvas.height > 0 &&
        prevWidth > 0 &&
        prevHeight > 0
      ) {
        setViewTransform({ userScale: 1, panX: 0, panY: 0 })
        return
      }

      const dpr = window.devicePixelRatio || 1
      const targetWidth = Math.round(cssWidth * dpr)
      const targetHeight = Math.round(cssHeight * dpr)

      if (canvas.width === targetWidth && canvas.height === targetHeight) {
        setCanvasCssSize({ width: cssWidth, height: cssHeight })
        return
      }

      if (canvas.width > 0 && canvas.height > 0 && prevWidth > 0 && prevHeight > 0) {
        if (!backingCanvasRef.current) {
          backingCanvasRef.current = document.createElement('canvas')
        }
        const backing = backingCanvasRef.current
        const nextBackingW = Math.max(backing.width, canvas.width, targetWidth)
        const nextBackingH = Math.max(backing.height, canvas.height, targetHeight)

        if (backing.width !== nextBackingW || backing.height !== nextBackingH) {
          const prevBacking = document.createElement('canvas')
          prevBacking.width = backing.width
          prevBacking.height = backing.height
          if (backing.width > 0 && backing.height > 0) {
            prevBacking.getContext('2d')?.drawImage(backing, 0, 0)
          }
          backing.width = nextBackingW
          backing.height = nextBackingH
          const bCtx = backing.getContext('2d')
          if (bCtx) {
            bCtx.fillStyle = '#ffffff'
            bCtx.fillRect(0, 0, nextBackingW, nextBackingH)
            if (prevBacking.width > 0 && prevBacking.height > 0) {
              bCtx.drawImage(prevBacking, 0, 0)
            }
          }
        }

        const bCtx = backing.getContext('2d')
        if (bCtx) {
          bCtx.drawImage(canvas, 0, 0)
        }
      }

      canvas.width = targetWidth
      canvas.height = targetHeight
      cssSizeRef.current = { width: cssWidth, height: cssHeight }
      setCanvasCssSize({ width: cssWidth, height: cssHeight })

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, cssWidth, cssHeight)

      if (backingCanvasRef.current && backingCanvasRef.current.width > 0) {
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.drawImage(backingCanvasRef.current, 0, 0)
        ctx.restore()
      }

      if (historyRef.current.length === 0) {
        pushHistory(false)
      }
    }

    resizeCanvas()

    const observer = new ResizeObserver(() => {
      resizeCanvas()
    })
    observer.observe(container)

    return () => {
      observer.disconnect()
    }
  }, [])

  const hasStageSize =
    containerSize.width > 0 &&
    containerSize.height > 0 &&
    canvasCssSize.width > 0 &&
    canvasCssSize.height > 0
  const fitScale = hasStageSize
    ? isCoarseDevice
      ? containerSize.width / canvasCssSize.width
      : Math.min(
          1,
          containerSize.width / canvasCssSize.width,
          containerSize.height / canvasCssSize.height,
        )
    : 1
  const totalScale = fitScale * viewTransform.userScale
  const fittedW = hasStageSize ? canvasCssSize.width * fitScale : 0
  const fittedH = hasStageSize ? canvasCssSize.height * fitScale : 0
  const baseOffsetX = hasStageSize
    ? Math.max(0, (containerSize.width - fittedW) / 2)
    : 0
  const baseOffsetY = hasStageSize
    ? Math.max(0, (containerSize.height - fittedH) / 2)
    : 0
  const stageTx = baseOffsetX + viewTransform.panX
  const stageTy = baseOffsetY + viewTransform.panY

  const getContainerPoint = (
    e: React.PointerEvent<HTMLElement>,
  ): Point => {
    const container = containerRef.current!
    const rect = container.getBoundingClientRect()
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    }
  }

  const clientToLocalPoint = (clientX: number, clientY: number): Point => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const scaleX =
      rect.width > 0 && cssSizeRef.current.width > 0
        ? cssSizeRef.current.width / rect.width
        : 1
    const scaleY =
      rect.height > 0 && cssSizeRef.current.height > 0
        ? cssSizeRef.current.height / rect.height
        : 1
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    }
  }

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point =>
    clientToLocalPoint(e.clientX, e.clientY)

  const commitFloatingText = (stateToCommit?: FloatingTextState | null) => {
    const target = stateToCommit ?? floatingText
    if (!target) return

    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    const trimmed = target.value.trim()

    if (!trimmed || !canvas || !ctx) {
      setFloatingText(null)
      return
    }

    const fontPx = TEXT_SIZE_PX[textSize]
    const inputEl = textInputRef.current
    let drawX = target.x
    let drawY = target.y
    let useMiddleBaseline = false

    if (inputEl && stageRef.current) {
      const stageRect = stageRef.current.getBoundingClientRect()
      const inputRect = inputEl.getBoundingClientRect()
      const computed = window.getComputedStyle(inputEl)
      const borderLeft = parseFloat(computed.borderLeftWidth) || 0
      const paddingLeft = parseFloat(computed.paddingLeft) || 0
      const borderTop = parseFloat(computed.borderTopWidth) || 0
      const paddingTop = parseFloat(computed.paddingTop) || 0
      const borderBottom = parseFloat(computed.borderBottomWidth) || 0
      const paddingBottom = parseFloat(computed.paddingBottom) || 0
      const currentScale = totalScale || 1

      drawX =
        (inputRect.left - stageRect.left) / currentScale +
        borderLeft +
        paddingLeft -
        inputEl.scrollLeft
      const contentTop =
        (inputRect.top - stageRect.top) / currentScale + borderTop + paddingTop
      const contentBottom =
        (inputRect.bottom - stageRect.top) / currentScale -
        borderBottom -
        paddingBottom
      drawY = (contentTop + contentBottom) / 2
      useMiddleBaseline = true
    }

    setFloatingText(null)

    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.fillStyle = color
    ctx.font = `700 ${fontPx}px ${KID_FONT_FAMILY}`
    ctx.textBaseline = useMiddleBaseline ? 'middle' : 'top'
    ctx.fillText(trimmed, drawX, drawY)
    ctx.restore()

    pushHistory()
  }

  const scatterChalk = (
    ctx: CanvasRenderingContext2D,
    from: Point,
    to: Point,
    strokeWidth: number,
    strokeColor: string,
  ) => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const dist = Math.hypot(dx, dy)
    const steps = Math.max(1, Math.ceil(dist / 2))
    const radius = Math.max(2, strokeWidth * 0.65)
    const dotsPerStep = Math.max(6, Math.round(strokeWidth * 0.9))

    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = strokeColor

    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const cx = from.x + dx * t
      const cy = from.y + dy * t

      for (let i = 0; i < dotsPerStep; i++) {
        const angle = Math.random() * Math.PI * 2
        const r = radius * Math.sqrt(Math.random())
        const px = cx + Math.cos(angle) * r
        const py = cy + Math.sin(angle) * r
        const dotSize = 0.7 + Math.random() * 1.4

        ctx.globalAlpha = 0.25 + Math.random() * 0.55
        ctx.beginPath()
        ctx.arc(px, py, dotSize, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    ctx.restore()
  }

  const strokeSmoothPath = (
    ctx: CanvasRenderingContext2D,
    points: Point[],
    strokeColor: string,
    lineWidth: number,
    alpha: number,
    composite: GlobalCompositeOperation,
  ) => {
    if (points.length === 0) return

    ctx.save()
    ctx.globalCompositeOperation = composite
    ctx.globalAlpha = alpha
    ctx.strokeStyle = strokeColor
    ctx.fillStyle = strokeColor
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    if (points.length === 1) {
      ctx.beginPath()
      ctx.arc(points[0].x, points[0].y, lineWidth / 2, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      return
    }

    ctx.beginPath()
    ctx.moveTo(points[0].x, points[0].y)

    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2
      const midY = (points[i].y + points[i + 1].y) / 2
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY)
    }

    const last = points[points.length - 1]
    ctx.lineTo(last.x, last.y)
    ctx.stroke()
    ctx.restore()
  }

  /** Samples along a linear or quadratic curve segment and stamps at each step. */
  const stampCurveSegment = (
    ctx: CanvasRenderingContext2D,
    p0: Point,
    cp: Point | null,
    p1: Point,
    strokeColor: string,
    stepSize: number,
    stamp: (x: number, y: number, t: number) => void,
  ) => {
    const approxLen = cp
      ? Math.hypot(cp.x - p0.x, cp.y - p0.y) +
        Math.hypot(p1.x - cp.x, p1.y - cp.y)
      : Math.hypot(p1.x - p0.x, p1.y - p0.y)
    const steps = Math.max(4, Math.ceil(approxLen / stepSize))

    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.fillStyle = strokeColor

    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      let x: number
      let y: number

      if (cp) {
        const inv = 1 - t
        x = inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x
        y = inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y
      } else {
        x = p0.x + (p1.x - p0.x) * t
        y = p0.y + (p1.y - p0.y) * t
      }

      stamp(x, y, t)
    }

    ctx.restore()
  }

  const drawVariableWidthSegment = (
    ctx: CanvasRenderingContext2D,
    p0: Point,
    cp: Point | null,
    p1: Point,
    w0: number,
    w1: number,
    strokeColor: string,
  ) => {
    stampCurveSegment(ctx, p0, cp, p1, strokeColor, 1.5, (x, y, t) => {
      const radius = (w0 + (w1 - w0) * t) / 2
      ctx.beginPath()
      ctx.arc(x, y, Math.max(0.5, radius), 0, Math.PI * 2)
      ctx.fill()
    })
  }

  /** Strokes a continuous 45°-angled chisel nib curve via anisotropic nib transform. */
  const drawCalligraphySegment = (
    ctx: CanvasRenderingContext2D,
    p0: Point,
    cp: Point | null,
    p1: Point,
    strokeColor: string,
    baseThickness: number,
  ) => {
    const nibRadius = Math.max(3, baseThickness * 0.72)
    const thinRadius = Math.max(0.8, baseThickness * 0.14)

    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1

    if (!cp && p0.x === p1.x && p0.y === p1.y) {
      ctx.fillStyle = strokeColor
      ctx.beginPath()
      ctx.ellipse(p0.x, p0.y, nibRadius, thinRadius, -Math.PI / 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      return
    }

    const toNib = (pt: Point): Point => ({
      x: ((pt.x - pt.y) * Math.SQRT1_2) / nibRadius,
      y: ((pt.x + pt.y) * Math.SQRT1_2) / thinRadius,
    })

    ctx.strokeStyle = strokeColor
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 2
    ctx.rotate(-Math.PI / 4)
    ctx.scale(nibRadius, thinRadius)

    const q0 = toNib(p0)
    const q1 = toNib(p1)
    ctx.beginPath()
    ctx.moveTo(q0.x, q0.y)
    if (cp) {
      const qcp = toNib(cp)
      ctx.quadraticCurveTo(qcp.x, qcp.y, q1.x, q1.y)
    } else {
      ctx.lineTo(q1.x, q1.y)
    }
    ctx.stroke()
    ctx.restore()
  }

  const captureSnapshot = (canvas: HTMLCanvasElement) => {
    if (!snapshotCanvasRef.current) {
      snapshotCanvasRef.current = document.createElement('canvas')
    }
    const snap = snapshotCanvasRef.current
    snap.width = canvas.width
    snap.height = canvas.height
    const snapCtx = snap.getContext('2d')
    if (snapCtx) {
      snapCtx.clearRect(0, 0, snap.width, snap.height)
      snapCtx.drawImage(canvas, 0, 0)
    }
  }

  const restoreSnapshot = (ctx: CanvasRenderingContext2D) => {
    const snap = snapshotCanvasRef.current
    if (!snap) return
    const { width, height } = cssSizeRef.current
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(snap, 0, 0, width, height)
    ctx.restore()
  }

  const drawToolStroke = (ctx: CanvasRenderingContext2D, points: Point[]) => {
    switch (tool) {
      case 'pen':
        strokeSmoothPath(ctx, points, color, thickness, 1, 'source-over')
        break
      case 'eraser':
        strokeSmoothPath(
          ctx,
          points,
          '#ffffff',
          Math.max(8, thickness * 1.4),
          1,
          'source-over',
        )
        break
      case 'marker':
        restoreSnapshot(ctx)
        strokeSmoothPath(
          ctx,
          points,
          color,
          Math.max(4, thickness * 1.5),
          0.85,
          'source-over',
        )
        break
      case 'highlighter':
        restoreSnapshot(ctx)
        strokeSmoothPath(
          ctx,
          points,
          color,
          Math.max(12, thickness * 2.4),
          0.35,
          'multiply',
        )
        break
      case 'chalk': {
        if (points.length === 1) {
          scatterChalk(ctx, points[0], points[0], thickness, color)
        } else {
          const prev = points[points.length - 2]
          const curr = points[points.length - 1]
          scatterChalk(ctx, prev, curr, thickness, color)
        }
        break
      }
    }
  }

  const startStrokeAt = (
    point: Point,
    timeStamp: number,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D,
  ) => {
    if (tool === 'text') {
      if (floatingText) {
        commitFloatingText(floatingText)
        return
      }
      const { width, height } = cssSizeRef.current
      const fontPx = TEXT_SIZE_PX[textSize]
      const clampedX = Math.max(
        4,
        Math.min(point.x - 10, Math.max(4, width - 220)),
      )
      const clampedY = Math.max(
        4,
        Math.min(point.y - fontPx / 2 - 4, Math.max(4, height - fontPx - 20)),
      )
      setFloatingText({ x: clampedX, y: clampedY, value: '' })
      return
    }

    if (tool === 'fill') {
      const dpr = window.devicePixelRatio || 1
      const didFill = floodFillCanvas(
        ctx,
        canvas.width,
        canvas.height,
        point.x * dpr,
        point.y * dpr,
        color,
      )
      if (didFill) {
        pushHistory()
      }
      return
    }

    if (tool === 'stamp') {
      const px = STAMP_SIZE_PX[stampSize]
      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.font = `${px}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(stampEmoji, point.x, point.y)
      ctx.restore()
      pushHistory()
      return
    }

    restoreSeqRef.current += 1
    isDrawingRef.current = true

    if (tool === 'shape') {
      captureSnapshot(canvas)
      shapeStartRef.current = point
      shapeEndRef.current = point
      return
    }

    pointsRef.current = [point]

    if (tool === 'pen') {
      const initialWidth = Math.max(1.2, thickness * 0.42)
      penWidthsRef.current = [initialWidth]
      penLastTimeRef.current = timeStamp
      penSmoothedVelocityRef.current = 0
      penStrokeDistanceRef.current = 0
      strokeSmoothPath(
        ctx,
        pointsRef.current,
        color,
        initialWidth,
        1,
        'source-over',
      )
      return
    }

    if (tool === 'calligraphy') {
      drawCalligraphySegment(ctx, point, null, point, color, thickness)
      return
    }

    if (tool === 'marker' || tool === 'highlighter') {
      captureSnapshot(canvas)
    }

    drawToolStroke(ctx, pointsRef.current)
  }

  const moveStrokeTo = (
    point: Point,
    timeStamp: number,
    ctx: CanvasRenderingContext2D,
  ) => {
    if (tool === 'shape') {
      const start = shapeStartRef.current
      if (!start) return
      shapeEndRef.current = point
      restoreSnapshot(ctx)
      drawShape(
        ctx,
        shapeType,
        start.x,
        start.y,
        point.x,
        point.y,
        color,
        thickness,
        shapeFillMode,
      )
      return
    }

    const points = pointsRef.current
    const last = points[points.length - 1]
    const dist = last ? Math.hypot(point.x - last.x, point.y - last.y) : 0
    if (last && dist < 1) {
      return
    }

    points.push(point)

    if (tool === 'pen') {
      const dt = Math.max(1, timeStamp - penLastTimeRef.current)
      const instantVelocity = dist / dt
      const smoothedVelocity =
        penSmoothedVelocityRef.current * 0.7 + instantVelocity * 0.3
      penSmoothedVelocityRef.current = smoothedVelocity
      penLastTimeRef.current = timeStamp
      penStrokeDistanceRef.current += dist

      const minScale = 0.4
      const maxScale = 1.2
      const velocityFactor = Math.min(1, smoothedVelocity / 2.2)
      const velocityWidth = Math.max(
        1.5,
        thickness * (maxScale - velocityFactor * (maxScale - minScale)),
      )

      // Smooth start-of-stroke pressure ramp over the first ~22px
      const startWidth = Math.max(1.2, thickness * 0.42)
      const entryRamp = Math.min(1, penStrokeDistanceRef.current / 22)
      const targetWidth =
        startWidth + (velocityWidth - startWidth) * entryRamp

      const widths = penWidthsRef.current
      const prevWidth = widths[widths.length - 1] ?? startWidth
      const nextWidth = prevWidth * 0.6 + targetWidth * 0.4
      widths.push(nextWidth)

      if (points.length === 2) {
        const mid = {
          x: (points[0].x + points[1].x) / 2,
          y: (points[0].y + points[1].y) / 2,
        }
        const w0 = widths[0]
        const wMid = (w0 + nextWidth) / 2
        drawVariableWidthSegment(ctx, points[0], null, mid, w0, wMid, color)
      } else {
        const p0 = points[points.length - 3]
        const p1 = points[points.length - 2]
        const p2 = points[points.length - 1]
        const startMid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }
        const endMid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
        const w0 = widths[widths.length - 3]
        const w1 = widths[widths.length - 2]
        const w2 = widths[widths.length - 1]
        drawVariableWidthSegment(
          ctx,
          startMid,
          p1,
          endMid,
          (w0 + w1) / 2,
          (w1 + w2) / 2,
          color,
        )
      }
      return
    }

    if (tool === 'calligraphy') {
      if (points.length === 2) {
        const p0 = points[0]
        const p1 = points[1]
        const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }
        drawCalligraphySegment(ctx, p0, null, mid, color, thickness)
      } else {
        const p0 = points[points.length - 3]
        const p1 = points[points.length - 2]
        const p2 = points[points.length - 1]
        const startMid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }
        const endMid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
        drawCalligraphySegment(ctx, startMid, p1, endMid, color, thickness)
      }
      return
    }

    if (tool === 'eraser') {
      if (points.length === 2) {
        strokeSmoothPath(
          ctx,
          points,
          '#ffffff',
          Math.max(8, thickness * 1.4),
          1,
          'source-over',
        )
      } else {
        const p0 = points[points.length - 3]
        const p1 = points[points.length - 2]
        const p2 = points[points.length - 1]
        const startMid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }
        const endMid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
        ctx.save()
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = 1
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = Math.max(8, thickness * 1.4)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(startMid.x, startMid.y)
        ctx.quadraticCurveTo(p1.x, p1.y, endMid.x, endMid.y)
        ctx.stroke()
        ctx.restore()
      }
      return
    }

    drawToolStroke(ctx, points)
  }

  const commitCurrentStroke = (ctx: CanvasRenderingContext2D | null) => {
    if (!isDrawingRef.current) return
    isDrawingRef.current = false
    activePointerIdRef.current = null
    activeDrawKeyRef.current = null
    setIsKeyDrawing(false)

    if (tool === 'shape') {
      const start = shapeStartRef.current
      const end = shapeEndRef.current
      shapeStartRef.current = null
      shapeEndRef.current = null

      if (ctx && start && end && Math.hypot(end.x - start.x, end.y - start.y) >= 3) {
        restoreSnapshot(ctx)
        drawShape(
          ctx,
          shapeType,
          start.x,
          start.y,
          end.x,
          end.y,
          color,
          thickness,
          shapeFillMode,
        )
        pushHistory()
      } else if (ctx) {
        restoreSnapshot(ctx)
      }
      return
    }

    const points = pointsRef.current

    if (ctx && tool === 'pen' && points.length === 1) {
      // Single tap produces a crisp full-sized dot rather than a tapered tip
      strokeSmoothPath(
        ctx,
        points,
        color,
        Math.max(2, thickness * 0.95),
        1,
        'source-over',
      )
    } else if (ctx && tool === 'pen' && points.length >= 2) {
      const pPrev = points[points.length - 2]
      const pLast = points[points.length - 1]
      const mid = { x: (pPrev.x + pLast.x) / 2, y: (pPrev.y + pLast.y) / 2 }
      const widths = penWidthsRef.current
      const wPrev = widths[widths.length - 2] ?? thickness
      const wLast = widths[widths.length - 1] ?? thickness
      const endWidth = Math.max(1.1, wLast * 0.3)
      drawVariableWidthSegment(
        ctx,
        mid,
        null,
        pLast,
        (wPrev + wLast) / 2,
        endWidth,
        color,
      )
    } else if (ctx && tool === 'calligraphy' && points.length >= 2) {
      const pPrev = points[points.length - 2]
      const pLast = points[points.length - 1]
      const mid = { x: (pPrev.x + pLast.x) / 2, y: (pPrev.y + pLast.y) / 2 }
      drawCalligraphySegment(ctx, mid, null, pLast, color, thickness)
    } else if (ctx && tool === 'eraser' && points.length >= 2) {
      const pPrev = points[points.length - 2]
      const pLast = points[points.length - 1]
      const mid = { x: (pPrev.x + pLast.x) / 2, y: (pPrev.y + pLast.y) / 2 }
      ctx.save()
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = Math.max(8, thickness * 1.4)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(mid.x, mid.y)
      ctx.lineTo(pLast.x, pLast.y)
      ctx.stroke()
      ctx.restore()
    }

    pointsRef.current = []
    pushHistory()
  }

  const startStrokeRef = useRef(startStrokeAt)
  const commitStrokeRef = useRef(commitCurrentStroke)
  const toolRef = useRef(tool)
  useEffect(() => {
    startStrokeRef.current = startStrokeAt
    commitStrokeRef.current = commitCurrentStroke
    toolRef.current = tool
  })

  // Touchpad hover-to-draw: hold Shift or D while gliding cursor to draw
  useEffect(() => {
    const getDrawKey = (e: KeyboardEvent): 'shift' | 'd' | null => {
      if (
        e.key === 'Shift' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        return 'shift'
      }
      if (e.code === 'KeyD' || e.key.toLowerCase() === 'd') return 'd'
      return null
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return

      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      if (document.querySelector('dialog[open]')) return

      const keyType = getDrawKey(e)
      if (!keyType) return

      // Only activate hover-to-draw for drag tools
      const currentTool = toolRef.current
      if (
        currentTool === 'text' ||
        currentTool === 'fill' ||
        currentTool === 'stamp'
      ) {
        return
      }

      if (
        activeDrawKeyRef.current !== null ||
        isDrawingRef.current ||
        activePointerIdRef.current !== null ||
        !isPointerInsideRef.current ||
        !lastPointerPosRef.current
      ) {
        return
      }

      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return

      activeDrawKeyRef.current = keyType
      setIsKeyDrawing(true)
      startStrokeRef.current(
        lastPointerPosRef.current,
        e.timeStamp || performance.now(),
        canvas,
        ctx,
      )
    }

    const finishKeyDraw = () => {
      if (activeDrawKeyRef.current === null) return
      activeDrawKeyRef.current = null
      setIsKeyDrawing(false)
      const ctx = canvasRef.current?.getContext('2d') ?? null
      commitStrokeRef.current(ctx)
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      const keyType = getDrawKey(e)
      if (keyType && activeDrawKeyRef.current === keyType) {
        finishKeyDraw()
      }
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        finishKeyDraw()
        if (isDrawingRef.current) {
          const ctx = canvasRef.current?.getContext('2d') ?? null
          commitStrokeRef.current(ctx)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', finishKeyDraw)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', finishKeyDraw)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  const updatePinchTransform = (pA: Point, pB: Point) => {
    const prev = pinchPrevRef.current
    const nextDist = Math.max(1, Math.hypot(pB.x - pA.x, pB.y - pA.y))
    const nextMid = { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 }

    if (!prev || !hasStageSize) {
      pinchPrevRef.current = { dist: nextDist, mid: nextMid }
      return
    }

    const current = viewTransformRef.current
    const prevTotalScale = fitScale * current.userScale
    const prevTx = baseOffsetX + current.panX
    const prevTy = baseOffsetY + current.panY

    const worldMidX = (prev.mid.x - prevTx) / prevTotalScale
    const worldMidY = (prev.mid.y - prevTy) / prevTotalScale

    const ratio = nextDist / Math.max(1, prev.dist)
    const nextUserScale = Math.min(5, Math.max(1, current.userScale * ratio))
    const nextTotalScale = fitScale * nextUserScale

    let nextTx = nextMid.x - worldMidX * nextTotalScale
    let nextTy = nextMid.y - worldMidY * nextTotalScale

    const scaledW = canvasCssSize.width * nextTotalScale
    const scaledH = canvasCssSize.height * nextTotalScale
    const canPanX = scaledW > containerSize.width + 1
    const canPanY = scaledH > containerSize.height + 1

    if (nextUserScale <= 1.01 && !canPanX && !canPanY) {
      setViewTransform({ userScale: 1, panX: 0, panY: 0 })
    } else {
      const clampedScale = nextUserScale <= 1.01 ? 1 : nextUserScale
      const effectiveTotalScale = fitScale * clampedScale
      const effW = canvasCssSize.width * effectiveTotalScale
      const effH = canvasCssSize.height * effectiveTotalScale

      if (effW <= containerSize.width) {
        nextTx = (containerSize.width - effW) / 2
      } else {
        nextTx = Math.min(0, Math.max(containerSize.width - effW, nextTx))
      }

      if (effH <= containerSize.height) {
        nextTy = (containerSize.height - effH) / 2
      } else {
        nextTy = Math.min(0, Math.max(containerSize.height - effH, nextTy))
      }

      setViewTransform({
        userScale: clampedScale,
        panX: nextTx - baseOffsetX,
        panY: nextTy - baseOffsetY,
      })
    }

    pinchPrevRef.current = { dist: nextDist, mid: nextMid }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return

    if (e.pointerType === 'touch') {
      touchPointersRef.current.set(e.pointerId, getContainerPoint(e))

      if (touchPointersRef.current.size >= 2) {
        // Cancel any in-progress 1-finger stroke and switch to 2-finger zoom/pan
        if (isDrawingRef.current) {
          isDrawingRef.current = false
          activePointerIdRef.current = null
          pointsRef.current = []
          shapeStartRef.current = null
          shapeEndRef.current = null
          const currentSnapshot = historyRef.current[historyIndexRef.current]
          if (currentSnapshot) {
            restoreHistorySnapshot(currentSnapshot)
          }
        }
        isPinchingRef.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        const [pA, pB] = Array.from(touchPointersRef.current.values())
        pinchPrevRef.current = {
          dist: Math.max(1, Math.hypot(pB.x - pA.x, pB.y - pA.y)),
          mid: { x: (pA.x + pB.x) / 2, y: (pA.y + pB.y) / 2 },
        }
        return
      }

      if (isPinchingRef.current) {
        return
      }
    }

    if (isDrawingRef.current || activePointerIdRef.current !== null) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const point = getLocalPoint(e)
    lastPointerPosRef.current = point
    isPointerInsideRef.current = true

    if (tool === 'text') {
      e.preventDefault()
    }

    if (tool !== 'text' && tool !== 'fill' && tool !== 'stamp') {
      activePointerIdRef.current = e.pointerId
      e.currentTarget.setPointerCapture(e.pointerId)
    }

    startStrokeAt(point, e.timeStamp || performance.now(), canvas, ctx)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      e.pointerType === 'touch' &&
      touchPointersRef.current.has(e.pointerId)
    ) {
      touchPointersRef.current.set(e.pointerId, getContainerPoint(e))
      if (isPinchingRef.current) {
        if (touchPointersRef.current.size >= 2) {
          const [pA, pB] = Array.from(touchPointersRef.current.values())
          updatePinchTransform(pA, pB)
        }
        return
      }
    }

    if (isPinchingRef.current) return

    const point = getLocalPoint(e)
    if (
      activePointerIdRef.current === null ||
      e.pointerId === activePointerIdRef.current
    ) {
      lastPointerPosRef.current = point
      isPointerInsideRef.current = true
    }

    if (!isDrawingRef.current) return
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return
    }
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return

    // Guard against missed keyup or missed pointerup events leaving drawing stuck
    if (activeDrawKeyRef.current === 'shift' && !e.shiftKey) {
      commitCurrentStroke(ctx)
      return
    }
    if (
      e.pointerType === 'mouse' &&
      activeDrawKeyRef.current === null &&
      (e.buttons & 1) === 0
    ) {
      commitCurrentStroke(ctx)
      return
    }

    const nativeEvt = e.nativeEvent
    const coalesced =
      typeof nativeEvt.getCoalescedEvents === 'function'
        ? nativeEvt.getCoalescedEvents()
        : null
    const samples =
      coalesced && coalesced.length > 0 ? coalesced : [nativeEvt]
    const fallbackTime = e.timeStamp || performance.now()

    for (const sample of samples) {
      const samplePoint = clientToLocalPoint(sample.clientX, sample.clientY)
      lastPointerPosRef.current = samplePoint
      moveStrokeTo(samplePoint, sample.timeStamp || fallbackTime, ctx)
    }
  }

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') {
      touchPointersRef.current.delete(e.pointerId)
      if (isPinchingRef.current) {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId)
        }
        if (touchPointersRef.current.size === 0) {
          isPinchingRef.current = false
          pinchPrevRef.current = null
        }
        return
      }
    }

    if (!isDrawingRef.current) return
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    const ctx = canvasRef.current?.getContext('2d') ?? null
    commitCurrentStroke(ctx)
  }

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') {
      touchPointersRef.current.delete(e.pointerId)
      if (isPinchingRef.current) {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId)
        }
        if (touchPointersRef.current.size === 0) {
          isPinchingRef.current = false
          pinchPrevRef.current = null
        }
        return
      }
    }

    if (!isDrawingRef.current) return
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return
    }
    isDrawingRef.current = false
    activePointerIdRef.current = null
    activeDrawKeyRef.current = null
    setIsKeyDrawing(false)
    pointsRef.current = []
    shapeStartRef.current = null
    shapeEndRef.current = null

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }

    const currentSnapshot = historyRef.current[historyIndexRef.current]
    if (currentSnapshot) {
      restoreHistorySnapshot(currentSnapshot)
    }
  }

  const isZoomedOrPanned = viewTransform.userScale > 1.02
  const isIdentityStageTransform =
    Math.abs(totalScale - 1) < 0.001 &&
    Math.abs(stageTx) < 0.5 &&
    Math.abs(stageTy) < 0.5

  return (
    <div
      ref={containerRef}
      className="phone-landscape-stage relative flex-1 w-full h-full bg-slate-200/70 rounded-none border-x-0 border-y sm:rounded-2xl shadow-sm sm:border border-slate-200/90 overflow-hidden"
    >
      <div
        ref={stageRef}
        className="relative bg-white shadow-xs"
        style={
          hasStageSize
            ? isIdentityStageTransform
              ? {
                  width: `${canvasCssSize.width}px`,
                  height: `${canvasCssSize.height}px`,
                }
              : {
                  width: `${canvasCssSize.width}px`,
                  height: `${canvasCssSize.height}px`,
                  transformOrigin: '0 0',
                  transform: `translate(${stageTx}px, ${stageTy}px) scale(${totalScale})`,
                }
            : { width: '100%', height: '100%' }
        }
      >
        <canvas
          ref={canvasRef}
          aria-label="Drawing canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={finishStroke}
          onPointerLeave={() => {
            isPointerInsideRef.current = false
          }}
          style={{ touchAction: 'none' }}
          className={`block w-full h-full touch-none ${
            tool === 'text'
              ? 'cursor-text'
              : tool === 'fill' || tool === 'stamp'
                ? 'cursor-pointer'
                : 'cursor-crosshair'
          }`}
        />

        {paperStyle !== 'plain' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 mix-blend-multiply"
            style={
              paperStyle === 'lined'
                ? {
                    backgroundImage:
                      'repeating-linear-gradient(to bottom, transparent 0, transparent 35px, rgba(147, 197, 253, 0.55) 35px, rgba(147, 197, 253, 0.55) 36px)',
                  }
                : paperStyle === 'graph'
                  ? {
                      backgroundImage:
                        'linear-gradient(to right, rgba(147, 197, 253, 0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(147, 197, 253, 0.5) 1px, transparent 1px)',
                      backgroundSize: '28px 28px',
                    }
                  : {
                      backgroundImage:
                        'radial-gradient(circle, rgba(148, 163, 184, 0.55) 1.5px, transparent 1.5px)',
                      backgroundSize: '28px 28px',
                      backgroundPosition: '14px 14px',
                    }
            }
          />
        )}

        {tool === 'text' && floatingText && (
          <div
            className="absolute flex items-center gap-1.5"
            style={{
              left: `${floatingText.x}px`,
              top: `${floatingText.y}px`,
            }}
          >
            {onTextSizeChange && (
              <div
                role="group"
                aria-label="Inline text size"
                className={`absolute left-0 flex items-center gap-1 bg-white/95 backdrop-blur-xs p-0.5 rounded-xl border border-slate-200 shadow-md ${
                  floatingText.y < 48 ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
                }`}
              >
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    aria-label={`${sz === 'sm' ? 'Small' : sz === 'md' ? 'Medium' : 'Large'} text`}
                    aria-pressed={textSize === sz}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => onTextSizeChange(sz)}
                    className={`min-h-8 min-w-8 px-2 rounded-lg font-extrabold text-xs uppercase transition cursor-pointer ${
                      textSize === sz
                        ? 'bg-teal-500 text-white'
                        : 'text-slate-700 hover:bg-teal-50'
                    }`}
                  >
                    {sz === 'sm' ? 'S' : sz === 'md' ? 'M' : 'L'}
                  </button>
                ))}
              </div>
            )}

            <input
              ref={textInputRef}
              type="text"
              aria-label="Enter text for drawing"
              placeholder="Type here..."
              value={floatingText.value}
              onChange={(e) =>
                setFloatingText((prev) =>
                  prev ? { ...prev, value: e.target.value } : null,
                )
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitFloatingText()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setFloatingText(null)
                }
              }}
              onBlur={() => commitFloatingText()}
              style={{
                color,
                fontSize: `${TEXT_SIZE_PX[textSize]}px`,
                fontFamily: KID_FONT_FAMILY,
                lineHeight: 1.15,
              }}
              className="min-w-40 max-w-[65vw] font-bold bg-white/85 backdrop-blur-xs border-2 border-sky-400 rounded-xl px-2 py-0.5 shadow-md focus:outline-none"
            />
            <button
              type="button"
              aria-label="Place text on canvas"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => commitFloatingText()}
              className="min-h-9 min-w-9 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white shadow-md inline-flex items-center justify-center cursor-pointer"
            >
              <Check className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {isKeyDrawing && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute top-3 left-3 px-3 py-1 rounded-full bg-sky-500/90 text-white text-xs font-bold shadow-sm"
        >
          Drawing (Shift / D)
        </div>
      )}

      {isZoomedOrPanned && (
        <button
          type="button"
          onClick={() => setViewTransform({ userScale: 1, panX: 0, panY: 0 })}
          aria-label="Reset zoom"
          className="absolute top-2.5 right-2.5 min-h-8 px-2.5 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-bold shadow-md inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>1×</span>
        </button>
      )}
    </div>
  )
}
