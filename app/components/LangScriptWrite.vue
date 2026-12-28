<script setup lang="ts">
/**
 * Write card input of the alphabet languages (Armenian, Russian; ported from the Armenian add-on). Letters: two ruled pads
 * (LangPad), the capital and the small form, both needed. Without Hint they hold only the guide lines (from memory); Hint shows the
 * target as a faint ghost to trace. Check asks utils/langTrace.ts whether each pad holds that letter and no other. Words:
 * typed on the on-screen keyboard of the language (SCRIPT_KEYS) or on a hardware keyboard (the field is a real input, with the
 * phone's own keyboard kept away), exact match after trimming and case-folding (Russian: stress marks and ё = е don't count);
 * Hint shows the transliteration. A hint caps the suggested rating at Good.
 */
import type { HyItem } from '../utils/lang'
const props = defineProps<{ c: HyItem & { id: string, lang: string }, locked?: boolean, alt?: string[] }>()
const emit = defineEmits<{ check: [{ ok: boolean, typed: string, cov?: number, hint: boolean, sugg: number, miss: string[] }] }>()
const t = langT

const typed = ref('')
const word = computed(() => props.c.t === 'w')
const target = computed(() => scriptAnswer(props.c))
const rows = computed(() => SCRIPT_KEYS[props.c.lang] ?? [])
const norm = (s: string) => scriptNorm(props.c.lang, s)
const inp = ref<HTMLInputElement>()

const type = (k: string) => { if (!props.locked && typed.value.length < 60) typed.value += k }
const back = () => { if (!props.locked) typed.value = [...typed.value].slice(0, -1).join('') }

// --- letters: one ruled pad per form, always both the capital and the small one ---
const forms = computed(() => (word.value ? [] : scriptForms(props.c.f)))
const pads = ref<any[]>([])
const inked = ref<boolean[]>([])
const hinted = ref(false) // Hint used on this card (the card remounts per card)
const showHint = ref(false)
const formLabel = (i: number) => (forms.value.length < 2 ? '' : t(i ? 'lang.hy.small' : 'lang.hy.capital'))
function toggleHint() {
  if (props.locked) return
  showHint.value = !showHint.value
  if (showHint.value) hinted.value = true
}
/** the targets over the ink (after Check / giving up) */
const reveal = () => pads.value.forEach(p => p?.reveal())
watch(() => props.locked, (l) => { if (l) reveal() })

const canCheck = computed(() => (word.value ? !!norm(typed.value) : forms.value.every((_, i) => inked.value[i])))
function check() {
  if (props.locked || !canCheck.value) return
  let cov: number | undefined, pass = false
  let miss: string[] = []
  if (!word.value) {
    const rs = pads.value.map(p => p.check())
    cov = Math.min(...rs.map(r => r.score)); pass = rs.every(r => r.pass) // both forms have to be right
    miss = rs.flatMap((r, i) => (r.pass ? [] : [formLabel(i) + (r.like ? ` (${t('lang.hy.looksLike', { c: r.like })})` : '')]))
  }
  const typedOk = foreignOk(props.c.lang, typed.value, [target.value, ...(props.alt ?? [])])
  const ok = word.value ? typedOk : pass
  // pass = Good (Easy when done from memory and clean), fail = Again; the hint caps it at Good
  let sugg = ok ? ((!hinted.value && (typedOk || (cov ?? 0) >= 0.95)) ? 4 : 3) : 1
  if (hinted.value) sugg = Math.min(sugg, 3)
  emit('check', { ok, typed: typed.value, cov, hint: hinted.value, sugg, miss })
}
onMounted(() => {
  if (word.value && (!rows.value.length || !window.matchMedia('(pointer: coarse)').matches)) inp.value?.focus() // a hardware keyboard types at once; a phone uses the keys
})
defineExpose({ typed, check, canCheck, toggleHint, showHint, hinted, reveal })
</script>

<template>
  <div class="aw">
    <div v-if="!word" class="pads" :class="{ one: forms.length < 2 }">
      <LangPad v-for="(f, i) in forms" :key="f" ref="pads" :text="f" :lang="c.lang" :label="formLabel(i)" :fit="forms" :ghost="showHint" :locked="locked" @inked="inked[i] = $event" />
    </div>
    <template v-else>
      <input ref="inp" v-model="typed" :lang="c.lang" class="typed" type="text" :inputmode="rows.length ? 'none' : 'text'" maxlength="60" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"
        :disabled="locked" :placeholder="t('lang.hy.typeWord')" @keydown.enter.prevent="check">
      <div v-if="showHint && !locked" class="hintline muted">{{ t('lang.hy.translit') }}: {{ c.tr }}</div>
      <p v-if="c.lang === 'ru' && !locked" class="hintline faint">{{ t('lang.ru.looseNote') }}</p>
      <p v-if="c.lang === 'fr' && !locked" class="hintline faint">{{ t('lang.fr.looseNote') }}</p>
      <p v-if="c.lang === 'es' && !locked" class="hintline faint">{{ t('lang.es.looseNote') }}</p>
      <div v-if="!locked && rows.length" class="kb">
        <div v-for="(row, i) in rows" :key="i" class="kbrow">
          <button v-for="k in row" :key="k" type="button" :lang="c.lang" class="key" @mousedown.prevent @click="type(k)">{{ k }}</button>
        </div>
        <div class="kbrow">
          <button type="button" class="key wide" @mousedown.prevent @click="type(' ')">{{ t('lang.hy.space') }}</button>
          <button type="button" class="key wide" :aria-label="t('lang.hy.backspace')" @mousedown.prevent @click="back"><Icon name="chevron-left" :size="16"/></button>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.aw { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; }
.pads { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; width: 100%; max-width: 480px; }
.pads.one { grid-template-columns: minmax(0, 1fr); max-width: 300px; }
.typed { min-height: 46px; width: min(100%, 420px); box-sizing: border-box; text-align: center; font-size: 26px; background: none; color: var(--text); border: 0; border-radius: 0; border-bottom: 2px solid var(--accent); padding: 2px 8px; outline: 0; }
.typed::placeholder { font-size: 14px; color: var(--faint); }
.hintline { font-size: 14px; }
.kb { display: flex; flex-direction: column; gap: 6px; align-items: center; width: 100%; max-width: 440px; }
.kbrow { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; width: 100%; }
.key { min-width: 40px; flex: 0 1 auto; height: 44px; padding: 0 8px; font: inherit; font-size: 20px; border-radius: var(--radius-sm); border: 1px solid var(--line-2); background: var(--panel); color: var(--text); cursor: pointer; touch-action: manipulation; display: inline-flex; align-items: center; justify-content: center; }
.key:active { background: var(--accent-soft); }
.key.wide { min-width: 84px; font-size: 14px; }
@media (max-width: 420px) { .key { min-width: 36px; padding: 0 4px; } }
@media (pointer: coarse) { .key { height: 46px; } }
</style>
