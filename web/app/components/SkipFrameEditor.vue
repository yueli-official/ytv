<script setup lang="ts">
import type { useAdSkip } from '~/composables/useAdSkip'
import { defaultThreshold, type AdTemplate, type Area, type Threshold } from '~/utils/ad-skip'

type Manager = ReturnType<typeof useAdSkip>
const props = defineProps<{ target?: string; docked: boolean; manager: Manager; frame: ReturnType<Manager['snapshot']>; rule?: AdTemplate }>()
const emit = defineEmits<{ close: [saved: boolean] }>()
function cancel() {
  if (!saving.value) emit('close', false)
}
const viewport = useTemplateRef('viewport')
const stage = useTemplateRef('stage')
const detail = useTemplateRef('detail')
const seconds = ref(props.rule?.seconds ?? 16)
const interval = ref(props.rule?.interval ?? 1)
const threshold = ref<Threshold>(props.rule?.threshold ?? defaultThreshold)
const area = ref<Area | undefined>(props.rule?.area)
const zoom = ref(1), pan = ref(false), width = ref(0)
const message = ref(''), saving = ref(false), previewing = ref(false)
const score = ref<number>()
const image = props.frame.display
const ratio = image.width / image.height
const ready = computed(() => area.value && area.value.width * props.frame.sample.canvas.width >= 6 && area.value.height * props.frame.sample.canvas.height >= 6)
const corners = ['nw', 'ne', 'sw', 'se'] as const
const toolbar = 'inline-flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-[18px] text-white/80 hover:bg-white/10 disabled:opacity-30 aria-pressed:bg-primary/15 aria-pressed:text-primary'
let resize: ResizeObserver
let drag: { id: number; x: number; y: number; box?: Area; scroll?: boolean } | undefined
const clamp = (value: number, max = 1) => Math.min(max, Math.max(0, value))
function point(e: PointerEvent) {
  const rect = stage.value!.getBoundingClientRect()
  return { x: clamp((e.clientX - rect.left) / rect.width), y: clamp((e.clientY - rect.top) / rect.height) }
}
function begin(e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0 || previewing.value || saving.value) return
  if (pan.value) {
    if (e.pointerType === 'touch') return
    const view = viewport.value!
    stage.value!.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX + view.scrollLeft, y: e.clientY + view.scrollTop, scroll: true }
    return
  }
  const handle = (e.target as HTMLElement).dataset.handle
  const a = area.value
  const start = point(e)
  stage.value!.setPointerCapture(e.pointerId)
  if (handle && a) {
    drag = { id: e.pointerId, x: a.x + (handle.endsWith('w') ? a.width : 0), y: a.y + (handle.startsWith('n') ? a.height : 0) }
  } else if (a && (e.target as HTMLElement).dataset.move) {
    drag = { id: e.pointerId, ...start, box: a }
  } else {
    drag = { id: e.pointerId, ...start }
    area.value = undefined
  }
}
function move(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  const { x, y, box, scroll } = drag
  if (scroll) {
    viewport.value!.scrollTo(x - e.clientX, y - e.clientY)
    return
  }
  const p = point(e)
  area.value = box ? { ...box, x: clamp(box.x + p.x - x, 1 - box.width), y: clamp(box.y + p.y - y, 1 - box.height) }
    : { x: Math.min(p.x, x), y: Math.min(p.y, y), width: Math.abs(p.x - x), height: Math.abs(p.y - y) }
}
function finishDrag(e: PointerEvent) {
  if (e.pointerId !== drag?.id) return
  if (e.type === 'pointerup') move(e)
  drag = undefined
}
function nudge(e: KeyboardEvent) {
  const a = area.value
  if (!a || previewing.value || saving.value || !e.key.startsWith('Arrow')) return
  e.preventDefault()
  const dx = (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')) / image.width
  const dy = (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')) / image.height
  area.value = { ...a, x: clamp(a.x + dx, 1 - a.width), y: clamp(a.y + dy, 1 - a.height) }
}
async function magnify(value: number) {
  const view = viewport.value!, a = area.value
  const old = stage.value!.getBoundingClientRect(), rect = view.getBoundingClientRect()
  const x = a ? a.x + a.width / 2 : (rect.left + view.clientWidth / 2 - old.left) / old.width
  const y = a ? a.y + a.height / 2 : (rect.top + view.clientHeight / 2 - old.top) / old.height
  zoom.value = value
  if (value === 1) pan.value = false
  await nextTick()
  view.scrollLeft = x * width.value * value - view.clientWidth / 2
  view.scrollTop = y * width.value * value / ratio - view.clientHeight / 2
}
watch(area, () => { score.value = undefined; message.value = '' })
watchEffect(() => {
  const a = area.value, canvas = detail.value
  if (!a || !ready.value || !canvas) return
  const scale = Math.min(400 / (image.width * a.width), 124 / (image.height * a.height))
  canvas.width = Math.round(image.width * a.width * scale)
  canvas.height = Math.round(image.height * a.height * scale)
  canvas.getContext('2d')!.drawImage(image, a.x * image.width, a.y * image.height, a.width * image.width, a.height * image.height, 0, 0, canvas.width, canvas.height)
})
onMounted(() => {
  stage.value!.prepend(image)
  stage.value!.focus({ preventScroll: true })
  resize = new ResizeObserver(([entry]) => {
    if (!entry) return
    width.value = Math.floor(Math.min(entry.contentRect.width, entry.contentRect.height * ratio))
    if (area.value && zoom.value > 1) void magnify(zoom.value)
  })
  resize.observe(viewport.value!)
})
onBeforeUnmount(() => {
  props.manager.cancelPreview()
  resize.disconnect()
})
async function testSelection() {
  if (!area.value || previewing.value) return
  previewing.value = true
  score.value = undefined
  message.value = ''
  try {
    const value = await props.manager.preview(props.frame.sample, area.value)
    if (value === undefined) message.value = '试播中断，请重新试播。'
    else score.value = Math.floor(value * 100)
  } catch (reason) { message.value = (reason as Error).message }
  finally { previewing.value = false }
}
async function save() {
  if (!ready.value || !area.value || saving.value || previewing.value) return
  saving.value = true
  message.value = ''
  try {
    if (await props.manager.add(props.frame.sample, area.value, seconds.value, interval.value, threshold.value, props.rule?.id))
      emit('close', true)
    else message.value = props.manager.error.value
  } catch (reason) { message.value = (reason as Error).message }
  finally { saving.value = false }
}
</script>

<template>
  <section aria-label="框选广告标志" data-interactive
    class="absolute inset-0 z-80 flex min-h-0 min-w-0 bg-black text-white"
    :class="!target && 'portrait:flex-col'"
    @keydown.esc.prevent="cancel" @keydown.stop @click.stop @pointerdown.stop>
    <div ref="viewport" class="flex min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain [scrollbar-width:thin]">
      <div ref="stage" tabindex="0" aria-label="截图选区" class="relative m-auto shrink-0 overflow-hidden select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&>canvas]:block [&>canvas]:size-full"
        :class="pan ? 'touch-auto cursor-grab' : 'touch-none cursor-crosshair'" :style="{ width: width * zoom + 'px', aspectRatio: ratio }"
        @pointerdown="begin" @pointermove="move" @pointerup="finishDrag" @lostpointercapture="finishDrag" @keydown="nudge">
        <div v-if="area" data-move="true" class="absolute cursor-move border-2 border-primary shadow-[0_0_0_200vmax_#0009]" :class="pan && 'pointer-events-none'" :style="{ left: area.x*100+'%', top: area.y*100+'%', width: area.width*100+'%', height: area.height*100+'%' }">
          <span v-for="corner in corners" :key="corner" :data-handle="corner" class="absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center after:size-2.5 after:rounded-full after:bg-primary after:ring-1 after:ring-black/50" :style="{ left: corner.endsWith('w') ? 0 : '100%', top: corner.startsWith('n') ? 0 : '100%', cursor: corner + '-resize' }" />
        </div>
      </div>
    </div>
    <Teleport :to="target || 'body'" :disabled="!target">
      <form aria-label="广告跳过规则" class="ytv-media flex min-h-0 flex-col text-[13px] text-white"
        :class="docked ? 'absolute inset-0 bg-muted' : target ? 'py-1' : 'w-[clamp(284px,29vw,360px)] shrink-0 bg-muted portrait:max-h-[52%] portrait:w-full'"
        @submit.prevent="save" @keydown.esc.prevent="cancel" @keydown.stop @click.stop @pointerdown.stop>
        <header class="flex shrink-0 items-center justify-between gap-2 px-4 pt-2">
          <h2 class="text-base font-semibold">框选广告标志</h2>
          <button type="button" :class="toolbar" aria-label="关闭框选" :disabled="saving" @click="cancel"><UIcon name="i-tabler-x" /></button>
        </header>
        <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pt-2 pb-3 [scrollbar-width:thin]">
          <div role="group" aria-label="调整截图" class="flex shrink-0 items-center gap-1 rounded-lg bg-black/25 p-1">
            <button type="button" :class="toolbar" aria-label="缩小" :disabled="zoom <= 1" @click="magnify(zoom - 1)"><UIcon name="i-tabler-minus" /></button>
            <button type="button" class="w-[46px] cursor-pointer tabular-nums" aria-label="还原比例" @click="magnify(1)">{{ zoom * 100 }}%</button>
            <button type="button" :class="toolbar" aria-label="放大" :disabled="zoom >= 4" @click="magnify(zoom + 1)"><UIcon name="i-tabler-plus" /></button>
            <button type="button" :class="toolbar" class="ml-auto" aria-label="移动画面" :disabled="zoom <= 1" :aria-pressed="pan" @click="pan = !pan"><UIcon name="i-tabler-hand-move" /></button>
          </div>
          <div class="flex items-center gap-3">
            <div class="grid h-[52px] w-[84px] shrink-0 place-items-center rounded-lg bg-black/40">
              <canvas v-if="ready" ref="detail" class="max-h-[48px] max-w-full" aria-label="选区预览" />
              <UIcon v-else name="i-tabler-crop" class="size-6 text-slate-500" />
            </div>
            <p class="leading-relaxed text-toned">{{ pan ? '移动到标志附近，再点手掌继续框选。' : area && !ready ? '选区太小，请拉大一些。' : area ? '拖动选框可移动，拖动圆点可调整大小。' : '在画面上拖动，框住固定的标志或文字，尽量少带背景。' }}</p>
          </div>
          <SkipRuleFields v-model:seconds="seconds" v-model:interval="interval" v-model:threshold="threshold" />
          <div class="flex flex-wrap items-center gap-2">
            <UButton label="试播 1 秒" icon="i-tabler-player-play" color="neutral" variant="soft" size="sm" :loading="previewing" :disabled="!ready || saving" @click="testSelection" />
            <span v-if="score !== undefined" role="status" class="text-[12px] tabular-nums" :class="score >= threshold ? 'text-emerald-300' : 'text-amber-300'">相似度 {{ score }}% · {{ score >= threshold ? '匹配成功' : '未匹配' }}</span>
          </div>
          <p v-if="message" role="alert" class="text-amber-300">{{ message }}</p>
          <p v-else-if="score !== undefined && score < threshold" class="text-amber-200">请缩小选区，或在标志稳定时重新截图。</p>
          <p class="mt-auto text-xs leading-5 text-muted">保存后，规则对本浏览器的所有片源生效。</p>
        </div>
        <div class="flex shrink-0 gap-2 border-t border-white/10 px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          <UButton label="取消" variant="ghost" color="neutral" class="px-4" :disabled="saving" @click="cancel" />
          <UButton type="submit" :label="rule ? '替换并继续' : '保存并继续'" class="min-h-10 flex-1 justify-center rounded-xl bg-(--ytv-accent) font-semibold text-(--ytv-on-accent) hover:bg-(--ytv-accent-hover)" :loading="saving" :disabled="previewing || !ready" />
        </div>
      </form>
    </Teleport>
  </section>
</template>
