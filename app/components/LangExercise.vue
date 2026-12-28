<script setup lang="ts">
import type { Exercise } from '../utils/lang'
import { sfxAnswer, vibrate } from '../utils/habitsFx'
/** one grammar exercise (choice, fill the gap, put in order) with instant feedback and the reason; once the point is `known`, a plain translation
 *  waits behind a tap until the answer is in */
const props = withDefaults(defineProps<{ ex: Exercise, lang?: string, known?: boolean }>(), { lang: 'ja' })
const emit = defineEmits<{ done: [boolean] }>()

// Russian answers: stress marks (U+0301) don't count and ё = е
const norm = (s: string) => s.normalize('NFKC').replace(/[\s。、．，.,!?！？「」։՝՞՜՛\u0301]/g, '').replace(/[’‘`]/g, "'").toLowerCase().replace(/ё/g, 'е')
const parts = computed(() => splitHint(props.ex))
const peek = ref(false)
const answered = ref(false)
const right = ref(false)
const text = ref('')
const chosen = ref(-1) // choice: the tapped option
const strip = ref<HTMLElement>()
const picked = ref<number[]>([]) // order: indexes into the shuffled tokens
const pool = ref<string[]>([])
watch(() => props.ex, (ex) => {
  answered.value = false; peek.value = false; right.value = false; text.value = ''; picked.value = []; chosen.value = -1
  const t = [...(ex.tokens ?? [])]
  for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [t[i], t[j]] = [t[j]!, t[i]!] }
  pool.value = t
}, { immediate: true })

// the data stores the answer as an option index (choice), a list of accepted answers (fill) or the tokens in order (order);
// a plain string ("x|y" for several) is accepted too
const accepted = computed<string[]>(() => {
  const { a, type, options } = props.ex as { a: unknown, type: string, options?: string[] }
  if (type === 'choice') return [typeof a === 'number' ? (options?.[a] ?? '') : String(a)]
  if (Array.isArray(a)) return type === 'order' ? [a.join('')] : a.map(String)
  return String(a ?? '').split('|')
})
const shown = computed(() => {
  const a = props.ex.a as unknown
  return Array.isArray(a) && props.ex.type === 'order' ? a.join(' ') : accepted.value[0] ?? ''
})
function settle(ok: boolean) {
  right.value = ok; answered.value = true; sfxAnswer(ok); vibrate(ok ? 15 : [30, 40, 30])
  nextTick(() => strip.value?.scrollIntoView({ block: 'nearest' })) // the verdict can open below the screen edge
}
const choose = (i: number) => { if (!answered.value) { chosen.value = i; settle(props.ex.options![i] === accepted.value[0]) } }
const check = () => {
  if (answered.value) return
  if (props.ex.type === 'fill') { if (text.value.trim()) settle(accepted.value.some(a => norm(a) === norm(text.value))) }
  else if (picked.value.length) settle(accepted.value.some(a => norm(a) === norm(picked.value.map(i => pool.value[i]).join(''))))
}
const built = computed(() => picked.value.map(i => pool.value[i]!))
const pick = (i: number) => { if (!answered.value && !picked.value.includes(i)) picked.value.push(i) }
const unpick = (n: number) => { if (!answered.value) picked.value.splice(n, 1) }
</script>

<template>
  <div class="ex">
    <div :lang="lang" class="q">{{ parts.q }}</div>
    <template v-if="parts.hint">
      <button v-if="known && parts.free && !answered && !peek" type="button" class="lnk small peek" @click="peek = true">{{ langT('lang.ex.translation') }}</button>
      <div v-else class="muted hint">{{ parts.hint }}</div>
    </template>

    <LangOptions v-if="ex.type === 'choice'" :opts="(ex.options ?? []).map(o => ({ label: o, ok: o === accepted[0] }))" :picked="chosen" :shown="answered"
      :class="{ duo: !longOptions(ex.options) }" :lang="lang" @pick="choose" />

    <div v-else-if="ex.type === 'fill'" class="fill">
      <input v-model="text" :lang="lang" type="text" class="field" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" :disabled="answered" :placeholder="langT('lang.ex.type')" :aria-label="langT('lang.ex.type')" @keydown.enter.prevent="check">
      <button v-if="!answered" type="button" class="btn primary chunky" :disabled="!text.trim()" @click="check">{{ langT('lang.ex.check') }}</button>
    </div>

    <div v-else class="order">
      <div :lang="lang" class="line">
        <button v-for="(w, n) in built" :key="n" type="button" class="tok on" :disabled="answered" @click="unpick(n)">{{ w }}</button>
        <span v-if="!built.length" class="faint small">{{ langT('lang.ex.tapWords') }}</span>
      </div>
      <div :lang="lang" class="bank">
        <button v-for="(w, i) in pool" :key="i" type="button" class="tok" :class="{ used: picked.includes(i) }" :disabled="answered || picked.includes(i)" @click="pick(i)">{{ w }}</button>
      </div>
      <div v-if="!answered" class="row">
        <button type="button" class="btn chunky" :disabled="!picked.length" @click="picked = []">{{ langT('lang.ex.reset') }}</button>
        <button type="button" class="btn primary chunky" :disabled="!picked.length" @click="check">{{ langT('lang.ex.check') }}</button>
      </div>
    </div>

    <div v-if="answered" ref="strip" class="strip" :class="right ? 'good' : 'no'" role="status">
      <b><Icon :name="right ? 'circle-check' : 'circle-x'" :size="24" />{{ right ? langT('lang.ex.right') : langT('lang.ex.wrong') }}</b>
      <span v-if="!right" :lang="lang" class="ans">{{ langT('lang.less.answer', { s: shown }) }}</span>
      <LangMd v-if="ex.why" class="why" :md="ex.why" />
      <button type="button" class="btn chunky" @click="emit('done', right)">{{ langT('lang.ex.next') }}</button>
    </div>
  </div>
</template>

<style scoped>
.ex { display: flex; flex-direction: column; gap: 14px; }
.q { font-size: 22px; line-height: 1.5; font-weight: 650; text-align: center; overflow-wrap: anywhere; padding: 6px 0; }
.hint { margin-top: -8px; font-size: 15px; text-align: center; } .peek { align-self: center; min-height: 36px; margin-top: -8px; }
.duo { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.fill, .order { display: flex; flex-direction: column; gap: 12px; }
.field { width: 100%; padding: 14px 16px; font-size: 20px !important; border-width: 2px; border-radius: 14px; }
.line { min-height: 70px; display: flex; flex-wrap: wrap; gap: 8px; align-content: center; justify-content: center; padding: 8px 0; border-block: 2px solid var(--line-2); }
.line > span { align-self: center; }
.bank { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.tok { max-width: 100%; overflow-wrap: anywhere; font: inherit; font-size: 18px; font-weight: 600; min-width: 48px; min-height: 48px; padding: 4px 14px; border: 2px solid var(--line-2); border-bottom-width: 4px; border-radius: 14px; background: var(--panel); color: var(--text); cursor: pointer; }
.tok:active:not(:disabled) { transform: translateY(2px); border-bottom-width: 2px; margin-bottom: 2px; }
.tok:disabled { cursor: default; }
.tok.on { background: var(--accent-soft); border-color: var(--accent); }
.tok.used { color: transparent; background: var(--track); border-color: var(--track); }
.row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.strip { display: grid; gap: 8px; padding: 14px; border-radius: 16px; scroll-margin-bottom: calc(var(--tabbar) + 12px); }
.strip > b { display: flex; align-items: center; gap: 8px; font-size: 19px; }
.strip.good { background: var(--ok-soft); --c: var(--ok); } .strip.no { background: var(--bad-soft); --c: var(--bad); }
.strip > b, .ans { color: var(--c); } .ans { font-size: 16px; overflow-wrap: anywhere; }
.why { font-size: 13.5px; } .why :deep(p:last-child) { margin-bottom: 0; }
.strip .btn { color: var(--bg); border-color: transparent; background: var(--c); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--c) 65%, #000); }
</style>
