<script setup lang="ts">
defineProps<{siteName:string;logoUrl?:string}>();
</script>
<template><header class="flex h-[60px] items-center justify-between px-4 py-2 [&>a]:text-[24px] [&>a]:font-extrabold [&>a]:text-primary [&>a]:no-underline [&>div]:flex [&>div]:items-center [&>div]:gap-2"><NuxtLink to="/" :aria-label="`${siteName} 首页`"><img v-if="logoUrl" :src="logoUrl" alt="" class="mr-2 inline-block size-7 object-contain align-middle" />{{siteName}}</NuxtLink><div><YSiteLauncher /></div></header></template>
