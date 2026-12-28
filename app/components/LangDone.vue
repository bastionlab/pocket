<script setup lang="ts">
import { rain, sfx, vibrate } from '../utils/habitsFx'
/** the end of a lesson or a card session: the buddy, XP / right / time, the streak, confetti and the fanfare */
const props = defineProps<{ xp?: number, right: number, secs?: number, streak?: number, title?: string }>() // grammar practice earns no XP and is not timed
const time = computed(() => { const s = Math.round(props.secs ?? 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` })
onMounted(() => { sfx('win'); vibrate([20, 70, 40]); rain(90) })
</script>

<template>
  <div class="dn">
    <LangBuddy mood="happy" :size="130" />
    <b class="dt">{{ title || langT('lang.sessionDone') }}</b>
    <div class="sum">
      <div v-if="xp != null" class="s1"><b>+{{ xp }}</b><span>{{ langT('lang.xp') }}</span></div>
      <div class="s2"><b>{{ right }}%</b><span>{{ langT('lang.accuracy') }}</span></div>
      <div v-if="secs != null" class="s3"><b>{{ time }}</b><span>{{ langT('lang.time') }}</span></div>
    </div>
    <div v-if="streak" class="strk"><HabitsFlame :size="28" /><b>{{ streak }}</b> {{ langT('lang.streak.days') }}</div>
  </div>
</template>

<style scoped>
.dn { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; }
.dt { font-size: 26px; font-weight: 800; }
.sum { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; width: 100%; max-width: 400px; margin: 10px 0; text-align: center; }
.sum div { padding: 12px 4px; border: 2px solid currentColor; border-radius: 16px; } .sum b { display: block; font-size: 22px; } .sum span { font-size: 12px; color: var(--muted); }
.s1 { color: var(--warn); } .s2 { color: var(--ok); } .s3 { color: var(--accent); }
.strk { display: flex; align-items: center; gap: 6px; font-size: 17px; } .strk b { font-size: 24px; } .strk svg { color: var(--warn); }
</style>
