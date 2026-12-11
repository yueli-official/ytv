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

export function similarity(a: Signature, b: Signature) {
  if (a.width !== b.width || a.height !== b.height || !a.norm || !b.norm) return 0
  let dot = 0
  for (let i = 0; i < a.values.length; i++) dot += a.values[i]! * b.values[i]!
  let edgeDot = 0
  for (let i = 0; i < a.edges.length; i++) edgeDot += a.edges[i]! * b.edges[i]!
  const contours = a.edgeNorm && b.edgeNorm ? edgeDot / (a.edgeNorm * b.edgeNorm) : 0
  return Math.max(0, Math.min(1, 0.75 * contours + 0.25 * dot / (a.norm * b.norm)))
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

type TemplateChange = { add: AdTemplate } | { id: string; update?: Partial<Pick<AdTemplate, 'enabled' | 'threshold' | 'interval' | 'seconds'>> }

export async function writeTemplate(change: TemplateChange) {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('templates', 'readwrite'), store = tx.objectStore('templates')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      if ('add' in change) store.add(change.add)
      else if (!change.update) store.delete(change.id)
      else {
        const request = store.get(change.id)
        request.onsuccess = () => {
          if (request.result) store.put({ ...request.result, ...change.update })
        }
      }
    })
  } finally { db.close() }
}
