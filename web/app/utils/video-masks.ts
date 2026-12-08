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
      const index = Math.floor(y / cell) * columns + Math.floor(x / cell)
      grid[index] = grid[index]! + 1
    }
  }
  const found: Region[] = []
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
  return { found, ink }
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
  for (let dx = -12; dx <= 12; dx++) {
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
  return {
    reset() { previous = undefined },
    sample(video: HTMLVideoElement): MaskBox[] {
      if (!context) throw new Error('Canvas unavailable')
      const fullHeight = width * video.videoHeight / video.videoWidth
      const height = Math.ceil(fullHeight * 0.22)
      if (canvas.height !== height) { canvas.height = height; previous = undefined }
      context.drawImage(video, 0, 0, video.videoWidth, height * video.videoWidth / width, 0, 0, width, height)
      const current = regions(context.getImageData(0, 0, width, height).data, height)
      const last = previous
      previous = current
      const boxes: Region[] = []
      const covered = new Set<Region>()
      // Start with the strongest coloured anchors so their white text is
      // included only once and overlapping blur layers do not stack.
      for (const line of current.found.sort((a, b) => b.yellow - a.yellow)) {
        if (covered.has(line)) continue
        const w = line.right - line.left, h = line.bottom - line.top
        if (w < 18 || h < 4 || h > 34 || w < h * 1.45 || line.ink < 24) continue
        const coloured = line.yellow >= 18 && line.yellow >= line.ink * 0.08
        if (!coloured && (w < h * 2.2 || line.ink < w * h * 0.045 || !last || !repeats(line, current, last))) continue
        const box = { ...line }
        // Small corner logos often have a much fainter address underneath.
        if (!coloured && w < width / 4 && h <= 14 && (line.left < 24 || line.right > width - 24)) {
          box.bottom += h
        }
        // A ticker can have gaps between phrases and a second line of white text.
        // Grow from the detected text until no more aligned fragments touch it.
        covered.add(line)
        let changed = true
        while (changed) {
          changed = false
          for (const part of current.found) {
            if (covered.has(part) || part.bottom - part.top > 26 || part.ink < 12) continue
            if (Math.max(box.bottom, part.bottom) - Math.min(box.top, part.top) > 32) continue
            const gapX = Math.max(box.left - part.right, part.left - box.right)
            const gapY = Math.max(line.top - part.bottom, part.top - line.bottom)
            if (gapY > 7 || gapX > (gapY <= -3 && coloured ? 60 : 12)) continue
            box.left = Math.min(box.left, part.left)
            box.right = Math.max(box.right, part.right)
            box.top = Math.min(box.top, part.top)
            box.bottom = Math.max(box.bottom, part.bottom)
            covered.add(part)
            changed = true
          }
        }
        boxes.push(box)
      }
      return boxes.map(box => {
        const x = Math.max(0, box.left - 10), y = Math.max(0, box.top - 4)
        return { x: x / width, y: y / fullHeight, w: (Math.min(width, box.right + 10) - x) / width,
          h: (Math.min(height, box.bottom + 4) - y) / fullHeight }
      })
    }
  }
}
