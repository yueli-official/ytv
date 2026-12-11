import { getMediaElement } from '@videojs/media/dom'
import { canvas2d, frameSize, region, signature, similarity, storedTemplates, writeTemplate, type AdTemplate, type Area, type Signature, type Threshold } from '~/utils/ad-skip'

type LoadedTemplate = { rule: AdTemplate; url: string; sample: Signature; canvas: CanvasRenderingContext2D }
export function useAdSkip(host: Ref<HTMLElement | null>, playbackKey: Ref<string>) {
  const templates = shallowRef<LoadedTemplate[]>([])
  const error = ref(''), blocked = ref(false)
  const loading = ref(true), writing = ref(false)
  const busy = computed(() => loading.value || writing.value)
  let changes: BroadcastChannel | undefined
  let revision = 0
  const notice = shallowRef<{ before: number; after: number; video: HTMLVideoElement }>()
  let noticeTimer: ReturnType<typeof setTimeout>
  let disposed = false
  let suppressAfterUndo: (() => void) | undefined
  const videoElement = () => host.value ? getMediaElement(host.value) : null
  function clearNotice() {
    clearTimeout(noticeTimer)
    notice.value = undefined
  }
  async function decode(rule: AdTemplate) {
    const url = URL.createObjectURL(rule.image)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      const ctx = canvas2d(img.naturalWidth, img.naturalHeight)
      ctx.drawImage(img, 0, 0)
      return { rule, url, canvas: ctx, sample: signature(ctx.getImageData(0, 0, img.width, img.height)) }
    } catch (reason) { URL.revokeObjectURL(url); throw reason }
  }
  async function refresh() {
    const version = ++revision
    loading.value = true
    const next: LoadedTemplate[] = []
    const created: string[] = []
    try {
      // A saved screenshot is immutable. Editing its settings only changes the rule.
      const existing = new Map(templates.value.map(item => [item.rule.id, item]))
      for (const rule of await storedTemplates()) {
        if (version !== revision) return
        const item = existing.get(rule.id)
        if (item) {
          next.push({ ...item, rule })
          existing.delete(rule.id)
        } else {
          const fresh = await decode(rule)
          created.push(fresh.url)
          next.push(fresh)
        }
      }
      if (version !== revision) return
      templates.value = next
      created.length = 0
      for (const item of existing.values()) URL.revokeObjectURL(item.url)
    } catch {
      if (version === revision) error.value = '之前保存的广告截图没能打开，请刷新后再试。'
    } finally {
      for (const url of created) URL.revokeObjectURL(url)
      if (version === revision) loading.value = false
    }
  }

  onMounted(() => {
    changes = new BroadcastChannel('ytv-ad-templates')
    changes.onmessage = refresh
    void refresh()
  })

  async function change(mutation: Parameters<typeof writeTemplate>[0]) {
    if (disposed || busy.value) return false
    writing.value = true
    error.value = ''
    try {
      await writeTemplate(mutation)
      if (disposed) return false
      changes?.postMessage(null)
      await refresh()
      return !disposed
    } catch {
      if (!disposed) error.value = '没能保存。请检查浏览器是否允许本站保存数据，以及设备空间是否已满。'
      return false
    } finally {
      writing.value = false
    }
  }

  function capture() {
    const video = videoElement()
    if (!(video instanceof HTMLVideoElement) || video.readyState < 2 || video.seeking || !video.videoWidth ||
        !Number.isFinite(video.duration) || !video.seekable.length) throw new Error('等广告开始播放后再截图。无法快进的影片不支持跳过。')
    video.pause()
    const ctx = canvas2d(...frameSize(video))
    ctx.drawImage(video, 0, 0, ctx.canvas.width, ctx.canvas.height)
    try { ctx.getImageData(0, 0, 1, 1) }
    catch { throw new Error('这条线路无法截图，可以改用「广告遮挡」里的「手动」。') }
    return ctx
  }
  let stopPreview: (() => void) | undefined
  function preview(frame: CanvasRenderingContext2D, area: Area) {
    const element = videoElement()
    if (!(element instanceof HTMLVideoElement) || element.seeking || element.ended || stopPreview)
      throw new Error('请等画面加载好再试播。')
    const video = element
    const sample = signature(region(frame, area))
    const start = video.currentTime
    return new Promise<number | undefined>((resolve, reject) => {
      function finish() {
        if (stopPreview !== cancel) return false
        stopPreview = undefined
        clearTimeout(timer)
        video.removeEventListener('timeupdate', check)
        video.removeEventListener('pause', cancel)
        video.removeEventListener('seeking', cancel)
        video.pause()
        return true
      }
      function cancel() {
        if (finish()) resolve(undefined)
      }
      function check() {
        if (video.currentTime - start < 1 || !finish()) return
        try {
          const current = region(capture(), area, canvas2d(sample.width, sample.height))
          resolve(similarity(sample, signature(current)))
        } catch (reason) { reject(reason) }
      }
      stopPreview = cancel
      const timer = setTimeout(cancel, 10000)
      video.addEventListener('timeupdate', check)
      video.addEventListener('pause', cancel)
      video.addEventListener('seeking', cancel)
      video.play().catch(cancel)
    })
  }
  function cancelPreview() { stopPreview?.() }

  async function add(frame: CanvasRenderingContext2D, area: Area, seconds: number, interval: number, threshold: Threshold) {
    const crop = region(frame, area), sample = signature(crop)
    if (crop.width < 6 || crop.height < 6 || sample.norm / Math.sqrt(sample.values.length) < 5)
      throw new Error('请把选框拉大一些，框住完整的广告标志或一段清晰的文字。')
    const ctx = canvas2d(crop.width, crop.height)
    ctx.putImageData(crop, 0, 0)
    const image = await new Promise<Blob>((resolve, reject) => ctx.canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('无法保存这张截图。')), 'image/png'))
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('')
    return change({ add: { id, image, area: { ...area }, seconds, interval, threshold, enabled: true } })
  }

  watch([host, playbackKey], () => { cancelPreview(); clearNotice(); blocked.value = false }, { flush: 'sync' })
  watchEffect(cleanup => {
    const media = host.value, active = templates.value.filter(item => item.rule.enabled)
    playbackKey.value
    if (!media || !active.length || blocked.value) return
    const latched = new Set<string>(), last = new Map<string, number>()
    suppressAfterUndo = () => {
      for (const item of active) latched.add(item.rule.id)
    }
    let frame: CanvasRenderingContext2D | undefined, lastTime = -1
    const timer = setInterval(() => {
      const v = getMediaElement(media)
      if (stopPreview || !(v instanceof HTMLVideoElement) || document.hidden || v.paused || v.seeking || v.ended ||
          v.readyState < 2 || !v.videoWidth || !Number.isFinite(v.duration) || !v.seekable.length || lastTime === v.currentTime) return
      lastTime = v.currentTime
      const now = performance.now()
      const due = active.filter(({ rule }) => now - (last.get(rule.id) ?? -Infinity) >= rule.interval * 1000 - 30)
      if (!due.length) return
      const [width, height] = frameSize(v)
      try {
        if (!frame || frame.canvas.width !== width || frame.canvas.height !== height) frame = canvas2d(width, height)
        frame.drawImage(v, 0, 0, width, height)
        for (const { rule, sample, canvas } of due) {
          last.set(rule.id, now)
          const current = signature(region(frame, rule.area, canvas))
          if (similarity(sample, current) < rule.threshold / 100) { latched.delete(rule.id); continue }
          if (latched.has(rule.id)) continue
          const before = v.currentTime
          let end = before
          for (let i = 0; i < v.seekable.length; i++)
            if (v.seekable.start(i) <= before && before < v.seekable.end(i)) end = v.seekable.end(i)
          const after = Math.min(before + rule.seconds, end)
          if (after <= before) continue
          // Multiple templates may describe the same ad. Rearm each after a non-matching sample.
          for (const item of active) latched.add(item.rule.id)
          v.currentTime = after
          clearNotice()
          notice.value = { video: v, before, after }
          noticeTimer = setTimeout(clearNotice, 6500)
          break
        }
      } catch { blocked.value = true; error.value = '这条线路暂时无法识别广告。可以用「手动」遮住广告。' }
    }, Math.min(...active.map(({ rule }) => rule.interval)) * 1000)
    cleanup(() => {
      clearInterval(timer)
      suppressAfterUndo = undefined
    })
  })
  function undo() {
    const n = notice.value
    if (n && videoElement() === n.video) {
      suppressAfterUndo?.()
      n.video.pause()
      n.video.currentTime = n.before
    }
    clearNotice()
  }
  onBeforeUnmount(() => {
    cancelPreview()
    disposed = true
    revision++
    changes?.close()
    clearNotice()
    for (const item of templates.value) URL.revokeObjectURL(item.url)
  })
  return { templates, busy, error, notice, capture, preview, cancelPreview, add, change, undo }
}
