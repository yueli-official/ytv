<script setup lang="ts">
const label = "快捷入口";
const open = ref(false);
type DirectoryLink = { name: string; url: string };
type SiteDirectory = {
  sites: (DirectoryLink & { iconUrl: string })[];
  contacts: (DirectoryLink & { icon: string })[];
};

const { data: directory, status, execute } = useFetch<SiteDirectory>("https://www.yuelili.com/shared/site-launcher/v1.json", {
  server: false,
  immediate: false,
  credentials: "omit",
  retry: 0,
});

watch(open, (visible) => {
  if (visible) void execute();
});
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'end', side: 'bottom', sideOffset: 8 }"
    :ui="{ content: 'max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--y-site-launcher-border)] bg-[var(--y-site-launcher-surface)] p-0 shadow-xl' }"
  >
    <UTooltip :text="label">
      <UButton icon="i-tabler-grid-dots" :aria-label="label" color="neutral" variant="ghost" class="rounded-full" />
    </UTooltip>
    <template #content>
      <section data-site-launcher :aria-label="label" class="w-[19.5rem] max-w-[calc(100vw-2.125rem)] max-h-[var(--reka-popper-available-height)] overflow-y-auto overscroll-contain p-3 text-[var(--y-site-launcher-ink)]">
        <h2 class="px-2 pb-2 pt-1 text-sm font-semibold">{{ label }}</h2>
        <div v-if="status === 'error'" class="flex items-center justify-between gap-2 px-2">
          <span role="status" class="text-xs">网站入口加载失败</span>
          <UButton label="重试" size="sm" variant="ghost" color="neutral" @click="execute()" />
        </div>
        <template v-else-if="directory">
          <div class="grid grid-cols-3 gap-1">
            <a v-for="site in directory.sites" :key="site.url" :href="site.url" target="_blank" rel="noopener noreferrer"
              class="launcher-link flex min-w-0 flex-col items-center gap-2 px-1 py-2.5 text-center">
              <img :src="site.iconUrl" alt="" class="size-10 shrink-0 object-contain" />
              <span class="line-clamp-2 w-full break-words text-xs font-medium">{{ site.name }}</span>
            </a>
          </div>
          <nav v-if="directory.contacts.length" aria-label="联系方式" class="mt-2 border-t border-[var(--y-site-launcher-border)] pt-2">
            <h3 class="px-2 text-xs font-medium">联系方式</h3>
            <div class="mt-1 grid grid-cols-3 gap-1">
              <a v-for="contact in directory.contacts" :key="contact.url" :href="contact.url" target="_blank" rel="noopener noreferrer"
                class="launcher-link flex min-h-11 min-w-0 items-center justify-center gap-1.5 px-1 text-xs">
                <UIcon :name="contact.icon" class="size-4 shrink-0" aria-hidden="true" />
                <span>{{ contact.name }}</span>
              </a>
            </div>
          </nav>
        </template>
        <p v-else role="status" class="px-2 py-3 text-xs">正在加载网站入口…</p>
      </section>
    </template>
  </UPopover>
</template>

<style scoped>
.launcher-link {
  border-radius: var(--radius-lg);
}
.launcher-link:hover,
.launcher-link:focus-visible {
  background-color: var(--y-site-launcher-hover);
}
.launcher-link:focus-visible {
  outline: 2px solid var(--y-site-launcher-focus);
  outline-offset: -2px;
}
</style>
