export type ShapeType =
  | 'line'
  | 'square'
  | 'circle'
  | 'triangle'
  | 'star'
  | 'arrow'
  | 'octagon'
  | 'heart'
  | 'diamond'
  | 'speech-bubble'

export type ShapeFillMode = 'outline' | 'filled'

export function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: ShapeType,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  color: string,
  lineWidth: number,
  fillMode: ShapeFillMode,
) {
  if (shape === 'line') {
    if (Math.hypot(endX - startX, endY - startY) < 2) return
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(2, lineWidth)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(startX, startY)
    ctx.lineTo(endX, endY)
    ctx.stroke()
    ctx.restore()
    return
  }

  if (shape === 'arrow') {
    const dx = endX - startX
    const dy = endY - startY
    const len = Math.hypot(dx, dy)
    if (len < 2) return

    const angle = Math.atan2(dy, dx)
    const thickness = Math.min(len * 0.45, Math.max(24, len * 0.35))
    const shaftHalf = thickness * 0.28
    const headHalf = thickness * 0.72
    const headLen = Math.min(len * 0.45, thickness * 1.1)
    const shaftEnd = len - headLen

    ctx.save()
    ctx.translate(startX, startY)
    ctx.rotate(angle)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = Math.max(2, lineWidth)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    ctx.beginPath()
    ctx.moveTo(0, -shaftHalf)
    ctx.lineTo(shaftEnd, -shaftHalf)
    ctx.lineTo(shaftEnd, -headHalf)
    ctx.lineTo(len, 0)
    ctx.lineTo(shaftEnd, headHalf)
    ctx.lineTo(shaftEnd, shaftHalf)
    ctx.lineTo(0, shaftHalf)
    ctx.closePath()

    if (fillMode === 'filled') {
      ctx.fill()
    } else {
      ctx.stroke()
    }

    ctx.restore()
    return
  }

  const x = Math.min(startX, endX)
  const y = Math.min(startY, endY)
  const w = Math.abs(endX - startX)
  const h = Math.abs(endY - startY)

  if (w < 2 && h < 2) return

  const cx = x + w / 2
  const cy = y + h / 2

  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = Math.max(2, lineWidth)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.beginPath()

  switch (shape) {
    case 'square': {
      ctx.rect(x, y, w, h)
      break
    }

    case 'circle': {
      ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2)
      break
    }

    case 'triangle': {
      ctx.moveTo(cx, y)
      ctx.lineTo(x + w, y + h)
      ctx.lineTo(x, y + h)
      ctx.closePath()
      break
    }

    case 'diamond': {
      ctx.moveTo(cx, y)
      ctx.lineTo(x + w, cy)
      ctx.lineTo(cx, y + h)
      ctx.lineTo(x, cy)
      ctx.closePath()
      break
    }

    case 'octagon': {
      const cutX = w * 0.29
      const cutY = h * 0.29
      ctx.moveTo(x + cutX, y)
      ctx.lineTo(x + w - cutX, y)
      ctx.lineTo(x + w, y + cutY)
      ctx.lineTo(x + w, y + h - cutY)
      ctx.lineTo(x + w - cutX, y + h)
      ctx.lineTo(x + cutX, y + h)
      ctx.lineTo(x, y + h - cutY)
      ctx.lineTo(x, y + cutY)
      ctx.closePath()
      break
    }

    case 'star': {
      const spikes = 5
      const outerRx = w / 2
      const outerRy = h / 2
      const innerRx = outerRx * 0.42
      const innerRy = outerRy * 0.42
      for (let i = 0; i < spikes * 2; i++) {
        const angle = (i * Math.PI) / spikes - Math.PI / 2
        const rx = i % 2 === 0 ? outerRx : innerRx
        const ry = i % 2 === 0 ? outerRy : innerRy
        const px = cx + Math.cos(angle) * rx
        const py = cy + Math.sin(angle) * ry
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      break
    }

    case 'heart': {
      const topCurveHeight = h * 0.3
      ctx.moveTo(cx, y + topCurveHeight)
      ctx.bezierCurveTo(
        cx,
        y,
        x,
        y,
        x,
        y + topCurveHeight,
      )
      ctx.bezierCurveTo(
        x,
        y + (h + topCurveHeight) / 2,
        cx,
        y + (h + topCurveHeight) / 1.4,
        cx,
        y + h,
      )
      ctx.bezierCurveTo(
        cx,
        y + (h + topCurveHeight) / 1.4,
        x + w,
        y + (h + topCurveHeight) / 2,
        x + w,
        y + topCurveHeight,
      )
      ctx.bezierCurveTo(
        x + w,
        y,
        cx,
        y,
        cx,
        y + topCurveHeight,
      )
      ctx.closePath()
      break
    }

    case 'speech-bubble': {
      const bodyH = h * 0.78
      const r = Math.min(w * 0.16, bodyH * 0.25, 24)
      ctx.moveTo(x + r, y)
      ctx.lineTo(x + w - r, y)
      ctx.quadraticCurveTo(x + w, y, x + w, y + r)
      ctx.lineTo(x + w, y + bodyH - r)
      ctx.quadraticCurveTo(x + w, y + bodyH, x + w - r, y + bodyH)
      ctx.lineTo(x + w * 0.42, y + bodyH)
      ctx.lineTo(x + w * 0.22, y + h)
      ctx.lineTo(x + w * 0.26, y + bodyH)
      ctx.lineTo(x + r, y + bodyH)
      ctx.quadraticCurveTo(x, y + bodyH, x, y + bodyH - r)
      ctx.lineTo(x, y + r)
      ctx.quadraticCurveTo(x, y, x + r, y)
      ctx.closePath()
      break
    }
  }

  if (fillMode === 'filled') {
    ctx.fill()
  } else {
    ctx.stroke()
  }

  ctx.restore()
}
