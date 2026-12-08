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
  if (target.closest('.tools')) return
  e.preventDefault()
  const hit = target.closest<HTMLElement>('[data-box]')
  const p = point(e)
  if (hit) selected.value = Number(hit.dataset.box)
  else selected.value = draft.value.push({ ...p, w: 0, h: 0 }) - 1
  drag = { id: e.pointerId, start: p, original: { ...draft.value[selected.value]! },
    action: !hit ? 'draw' : target.closest('.handle') ? 'resize' : 'move' }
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
</script>

<template>
  <div ref="root" class="mask-layer" data-interactive :class="{ editing, automatic: !editing && settings.mode === 'auto' }" :role="editing ? 'dialog' : undefined"
    :aria-label="editing ? '编辑遮挡区域，方向键移动，按住 Shift 调整大小' : undefined" :tabindex="editing ? -1 : undefined"
    @pointerdown.stop="start" @pointermove.stop="move" @pointerup.stop="finish" @pointercancel.stop="finish"
    @click.stop @dblclick.stop @keydown.stop="key" @keyup.stop>
    <div v-for="(box, index) in displayed" :key="index" class="mask" :class="{ selected: editing && selected === index }"
      :style="style(box)" :data-box="index" :tabindex="editing ? 0 : undefined" :role="editing ? 'button' : undefined"
      :aria-label="editing ? '遮挡区域 ' + (index + 1) : undefined" @focus="selected = index">
      <span v-if="editing && selected === index" class="handle" />
    </div>
    <div v-if="editing" class="tools" :class="{ top: toolsAtTop }">
      <span v-if="!draft.length" class="hint">在画面上拖动框选</span>
      <button type="button" aria-label="添加遮挡区域" title="添加区域" @click="add"><UIcon name="i-tabler-plus" /></button>
      <button type="button" aria-label="删除选中区域" title="删除选中区域" :disabled="selected < 0" @click="remove"><UIcon name="i-tabler-trash" /></button>
      <button type="button" aria-label="移动工具栏" title="移动工具栏" @click="toolsAtTop = !toolsAtTop"><UIcon name="i-tabler-arrows-vertical" /></button>
      <button type="button" @click="emit('cancel')">取消</button>
      <button type="button" class="save" @click="emit('save', draft)">完成</button>
    </div>
  </div>
</template>

<style scoped>
.mask-layer{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.mask{position:absolute;background:rgb(22 27 34 / 36%);backdrop-filter:blur(14px);border-radius:3px}
.automatic .mask{border-radius:0}
.editing{z-index:70;pointer-events:auto;touch-action:none;cursor:crosshair;outline:none;user-select:none}
.editing .mask{cursor:move;outline:1px solid white}
.editing .selected{outline:2px solid var(--ui-primary)}
.handle{position:absolute;right:-16px;bottom:-16px;width:34px;height:34px;cursor:nwse-resize;display:grid;place-items:center}
.handle::after{content:'';width:14px;height:14px;border:2px solid #161b22;border-radius:50%;background:var(--ui-primary)}
.tools{position:absolute;bottom:max(10px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:2px;padding:4px;border-radius:12px;background:#10151df5;box-shadow:0 2px 10px #0006;color:white;cursor:auto;white-space:nowrap;font-size:13px}
.tools.top{top:max(10px,env(safe-area-inset-top));bottom:auto}
.hint{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:#10151de6;padding:4px 10px;border-radius:6px;pointer-events:none}
.top .hint{top:calc(100% + 6px);bottom:auto}
.tools button{display:grid;place-items:center;min-width:38px;height:38px;padding:0 9px;border-radius:8px;cursor:pointer}
.tools button:hover{background:#ffffff1a}
.tools button:disabled{opacity:.4;cursor:default}
.tools .save,.tools .save:hover{background:var(--ui-primary);color:#10151d;font-weight:600}
.tools button:focus-visible{outline:2px solid white}
</style>
