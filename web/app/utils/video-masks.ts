export interface MaskBox { x: number; y: number; w: number; h: number }
export type MaskMode = 'off' | 'auto' | 'manual'
export interface MaskSettings { mode: MaskMode; boxes: MaskBox[] }

export function readMasks(raw: string | null): MaskSettings {
  const saved = JSON.parse(raw || 'null')
  const mode = saved?.mode === 'auto' || saved?.mode === 'manual' ? saved.mode : 'off'
  const boxes = Array.isArray(saved?.boxes) ? saved.boxes.filter((b: MaskBox) =>
    b && [b.x, b.y, b.w, b.h].every(Number.isFinite) && b.x >= 0 && b.y >= 0 &&
    b.w > 0 && b.h > 0 && b.x + b.w <= 1.00001 && b.y + b.h <= 1.00001) : []
  return { mode, boxes }
}

// Work in a small strip of the decoded image. Only coordinates leave the detector.
const width = 360
const cell = 4
const columns = width / cell
interface Region { left: number; right: number; top: number; bottom: number; yellow: number; ink: number }

// Group nearby high-contrast strokes into lines. A dark outline is more
// selective than colour alone, especially in bright outdoor scenes.
function regions(pixels: Uint8ClampedArray, height: number) {
  const size = width * height
  const ink = new Uint8Array(size)
  const strokes = new Uint16Array(height)
  const first = new Uint16Array(height).fill(width), last = new Uint16Array(height)
  const grid = new Uint8Array(columns * Math.ceil(height / cell))
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x, p = i * 4
      const r = pixels[p]!, g = pixels[p + 1]!, b = pixels[p + 2]!
      const yellow = r > 155 && g > 140 && b < 112 && Math.abs(r - g) < 52
      // Translucent corner marks lose contrast when downsampled.
      const corner = x < width / 4 || x > width * 3 / 4
      if (!yellow && (Math.min(r, g, b) < (corner ? 121 : 155) || Math.max(r, g, b) - Math.min(r, g, b) > 48)) continue
      const dark = g - (corner && !yellow ? 55 : 84)
      const left = pixels[p - 8 + 1]! < dark, right = pixels[p + 8 + 1]! < dark
      const up = pixels[p - 8 * width + 1]! < dark, down = pixels[p + 8 * width + 1]! < dark
      if (!(left && right) && !(up && down) && !(yellow && (left || right || up || down))) continue
      ink[i] = yellow ? 2 : 1
      strokes[y] = strokes[y]! + 1
      first[y] = Math.min(first[y]!, x)
      last[y] = x
      const index = Math.floor(y / cell) * columns + Math.floor(x / cell)
      grid[index] = grid[index]! + 1
    }
  }
  // A long ticker has many outlined strokes spread across several consecutive
  // rows. Measure those rows directly, ignoring isolated highlights above/below.
  let start = height, end = 0, rows = 0
  for (let y = 0; y < height; y++) {
    if (strokes[y]! < 24 || last[y]! - first[y]! < width / 3) continue
    if (y - end > 7) {
      if (rows >= 5) break
      start = height
      rows = 0
    }
    start = Math.min(start, y)
    end = y + 1
    rows++
  }
  const found: Region[] = []
  if (rows >= 5 && end - start <= 32) {
    // A smaller second line may have fewer strokes than the main headline.
    for (let y = end; y < height && y - end <= 7 && y - start < 32; y++) {
      if (strokes[y]! >= 12 && last[y]! - first[y]! >= width / 5) end = y + 1
    }
    return { found, ink, banner: { top: start, bottom: end } }
  }
  for (let start = 0; start < grid.length; start++) {
    if (grid[start]! < 2) continue
    const queue = [start]
    grid[start] = 0
    const box: Region = { left: width, right: 0, top: height, bottom: 0, yellow: 0, ink: 0 }
    while (queue.length) {
      const index = queue.pop()!, col = index % columns, row = Math.floor(index / columns)
      for (let y = row * cell; y < (row + 1) * cell; y++) {
        for (let x = col * cell; x < (col + 1) * cell; x++) {
          const value = ink[y * width + x]
          if (!value) continue
          box.ink++
          if (value === 2) box.yellow++
          box.left = Math.min(box.left, x)
          box.right = Math.max(box.right, x + 1)
          box.top = Math.min(box.top, y)
          box.bottom = Math.max(box.bottom, y + 1)
        }
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (col + dx < 0 || col + dx >= columns) continue
          const next = index + dy * columns + dx
          if ((grid[next] ?? 0) >= 2) { grid[next] = 0; queue.push(next) }
        }
      }
    }
    if (box.ink >= 10) found.push(box)
  }
  return { found, ink, banner: undefined }
}

type Sample = ReturnType<typeof regions>

// Look for the same lettering in the preceding sample, either stationary
// or scrolling horizontally. Scene highlights rarely keep the same outline.
function repeats(box: Region, now: Sample, previous: Sample) {
  const offsets: number[] = []
  for (let y = box.top; y < box.bottom; y++) {
    for (let x = box.left; x < box.right; x++) {
      const i = y * width + x
      if (now.ink[i]) offsets.push(i)
    }
  }
  for (let dx = -36; dx <= 36; dx++) {
    let matches = 0
    for (const i of offsets) {
      const x = i % width + dx
      if (x >= 0 && x < width && previous.ink[i + dx] === now.ink[i]) matches++
    }
    if (matches >= offsets.length * 0.55) return true
  }
  return false
}

export function createMaskDetector() {
  const canvas = document.createElement('canvas')
  canvas.width = width
  const context = canvas.getContext('2d', { willReadFrequently: true })
  let previous: Sample | undefined
  let lastBand: { top: number; bottom: number } | undefined
  return {
    reset() { previous = undefined; lastBand = undefined },
    sample(video: HTMLVideoElement): MaskBox[] {
      if (!context) throw new Error('Canvas unavailable')
      const fullHeight = width * video.videoHeight / video.videoWidth
      const height = Math.ceil(fullHeight * 0.22)
      if (canvas.height !== height) { canvas.height = height; previous = undefined; lastBand = undefined }
      context.drawImage(video, 0, 0, video.videoWidth, height * video.videoWidth / width, 0, 0, width, height)
      const current = regions(context.getImageData(0, 0, width, height).data, height)
      const last = previous
      previous = current
      // A scrolling banner can split into many disconnected words. Use their
      // vertical extent only, so the moving text never crosses a gap in the mask.
      let top = current.banner?.top ?? height, bottom = current.banner?.bottom ?? 0
      for (const line of current.found) {
        const w = line.right - line.left, h = line.bottom - line.top
        if (w < 18 || h < 4 || h > 34 || w < h * 1.45 || line.ink < 24) continue
        const coloured = line.yellow >= 18 && line.yellow >= line.ink * 0.08
        if (!coloured && (w < h * 2.2 || line.ink < w * h * 0.045 || !last || !repeats(line, current, last))) continue
        top = Math.min(top, line.top)
        bottom = Math.max(bottom, line.bottom)
        if (!coloured && w < width / 4 && h <= 14 && (line.left < 24 || line.right > width - 24)) {
          bottom = Math.max(bottom, line.bottom + h)
        }
      }
      if (bottom <= top) { lastBand = undefined; return [] }
      // Keep the taller extent across adjacent samples of the same banner.
      const prior = lastBand
      lastBand = { top, bottom }
      if (prior && prior.bottom >= top && prior.top <= bottom) {
        top = Math.min(top, prior.top)
        bottom = Math.max(bottom, prior.bottom)
      }
      const y = Math.max(0, top - 4)
      return [{ x: 0, w: 1, y: y / fullHeight, h: (Math.min(height, bottom + 5) - y) / fullHeight }]
    }
  }
}
