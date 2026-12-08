<script setup lang="ts">
definePageMeta({ layout: "manage", middleware: ["auth", "manage"] });
await navigateTo("/manage/sources", { redirectCode: 302 });
</script>
<template><span /></template>
