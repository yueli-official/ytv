<script setup lang="ts">
defineProps<{ title: string; description?: string; danger?: boolean }>();
</script>

<template>
  <UCard :class="danger ? 'ring-error/35' : undefined">
    <template #header>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h2 class="text-sm font-semibold text-highlighted">{{ title }}</h2>
          <p v-if="description" class="mt-1 text-sm text-muted">{{ description }}</p>
        </div>
        <slot name="actions" />
      </div>
    </template>
    <slot />
  </UCard>
</template>
