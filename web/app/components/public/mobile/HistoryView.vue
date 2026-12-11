<script setup lang="ts">
import { mobilePrimaryButton, progressTrack } from '~/styles/public';
import type { useHistoryView } from '~/composables/useHistoryView';
defineProps<{view:ReturnType<typeof useHistoryView>}>();
const toolsOpen=ref(false);
</script>
<template>
 <div class="flex min-w-0 flex-col gap-5 p-4" data-mobile-page="history">
  <div class="flex items-center justify-between gap-3"><h1 class="text-[21px] leading-[1.4] font-semibold wrap-anywhere">播放历史</h1><UButton label="筛选" size="sm" variant="ghost" color="neutral" :aria-expanded="toolsOpen" @click="() => { toolsOpen=!toolsOpen; }"/></div>
  <UInput v-if="toolsOpen" v-model="view.filter" placeholder="搜索最近看过的片名" aria-label="按片名查找播放记录" class="w-full"/>
  <details v-if="!view.loggedIn" class="rounded-lg border border-(--ytv-line) px-3 py-2.5 text-[12px] leading-[1.8] text-[#aebcca] [&_summary]:cursor-pointer"><summary>记录保存在当前浏览器</summary><UButton label="登录并同步" variant="link" size="sm" @click="view.startLogin"/></details>
  <UAlert v-if="view.error" title="暂时无法读取账号里的播放记录" description="这台设备上的观看进度仍会保留。" variant="soft" color="error"/>
  <div v-if="view.groups.length" data-history-records><section v-for="group in view.groups" :key="group.label"><h2 class="my-2 text-[13px] leading-normal font-semibold text-[#acbac8]">{{group.label}}</h2><ul>
   <li v-for="item in group.records" :key="view.posterKey(item)" class="grid grid-cols-[60px_minmax(0,1fr)_auto] items-center gap-3 border-b border-(--ytv-line) py-3.5"><NuxtLink :to="view.watchPath(item.sourceKey,item.externalId,item.episodeKey)" :aria-label="`观看 ${item.titleName}`" class="grid h-[88px] place-items-center overflow-hidden rounded-[5px] bg-[#172631] [&_img]:size-full [&_img]:object-cover"><img v-if="view.posterFor(item)" :src="view.posterFor(item)" :alt="`${item.titleName} 海报`" referrerpolicy="no-referrer" @error="view.failPoster(item)"><UIcon v-else name="i-tabler-photo"/></NuxtLink><div class="min-w-0"><h3 class="text-[14px] leading-normal font-semibold wrap-anywhere">{{item.titleName||item.externalId}}</h3><p class="text-[12px] leading-[1.6] text-[#b3c0cd]">{{item.episodeTitle||'上次观看'}}</p><span v-if="item.duration>0" class="mt-3" :class="progressTrack" :aria-label="`已观看 ${view.percent(item.position,item.duration)}%`"><span :style="{width:`${view.percent(item.position,item.duration)}%`}"/></span></div><UButton :to="view.watchPath(item.sourceKey,item.externalId,item.episodeKey)" :label="item.completed?'重看':'继续'" :aria-label="item.completed?'再次观看':'继续观看'" size="sm" :class="mobilePrimaryButton"/></li>
  </ul></section></div>
  <UEmpty v-else :title="view.items.length?'没有匹配的记录':'还没有播放记录'"><template #actions><UButton v-if="view.items.length" label="清除筛选" @click="() => { view.filter=''; }"/><UButton v-else to="/" label="去找片"/></template></UEmpty>
 </div>
</template>
