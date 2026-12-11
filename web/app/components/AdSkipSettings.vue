<script setup lang="ts">
import { defaultThreshold, thresholds, type Area, type AdTemplate, type Threshold } from '~/utils/ad-skip'
import type { useAdSkip } from '~/composables/useAdSkip'

const props = defineProps<{ manager: ReturnType<typeof useAdSkip> }>()
const { templates, busy, error } = props.manager
const frame = shallowRef<CanvasRenderingContext2D>()
const preview = ref<HTMLDivElement>()
const selected = ref<Area>()
const editing = shallowRef<AdTemplate>()
const thresholdOptions = thresholds.map(value => ({ value, label: value + '%' }))
const previewing = ref(false)
const score = ref<number>()
async function trySelection() {
  if (!frame.value || !selected.value || previewing.value) return
  message.value = ''
  score.value = undefined
  previewing.value = true
  try {
    score.value = await props.manager.preview(frame.value, selected.value)
    if (score.value === undefined && frame.value) message.value = '试播中断，请重新试播。'
  } catch (reason) { message.value = (reason as Error).message }
  finally { previewing.value = false }
}
onBeforeUnmount(props.manager.cancelPreview)
const intervals = [1, 2, 4].map(value => ({ value, label: value + ' 秒' }))
const editingImage = computed(() => templates.value.find(item => item.rule.id === editing.value?.id)?.url)
const seconds = ref<number>(16), interval = ref(1), threshold = ref<Threshold>(defaultThreshold)
const message = ref(''), saving = ref(false)
let start: { x: number; y: number; pointer: number } | undefined
watch(editingImage, url => { if (editing.value && !url) close() })
function close() {
  props.manager.cancelPreview()
  score.value = undefined
  frame.value = undefined
  editing.value = undefined
  selected.value = undefined
  message.value = ''
  start = undefined
}
async function capture() {
  close()
  try {
    frame.value = props.manager.capture()
    seconds.value = 16
    interval.value = 1
    threshold.value = defaultThreshold
    await nextTick()
    if (frame.value) preview.value?.prepend(frame.value.canvas)
  } catch (reason) { message.value = (reason as Error).message }
}
function edit(rule: AdTemplate) {
  close()
  editing.value = rule
  seconds.value = rule.seconds
  interval.value = rule.interval
  threshold.value = rule.threshold
}
function point(event: PointerEvent) {
  const rect = preview.value!.getBoundingClientRect()
  const limit = (n: number) => Math.min(1, Math.max(0, n))
  return { x: limit((event.clientX - rect.left) / rect.width), y: limit((event.clientY - rect.top) / rect.height) }
}
function begin(event: PointerEvent) {
  if (previewing.value || !event.isPrimary || event.button !== 0) return
  score.value = undefined
  preview.value!.setPointerCapture(event.pointerId)
  start = { ...point(event), pointer: event.pointerId }
  selected.value = undefined
  message.value = ''
}
function move(event: PointerEvent) {
  if (!start || start.pointer !== event.pointerId) return
  const p = point(event)
  selected.value = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), width: Math.abs(start.x - p.x), height: Math.abs(start.y - p.y) }
}
async function save() {
  if (saving.value || !Number.isInteger(seconds.value) || seconds.value < 1 || seconds.value > 600) {
    message.value = '请填写 1 到 600 之间的整数。'
    return
  }
  saving.value = true
  message.value = ''
  try {
    const options = { seconds: seconds.value, interval: interval.value, threshold: threshold.value }
    const ok = editing.value ? await props.manager.change({ id: editing.value.id, update: options }) :
      frame.value && selected.value && await props.manager.add(frame.value, selected.value, seconds.value, interval.value, threshold.value)
    if (ok) close()
  } catch (reason) { message.value = (reason as Error).message }
  finally { saving.value = false }
}
</script>

<template>
  <div class="grid content-start gap-[.7rem] text-[.875rem] text-[#f2f4f7] [&_p]:leading-normal [&_p]:text-[#b1bdc9] [&_small]:leading-normal [&_small]:text-[#b1bdc9] [&>button]:justify-self-start">
    <template v-if="frame || editing">
      <template v-if="frame">
        <p>框住固定的广告标志或文字，尽量避开背景。</p>
        <div ref="preview" class="relative touch-none cursor-crosshair overflow-hidden rounded-lg bg-black select-none [&>canvas]:block [&>canvas]:h-auto [&>canvas]:w-full" @pointerdown="begin" @pointermove="move" @pointerup="move($event); start = undefined" @pointercancel="start = undefined; selected = undefined">
          <span v-if="selected" class="pointer-events-none absolute border-2 border-primary bg-[#ffffff12] shadow-[0_0_0_100vmax_#0006]" :style="{ left: selected.x*100+'%', top: selected.y*100+'%', width: selected.width*100+'%', height: selected.height*100+'%' }" />
        </div>
        <div class="flex items-center gap-2 text-xs" role="status">
          <UButton size="xs" color="neutral" variant="soft" label="试播 1 秒" :loading="previewing" :disabled="!selected?.width || !selected.height" @click="trySelection" />
          <span v-if="score !== undefined" :class="score * 100 >= threshold ? 'text-primary' : 'text-[#b1bdc9]'">相似度 {{ Math.floor(score * 100) }}% · {{ score * 100 >= threshold ? '匹配成功' : '未匹配' }}</span>
        </div>
      </template>
      <div v-else class="flex items-center gap-2">
        <img class="h-10 w-11 rounded-[.35rem] bg-[#080b10] object-contain" :src="editingImage" alt="已保存的广告标志"><strong>编辑跳过规则</strong>
      </div>
      <div class="grid grid-cols-3 gap-2 [&>label]:grid [&>label]:min-w-0 [&>label]:content-start [&>label]:gap-[.35rem] [&>label]:text-xs [&>label]:text-[#b1bdc9]">
        <label><span>跳过秒数</span><UInput v-model.number="seconds" aria-label="跳过秒数" type="number" :min="1" :max="600" :step="1" inputmode="numeric" /></label>
        <label><span>检查间隔</span><USelect v-model="interval" aria-label="检查间隔" :items="intervals" :portal="false" /></label>
        <label><span>最低相似度</span><USelect v-model="threshold" aria-label="最低相似度" :items="thresholdOptions" :portal="false" /></label>
      </div>
      <div class="flex items-center justify-end gap-2">
        <UButton label="取消" color="neutral" variant="ghost" :disabled="saving" @click="close" />
        <UButton label="保存" :loading="saving" :disabled="busy || previewing || (!editing && (!selected?.width || !selected.height))" @click="save" />
      </div>
    </template>
    <template v-else>
      <p>截取画面，框住固定的广告标志，下次出现时就会自动跳过设定的秒数。</p>
      <UButton label="截取当前画面" icon="i-tabler-crop" :disabled="busy" @click="capture" />
      <div v-for="{ rule, url } in templates" :key="rule.id" class="flex flex-wrap items-center gap-2 border-t border-[#2d3540] pt-3">
        <img class="h-10 w-11 rounded-[.35rem] bg-[#080b10] object-contain" :src="url" alt="用于识别广告的截图">
        <div class="grid min-w-20 flex-1 [&_small]:text-[.72rem]">
          <strong>跳过 {{ rule.seconds }} 秒</strong><small>每 {{ rule.interval }} 秒检查一次</small>
        </div>
        <UButton label="编辑" icon="i-tabler-pencil" size="xs" color="neutral" variant="soft" :disabled="busy" @click="edit(rule)" />
        <USwitch size="sm" aria-label="启用这条广告跳过规则" :disabled="busy" :model-value="rule.enabled" @update:model-value="manager.change({ id: rule.id, update: { enabled: $event } })" />
        <UButton aria-label="删除这条广告跳过规则" icon="i-tabler-trash" size="sm" color="neutral" variant="ghost" :disabled="busy" @click="manager.change({ id: rule.id })" />
      </div>
    </template>
    <p v-if="message || error" role="alert">{{ message || error }}</p>
  </div>
</template>
