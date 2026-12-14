<script setup lang="ts">
import type { SearchCandidate } from '~/types/ytv';
import { creditNames } from '../../../../shared/seo';

const props = defineProps<{ title: SearchCandidate }>();
const rows = computed(() => [
  { label: '导演', names: props.title.directors },
  { label: '主演', names: props.title.actors },
].map(({ label, names }) => ({
  label, names: creditNames(names),
})).filter(row => row.names.length));
const expanded = ref(false);
const id = useId();
watch(() => props.title, () => { expanded.value = false; });
</script>

<template>
  <dl v-if="rows.length" :id="id" class="grid min-w-0 gap-1 text-[13px] leading-6 md:text-sm md:leading-6">
    <div v-for="row in rows" :key="row.label" class="flex min-w-0 items-start gap-3">
      <dt class="shrink-0 text-muted">{{ row.label }}</dt>
      <dd class="min-w-0 wrap-anywhere text-toned">
        {{ (expanded ? row.names : row.names.slice(0, 5)).join('、') }}
        <button v-if="row.names.length > 5" type="button" :aria-expanded="expanded" :aria-controls="id"
          class="ml-2 rounded-sm font-medium text-primary hover:underline" @click="expanded = !expanded">
          {{ expanded ? '收起' : '全部 ' + row.names.length + ' 人' }}
        </button>
      </dd>
    </div>
  </dl>
</template>
