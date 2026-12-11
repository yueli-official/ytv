<script setup lang="ts">
import { getMediaElement } from '@videojs/media/dom'
import { createMaskDetector, type MaskBox, type MaskSettings } from '~/utils/video-masks'

const props = defineProps<{ media: HTMLElement; settings: MaskSettings; editing: boolean; mirror: boolean }>()
const emit = defineEmits<{ save: [boxes: MaskBox[]]; cancel: []; unavailable: [value: boolean] }>()
const root = ref<HTMLElement>()
const frame = ref({ left: 0, top: 0, width: 0, height: 0 })
const detected = ref<MaskBox[]>([])
const draft = ref<MaskBox[]>([])
const selected = ref(-1)
const toolsAtTop = ref(false)
const displayed = computed(() => props.editing ? draft.value : props.settings.mode === 'auto' ? detected.value : props.settings.boxes)
const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
function videoElement() {
  const video = getMediaElement(props.media)
  return video instanceof HTMLVideoElement ? video : null
}

// Anchor masks to the image, excluding letterboxing and accounting for cover cropping.
function measure() {
  const video = videoElement()
  if (!root.value || !video?.videoWidth) return
  const host = root.value.getBoundingClientRect(), media = props.media.getBoundingClientRect()
  let { width, height } = media
  const fit = props.media.style.objectFit
  if (fit !== 'fill') {
    const scale = (fit === 'cover' ? Math.max : Math.min)(width / video.videoWidth, height / video.videoHeight)
    width = video.videoWidth * scale
    height = video.videoHeight * scale
  }
  frame.value = { left: media.left - host.left + (media.width - width) / 2,
    top: media.top - host.top + (media.height - height) / 2, width, height }
}
function style(box: MaskBox) {
  const f = frame.value
  const bleed = !props.editing && props.settings.mode === 'auto' ? 1 : 0
  return { left: f.left + (props.mirror ? 1 - box.x - box.w : box.x) * f.width - bleed + 'px',
    top: f.top + box.y * f.height + 'px', width: box.w * f.width + bleed * 2 + 'px', height: box.h * f.height + 'px' }
}
onMounted(() => {
  const observer = new ResizeObserver(measure)
  observer.observe(root.value!)
  observer.observe(props.media)
  // Switching between contain and cover can leave both element sizes unchanged.
  const styles = new MutationObserver(measure)
  styles.observe(props.media, { attributes: true, attributeFilter: ['style'] })
  const events = new AbortController()
  for (const name of ['loadedmetadata', 'loadeddata', 'resize']) props.media.addEventListener(name, measure, { signal: events.signal })
  measure()
  onBeforeUnmount(() => { observer.disconnect(); styles.disconnect(); events.abort() })
})

watch(() => props.settings.mode === 'auto' && !props.editing, (active, _, cleanup) => {
  detected.value = []
  emit('unavailable', false)
  if (!active) return
  const detector = createMaskDetector()
  const events = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastTime = -1
  let nextSample = 0
  function reset() {
    clearTimeout(timer)
    lastTime = -1
    nextSample = 0
    detected.value = []
    detector.reset()
  }
  function sample() {
    clearTimeout(timer)
    const video = videoElement()
    if (document.hidden || !video || video.seeking || video.ended || video.readyState < 2 || !video.videoWidth) return
    const now = performance.now()
    if (now < nextSample) {
      if (!video.paused) timer = setTimeout(sample, Math.ceil(nextSample - now))
      return
    }
    nextSample = now + 1000
    if (video.currentTime !== lastTime) {
      lastTime = video.currentTime
      try { detected.value = detector.sample(video) }
      catch {
        reset()
        events.abort()
        emit('unavailable', true)
        return
      }
    }
    if (!video.paused) timer = setTimeout(sample, 1000)
  }
  for (const name of ['loadeddata', 'playing', 'seeked', 'pause']) props.media.addEventListener(name, sample, { signal: events.signal })
  for (const name of ['seeking', 'emptied', 'ended']) props.media.addEventListener(name, reset, { signal: events.signal })
  document.addEventListener('visibilitychange', sample, { signal: events.signal })
  sample()
  cleanup(() => { clearTimeout(timer); events.abort() })
}, { immediate: true })

type Point = { x: number; y: number }
let drag: { id: number; start: Point; original: MaskBox; action: 'draw' | 'move' | 'resize' } | null = null
watch(() => props.editing, async editing => {
  drag = null
  if (!editing) return
  draft.value = props.settings.boxes.map(box => ({ ...box }))
  selected.value = draft.value.length - 1
  toolsAtTop.value = false
  await nextTick()
  measure()
  root.value?.focus({ preventScroll: true })
}, { immediate: true })

function point(e: PointerEvent) {
  const bounds = root.value!.getBoundingClientRect(), f = frame.value
  const x = (e.clientX - bounds.left - f.left) / f.width
  return { x: clamp(props.mirror ? 1 - x : x), y: clamp((e.clientY - bounds.top - f.top) / f.height) }
}
function start(e: PointerEvent) {
  if (!props.editing || !e.isPrimary || e.button !== 0 || !frame.value.width || drag) return
  const target = e.target as HTMLElement
  if (target.closest('[data-mask-tools]')) return
  e.preventDefault()
  const hit = target.closest<HTMLElement>('[data-box]')
  const p = point(e)
  if (hit) selected.value = Number(hit.dataset.box)
  else selected.value = draft.value.push({ ...p, w: 0, h: 0 }) - 1
  drag = { id: e.pointerId, start: p, original: { ...draft.value[selected.value]! },
    action: !hit ? 'draw' : target.closest('[data-mask-handle]') ? 'resize' : 'move' }
  root.value!.focus({ preventScroll: true })
  root.value!.setPointerCapture(e.pointerId)
}
function adjust(b: MaskBox, dx: number, dy: number, resize: boolean) {
  if (!resize) return { ...b, x: clamp(b.x + dx, 0, 1 - b.w), y: clamp(b.y + dy, 0, 1 - b.h) }
  const w = clamp(b.w + (props.mirror ? -dx : dx), 0.02, props.mirror ? b.x + b.w : 1 - b.x)
  return { x: props.mirror ? b.x + b.w - w : b.x, y: b.y, w, h: clamp(b.h + dy, 0.02, 1 - b.y) }
}
function move(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const p = point(e), a = drag.start, dx = p.x - a.x, dy = p.y - a.y
  draft.value[selected.value] = drag.action === 'draw'
    ? { x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(dx), h: Math.abs(dy) }
    : adjust(drag.original, dx, dy, drag.action === 'resize')
}
function finish(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  if (e.type === 'pointerup') move(e)
  else draft.value[selected.value] = drag.original
  drag = null
  const box = draft.value[selected.value]
  if (box && (box.w < 0.01 || box.h < 0.01)) remove()
}
function remove() {
  if (selected.value < 0) return
  draft.value.splice(selected.value, 1)
  selected.value = draft.value.length - 1
}
function add() {
  selected.value = draft.value.push({ x: 0.25, y: 0.1, w: 0.5, h: 0.12 }) - 1
  root.value?.focus()
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.preventDefault(); emit('cancel'); return }
  if (drag) return
  if (e.key === 'Delete') remove()
  const b = draft.value[selected.value]
  if (!b || !e.key.startsWith('Arrow')) return
  e.preventDefault()
  const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
  const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
  draft.value[selected.value] = adjust(b, dx * (props.mirror ? -0.01 : 0.01), dy * 0.01, e.shiftKey)
}

const toolButton =
  'grid h-9.5 min-w-9.5 cursor-pointer place-items-center rounded-lg px-[9px] focus-visible:outline-2 ' +
  'focus-visible:outline-white disabled:cursor-default disabled:opacity-40';
</script>

<template>
  <div ref="root" class="absolute inset-0 overflow-hidden" data-interactive :class="editing ? 'z-70 touch-none cursor-crosshair select-none outline-none' : 'pointer-events-none'" :role="editing ? 'dialog' : undefined"
    :aria-label="editing ? '编辑遮挡区域，方向键移动，按住 Shift 调整大小' : undefined" :tabindex="editing ? -1 : undefined"
    @pointerdown.stop="start" @pointermove.stop="move" @pointerup.stop="finish" @pointercancel.stop="finish"
    @click.stop @dblclick.stop @keydown.stop="key" @keyup.stop>
    <div v-for="(box, index) in displayed" :key="index" class="absolute bg-[#161b22]/36 backdrop-blur-[14px]" :class="[editing || settings.mode !== 'auto' ? 'rounded-[3px]' : '', editing && (selected === index ? 'cursor-move outline-2 outline-primary' : 'cursor-move outline-1 outline-white')]"
      :style="style(box)" :data-box="index" :tabindex="editing ? 0 : undefined" :role="editing ? 'button' : undefined"
      :aria-label="editing ? '遮挡区域 ' + (index + 1) : undefined" @focus="selected = index">
      <span v-if="editing && selected === index" data-mask-handle class="absolute -right-4 -bottom-4 grid size-[34px] cursor-nwse-resize place-items-center after:size-3.5 after:rounded-full after:border-2 after:border-[#161b22] after:bg-primary" />
    </div>
    <div v-if="editing" data-mask-tools class="absolute left-1/2 flex -translate-x-1/2 cursor-auto items-center gap-0.5 rounded-xl bg-[#10151df5] p-1 text-[13px] whitespace-nowrap text-white shadow-[0_2px_10px_#0006]" :class="toolsAtTop ? 'top-[max(10px,env(safe-area-inset-top))]' : 'bottom-[max(10px,env(safe-area-inset-bottom))]'">
      <span v-if="!draft.length" :class="toolsAtTop ? 'top-[calc(100%+6px)]' : 'bottom-[calc(100%+6px)]'" class="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-md bg-[#10151de6] px-2.5 py-1">在画面上拖动框选</span>
      <button type="button" class="hover:bg-white/10" :class="toolButton" aria-label="添加遮挡区域" title="添加区域" @click="add"><UIcon name="i-tabler-plus" /></button>
      <button type="button" class="hover:bg-white/10" :class="toolButton" aria-label="删除选中区域" title="删除选中区域" :disabled="selected < 0" @click="remove"><UIcon name="i-tabler-trash" /></button>
      <button type="button" class="hover:bg-white/10" :class="toolButton" aria-label="移动工具栏" title="移动工具栏" @click="toolsAtTop = !toolsAtTop"><UIcon name="i-tabler-arrows-vertical" /></button>
      <button type="button" class="hover:bg-white/10" :class="toolButton" @click="emit('cancel')">取消</button>
      <button type="button" class="bg-primary font-semibold text-[#10151d]" :class="toolButton" @click="emit('save', draft)">完成</button>
    </div>
  </div>
</template>
