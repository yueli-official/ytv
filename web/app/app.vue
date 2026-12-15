<script setup lang="ts">
import { zh_cn } from "@nuxt/ui/locale";
import { FeedbackToastRegion } from "@yueli/ui/feedback/pattern";
import { publicPage } from "../shared/seo";

const api = useYtvApi();
const route = useRoute();
const brand = useRuntimeConfig().public.siteBrand;
const { data: branding } = await useAsyncData("ytv-branding", () => api.siteBranding());
useHead(() => ({
  htmlAttrs: { lang: "zh-CN" },
  titleTemplate: (title) => publicPage(route.path) ? title || brand : title ? title + ' - ' + brand : brand,
  meta: publicPage(route.path) ? [] : [{ name: 'robots', content: 'noindex' }],
  link: [{ rel: "icon", href: branding.value?.faviconUrl || "/favicon.svg" }],
}));
</script>

<template>
  <UApp :locale="zh_cn" :toaster="null">
    <ConsumerSiteFeedback site="tv" :areas="{ search: 'search' }">
      <NuxtLayout>
        <NuxtPage />
      </NuxtLayout>
    </ConsumerSiteFeedback>
    <FeedbackToastRegion />
  </UApp>
</template>
