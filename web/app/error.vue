<script setup lang="ts">
import { AccountLoginButton } from "@yueli/ui/account-menu/pattern";
import type { NuxtError } from "#app";
import { FailureNotice } from "@yueli/ui/feedback/pattern";
import { ytvFailureFeedback } from "~/utils/ytv-failure";

const props = defineProps<{ error: NuxtError<{ returnTo?: string; traceId?: string }> }>();
const { login } = useAuth();
const status = computed(() => props.error.status ?? props.error.statusCode ?? 500);
const missing = computed(() => status.value === 404 || status.value === 410);
const feedback = computed(() => ytvFailureFeedback(props.error, "请稍后重新打开此页。"));
const title = computed(() => missing.value ? "页面不存在或已移除" : status.value === 401 ? "需要登录" : status.value === 403 ? "没有访问权限" : "暂时无法打开页面");
const advice = computed(() => {
  if (missing.value) return "请核对影片链接，或返回首页重新选片。";
  if (status.value === 403) return "请使用已获授权的账号，或联系本站管理员。";
  if (status.value === 401) return "请先登录，再打开此页。";
  return feedback.value.message;
});
</script>

<template>
  <UApp :toaster="null">
    <main class="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
      <h1 class="text-xl font-semibold text-highlighted">{{ title }}</h1>
      <FailureNotice impact="basic" :message="advice" :reference="feedback.technical.traceId || error.data?.traceId"
        :recovery="missing ? undefined : feedback.recovery" />
      <div class="flex flex-wrap gap-2">
        <AccountLoginButton prominent v-if="status === 401" label="登录后继续" @click="login(error.data?.returnTo)" />
        <UButton v-if="status >= 500 || status === 429" icon="i-tabler-refresh" label="重新加载" @click="reloadNuxtApp({ path: error.data?.returnTo, force: true })" />
        <UButton color="neutral" variant="outline" label="返回影视首页" @click="clearError({ redirect: '/' })" />
      </div>
    </main>
  </UApp>
</template>
