<script setup lang="ts">
/** the little tower that keeps you company: hi (eyes open), happy (goal reached, a flag up), sleep (nothing due) */
withDefaults(defineProps<{ mood?: 'hi' | 'happy' | 'sleep', size?: number }>(), { mood: 'hi', size: 92 })
</script>

<template>
  <svg class="buddy" :class="mood" :width="size" :height="size" viewBox="0 0 96 96" aria-hidden="true">
    <ellipse cx="48" cy="90" rx="26" ry="4" class="shade" />
    <g class="body">
      <g v-if="mood === 'happy'" class="flag"><path d="M48 18V2" class="pole" /><path d="M48 3l17 5-17 6z" class="cloth" /></g>
      <path d="M20 18h12v8h10v-8h12v8h10v-8h12v18a6 6 0 0 1-4 5.6V80a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V41.600a6 6 0 0 1-4-5.600z" class="stone" />
      <path d="M24 41.600h48V47H24z" class="ledge" />
      <template v-if="mood === 'sleep'">
        <path d="M34 60q4 4 8 0M54 60q4 4 8 0" class="ln" /><path d="M45 71h6" class="ln" />
        <text x="74" y="30" class="z">z</text><text x="82" y="18" class="z b">z</text>
      </template>
      <template v-else-if="mood === 'happy'">
        <path d="M33 61q5-7 10 0M53 61q5-7 10 0" class="ln" /><path d="M39 68h18a9 9 0 0 1-18 0z" class="mouth" />
      </template>
      <template v-else>
        <g class="eyes"><circle cx="38" cy="59" r="6" class="w" /><circle cx="58" cy="59" r="6" class="w" /><circle cx="39.5" cy="60" r="3" class="p" /><circle cx="59.5" cy="60" r="3" class="p" /></g>
        <path d="M41 71q7 6 14 0" class="ln" />
      </template>
    </g>
  </svg>
</template>

<style scoped>
.buddy { flex: none; overflow: visible; }
.shade { fill: var(--text); opacity: .1; }
.stone { fill: var(--accent); } .ledge { fill: #000; opacity: .14; }
.w { fill: #fff; } .p { fill: #14161b; }
.ln { fill: none; stroke: #14161b; stroke-width: 3; stroke-linecap: round; }
.mouth { fill: #14161b; }
.pole { stroke: var(--muted); stroke-width: 2.5; stroke-linecap: round; } .cloth { fill: var(--warn); }
.z { fill: var(--muted); font-size: 14px; font-weight: 700; } .z.b { font-size: 10px; }
.sleep .stone { opacity: .7; }
.body { transform-origin: 48px 88px; animation: breathe 3s ease-in-out infinite; }
.happy .body { animation: hop 1.200s ease-in-out infinite; }
.eyes { transform-origin: 48px 59px; animation: blink 4.500s infinite; }
@keyframes breathe { 50% { transform: scale(1.015, .98); } }
@keyframes hop { 0%, 60%, 100% { transform: none; } 30% { transform: translateY(-6px); } }
@keyframes blink { 0%, 94%, 100% { transform: none; } 97% { transform: scaleY(.1); } }
@media (prefers-reduced-motion: reduce) { .body, .happy .body, .eyes { animation: none; } }
</style>
