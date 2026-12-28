<script setup lang="ts">
import type { Exercise } from '../utils/lang'
/** runs a list of exercises one after another; the result screen has a slot for what to do next */
const props = defineProps<{ exercises: Exercise[], cta?: string, lang?: string, known?: boolean }>()
const emit = defineEmits<{ finish: [{ right: number, total: number }], continue: [{ right: number, total: number }] }>()
const at = ref(0)
const right = ref(0)
const fin = ref(false)
watch(() => props.exercises, () => { at.value = 0; right.value = 0; fin.value = false })
function done(ok: boolean) {
  if (ok) right.value++
  if (at.value + 1 >= props.exercises.length) { fin.value = true; emit('finish', { right: right.value, total: props.exercises.length }) }
  else at.value++
}
</script>

<template>
  <div class="prac">
    <template v-if="!fin">
      <div class="prog">
        <div class="gbar" role="progressbar" :aria-valuenow="at" aria-valuemin="0" :aria-valuemax="exercises.length"><i :style="{ width: `${(100 * at) / exercises.length}%` }" /></div>
        <span class="muted">{{ at + 1 }} / {{ exercises.length }}</span>
      </div>
      <LangExercise :key="at" :ex="exercises[at]!" :lang="lang" :known="known" @done="done" />
    </template>
    <div v-else class="res">
      <!-- the party is for a clean run in the Grammar tab; inside a card session (cta) it waits for the end of the session -->
      <LangDone v-if="!cta && right === exercises.length" :title="langT('lang.ex.score', { n: right, total: exercises.length })" :right="100" />
      <template v-else>
        <LangBuddy :mood="right === exercises.length ? 'happy' : 'hi'" />
        <b class="score" :class="right === exercises.length ? 'ok' : right ? 'warn' : 'bad'">{{ langT('lang.ex.score', { n: right, total: exercises.length }) }}</b>
        <button v-if="cta" type="button" class="btn primary chunky" @click="emit('continue', { right, total: exercises.length })">{{ cta }}</button>
      </template>
      <slot :right="right" :total="exercises.length" />
    </div>
  </div>
</template>

<style scoped>
.prac { display: flex; flex-direction: column; gap: 14px; }
.prog { display: flex; align-items: center; gap: 10px; font-weight: 700; }
.prog .gbar { flex: 1; height: 16px; --c: var(--ok); }
.res { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 8px 0; text-align: center; }
.res > :deep(.btn) { width: 100%; max-width: 400px; }
.score { font-size: 22px; font-weight: 800; }
.score.ok { color: var(--ok); } .score.warn { color: var(--warn); } .score.bad { color: var(--bad); }
</style>
