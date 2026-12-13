export type Area = { x: number; y: number; width: number; height: number }
export const thresholds = [70, 80, 90] as const
export type Threshold = typeof thresholds[number]
export const defaultThreshold = thresholds[0]

export interface AdTemplate {
  id: string
  image: Blob
  area: Area
  seconds: number
  interval: number
  threshold: Threshold
  enabled: boolean
}

export function canvas2d(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('浏览器无法读取画面。')
  return ctx
}

export function frameSize(video: HTMLVideoElement) {
  const scale = Math.min(1, 320 / Math.max(video.videoWidth, video.videoHeight))
  return [Math.max(1, Math.round(video.videoWidth * scale)), Math.max(1, Math.round(video.videoHeight * scale))] as const
}

export function region(frame: CanvasRenderingContext2D, area: Area, target?: CanvasRenderingContext2D) {
  const { width, height } = frame.canvas
  const x = Math.round(area.x * width), y = Math.round(area.y * height)
  const w = Math.max(1, Math.round((area.x + area.width) * width) - x)
  const h = Math.max(1, Math.round((area.y + area.height) * height) - y)
  if (target && (w !== target.canvas.width || h !== target.canvas.height)) {
    target.drawImage(frame.canvas, x, y, w, h, 0, 0, target.canvas.width, target.canvas.height)
    return target.getImageData(0, 0, target.canvas.width, target.canvas.height)
  }
  return frame.getImageData(x, y, w, h)
}

export function signature(pixels: ImageData) {
  const values = new Float32Array(pixels.width * pixels.height)
  let sum = 0, energy = 0
  for (let i = 0; i < values.length; i++) {
    const p = i * 4, rgb = pixels.data
    const value = (rgb[p]! * 77 + rgb[p + 1]! * 150 + rgb[p + 2]! * 29) / 256
    values[i] = value
    sum += value
  }
  const mean = sum / values.length
  for (let i = 0; i < values.length; i++) {
    const centered = values[i]! - mean
    values[i] = centered
    energy += centered * centered
  }
  // Local gradients retain the direction of text strokes when the backdrop changes.
  // Limit each pixel's influence so a single bright edge cannot dominate the logo.
  const { width, height } = pixels
  const edges = new Float32Array(values.length * 2)
  let edgeEnergy = 0
  // Downweight the box boundary where a hand-drawn selection picks up scenery.
  for (let y = 1; y < height - 1; y++) {
    const rowWeight = 1 - (2 * y / (height - 1) - 1) ** 2
    for (let i = y * width + 1, end = (y + 1) * width - 1; i < end; i++) {
      const dx = values[i + 1]! - values[i - 1]!
      const dy = values[i + width]! - values[i - width]!
      const magnitude = dx * dx + dy * dy
      const weight = rowWeight * (1 - (2 * (i % width) / (width - 1) - 1) ** 2)
      const scale = weight / Math.sqrt(magnitude + 40 * 40)
      edges[i * 2] = dx * scale
      edges[i * 2 + 1] = dy * scale
      edgeEnergy += magnitude * scale * scale
    }
  }
  return { values, norm: Math.sqrt(energy), edges, edgeNorm: Math.sqrt(edgeEnergy), width, height }
}

export type Signature = ReturnType<typeof signature>

// Sample a bounded grid of strong strokes. A moving backdrop contributes much
// less than lettering. Keep the search around the selected location.
export function pattern(sample: Signature) {
  const { width, height, edges } = sample
  const step = Math.max(1, Math.ceil(Math.sqrt(width * height / 220)))
  const points = []
  for (let y = 1; y < height - 1; y += step) {
    for (let x = 1; x < width - 1; x += step) {
      const i = (y * width + x) * 2
      const dx = edges[i]!, dy = edges[i + 1]!
      const power = dx * dx + dy * dy
      if (power > 0.15) points.push({ x, y, dx, dy, power })
    }
  }
  return { sample, points }
}

export function similarity({ sample: a, points }: ReturnType<typeof pattern>, b: Signature) {
  const { width, height } = a
  if (width !== b.width || height !== b.height || !a.norm || !b.norm) return 0
  let dot = 0, edgeDot = 0
  for (let i = 0; i < a.values.length; i++) dot += a.values[i]! * b.values[i]!
  for (let i = 0; i < a.edges.length; i++) edgeDot += a.edges[i]! * b.edges[i]!
  const contours = a.edgeNorm && b.edgeNorm ? edgeDot / (a.edgeNorm * b.edgeNorm) : 0
  let best = Math.max(0, 0.75 * contours + 0.25 * dot / (a.norm * b.norm))
  if (points.length >= 24 && best < 0.95) {
    const cx = (width - 1) / 2, cy = (height - 1) / 2, stride = width * 2
    const e = b.edges
    const energy = points.reduce((sum, p) => sum + p.power, 0)
    function score(scale: number, dx: number, dy: number) {
      let sum = 0, norm = 0, coverage = 0
      for (const p of points) {
        const x = (p.x - cx) * scale + cx + dx, y = (p.y - cy) * scale + cy + dy
        if (x < 0 || y < 0 || x >= width - 1 || y >= height - 1) continue
        const l = Math.floor(x), t = Math.floor(y), u = x - l, v = y - t
        const i = (t * width + l) * 2
        const tl = (1-u)*(1-v), tr = u*(1-v), bl = (1-u)*v, br = u*v
        const gx = e[i]! * tl + e[i+2]! * tr + e[i+stride]! * bl + e[i+stride+2]! * br
        const gy = e[i+1]! * tl + e[i+3]! * tr + e[i+stride+1]! * bl + e[i+stride+3]! * br
        sum += gx * p.dx + gy * p.dy
        norm += gx * gx + gy * gy
        coverage += p.power
      }
      return coverage > energy * 0.85 && norm > energy * 0.12 ? sum / Math.sqrt(norm * energy) : 0
    }
    let peak = 0, zoom = 1, left = 0, top = 0
    for (let z = -3; z <= 3; z++) {
      const scale = 1 + z * 0.06
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
        const value = score(scale, x, y)
        if (value > peak) { peak = value; zoom = scale; left = x; top = y }
      }
    }
    if (peak > 0.4) {
      for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++)
        peak = Math.max(peak, score(zoom + z * 0.03, left + x * 0.5, top + y * 0.5))
    }
    best = Math.max(best, peak)
  }
  return Math.min(1, best)
}

async function database() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('ytv-ad-templates', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('templates', { keyPath: 'id' }).createIndex('scope', 'scope')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function storedTemplates(): Promise<AdTemplate[]> {
  const db = await database()
  try {
    return await new Promise<AdTemplate[]>((resolve, reject) => {
      const req = db.transaction('templates').objectStore('templates').getAll()
      req.onsuccess = () => resolve(req.result.map((rule: AdTemplate) => ({
        ...rule,
        threshold: thresholds.find(value => value >= rule.threshold) ?? thresholds[2]
      })))
      req.onerror = () => reject(req.error)
    })
  } finally { db.close() }
}

type TemplateChange = { add: AdTemplate; replace?: string } | { id: string; update?: Partial<Pick<AdTemplate, 'enabled' | 'threshold' | 'interval' | 'seconds'>> }

export async function writeTemplate(change: TemplateChange) {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('templates', 'readwrite'), store = tx.objectStore('templates')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      if ('add' in change) {
        if (change.replace) store.delete(change.replace)
        store.add(change.add)
      } else if (!change.update) store.delete(change.id)
      else {
        const request = store.get(change.id)
        request.onsuccess = () => {
          if (request.result) store.put({ ...request.result, ...change.update })
        }
      }
    })
  } finally { db.close() }
}
