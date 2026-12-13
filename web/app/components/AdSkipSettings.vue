<script setup lang="ts">
import { defaultThreshold, type AdTemplate, type Threshold } from '~/utils/ad-skip'
import type { useAdSkip } from '~/composables/useAdSkip'

const props = defineProps<{ manager: ReturnType<typeof useAdSkip>; playing: boolean }>()
const emit = defineEmits<{ capture: [rule?: AdTemplate] }>()
const { templates, busy, error, readings } = props.manager
const editing = ref('')
const seconds = ref(16), interval = ref(1), threshold = ref<Threshold>(defaultThreshold)
function edit(rule: AdTemplate) {
  editing.value = rule.id
  seconds.value = rule.seconds
  interval.value = rule.interval
  threshold.value = rule.threshold
}
async function save(id: string) {
  const update = { seconds: seconds.value, interval: interval.value, threshold: threshold.value }
  if (await props.manager.change({ id, update })) editing.value = ''
}
</script>

<template>
  <div class="grid gap-4 text-sm text-white">
    <div class="grid gap-3">
      <p class="text-[13px] leading-5 text-toned">广告出现时，截图框住固定标志。下次出现相同标志时自动跳过。</p>
      <UButton label="截取当前画面" icon="i-tabler-scan" class="min-h-11 justify-center rounded-full bg-(--ytv-accent) font-semibold text-(--ytv-on-accent) hover:bg-(--ytv-accent-hover)" :disabled="busy" @click="emit('capture')" />
    </div>
    <p v-if="error" role="alert" class="text-sm text-amber-300">{{ error }}</p>
    <div v-if="templates.length" class="grid gap-3">
      <div class="flex items-center justify-between text-xs text-muted">
        <span>本浏览器 · {{ templates.length }} 条规则</span>
        <span v-if="templates.some(t => t.rule.enabled)" class="flex items-center gap-1.5"><span class="size-1.5 rounded-full" :class="playing ? 'bg-emerald-400' : 'bg-slate-500'" />{{ playing ? '检测中' : '播放时检测' }}</span>
      </div>
      <article v-for="{ rule, url } in templates" :key="rule.id" class="grid gap-3 border-t border-white/12 pt-4">
        <div class="flex items-center gap-3">
          <img class="h-12 w-20 rounded-md bg-black/40 object-contain" :src="url" alt="用于识别广告的截图">
          <div class="min-w-0 flex-1"><strong class="font-medium">跳过 {{ rule.seconds }} 秒</strong><p class="mt-1 text-xs text-[#aeb8c8]">≥ {{ rule.threshold }}% · 每 {{ rule.interval }} 秒</p></div>
          <USwitch size="sm" aria-label="启用这条广告跳过规则" :disabled="busy" :model-value="rule.enabled" @update:model-value="manager.change({ id: rule.id, update: { enabled: $event } })" />
        </div>
        <div v-if="rule.enabled && readings[rule.id]" class="grid gap-2 text-xs tabular-nums text-[#aeb8c8]">
            <div class="flex justify-between gap-2"><span>最近匹配 {{ readings[rule.id]?.score }}%</span><span :class="(readings[rule.id]?.peak ?? 0) >= rule.threshold && 'text-primary'">最高 {{ readings[rule.id]?.peak }}%</span></div>
            <div class="relative h-1 rounded-full bg-white/10"><div class="h-full rounded-full bg-primary" :style="{ width: readings[rule.id]?.score + '%' }" /><span class="absolute -top-0.5 h-2 w-0.5 bg-white" :style="{ left: rule.threshold + '%' }" /></div>
        </div>
        <form v-if="editing === rule.id" class="grid gap-3" @submit.prevent="save(rule.id)">
          <SkipRuleFields v-model:seconds="seconds" v-model:interval="interval" v-model:threshold="threshold" />
          <div class="flex justify-end gap-2"><UButton label="取消" color="neutral" variant="ghost" @click="editing = ''" /><UButton type="submit" label="保存" :loading="busy" /></div>
        </form>
        <div v-else class="flex items-center gap-1">
          <UButton label="重新框选" icon="i-tabler-crop" size="sm" color="neutral" variant="ghost" :disabled="busy" @click="emit('capture', rule)" />
          <UButton label="编辑" icon="i-tabler-adjustments-horizontal" size="sm" color="neutral" variant="ghost" :disabled="busy" @click="edit(rule)" />
          <UButton aria-label="删除这条广告跳过规则" icon="i-tabler-trash" class="ml-auto" size="sm" color="neutral" variant="ghost" :disabled="busy" @click="manager.change({ id: rule.id })" />
        </div>
      </article>
    </div>
  </div>
</template>
