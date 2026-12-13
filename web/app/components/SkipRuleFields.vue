<script setup lang="ts">
import { thresholds, type Threshold } from '~/utils/ad-skip'
const seconds = defineModel<number>('seconds', { required: true })
const interval = defineModel<number>('interval', { required: true })
const threshold = defineModel<Threshold>('threshold', { required: true })
const field = 'h-[40px] min-w-0 w-full rounded-lg border border-white/12 bg-(--ytv-canvas) px-1 text-[13px] font-medium text-white tabular-nums outline-none focus-visible:border-primary'
</script>

<template>
  <div class="grid min-w-0 grid-cols-3 gap-[7px] text-[12px] text-toned scheme-dark [&>label]:grid [&>label]:min-w-0 [&>label]:gap-[7px]">
    <label>跳过秒数<input v-model.number="seconds" type="number" min="1" max="600" step="1" required inputmode="numeric" :class="field"></label>
    <label>检查间隔<select v-model.number="interval" :class="field"><option v-for="n in [1,2,4]" :key="n" :value="n">{{ n }} 秒</option></select></label>
    <label>最低相似度<select v-model.number="threshold" :class="field"><option v-for="n in thresholds" :key="n" :value="n">{{ n }}%</option></select></label>
  </div>
</template>
