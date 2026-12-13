<script setup lang="ts">
interface HelpAction { label: string; content: string; keys?: string[] }
const { mobile } = usePublicLayout();
const touch = {
  key: 'touch', title: '手机手势', icon: 'i-tabler-hand-finger', intro: '',
  actions: [
    { label: '双击画面', content: '暂停或继续播放。' },
    { label: '左右拖动', content: '预览进度，松开后跳转。' },
    { label: '全屏左侧上下滑', content: '调整画面亮度。' },
    { label: '全屏右侧上下滑', content: '调整音量。也可以用手机音量键。' },
    { label: '全屏与返回', content: '点画面右下角的全屏键进入全屏。轻点画面可显示返回键和控制栏。' }
  ] as HelpAction[]
};
const keyboard = {
  key: 'keyboard', title: '电脑操作', icon: 'i-tabler-keyboard', intro: '先点击播放器，再使用快捷键。',
  actions: [
    { label: '双击画面', content: '左侧快退 10 秒，右侧快进 10 秒，中央切换全屏。' },
    { label: '前后跳转', keys: ['←', '→'], content: '快退或快进 10 秒。' },
    { label: '播放暂停', keys: ['空格'], content: '播放或暂停。' },
    { label: '全屏', keys: ['F'], content: '进入或退出全屏。' },
    { label: '音量', content: '拖动喇叭旁的音量条，或在画面上滚动鼠标滚轮。' },
    { label: '静音', keys: ['M'], content: '静音，再按一次恢复声音。' }
  ] as HelpAction[]
};
const sections = computed(() => mobile.value ? [touch, keyboard] : [keyboard, touch]);
const questions = [
  { value: 'unavailable', label: '线路无法播放怎么办？', content: '先点「重新连接」。如果仍然播不了，换一条线路，或点「换源」。' },
  { value: 'buffering', label: '播放一直卡顿怎么办？', content: '先试试用正常速度播放。如果还是卡顿，换一条线路再试。' }
];

const helpActions =
  'grid gap-3 [&>div]:grid [&>div]:grid-cols-[84px_minmax(0,1fr)] [&>div]:items-baseline [&>div]:gap-2.5 ' +
  'md:[&>div]:grid-cols-[100px_minmax(0,1fr)] md:[&>div]:gap-3 [&_dt]:text-[13px] [&_dt]:font-medium ' +
  '[&_dt]:text-default [&_dd]:wrap-anywhere';
</script>

<template>
  <div class="grid gap-5 text-[13px] leading-[1.8] text-muted md:gap-6 md:text-[14px] [&_h3]:flex [&_h3]:items-center [&_h3]:gap-2 [&_h3]:text-[14px] [&_h3]:font-semibold [&_h3]:text-highlighted">
    <div class="grid gap-2.5 rounded-lg bg-(--ytv-ink)/3 p-3 md:px-4 md:py-3.5 [&>p]:flex [&>p]:items-baseline [&>p]:gap-2 [&_strong]:font-medium [&_strong]:text-default">
      <p><UIcon name="i-tabler-player-track-next" class="mt-1 size-4 shrink-0 self-start text-primary" /><span>长按画面以 <strong>2 倍速</strong>播放，松开恢复原速。</span></p>
    </div>
    <section v-for="(section, index) in sections" :key="section.key" :aria-labelledby="`help-${section.key}`"
      :class="index === 1 && 'order-1 border-t border-(--ytv-line) pt-5'">
      <h3 class="mb-3" :id="`help-${section.key}`"><UIcon :name="section.icon" class="size-4 text-primary" />{{ section.title }}</h3>
      <p v-if="section.intro" class="-mt-1 mb-3 text-[12px] text-muted">{{ section.intro }}</p>
      <dl :class="helpActions"><div v-for="action in section.actions" :key="action.label"><dt><template v-if="action.keys"><kbd class="mr-1 inline-block min-w-6 rounded-[5px] border border-b-2 border-(--ytv-line) bg-(--ytv-ink)/3 px-1.5 text-center font-sans text-[12px] leading-6 text-default" v-for="key in action.keys" :key="key">{{ key }}</kbd><span class="sr-only">{{ action.label }}</span></template><template v-else>{{ action.label }}</template></dt><dd>{{ action.content }}</dd></div></dl>
    </section>
    <section class="border-t border-(--ytv-line) pt-4.5 md:pt-5" aria-labelledby="help-settings-title">
      <h3 class="mb-3" id="help-settings-title"><UIcon name="i-tabler-settings" class="size-4 text-primary" />选集与设置</h3>
      <dl :class="helpActions">
        <div><dt>选集</dt><dd>电脑上可在右侧选集，切换宽屏后点画面下方的「选集」。手机上左右滑动切集栏，点「全部」查看分集。全屏时轻点画面再点「选集」。</dd></div>
        <div><dt>广告遮挡</dt><dd>在「广告处理」里选「广告遮挡」，自动模糊顶部横幅，或手动框选要遮挡的区域。</dd></div>
        <div><dt>广告跳过</dt><dd>在「广告处理」中截图，放大并框住固定标志，试播 1 秒检查效果。保存后对本浏览器的所有片源生效。漏跳时可重新框选或降低相似度。跳错时点「撤销」回到原处。</dd></div>
        <div><dt>画面设置</dt><dd>调整亮度、比例、镜像和关灯模式。填满画面可能裁切边缘。</dd></div>
        <div><dt>声音设置</dt><dd>声音忽大忽小时，可以打开「音量均衡」。换集后需要重新开启。</dd></div>
        <div><dt>播放设置</dt><dd>点播放器内的齿轮，选择「播放设置」，可调整画面、声音和播完一集后的操作。</dd></div>
      </dl>
    </section>
    <section class="order-2 border-t border-(--ytv-line) pt-4.5 md:pt-5" aria-labelledby="help-questions-title">
      <h3 class="mb-1" id="help-questions-title"><UIcon name="i-tabler-help-circle" class="size-4 text-primary" />常见播放问题</h3>
      <UAccordion :items="questions" type="multiple" trailing-icon="i-tabler-chevron-down" :ui="{ item: 'border-(--ytv-ink)/8', trigger: 'gap-3 py-3 text-sm font-medium text-default', body: 'pb-4 text-sm leading-7 text-muted', trailingIcon: 'text-muted' }" />
    </section>
  </div>
</template>
