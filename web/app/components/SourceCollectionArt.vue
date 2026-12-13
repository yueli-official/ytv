<script setup lang="ts">
defineProps<{ kind: '全部' | '推荐' | '动漫推荐' }>();
const id = useId();
</script>

<template>
  <svg viewBox="0 0 120 100" aria-hidden="true" fill="none">
    <defs>
      <linearGradient :id="id + 'blue'" x2=".7" y2="1">
        <stop stop-color="#b5fbff" /><stop offset=".42" stop-color="#47c6fc" /><stop offset="1" stop-color="#3963ed" />
      </linearGradient>
      <linearGradient :id="id + 'gold'" x2=".5" y2="1">
        <stop stop-color="#fffbd6" /><stop offset=".33" stop-color="#ffdc6c" /><stop offset="1" stop-color="#fa8726" />
      </linearGradient>
      <linearGradient :id="id + 'rose'" x2=".85" y2="1">
        <stop stop-color="#fff1fb" /><stop offset=".37" stop-color="#ffb3ef" /><stop offset="1" stop-color="#cb6aff" />
      </linearGradient>
    </defs>
    <g v-if="kind === '全部'" transform="rotate(-12 65 55)">
      <rect x="32" y="19" width="72" height="61" rx="10" fill="#2f74e3" />
      <rect x="24" y="26" width="72" height="61" rx="10" fill="#89bfff" />
      <rect x="16" y="33" width="72" height="61" rx="10" :fill="'url(#' + id + 'blue)'" stroke="#c5edff" stroke-width="1.6" />
      <path d="M17 53h70V43q0-10-10-10H27Q17 33 17 43z" fill="#142f69" />
      <path d="m21 53 12-20h10L31 53zm22 0 12-20h10L53 53zm22 0 12-20 8 4-10 16z" fill="#b3efff" />
      <path d="M46 65q0-4 4-2l14 8q4 2 0 4l-14 8q-4 2-4-2z" fill="#f4ffff" />
    </g>
    <g v-else-if="kind === '推荐'" transform="rotate(12 66 58)">
      <path d="M60 18Q64 9 70 18L80 38 103 42Q113 44 105 53L89 70 92 93Q93 102 84 98L65 87 43 97Q35 100 37 90L41 68 24 51Q18 44 26 42L50 38Z" fill="#e56719" />
      <path d="M55 12Q59 3 65 12L75 32 98 36Q108 38 100 47L84 64 87 87Q88 96 79 92L60 81 38 91Q30 94 32 84L36 62 19 45Q13 38 21 36L45 32Z"
        :fill="'url(#' + id + 'gold)'" stroke="#ffe49a" stroke-width="2" />
      <path d="m59 14 1 39-16-18zM22 41l38 12-22 7zm39 12 22 32-22-9z" fill="#fff" opacity=".38" />
    </g>
    <g v-else transform="rotate(10 65 58)">
      <path d="M35 39 41 10Q42 3 48 9l20 22 17-21q6-7 9 1l6 33" fill="#ffbeee" />
      <path d="m42 30 3-13 11 13m24-1 9-11 3 13" fill="#9847c6" />
      <rect x="28" y="32" width="81" height="59" rx="21" fill="#914ce4" />
      <rect x="20" y="28" width="81" height="59" rx="21" :fill="'url(#' + id + 'rose)'" stroke="#ffe6fb" stroke-width="2" />
      <rect x="29" y="38" width="63" height="39" rx="14" fill="#2b1658" />
      <path d="M43 50v9m35-9v9m-23 3q5 8 11 0" stroke="#ffebff" stroke-width="4.5" stroke-linecap="round" />
      <path d="M39 66h7m29 0h7" stroke="#ff85d1" stroke-width="3" stroke-linecap="round" />
    </g>
    <path d="m13 16 2 6 6 2-6 2-2 6-2-6-6-2 6-2zm91 0 2 4 4 2-4 1-2 5-1-5-4-1 4-2z" fill="#fff" opacity=".9" />
  </svg>
</template>
