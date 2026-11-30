<script setup lang="ts">
import type { AdminRowActionItem } from "@yueli/ui/admin";
import type { DropdownMenuItem } from "@nuxt/ui";

const props = defineProps<{
  items: readonly AdminRowActionItem[] | readonly (readonly AdminRowActionItem[])[];
  label: string;
  presentation?: "auto" | "inline" | "overflow";
}>();

const menu = computed<DropdownMenuItem[][]>(() => {
  const groups: readonly (readonly AdminRowActionItem[])[] = Array.isArray(props.items[0])
    ? props.items as readonly (readonly AdminRowActionItem[])[]
    : [props.items as readonly AdminRowActionItem[]];
  return groups.map(group => group.filter(action => !action.hidden).map<DropdownMenuItem>(action => ({
    label: action.label,
    icon: action.icon,
    to: action.to,
    target: action.target as DropdownMenuItem["target"],
    rel: action.rel,
    disabled: action.disabled || action.loading,
    color: action.tone === "danger" ? "error" : "neutral",
    onSelect: action.onSelect,
  }))).filter(group => group.length);
});
const flat = computed(() => menu.value.flat());
const inline = computed(() => props.presentation === "inline" || ((props.presentation ?? "auto") === "auto" && flat.value.length === 1));
</script>

<template>
  <div v-if="inline && flat.length" class="flex items-center gap-1">
    <UButton
      v-for="item in flat"
      :key="item.label"
      :icon="item.icon"
      :aria-label="item.label"
      :to="item.to"
      :target="item.target"
      :rel="item.rel"
      :disabled="item.disabled"
      :color="item.color"
      variant="ghost"
      size="xs"
      @click="item.onSelect?.($event)"
    />
  </div>
  <UDropdownMenu v-else-if="menu.length" :items="menu" :content="{ align: 'end' }">
    <UButton color="neutral" variant="ghost" size="xs" icon="i-tabler-dots-vertical" :aria-label="label" />
  </UDropdownMenu>
</template>
