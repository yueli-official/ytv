export type Area = { x: number; y: number; width: number; height: number }
export interface AdTemplate {
  id: string
  image: Blob
  area: Area
  seconds: number
  interval: number
  threshold: number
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
  return { values, norm: Math.sqrt(energy), width: pixels.width, height: pixels.height }
}

export type Signature = ReturnType<typeof signature>

export function similarity(a: Signature, b: Signature) {
  if (a.width !== b.width || a.height !== b.height || !a.norm || !b.norm) return 0
  let dot = 0
  for (let i = 0; i < a.values.length; i++) dot += a.values[i]! * b.values[i]!
  return dot / (a.norm * b.norm)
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
      req.onsuccess = () => resolve(req.result)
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
