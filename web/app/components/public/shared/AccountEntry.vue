<script setup lang="ts">
import type { AccountMenuAction } from '@yueli/ui/account-menu/pattern';

defineProps<{ actions?: readonly AccountMenuAction[] }>();
const { loggedIn, renewalIssue, login } = useAuth();
</script>

<template>
  <ConsumerAccountControl v-if="loggedIn || renewalIssue" :trigger-mode="loggedIn ? 'collapsed' : 'inline'" :context-actions="actions" />
  <button v-else type="button"
    class="inline-flex min-h-8 shrink-0 items-center justify-center rounded-lg bg-(--ytv-accent) px-4 text-sm font-semibold text-(--ytv-on-accent) transition-colors hover:bg-(--ytv-accent-hover) md:min-h-9 md:px-5"
    @click="login()">登录</button>
</template>
