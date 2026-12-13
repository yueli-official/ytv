<script setup lang="ts">
import type { SourceOrder } from '~/utils/source-reviews';

const order = defineModel<SourceOrder>({ required: true });
const options = [
  { label: '默认', value: 'default', hint: '默认排序' },
  { label: '优先高清', value: 'hd', hint: '按「高清」票数从多到少排列' },
  { label: '优先少广告', value: 'adsFew', hint: '按「广告少」票数从多到少排列' }
] as const;
</script>

<template>
  <div role="group" aria-label="按评价排序" class="inline-flex items-center gap-0.5 text-[13px]">
    <button v-for="item in options" :key="item.value" type="button" :title="item.hint" :aria-pressed="item.value === order"
      class="inline-flex min-h-8 items-center justify-center rounded-md px-2 text-muted transition-colors hover:text-highlighted aria-pressed:bg-(--ytv-ink)/9 aria-pressed:font-medium aria-pressed:text-highlighted"
      @click="order = item.value">{{ item.label }}</button>
  </div>
</template>
