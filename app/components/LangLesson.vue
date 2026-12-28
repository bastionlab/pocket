<script setup lang="ts">
import type { LessonEx } from '../local/langLesson'
import { sfxAnswer, vibrate } from '../utils/habitsFx'
/**
 * One lesson: a run of mixed exercises (choose of four, listen, pairs, gap sentence, type, speak) with the progress bar on top and the
 * right / wrong strip at the bottom. A missed exercise comes back at the end until it is right; only the first try counts for the score.
 */
const props = defineProps<{ lang: string, kind: string, name: string, streak?: number }>()
const emit = defineEmits<{ close: [], finished: [], again: [] }>()
const speech = useLangSpeech()

type Step = { ex: LessonEx, again: boolean }
const steps = ref<Step[]>([]), at = ref(0), total = ref(0), solved = ref(0)
const error = ref(''), leaving = ref(false)
const results: { ids: string[], ok: boolean }[] = []
const end = ref<{ xp: number, right: number, secs: number, streak: number } | null>(null)
const t0 = Date.now()
const step = computed(() => steps.value[at.value])
const ex = computed(() => step.value?.ex as any)

// the answer on screen
const verdict = ref<'' | 'ok' | 'bad'>(''), note = ref(''), picked = ref(-1), text = ref('')
const peek = ref(false)
const writer = ref<any>(), field = ref<HTMLInputElement>()
const answer = computed(() => { const e = ex.value; return !e || e.type === 'pairs' ? '' : e.type === 'choice' ? e.opts[e.a] : e.type === 'typeEn' ? e.en.join(', ') : e.word + (e.alt[0] && e.alt[0] !== e.word ? ` (${e.alt[0]})` : '') })
const ask = computed(() => {
  const e = ex.value
  if (!e) return ''
  if (e.type === 'choice') return langT(`lang.less.${e.ask}`)
  if (e.type === 'typeL') return props.lang === 'ja' ? langT('lang.less.typeJa') : langT('lang.less.typeL', { lang: props.name })
  return e.type === 'say' ? langT('lang.less.say', { lang: props.name }) : langT(`lang.less.${e.type}`)
})
const hearing = computed(() => ex.value?.ask === 'hear')
function speak(s?: string) { if (s && speech.value && !['play', 'load'].includes(langSpeakState(s))) langSpeak(s, props.lang) }

onMounted(async () => {
  document.documentElement.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  try {
    const r = await $fetch<{ exercises: LessonEx[] }>('/api/lang/lesson', { query: { l: props.lang, kind: props.kind, speech: speech.value ? 1 : 0 } })
    steps.value = r.exercises.map(x => ({ ex: x, again: false })); total.value = steps.value.length
    begin()
  } catch { error.value = langT('lang.less.failed') }
})
onUnmounted(() => { document.documentElement.style.overflow = ''; window.removeEventListener('keydown', onKey); langHush() })

let sayT: any
/** show the next exercise; foreign questions are read out at once, except where that would give the answer away */
function begin() {
  verdict.value = ''; note.value = ''; picked.value = -1; text.value = ''; peek.value = false; tries.value = 0; heard.value = ''; self.value = false; got.value = []; left.value = -1; miss.value = [-1, -1]
  const e = ex.value
  if (!e) return
  if (e.type === 'pairs') { slips = 0; L.value = shuffled(e.pairs.map((_: any, i: number) => i)); R.value = shuffled(e.pairs.map((_: any, i: number) => i)) }
  if (e.type === 'typeEn' || hearing.value || e.ask === 'means') speak(e.say)
  if (e.type === 'typeEn') nextTick(() => field.value?.focus())
}
function settle(ok: boolean, msg = '') {
  if (verdict.value) return
  verdict.value = ok ? 'ok' : 'bad'; note.value = msg
  sfxAnswer(ok); vibrate(ok ? 15 : [30, 40, 30])
  if (ok) solved.value++
  else steps.value.push({ ex: step.value!.ex, again: true })
  if (!step.value!.again) results.push({ ids: ex.value.ids, ok: ok && !(ex.value.type === 'pairs' && slips > 1) }) // pairs: one slip is forgiven
  const e = ex.value
  if (e.type !== 'pairs' && !(e.type === 'choice' && ['means', 'hear'].includes(e.ask)) && e.type !== 'typeEn') { clearTimeout(sayT); sayT = setTimeout(() => { if (ex.value === e) speak(e.say) }, 450) } // after the sound
}
/** "Can't speak now": gone from this lesson together with the other speaking exercises, nothing counted */
function skipSpeaking() {
  stop()
  const rest = steps.value.slice(at.value).filter(s => s.ex.type !== 'say')
  total.value -= steps.value.slice(at.value).filter(s => s.ex.type === 'say').length
  steps.value = [...steps.value.slice(0, at.value), ...rest]
  if (steps.value[at.value]) begin(); else finish()
}
async function next() {
  if (!verdict.value) return
  clearTimeout(sayT); langHush()
  at.value++
  if (step.value) begin(); else await finish()
}
async function finish() {
  if (end.value) return
  const secs = (Date.now() - t0) / 1000
  if (!results.length) { emit('close'); return }
  try {
    const r = await $fetch<{ xp: number, streak: number }>('/api/lang/lesson', { method: 'POST', body: { lang: props.lang, kind: props.kind, results, secs } })
    end.value = { xp: r.xp, streak: r.streak, secs, right: Math.round((100 * results.filter(x => x.ok).length) / results.length) }
    emit('finished')
  } catch (e: any) { error.value = e?.message || langT('lang.less.failed') }
}
function quit() { if (end.value || !results.length) emit('close'); else leaving.value = true }

// --- the exercises ---
function choose(i: number) { if (verdict.value) return; picked.value = i; settle(i === ex.value.a) }
function checkEn() { const r = englishOk(text.value, ex.value.en, usePrefs().locale === 'de'); if (text.value.trim()) settle(!!r, r === 'typo' ? langT('lang.less.typo', { s: answer.value }) : '') }
// pairs: the same rows left and right in different orders
const L = ref<number[]>([]), R = ref<number[]>([]), got = ref<number[]>([]), left = ref(-1), miss = ref([-1, -1])
let slips = 0
const shuffled = (a: number[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!] } return a }
function tapLeft(i: number) { if (got.value.includes(i)) return; left.value = i; miss.value = [-1, -1] }
function tapRight(i: number) {
  if (left.value < 0 || got.value.includes(i)) return
  if (i === left.value) { got.value.push(i); left.value = -1; if (got.value.length === ex.value.pairs.length) settle(true); else vibrate(10) }
  else { slips++; miss.value = [left.value, i]; left.value = -1; vibrate([30, 40, 30]); setTimeout(() => (miss.value = [-1, -1]), 500) }
}
// speaking: two tries with the recogniser, or judge yourself where there is none
const { on: listening, listen, stop, usable } = useLangListen(props.lang)
const tries = ref(0), heard = ref(''), self = ref(false)
async function talk() {
  if (listening.value) { stop(); return }
  langHush()
  const e = ex.value, r = await listen()
  if (ex.value !== e || verdict.value || !usable.value) return
  heard.value = r[0] ?? ''
  if (r.length && spokenOk(props.lang, r, [e.word, ...e.alt])) { settle(true); return }
  if (r.length && ++tries.value >= 2) settle(false)
}
function onKey(e: KeyboardEvent) {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Escape') { quit(); return }
  if (verdict.value && e.key === 'Enter') { e.preventDefault(); next(); return }
  if (e.target instanceof HTMLInputElement) return
  if (ex.value?.type === 'choice' && /^[1-4]$/.test(e.key)) choose(Number(e.key) - 1)
}
</script>

<template>
  <div class="less">
    <header>
      <button type="button" class="btn ghost icon" :aria-label="langT('lang.close')" @click="quit"><Icon name="x" :size="20" /></button>
      <div class="sbar" role="progressbar" :aria-valuenow="total ? Math.round((100 * solved) / total) : 0" aria-valuemin="0" aria-valuemax="100"><i :style="{ width: `${total ? (100 * solved) / total : 0}%` }" /></div>
      <span class="str"><HabitsFlame :size="18" />{{ end?.streak ?? streak ?? 0 }}</span>
    </header>

    <main v-if="end" class="done">
      <LangDone :title="langT('lang.less.done')" :xp="end.xp" :right="end.right" :secs="end.secs" :streak="end.streak" />
      <div class="dbtns">
        <button type="button" class="btn primary chunky" @click="emit('again')">{{ langT('lang.less.another') }}</button>
        <button type="button" class="btn chunky" @click="emit('close')">{{ langT('lang.close') }}</button>
      </div>
    </main>
    <main v-else-if="error" class="done"><p class="errbox">{{ error }}</p><button type="button" class="btn" @click="emit('close')">{{ langT('lang.close') }}</button></main>
    <main v-else-if="!ex"><Skeleton kind="lines" :n="3" /></main>

    <main v-else :key="at">
      <span v-if="step?.again" class="pill warn">{{ langT('lang.less.retry') }}</span>
      <h2>{{ ask }}</h2>

      <template v-if="ex.type === 'choice'">
        <button v-if="hearing" type="button" class="ear" :aria-label="langT('lang.less.hear')" @click="speak(ex.say)"><Icon name="volume-2" :size="44" /></button>
        <div v-else class="q" :class="{ big: ex.foreign && ex.ask !== 'fill', sent: ex.ask === 'fill' }" :lang="ex.foreign ? lang : undefined">{{ ex.q }}</div>
        <template v-if="ex.hint">
          <button v-if="ex.bare && !verdict && !peek" type="button" class="lnk peek" @click="peek = true">{{ langT('lang.ex.translation') }}</button>
          <p v-else class="muted hint">{{ ex.hint }}</p>
        </template>
        <LangSpeak v-if="ex.ask === 'means'" class="spk" :text="ex.say" :size="24" />
        <LangOptions :opts="ex.opts.map((o: string, i: number) => ({ label: o, ok: i === ex.a }))" :picked="picked" :shown="!!verdict" :class="{ duo: (ex.optsForeign || kind === 'alpha') && !longOptions(ex.opts) }" :lang="ex.optsForeign ? lang : undefined" @pick="choose" />
        <div v-if="verdict && hearing" class="q" :lang="lang">{{ ex.q }}</div>
      </template>

      <div v-else-if="ex.type === 'pairs'" class="pairs">
        <div><button v-for="i in L" :key="i" type="button" :lang="lang" :class="{ sel: left === i, got: got.includes(i), no: miss[0] === i }" @click="tapLeft(i)">{{ ex.pairs[i][0] }}</button></div>
        <div><button v-for="i in R" :key="i" type="button" :class="{ got: got.includes(i), no: miss[1] === i }" @click="tapRight(i)">{{ ex.pairs[i][1] }}</button></div>
      </div>

      <template v-else-if="ex.type === 'typeEn'">
        <div class="q big" :lang="lang">{{ ex.q }}</div>
        <LangSpeak class="spk" :text="ex.say" :size="24" />
        <input ref="field" v-model="text" class="field" type="text" lang="en" maxlength="80" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" :disabled="!!verdict" :aria-label="ask" @keydown.enter.stop.prevent="verdict ? next() : checkEn()">
      </template>

      <template v-else-if="ex.type === 'typeL'">
        <div class="q">{{ ex.q }}</div>
        <LangScriptWrite ref="writer" :c="{ id: ex.word, t: 'w', f: ex.word, tr: ex.tr, lang } as any" :alt="ex.alt" :locked="!!verdict" @check="settle($event.ok)" />
      </template>

      <template v-else-if="ex.type === 'say'">
        <div class="q">{{ ex.q }}</div>
        <template v-if="usable">
          <button type="button" class="mic" :class="{ on: listening }" :disabled="!!verdict" :aria-label="langT('lang.less.tap')" @click="talk"><Icon name="mic" :size="44" /></button>
          <p class="muted hint" role="status">{{ listening ? langT('lang.less.listening') : tries ? langT('lang.less.again') : langT('lang.less.tap') }}</p>
          <p v-if="heard" class="hint">{{ langT('lang.less.heard', { s: heard }) }}</p>
          <p v-if="!verdict" class="faint small hint">{{ langT('lang.less.voiceNote') }}</p>
        </template>
        <p v-else class="muted hint">{{ langT('lang.less.aloud') }}</p>
        <div v-if="self || verdict" class="sol"><b :lang="lang">{{ ex.word }}</b><span class="muted">{{ ex.tr }}</span><LangSpeak :text="ex.say" :size="22" /></div>
      </template>
    </main>

    <footer v-if="!end && ex" :class="verdict">
      <div v-if="verdict" class="strip" role="status">
        <b><Icon :name="verdict === 'ok' ? 'circle-check' : 'circle-x'" :size="24" />{{ langT(verdict === 'ok' ? 'lang.less.right' : 'lang.less.wrong') }}</b>
        <span v-if="note">{{ note }}</span>
        <span v-else-if="verdict === 'bad' && answer">{{ langT('lang.less.answer', { s: answer }) }}</span>
        <LangMd v-if="ex.why" class="why" :md="ex.why" />
        <button type="button" class="btn chunky" @click="next">{{ langT('lang.continue') }}</button>
      </div>
      <button v-else-if="ex.type === 'typeEn'" type="button" class="btn primary chunky" :disabled="!text.trim()" @click="checkEn">{{ langT('lang.ex.check') }}</button>
      <div v-else-if="ex.type === 'typeL'" class="row">
        <button type="button" class="btn chunky" @click="settle(false)">{{ langT('lang.dontKnow') }}</button>
        <button type="button" class="btn primary chunky" :disabled="!writer?.canCheck" @click="writer?.check()">{{ langT('lang.ex.check') }}</button>
      </div>
      <template v-else-if="ex.type === 'say'">
        <button v-if="usable" type="button" class="btn ghost" @click="skipSpeaking">{{ langT('lang.less.cant') }}</button>
        <div v-else-if="self" class="row">
          <button type="button" class="btn chunky" @click="settle(false)">{{ langT('lang.less.not') }}</button>
          <button type="button" class="btn primary chunky" @click="settle(true)">{{ langT('lang.less.had') }}</button>
        </div>
        <div v-else class="row">
          <button type="button" class="btn chunky" @click="skipSpeaking">{{ langT('lang.less.cant') }}</button>
          <button type="button" class="btn primary chunky" @click="self = true; speak(ex.say)">{{ langT('lang.less.show') }}</button>
        </div>
      </template>
      <button v-else-if="ex.type === 'choice'" type="button" class="btn ghost" @click="settle(false)">{{ langT('lang.dontKnow') }}</button>
    </footer>

    <div v-if="leaving" class="ask" role="dialog" aria-modal="true" @click.self="leaving = false">
      <div><p>{{ langT('lang.less.quit') }}</p>
        <button type="button" class="btn primary chunky" @click="leaving = false">{{ langT('lang.less.stay') }}</button>
        <button type="button" class="btn ghost" @click="emit('close')">{{ langT('lang.less.leave') }}</button></div>
    </div>
  </div>
</template>

<style scoped>
.less { position: fixed; inset: 0; z-index: 60; display: flex; flex-direction: column; background: var(--bg); padding-top: env(safe-area-inset-top); }
header { display: flex; align-items: center; gap: 12px; width: 100%; max-width: 640px; margin: 0 auto; padding: 12px 14px; }
header .icon { width: 44px; height: 44px; }
.sbar { flex: 1; height: 16px; border-radius: 16px; background: var(--track); overflow: hidden; }
.sbar i { display: block; height: 100%; border-radius: 16px; background: var(--ok); box-shadow: inset 0 4px 0 rgba(255, 255, 255, .25); transition: width var(--dur-slow) var(--ease-out); }
.str { display: flex; align-items: center; gap: 3px; color: var(--warn); font-size: 16px; font-weight: 750; }
main { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 16px; width: 100%; max-width: 560px; margin: 0 auto; padding: 8px 16px 24px; }
main > .pill { align-self: flex-start; }
h2 { margin: 0; font-size: 22px; font-weight: 750; }
.q { font-size: 24px; font-weight: 650; text-align: center; overflow-wrap: anywhere; padding: 10px 0; } .q.big { font-size: 46px; line-height: 1.25; padding: 18px 0 6px; } .q.sent { font-size: 24px; line-height: 1.6; }
.hint { margin: 0; text-align: center; }
.spk { align-self: center; min-width: 48px; min-height: 48px; }
.ear, .mic { align-self: center; display: grid; place-items: center; width: 112px; height: 112px; margin: 14px 0; border: 0; border-radius: 32px; color: var(--on-accent); background: var(--accent); box-shadow: 0 6px 0 color-mix(in srgb, var(--accent) 65%, #000); cursor: pointer; }
.mic { border-radius: 50%; }
.ear:active, .mic:active { transform: translateY(4px); box-shadow: 0 2px 0 color-mix(in srgb, var(--accent) 65%, #000); }
.mic.on { background: var(--bad); box-shadow: 0 0 0 12px var(--bad-soft); animation: pulse 1.2s ease-in-out infinite; } .mic:disabled { opacity: .5; }
@keyframes pulse { 50% { box-shadow: 0 0 0 22px var(--bad-soft); } }
.peek { align-self: center; min-height: 36px; }
.duo { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.pairs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; } .pairs > div { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; align-content: start; }
.pairs button { min-height: 58px; padding: 8px 10px; font: inherit; font-size: 16px; font-weight: 600; color: var(--text); background: var(--panel); border: 2px solid var(--line-2); border-bottom-width: 4px; border-radius: 14px; cursor: pointer; overflow-wrap: anywhere; }
.pairs .sel { border-color: var(--accent); background: var(--accent-soft); } .pairs .got { color: var(--ok); border-color: var(--ok); opacity: .45; } .pairs .no { color: var(--bad); border-color: var(--bad); background: var(--bad-soft); }
.field { width: 100%; padding: 14px 16px; font-size: 20px !important; border-width: 2px; border-radius: 14px; }
.sol { display: flex; flex-direction: column; align-items: center; gap: 4px; } .sol b { font-size: 34px; }
.done { justify-content: center; align-items: center; }
.dbtns { display: grid; gap: 10px; width: 100%; max-width: 400px; margin-top: 14px; }
footer { padding: 14px max(16px, calc((100% - 528px) / 2)) calc(14px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); }
footer > .btn { width: 100%; min-height: 50px; }
footer.ok { background: var(--ok-soft); border-color: transparent; } footer.bad { background: var(--bad-soft); border-color: transparent; }
.row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.strip { display: grid; gap: 8px; } .strip b { display: flex; align-items: center; gap: 8px; font-size: 19px; }
.ok .strip b { color: var(--ok); } .bad .strip b { color: var(--bad); } .strip .why { font-size: 13.5px; }
.strip .btn { color: var(--bg); border-color: transparent; }
.ok .strip .btn { background: var(--ok); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--ok) 65%, #000); } .bad .strip .btn { background: var(--bad); box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--bad) 65%, #000); }
.ask { position: absolute; inset: 0; display: flex; align-items: flex-end; background: rgba(0, 0, 0, .55); }
.ask > div { display: grid; gap: 10px; width: 100%; max-width: 560px; margin: 0 auto; padding: 20px 16px calc(16px + env(safe-area-inset-bottom)); background: var(--panel); border-radius: 20px 20px 0 0; } .ask p { margin: 0 0 6px; font-size: 18px; font-weight: 650; text-align: center; } .ask .btn { min-height: 50px; }
@media (prefers-reduced-motion: reduce) { .mic.on { animation: none; } }
</style>
