<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import type { PublicSource, SearchGroup } from '~/types/ytv';
import type { SourceMeasurements } from '~/utils/source-probe';
import { candidateId } from '~/composables/useSourceProbe';

const props = defineProps<{
  group: SearchGroup;
  sources: Map<string, PublicSource>;
  titleLink: (source: string, id: string) => RouteLocationRaw;
  first: boolean;
  compact?: boolean;
  testing: string;
  measurements: SourceMeasurements;
}>();
const emit = defineEmits<{ measure: []; stop: [] }>();
const count = computed(() => new Set(props.group.candidates.map(item => item.sourceKey)).size);
const tested = computed(() => props.group.candidates.filter(item => props.measurements[candidateId(item)]).length);
const expanded = ref(!!props.testing || !!tested.value || (!props.compact && props.group.candidates.length <= 3));
watch(() => props.testing, key => { if (key) expanded.value = true; });
function toggle(event: Event) {
  expanded.value = (event.currentTarget as HTMLDetailsElement).open;
  if (!expanded.value && props.testing) emit('stop');
}
</script>

<template>
  <div class="col-span-full min-w-0 border-t border-(--ytv-line) pt-1">
    <slot />
    <div class="relative">
      <details :open="expanded" class="group/sources min-w-0" @toggle="toggle">
        <summary class="flex min-h-11 w-fit max-w-[calc(100%-6.25rem)] list-none items-center gap-1.5 rounded-lg py-1 text-sm font-semibold text-highlighted hover:text-primary">
          <UIcon name="i-tabler-broadcast" class="size-4 shrink-0" />
          <span>选择来源 · {{ count }} 个</span>
          <UIcon name="i-tabler-chevron-down" class="size-4 shrink-0 group-open/sources:rotate-180" />
        </summary>
        <div v-if="testing || tested" role="status" class="mb-1 flex flex-wrap items-center gap-x-3 text-xs leading-5 text-muted tabular-nums">
          <span v-if="testing" class="text-primary">测速中 · {{ tested + 1 }} / {{ group.candidates.length }}</span>
          <span v-else>已测 {{ tested }} / {{ group.candidates.length }}</span>
          <span>取各片源首个视频</span>
        </div>
        <SourceCandidates :group="group" :sources="sources" :title-link="titleLink" :wide="first" :compact="compact"
          :testing="testing" :measurements="measurements" />
      </details>
      <button type="button" class="absolute top-0 right-0 inline-flex min-h-11 items-center justify-end gap-1.5 rounded-lg px-1 text-sm font-semibold text-primary hover:text-(--ytv-link-hover)"
        :title="testing ? '停止测速' : '逐个加载视频首帧，会消耗流量'" @click="testing ? emit('stop') : emit('measure')">
        <UIcon :name="testing ? 'i-tabler-player-stop-filled' : 'i-tabler-gauge'" class="size-[17px]" />
        {{ testing ? '停止测速' : tested ? '重新测速' : '片源测速' }}
      </button>
    </div>
  </div>
</template>
