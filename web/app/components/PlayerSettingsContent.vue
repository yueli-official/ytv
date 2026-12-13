<script setup lang="ts">
import type { PlayerSettings } from '~/utils/player-picture';
import type { AudioBalanceMode } from '~/utils/audio-balance';
import type { MaskMode } from '~/utils/video-masks';
const adTabs = [
  { label: '广告跳过', value: 'skip', slot: 'skip', icon: 'i-tabler-player-skip-forward' },
  { label: '广告遮挡', value: 'mask', slot: 'mask', icon: 'i-tabler-layers-subtract' }
];
const masks = [{ value: 'off', label: '关闭', icon: 'i-tabler-circle-off' }, { value: 'auto', label: '自动', icon: 'i-tabler-wand' }, { value: 'manual', label: '手动', icon: 'i-tabler-crop' }] as const;
const settings = defineModel<PlayerSettings>({ required: true });
defineProps<{ section: 'ads' | 'picture' | 'audio' | 'playback'; volume: number; volumeSupported: boolean; audioMode: AudioBalanceMode; audioAvailable: boolean; audioBusy: boolean; audioError: string; storageError: string; pipAvailable: boolean; maskMode: MaskMode; maskError: string }>();
const emit = defineEmits<{ volume: [value: number]; audio: [mode: AudioBalanceMode]; pip: []; mask: [mode: MaskMode]; editMasks: [] }>();
const ends = [{ value: 'next', label: '自动下一集' }, { value: 'stop', label: '暂停' }, { value: 'loop', label: '单集循环' }] as const;
const ratios = [{ value: 'auto', label: '自动' }, { value: '4:3', label: '4:3' }, { value: '16:9', label: '16:9' }] as const;
const audioModes = [{ value: 'off', label: '关闭' }, { value: 'standard', label: '标准' }, { value: 'dynamic', label: '高动态' }] as const;
function resetPicture() { Object.assign(settings.value, { brightness: 1, ratio: 'auto', fill: false, mirror: false }); }

const optionLabel =
  'flex cursor-pointer items-center justify-center rounded-md text-center text-[13px] text-toned ' +
  'hover:bg-white/8 hover:text-white peer-checked:bg-accented peer-checked:font-semibold ' +
  'peer-checked:text-primary peer-disabled:cursor-default peer-disabled:opacity-45 ' +
  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white';

const settingsMessage =
  'm-0 text-[13px] leading-[1.65] text-toned [&[role=status]]:text-primary';

const settingsAction =
  'flex min-h-10 cursor-pointer items-center justify-center gap-2.5 rounded-full border border-white/15 ' +
  'bg-white/4 hover:bg-white/8 hover:text-white focus-visible:outline-2 ' +
  'focus-visible:outline-offset-2 focus-visible:outline-white [&>span]:text-[19px] [&>span]:text-toned';

const rangeControl =
  'col-span-full min-h-[30px] w-full cursor-pointer touch-pan-y accent-primary';

const pictureToggles = [
  { key: 'fill', label: '填满画面', icon: 'i-tabler-maximize' },
  { key: 'mirror', label: '水平镜像', icon: 'i-tabler-flip-horizontal' },
  { key: 'lightsOff', label: '关灯模式', icon: 'i-tabler-moon' }
] as const;
</script>

<template>
  <div class="grid text-[14px] leading-normal text-highlighted scheme-dark" :class="section === 'picture' ? 'gap-2 pointer-coarse:gap-4' : 'gap-5'">
    <UTabs v-if="section === 'ads'" :items="adTabs" default-value="skip" variant="pill" :unmount-on-hide="false" aria-label="广告处理方式" :ui="{ list: 'rounded-lg bg-black/35 p-[3px]', indicator: 'rounded-md bg-accented', trigger: 'min-h-10 flex-1 justify-center text-[13px] data-[state=active]:text-white', content: 'pt-3' }">
      <template #mask>
        <div class="grid gap-5 text-[14px] leading-normal text-highlighted scheme-dark">
          <fieldset class="m-0 min-w-0 border-0 p-0">
            <legend class="sr-only">遮挡方式</legend>
            <div class="flex gap-[3px] rounded-lg bg-black/30 p-[3px]">
              <label class="relative min-w-0 flex-1" v-for="option in masks" :key="option.value">
                <input type="radio" class="peer absolute size-px opacity-0" name="mask-mode" :value="option.value" :checked="maskMode === option.value" @change="emit('mask', option.value)" />
                <span class="min-h-14 flex-col gap-1" :class="optionLabel"><UIcon :name="option.icon" class="size-5" />{{ option.label }}</span>
              </label>
            </div>
          </fieldset>
          <p :class="settingsMessage" v-if="maskError" role="status">{{ maskError }}</p>
          <dl class="m-0 grid gap-1 text-[13px] leading-[1.6] [&>div]:flex [&>div]:gap-2.5 [&_dt]:flex-none [&_dt]:font-semibold [&_dd]:m-0 [&_dd]:text-toned">
            <div><dt>自动</dt><dd>模糊画面顶部的滚动广告</dd></div>
            <div><dt>手动</dt><dd>框选要遮挡的位置</dd></div>
          </dl>
          <button v-if="maskMode === 'manual'" :class="settingsAction" type="button" @click="emit('editMasks')"><UIcon name="i-tabler-crop" />编辑遮挡区域</button>
        </div>
      </template>
      <template #skip><slot /></template>
    </UTabs>

    <template v-else-if="section === 'picture'">
      <label class="flex min-h-9 items-center gap-3">
        <span class="shrink-0">亮度</span>
        <input aria-label="画面亮度" type="range" class="min-w-0 flex-1" :class="rangeControl" min="20" max="200" :value="settings.brightness * 100" @input="settings.brightness = Number(($event.target as HTMLInputElement).value) / 100" />
        <output class="w-11 shrink-0 text-right text-primary tabular-nums">{{ Math.round(settings.brightness * 100) }}%</output>
      </label>
      <div role="radiogroup" aria-label="视频比例" class="flex min-w-0 items-center gap-3">
        <span class="shrink-0">比例</span>
        <div class="flex min-w-0 flex-1 gap-[3px] rounded-lg bg-black/30 p-[3px]">
          <label class="relative min-w-0 flex-1" v-for="option in ratios" :key="option.value">
            <input v-model="settings.ratio" type="radio" class="peer absolute size-px opacity-0" name="picture-ratio" :value="option.value" />
            <span class="min-h-9" :class="optionLabel">{{ option.label }}</span>
          </label>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <label v-for="option in pictureToggles" :key="option.key" class="relative min-w-0">
          <input v-model="settings[option.key]" type="checkbox" class="peer absolute size-px opacity-0" role="switch" />
          <span class="flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg bg-white/5 text-[13px] text-toned hover:bg-white/10 peer-checked:bg-primary/15 peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-white">
            <UIcon :name="option.icon" class="size-[18px]" />{{ option.label }}
          </span>
        </label>
      </div>
      <button class="mx-auto inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-[13px] text-toned hover:bg-white/8 hover:text-white" type="button" @click="resetPicture">
        <UIcon name="i-tabler-restore" class="size-4" />还原画面
      </button>
    </template>

    <template v-else-if="section === 'audio'">
      <label class="grid grid-cols-[1fr_auto] items-center">
        <span>音量</span><output class="text-primary tabular-nums">{{ Math.round(volume * 100) }}%</output>
        <input aria-label="视频音量" type="range" :class="rangeControl" min="0" max="100" :value="volume * 100" @input="emit('volume', Number(($event.target as HTMLInputElement).value) / 100)" />
      </label>
      <p :class="settingsMessage" v-if="!volumeSupported">请使用设备音量键。</p>
      <fieldset class="m-0 min-w-0 border-0 p-0" :aria-busy="audioBusy">
        <legend class="mb-2 font-medium">音量均衡</legend>
        <div class="flex gap-[3px] rounded-lg bg-black/30 p-[3px]">
          <label class="relative min-w-0 flex-1" v-for="option in audioModes" :key="option.value">
            <input type="radio" class="peer absolute size-px opacity-0" name="audio-balance" :value="option.value" :checked="audioMode === option.value"
              :disabled="audioBusy || (option.value !== 'off' && !audioAvailable)" @change="emit('audio', option.value)" />
            <span class="min-h-9" :class="optionLabel">{{ option.label }}</span>
          </label>
        </div>
      </fieldset>
      <dl v-if="audioAvailable" class="m-0 grid gap-1 text-[13px] leading-[1.6] [&>div]:flex [&>div]:gap-2.5 [&_dt]:flex-none [&_dt]:font-semibold [&_dd]:m-0 [&_dd]:text-toned">
        <div><dt>标准</dt><dd>让忽大忽小的声音更均匀</dd></div>
        <div><dt>高动态</dt><dd>保留更多声音的强弱变化</dd></div>
      </dl>
      <p :class="settingsMessage" v-else>这条线路不支持音量均衡。</p>
      <p :class="settingsMessage" v-if="audioError" role="status">{{ audioError }}</p>
    </template>

    <template v-else>
      <fieldset class="m-0 min-w-0 border-0 p-0">
        <legend class="mb-2 font-medium">播放结束后</legend>
        <div class="flex gap-[3px] rounded-lg bg-black/30 p-[3px]">
          <label class="relative min-w-0 flex-1" v-for="option in ends" :key="option.value">
            <input v-model="settings.endAction" type="radio" class="peer absolute size-px opacity-0" name="end-action" :value="option.value" />
            <span class="min-h-9" :class="optionLabel">{{ option.label }}</span>
          </label>
        </div>
      </fieldset>
      <button v-if="pipAvailable" :class="settingsAction" type="button" @click="emit('pip')"><UIcon name="i-tabler-picture-in-picture" />画中画</button>
    </template>
    <p :class="settingsMessage" v-if="storageError && section !== 'ads'" role="status">{{ storageError }}</p>
  </div>
</template>
