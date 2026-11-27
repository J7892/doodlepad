function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean
  const num = parseInt(full, 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

export function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 36,
): boolean {
  const sx = Math.max(0, Math.min(width - 1, Math.round(startX)))
  const sy = Math.max(0, Math.min(height - 1, Math.round(startY)))

  const imageData = ctx.getImageData(0, 0, width, height)
  const data = imageData.data

  const startIdx = (sy * width + sx) * 4
  const sr = data[startIdx]
  const sg = data[startIdx + 1]
  const sb = data[startIdx + 2]
  const sa = data[startIdx + 3]

  const [fr, fg, fb] = hexToRgb(fillHex)

  // Already the same color
  if (
    Math.abs(sr - fr) <= 6 &&
    Math.abs(sg - fg) <= 6 &&
    Math.abs(sb - fb) <= 6 &&
    sa >= 250
  ) {
    return false
  }

  const visited = new Uint8Array(width * height)

  const matchesStart = (pixelPos: number): boolean => {
    const idx = pixelPos * 4
    return (
      Math.abs(data[idx] - sr) <= tolerance &&
      Math.abs(data[idx + 1] - sg) <= tolerance &&
      Math.abs(data[idx + 2] - sb) <= tolerance &&
      Math.abs(data[idx + 3] - sa) <= tolerance
    )
  }

  const colorPixel = (pixelPos: number) => {
    const idx = pixelPos * 4
    data[idx] = fr
    data[idx + 1] = fg
    data[idx + 2] = fb
    data[idx + 3] = 255
  }

  const stack: number[] = [sx, sy]

  while (stack.length > 0) {
    const y = stack.pop()!
    const x = stack.pop()!

    let lx = x
    while (lx >= 0 && !visited[y * width + lx] && matchesStart(y * width + lx)) {
      lx--
    }
    lx++

    let rx = x
    while (
      rx < width &&
      !visited[y * width + rx] &&
      matchesStart(y * width + rx)
    ) {
      rx++
    }
    rx--

    let spanAbove = false
    let spanBelow = false

    for (let cx = lx; cx <= rx; cx++) {
      const pos = y * width + cx
      visited[pos] = 1
      colorPixel(pos)

      if (y > 0) {
        const upPos = (y - 1) * width + cx
        const upMatch = !visited[upPos] && matchesStart(upPos)
        if (!spanAbove && upMatch) {
          stack.push(cx, y - 1)
          spanAbove = true
        } else if (spanAbove && !upMatch) {
          spanAbove = false
        }
      }

      if (y < height - 1) {
        const downPos = (y + 1) * width + cx
        const downMatch = !visited[downPos] && matchesStart(downPos)
        if (!spanBelow && downMatch) {
          stack.push(cx, y + 1)
          spanBelow = true
        } else if (spanBelow && !downMatch) {
          spanBelow = false
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0)
  return true
}
