<script setup lang="ts">
import type { PlayerSettings } from '~/utils/player-picture';
import type { AudioBalanceMode } from '~/utils/audio-balance';
import type { MaskMode } from '~/utils/video-masks';
const masks = [{ value: 'off', label: '关闭', icon: 'i-tabler-circle-off' }, { value: 'auto', label: '智能', icon: 'i-tabler-wand' }, { value: 'manual', label: '手动', icon: 'i-tabler-crop' }] as const;
const settings = defineModel<PlayerSettings>({ required: true });
defineProps<{ section: 'masks' | 'picture' | 'audio' | 'playback'; volume: number; volumeSupported: boolean; audioMode: AudioBalanceMode; audioAvailable: boolean; audioBusy: boolean; audioError: string; storageError: string; pipAvailable: boolean; maskMode: MaskMode; maskError: string }>();
const emit = defineEmits<{ volume: [value: number]; audio: [mode: AudioBalanceMode]; pip: []; mask: [mode: MaskMode]; editMasks: [] }>();
const ends = [{ value: 'next', label: '自动下一集' }, { value: 'pause', label: '暂停' }, { value: 'loop', label: '单集循环' }] as const;
const ratios = [{ value: 'auto', label: '自动' }, { value: '4:3', label: '4:3' }, { value: '16:9', label: '16:9' }] as const;
const audioModes = [{ value: 'off', label: '关闭' }, { value: 'standard', label: '标准' }, { value: 'dynamic', label: '高动态' }] as const;
function resetPicture() { Object.assign(settings.value, { brightness: 1, ratio: 'auto', fill: false, mirror: false }); }
</script>

<template>
  <div class="settings">
    <template v-if="section === 'masks'">
      <fieldset>
        <legend class="sr-only">遮挡方式</legend>
        <div class="options modes">
          <label v-for="option in masks" :key="option.value">
            <input type="radio" name="mask-mode" :value="option.value" :checked="maskMode === option.value" @change="emit('mask', option.value)" />
            <span><UIcon :name="option.icon" class="size-5" />{{ option.label }}</span>
          </label>
        </div>
      </fieldset>
      <p v-if="maskError" role="status">{{ maskError }}</p>
      <p v-if="maskMode === 'off'">智能模式模糊顶部横幅，手动模式可自由框选。</p>
      <p v-else-if="maskMode === 'auto' && !maskError">自动模糊顶部广告所在的整行，也可以切换到手动框选。</p>
      <template v-if="maskMode === 'manual'">
        <button class="action" type="button" @click="emit('editMasks')"><UIcon name="i-tabler-crop" />编辑遮挡区域</button>
        <p>本机记住这部影片当前线路的遮挡区域。</p>
      </template>
      <p v-if="maskMode !== 'off'" class="note">系统画中画不显示遮挡。</p>
    </template>

    <template v-else-if="section === 'picture'">
      <label class="range">
        <span>画面亮度</span><output>{{ Math.round(settings.brightness * 100) }}%</output>
        <input aria-label="画面亮度" type="range" min="20" max="200" :value="settings.brightness * 100" @input="settings.brightness = Number(($event.target as HTMLInputElement).value) / 100" />
      </label>
      <fieldset>
        <legend>视频比例</legend>
        <div class="options">
          <label v-for="option in ratios" :key="option.value">
            <input v-model="settings.ratio" type="radio" name="picture-ratio" :value="option.value" />
            <span>{{ option.label }}</span>
          </label>
        </div>
      </fieldset>
      <div class="toggles">
        <label><UIcon name="i-tabler-maximize" />填满画面<input v-model="settings.fill" type="checkbox" role="switch" /></label>
        <label><UIcon name="i-tabler-flip-horizontal" />水平镜像<input v-model="settings.mirror" type="checkbox" role="switch" /></label>
        <label><UIcon name="i-tabler-moon" />关灯模式<input v-model="settings.lightsOff" type="checkbox" role="switch" /></label>
      </div>
      <button class="action" type="button" @click="resetPicture"><UIcon name="i-tabler-restore" />还原画面</button>
    </template>

    <template v-else-if="section === 'audio'">
      <label class="range">
        <span>音量</span><output>{{ Math.round(volume * 100) }}%</output>
        <input aria-label="视频音量" type="range" min="0" max="100" :value="volume * 100" @input="emit('volume', Number(($event.target as HTMLInputElement).value) / 100)" />
      </label>
      <p v-if="!volumeSupported">请使用设备音量键。</p>
      <fieldset :aria-busy="audioBusy">
        <legend>音量均衡</legend>
        <div class="options">
          <label v-for="option in audioModes" :key="option.value">
            <input type="radio" name="audio-balance" :value="option.value" :checked="audioMode === option.value"
              :disabled="audioBusy || (option.value !== 'off' && !audioAvailable)" @change="emit('audio', option.value)" />
            <span>{{ option.label }}</span>
          </label>
        </div>
      </fieldset>
      <p>{{ audioAvailable ? '仅当前视频生效。高动态保留更多声音强弱变化。' : '当前线路不支持音量均衡。' }}</p>
      <p v-if="audioError" role="status">{{ audioError }}</p>
    </template>

    <template v-else>
      <fieldset>
        <legend>播完后</legend>
        <div class="options">
          <label v-for="option in ends" :key="option.value">
            <input v-model="settings.endAction" type="radio" name="end-action" :value="option.value" />
            <span>{{ option.label }}</span>
          </label>
        </div>
      </fieldset>
      <button v-if="pipAvailable" class="action" type="button" @click="emit('pip')"><UIcon name="i-tabler-picture-in-picture" />画中画</button>
    </template>
    <p v-if="storageError && section !== 'masks'" role="status">{{ storageError }}</p>
  </div>
</template>

<style scoped>
.settings{display:grid;gap:16px;color:#f5f7fa;font-size:14px;line-height:1.5;color-scheme:dark}
fieldset{min-width:0;border:0;padding:0;margin:0}
legend{margin-bottom:8px;font-weight:500}
.range{display:grid;grid-template-columns:1fr auto;align-items:center}
output{font-variant-numeric:tabular-nums;color:var(--ui-primary)}
input[type=range]{grid-column:1/-1;width:100%;accent-color:var(--ui-primary);min-height:30px;cursor:pointer;touch-action:pan-y}
.options{display:flex;gap:3px;padding:4px;border-radius:12px;background:#090e15}
.options label{position:relative;flex:1;min-width:0}
.options input{position:absolute;opacity:0;width:1px;height:1px}
.options label>span{display:flex;align-items:center;justify-content:center;min-height:36px;border-radius:8px;color:#c5ced9;cursor:pointer;font-size:13px;text-align:center}
.options label:hover>span,.action:hover{background:#ffffff12;color:white}
.options input:checked+span{background:var(--ui-primary);color:#161a20;font-weight:600}
.options input:disabled+span{opacity:.45;cursor:default}
.modes label>span{flex-direction:column;gap:4px;min-height:60px}
.toggles{display:grid;border-block:1px solid #ffffff15;padding:4px 0}
.toggles label,.action{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer}
.toggles label>span,.action>span{font-size:19px;color:#b6c1cf}
.toggles input{appearance:none;margin-left:auto;border-radius:20px;background:#475365;width:36px;height:21px;padding:3px;cursor:pointer}
.toggles input::after{content:'';display:block;border-radius:50%;width:15px;height:15px;background:white}
.toggles input:checked{background:var(--ui-primary)}
.toggles input:checked::after{transform:translateX(15px);background:#161a20}
.action{justify-content:center;border:1px solid #ffffff24;border-radius:10px;min-height:40px;background:#ffffff06}
.options input:focus-visible+span,.action:focus-visible,.toggles input:focus-visible{outline:2px solid white;outline-offset:2px}
p{margin:0;color:#c1cbd7;font-size:13px;line-height:1.65}
p.note{color:#a1adbc;font-size:12px;margin-top:-8px}
p[role=status]{color:#ffd183}
</style>
