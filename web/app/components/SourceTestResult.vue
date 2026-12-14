<script setup lang="ts">
import type { SourceMeasurement } from '~/utils/source-probe';
import StreamHealth from '~/components/public/shared/StreamHealth.vue';

defineProps<{ sample?: SourceMeasurement | string; testing: boolean }>();
</script>

<template>
  <span v-if="testing" class="text-xs text-primary">测速中…</span>
  <span v-else-if="typeof sample === 'string'" class="text-xs text-toned">{{ sample }}</span>
  <span v-else-if="sample" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-toned tabular-nums">
    <StreamHealth v-if="sample.speed != null" :speed="sample.speed" />
    <span v-if="'estimated' in sample">{{ sample.estimated ? '1 秒估测' : '1 秒采样' }}</span>
    <template v-else>
      <span>{{ sample.width }}×{{ sample.height }}</span>
      <span>首帧 {{ sample.firstFrame < 0.1 ? '< 0.1' : sample.firstFrame.toFixed(1) }} 秒</span>
    </template>
  </span>
</template>
