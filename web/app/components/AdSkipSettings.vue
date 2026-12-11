<script setup lang="ts">
import type { Area, AdTemplate } from '~/utils/ad-skip'
import type { useAdSkip } from '~/composables/useAdSkip'

const props = defineProps<{ manager: ReturnType<typeof useAdSkip> }>()
const { templates, busy, error } = props.manager
const frame = shallowRef<CanvasRenderingContext2D>()
const preview = ref<HTMLDivElement>()
const selected = ref<Area>()
const editing = shallowRef<AdTemplate>()
const defaultThreshold = 90
const thresholds = computed(() => [...new Set([70, 80, defaultThreshold, editing.value?.threshold ?? defaultThreshold])]
  .sort((a, b) => a - b).map(value => ({ value, label: value + '%' })))
const intervals = [1, 2, 4].map(value => ({ value, label: value + ' 秒' }))
const editingImage = computed(() => templates.value.find(item => item.rule.id === editing.value?.id)?.url)
const seconds = ref<number>(16), interval = ref(1), threshold = ref(defaultThreshold)
const message = ref(''), saving = ref(false)
let start: { x: number; y: number; pointer: number } | undefined
watch(editingImage, url => { if (editing.value && !url) close() })
function close() {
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
  if (!event.isPrimary || event.button !== 0) return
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
  <div class="ad-settings">
    <template v-if="frame || editing">
      <template v-if="frame">
        <p>框住固定的广告标志或文字，尽量避开背景。</p>
        <div ref="preview" class="ad-frame" @pointerdown="begin" @pointermove="move" @pointerup="move($event); start = undefined" @pointercancel="start = undefined; selected = undefined">
          <span v-if="selected" class="selection" :style="{ left: selected.x*100+'%', top: selected.y*100+'%', width: selected.width*100+'%', height: selected.height*100+'%' }" />
        </div>
      </template>
      <div v-else class="edit-heading">
        <img :src="editingImage" alt="已保存的广告标志"><strong>编辑跳过规则</strong>
      </div>
      <div class="rule-fields">
        <label><span>跳过秒数</span><UInput v-model.number="seconds" aria-label="跳过秒数" type="number" :min="1" :max="600" :step="1" inputmode="numeric" /></label>
        <label><span>检查间隔</span><USelect v-model="interval" aria-label="检查间隔" :items="intervals" :portal="false" /></label>
        <label><span>最低相似度</span><USelect v-model="threshold" aria-label="最低相似度" :items="thresholds" :portal="false" /></label>
      </div>
      <div class="form-actions">
        <UButton label="取消" color="neutral" variant="ghost" :disabled="saving" @click="close" />
        <UButton label="保存" :loading="saving" :disabled="busy || (!editing && (!selected?.width || !selected.height))" @click="save" />
      </div>
    </template>
    <template v-else>
      <p>截取画面，框住固定的广告标志，下次出现时就会自动跳过设定的秒数。</p>
      <UButton label="截取当前画面" icon="i-tabler-crop" :disabled="busy" @click="capture" />
      <div v-for="{ rule, url } in templates" :key="rule.id" class="ad-rule">
        <img :src="url" alt="用于识别广告的截图">
        <div class="rule-label">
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

<style scoped>
.ad-settings{display:grid;gap:.7rem;align-content:start;color:#f2f4f7;font-size:.875rem}
.ad-settings p,.ad-settings small{color:#b1bdc9;line-height:1.5}
.ad-settings>button{justify-self:start}
.ad-frame{position:relative;overflow:hidden;border-radius:.5rem;touch-action:none;cursor:crosshair;background:#000;user-select:none}
.ad-frame :deep(canvas){display:block;width:100%;height:auto}
.selection{position:absolute;border:2px solid var(--ui-primary);background:#ffffff12;box-shadow:0 0 0 100vmax #0006;pointer-events:none}
.rule-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.5rem}
.rule-fields label{display:grid;align-content:start;gap:.35rem;min-width:0;font-size:.75rem;color:#b1bdc9}
.form-actions,.edit-heading,.ad-rule{display:flex;align-items:center;gap:.5rem}
.form-actions{justify-content:flex-end}
.ad-rule{border-top:1px solid #2d3540;padding-top:.75rem;flex-wrap:wrap}
.ad-rule img,.edit-heading img{width:2.75rem;height:2.5rem;object-fit:contain;background:#080b10;border-radius:.35rem}
.rule-label{flex:1;min-width:5rem;display:grid}
.rule-label small{font-size:.72rem}
</style>
