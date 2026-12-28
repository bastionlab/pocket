<script setup lang="ts">
import { st, langName } from "~/utils/shellText"
/**
 * Languages: the language on screen is picked in the Settings tab (with adding and removing languages); its decks are page tabs. Each deck has its own daily queue (Study opens
 * the review screen over the page; ?study=<deck> keeps it in the URL so the phone's back button closes it).
 */
import { downloadPack } from '~/local/languages'
const t = langT
useHead({ title: `${t('lang.title')} · Bastion` })

const PICK = 'bastion:lang' // the language on screen, per device
const route = useRoute(), router = useRouter()
const lang = useState<string>('lang:pick', () => 'ja')
onMounted(() => {
  const v = typeof route.query.l === 'string' && /^[a-z]{2,3}$/.test(route.query.l) ? route.query.l : localStorage.getItem(PICK) // ?l=hy (the old /armenian link)
  if (v && v !== lang.value) lang.value = v
})
function pickLang(id: string) { lang.value = id; localStorage.setItem(PICK, id) }

const o = ref<any>(null)
const error = ref('')
const speech = useLangSpeech()

// --- packs: a language is downloaded once, then it shows in the selector ---
const packs = ref<{ languages: { id: string, name: string, native: string }[], downloaded: string[] } | null>(null)
const adding = ref(false) // the picker over a page that already has languages
const dl = ref<{ id: string, n: number, total: number } | null>(null)
const dlError = ref('')
const removing = ref('')
const picker = computed(() => !!packs.value && (!packs.value.downloaded.length || adding.value))
const offered = computed(() => (packs.value?.languages ?? []).filter(l => !packs.value!.downloaded.includes(l.id)))
async function download(id: string) {
  if (dl.value) return
  dlError.value = ''; dl.value = { id, n: 0, total: 1 }
  try {
    await downloadPack(id, (n, total) => { dl.value = { id, n, total } })
    adding.value = false; pickLang(id); await load()
  } catch (e: any) { dlError.value = e?.message || t('lang.downloadFailed') } finally { dl.value = null }
}
async function removePack(id: string) {
  removing.value = ''
  await post({ action: 'remove-pack', id })
  if (lang.value === id) o.value = null
  await load()
}

async function load() {
  const asked = lang.value
  try {
    packs.value = await $fetch<any>('/api/lang/packs')
    const have = packs.value!.downloaded
    if (!have.length) { o.value = null; error.value = ''; return }
    if (!have.includes(lang.value)) { pickLang(have[0]!); return } // the language on screen is not downloaded: the first one that is
    const r = await $fetch<any>('/api/lang', { query: { l: asked } })
    if (asked !== lang.value) return // switched meanwhile: that load is on its way
    if (!r.enabled.includes(lang.value)) { if (r.enabled[0]) pickLang(r.enabled[0]); return }
    o.value = r; error.value = ''
    speech.value = r.languages.find((l: any) => l.id === lang.value)?.speech !== false
  } catch (e: any) { error.value = e?.data?.statusMessage || e?.statusMessage || e?.message }
}
usePoll(load, 60_000)
watch(lang, () => { o.value = null; load() })

const enabled = computed<any[]>(() => (o.value?.languages ?? []).filter((l: any) => o.value.enabled.includes(l.id)))
const course = computed(() => o.value?.languages.find((l: any) => l.id === lang.value)?.course ?? 'genki')
/** "Genki lesson 3" for Japanese, "Lesson 3" for a course without a book */
const lessonTitle = (n: number) => (course.value === 'genki' ? t('lang.genkiLesson', { n }) : t('lang.lessonN', { n }))
const go = (q: Record<string, any>) => router.push({ query: { ...route.query, ...q } })
function back(key: string | string[]) { if (window.history.state?.back) router.back(); else router.replace({ query: { ...route.query, ...Object.fromEntries([key].flat().map(k => [k, undefined])) } }) }

const deckIds = computed<{ id: string, kind: string }[]>(() => o.value?.languages.find((l: any) => l.id === lang.value)?.decks ?? [])
const idOf = (kind: string) => deckIds.value.find(d => d.kind === kind)?.id ?? ''
const studying = computed(() => (typeof route.query.study === 'string' && o.value?.decks[route.query.study] ? route.query.study : ''))
const infoK = computed(() => (typeof route.query.k === 'string' ? route.query.k : ''))
const infoDeck = computed(() => (typeof route.query.d === 'string' ? route.query.d : ''))
const infoV = computed(() => (typeof route.query.v === 'string' ? route.query.v : ''))
/** the word sheet's deck: the Alphabet tab opens letters (?d=), the vocabulary tab its words */
const infoVDeck = computed(() => (infoDeck.value && infoDeck.value.endsWith('-alpha') ? infoDeck.value : idOf('vocab')))
const study = (deck: string) => go({ study: deck })
function closeStudy() { back('study'); load() }

// sections as tabs (?s=…)
const tab = usePageTab('today')
const tabs = computed(() => [
  { key: 'today', label: t('lang.tabs.today') },
  ...deckIds.value.map(d => ({ key: d.kind, label: t(`lang.tabs.${d.kind}`) })),
  { key: 'settings', label: t('lang.tabs.settings') },
])
const active = computed(() => (tabs.value.some(x => x.key === tab.value) ? tab.value : 'today'))

// --- Today ---
const heat = computed(() => {
  if (!o.value) return []
  const today = Date.parse(`${o.value.day}T12:00:00Z`)
  const wd = (new Date(today).getUTCDay() + 6) % 7
  const start = today - (25 * 7 + wd) * 86_400_000
  const cells: { d: string, n: number, l: number }[] = []
  for (let ts = start; ts <= today; ts += 86_400_000) {
    const d = new Date(ts).toISOString().slice(0, 10), n = o.value.heat[d] ?? 0
    cells.push({ d, n, l: !n ? 0 : n < 15 ? 1 : n < 40 ? 2 : n < 80 ? 3 : 4 })
  }
  return cells
})
const fmtDay = (d: string) => langDate(`${d}T12:00:00Z`, { day: 'numeric', month: 'short' })
const fmax = computed(() => Math.max(1, ...(o.value?.forecast ?? [])))
const curName = computed(() => { const l = enabled.value.find(x => x.id === lang.value); return l ? langName(l) : '' })
/** the deck the big button (and the end of a session) goes on with */
const nextDeck = computed(() => (o.value ? deckIds.value.find(d => d.id !== studying.value && dueOf(d.id))?.id ?? '' : ''))
function studyNext() { if (nextDeck.value) router.replace({ query: { ...route.query, study: nextDeck.value } }) }
const LESSONS = ['words', 'alpha']
const lessoning = computed(() => (o.value && LESSONS.includes(String(route.query.lesson)) ? String(route.query.lesson) : ''))
const lessonRun = ref(0) // "Another lesson" starts a fresh one in place
const startLesson = (kind: string) => go({ lesson: kind })
const dueOf = (id: string) => { const d = o.value.decks[id]; return d.kind === 'grammar' ? d.learn + d.review : d.new + d.learn + d.review }

// --- lesson + settings ---
async function post(body: Record<string, any>) {
  try { await $fetch('/api/lang/action', { method: 'POST', body: { lang: lang.value, ...body } }); await load() } catch (e: any) { error.value = e?.data?.statusMessage || e?.message }
}
const stepLesson = (delta: number) => post({ action: 'lesson', delta })
const setDeck = (deck: string, body: Record<string, any>) => {
  Object.assign(o.value.settings.decks[deck], body) // flips at once; load() brings the server's answer
  return post({ action: 'settings', deck, ...body })
}
function toggleLevel(deck: string, n: number) {
  const l = o.value.settings.decks[deck].levels as number[]
  setDeck(deck, { levels: l.includes(n) ? l.filter(x => x !== n) : [...l, n] })
}
const lvName2 = (n: number) => lvName(n)
const LIMITS = [0, 1, 2, 3, 5, 10, 15, 20, 30]
const limitsFor = (cur: number) => [...new Set([...LIMITS, cur])].sort((a, b) => a - b)
</script>

<template>
  <div class="lg">
    <p v-if="error" class="errbox">{{ error }}</p>
    <Skeleton v-if="!packs && !error" kind="cards" :n="4" />
    <section v-else-if="picker" class="pick">
      <h2 class="ltitle">{{ langT('lang.pickTitle') }}</h2>
      <p class="muted small pick-sub">{{ langT('lang.pickSub') }}</p>
      <p v-if="dlError" class="errbox">{{ dlError }}</p>
      <div class="pcards">
        <Panel v-for="l in offered" :key="l.id" class="pc">
          <div class="pc-name"><img v-if="langFlag(l.id)" :src="langFlag(l.id)" alt="" width="36" height="26"><b>{{ langName(l) }}</b><span class="muted" :lang="l.id">{{ l.native }}</span></div>
          <p class="muted small pc-info">{{ langT(`lang.packInfo.${l.id}`) }}</p>
          <div v-if="dl?.id === l.id" class="pc-prog">
            <div class="bar"><i :style="{ width: `${(100 * dl.n) / dl.total}%` }" /></div>
            <span class="small muted">{{ langT('lang.downloading', { n: dl.n, total: dl.total }) }}</span>
          </div>
          <button v-else type="button" class="btn primary pc-btn" :disabled="!!dl" @click="download(l.id)">
            <Icon name="download" :size="16" />{{ langT('lang.download') }} · {{ langT(`lang.packSize.${l.id}`) }}
          </button>
        </Panel>
      </div>
      <p v-if="!offered.length" class="muted small">{{ langT('lang.allDownloaded') }}</p>
      <button v-if="adding" type="button" class="btn pc-cancel" :disabled="!!dl" @click="adding = false">{{ langT('lang.cancel') }}</button>
    </section>
    <Skeleton v-else-if="!o" kind="cards" :n="4" />
    <template v-else>
      <PageTabs :model-value="active" :tabs="tabs" @update:model-value="tab = $event" />

      <!-- Today -->
      <template v-if="active === 'today'">
        <LangToday :o="o" :decks="deckIds" :name="curName" @study="study" @start="startLesson" @open="tab = $event" @lesson="stepLesson" />

        <div class="grid cols-2 two">
          <Panel :title="langT('lang.activity')" :id="`${lang}-heat`" :sub="langT('lang.weeks26')">
            <div class="scroll-x">
              <div class="heat"><i v-for="c in heat" :key="c.d" :class="`l${c.l}`" :title="`${fmtDay(c.d)}: ${c.n}`" /></div>
            </div>
            <div class="faint small">{{ langT('lang.reviewsInAll', { n: o.total.reviews }) }}<template v-if="o.retention != null"> · {{ o.retention }}% {{ langT('lang.retention') }}</template></div>
          </Panel>
          <Panel :title="langT('lang.comingUp')" :id="`${lang}-forecast`" :sub="langT('lang.days14')">
            <div class="fc">
              <div v-for="(n, i) in o.forecast" :key="i" class="col" :title="`${n}`">
                <span class="faint">{{ n || '' }}</span>
                <i :style="{ height: `${(100 * n) / fmax}%` }" :class="{ today: i === 0 }" />
              </div>
            </div>
          </Panel>
        </div>
      </template>

      <LangCharDeck v-else-if="active === 'kana' || active === 'kanji'" :key="active" :deck="idOf(active)" :o="o" @study="study(idOf(active))" @info="go({ k: $event, d: idOf(active) })" />

      <LangAlphaTab v-else-if="active === 'alpha'" :key="idOf('alpha')" :deck="idOf('alpha')" :o="o" @study="study(idOf('alpha'))" @info="go({ v: $event, d: idOf('alpha') })" />

      <LangVocabTab v-else-if="active === 'vocab'" :key="idOf('vocab')" :deck="idOf('vocab')" :o="o" @study="study(idOf('vocab'))" @info="go({ v: $event, d: undefined })" />

      <template v-else-if="active === 'grammar'">
        <LangDeckHero :c="o.decks[idOf('grammar')]" grammar :next-up="o.forecast[1]" @study="study(idOf('grammar'))" />
        <LangGrammar :lang="lang" :lesson="o.lesson.n" @changed="load" />
      </template>

      <!-- Settings -->
      <template v-else-if="active === 'settings'">
        <Panel :title="langT('lang.langsLearn')" id="lang-set-languages">
          <ul class="plist">
            <li v-for="l in enabled" :key="l.id">
              <button type="button" class="pl-pick" :class="{ on: lang === l.id }" :aria-pressed="lang === l.id" @click="pickLang(l.id)">
                <img v-if="langFlag(l.id)" :src="langFlag(l.id)" alt="" width="36" height="26">
                <span class="pl-name"><b>{{ langName(l) }}</b> <span class="muted small" :lang="l.id">{{ l.native }}</span></span>
                <span v-if="o.due[l.id]" class="small muted due">{{ o.due[l.id] === 1 ? langT('lang.card1') : langT('lang.cardsN', { n: o.due[l.id] }) }}</span>
                <Icon v-if="lang === l.id" name="circle-check" :size="20" />
              </button>
              <template v-if="removing === l.id">
                <span class="small muted pl-ask">{{ langT('lang.removeAsk', { name: langName(l) }) }}</span>
                <button type="button" class="btn danger" @click="removePack(l.id)">{{ langT('lang.removeYes') }}</button>
                <button type="button" class="btn" @click="removing = ''">{{ langT('lang.cancel') }}</button>
              </template>
              <button v-else type="button" class="btn ghost" :aria-label="`${langT('lang.remove')}: ${langName(l)}`" @click="removing = l.id"><Icon name="trash-2" :size="17" /></button>
            </li>
          </ul>
          <button v-if="packs && offered.length" type="button" class="btn pl-add" @click="adding = true"><Icon name="plus" :size="15" />{{ langT('lang.addLanguage') }}</button>
        </Panel>
        <LangReminder class="setp" />
        <Panel :title="lessonTitle(o.lesson.n)" :id="`${lang}-set-lesson`" v-if="idOf('vocab') || idOf('grammar')" class="setp">
          <div class="set">
            <span class="muted small">{{ langT('lang.currentLesson') }}</span>
            <div class="stepper">
              <button type="button" class="btn sm" :disabled="o.lesson.n <= 1" @click="stepLesson(-1)">{{ langT('lang.prevLesson') }}</button>
              <b class="num">{{ o.lesson.n }}</b>
              <button type="button" class="btn sm" :disabled="o.lesson.n >= o.lesson.max" @click="stepLesson(1)">{{ langT('lang.nextLesson') }}</button>
            </div>
          </div>
        </Panel>
        <Panel v-for="d in deckIds" :key="d.id" :title="langT(`lang.tabs.${d.kind}`)" :id="`${d.id}-settings`" class="setp">
          <div class="set">
            <span class="muted small">{{ d.kind === 'grammar' ? langT('lang.suggestPerDay') : langT('lang.newPerDay') }}</span>
            <div class="seg">
              <button v-for="n in limitsFor(o.settings.decks[d.id].newPerDay)" :key="n" type="button" :class="{ on: o.settings.decks[d.id].newPerDay === n }" @click="setDeck(d.id, { newPerDay: n })">{{ n }}</button>
            </div>
          </div>
          <div v-if="d.kind === 'kana' || d.kind === 'kanji' || d.kind === 'alpha'" class="set">
            <span class="muted small">{{ langT('lang.writingCards') }}</span>
            <div class="seg">
              <button type="button" :class="{ on: o.settings.decks[d.id].writing }" @click="setDeck(d.id, { writing: true })">{{ langT('lang.on') }}</button>
              <button type="button" :class="{ on: !o.settings.decks[d.id].writing }" @click="setDeck(d.id, { writing: false })">{{ langT('lang.off') }}</button>
            </div>
          </div>
          <div v-if="d.kind === 'kana' || d.kind === 'kanji'" class="set">
            <span class="muted small">{{ langT('lang.newFrom') }}</span>
            <div class="chips">
              <button v-for="l in o.levels[d.id]" :key="l.n" type="button" class="chip" :class="{ on: o.settings.decks[d.id].levels.includes(l.n) }" @click="toggleLevel(d.id, l.n)">{{ lvName2(l.n) }}</button>
            </div>
          </div>
          <div v-if="d.id === 'ja-vocab'" class="set">
            <span class="muted small">{{ langT('lang.furigana') }}</span>
            <div class="seg">
              <button type="button" :class="{ on: o.settings.decks[d.id].furigana === 'after' }" @click="setDeck(d.id, { furigana: 'after' })">{{ langT('lang.furiAfter') }}</button>
              <button type="button" :class="{ on: o.settings.decks[d.id].furigana === 'always' }" @click="setDeck(d.id, { furigana: 'always' })">{{ langT('lang.furiAlways') }}</button>
            </div>
          </div>
          <div v-if="d.kind === 'vocab'" class="set">
            <span class="muted small">{{ langT('lang.productionCards') }}</span>
            <div class="seg">
              <button type="button" :class="{ on: o.settings.decks[d.id].production }" @click="setDeck(d.id, { production: true })">{{ langT('lang.on') }}</button>
              <button type="button" :class="{ on: !o.settings.decks[d.id].production }" @click="setDeck(d.id, { production: false })">{{ langT('lang.off') }}</button>
            </div>
          </div>
        </Panel>
        <p v-if="lang === 'ja'" class="faint small credit">{{ langT('lang.credits') }}</p>
        <p v-if="lang === 'hy'" class="faint small credit">{{ langT('lang.creditsHy') }}</p>
      </template>
    </template>

    <Transition name="kfade">
      <LangLesson v-if="lessoning" :key="`${lang}-${lessoning}-${lessonRun}`" :lang="lang" :kind="lessoning" :name="curName" :streak="o.streak" @finished="load" @again="lessonRun++" @close="back('lesson')" />
      <LangStudy v-else-if="studying" :key="studying" :deck="studying" :furigana="o.settings.decks[studying]?.furigana" :streak="o.streak" :next="nextDeck ? langT(`lang.tabs.${deckIds.find(d => d.id === nextDeck)?.kind}`) : ''" @close="closeStudy" @finished="load" @next="studyNext" />
    </Transition>
    <Transition name="sheet"><KanjiInfo v-if="infoK && infoDeck" :k="infoK" :deck="infoDeck" @close="back('k')" @changed="load" /></Transition>
    <Transition name="sheet"><LangVocabInfo v-if="infoV" :id="infoV" :deck="infoVDeck" @close="back(['v', 'd'])" @changed="load" /></Transition>
  </div>
</template>

<style>
/* Russian text: a stack with Cyrillic and a combining acute that sits on the vowel (the stress marks U+0301 of the display forms) */
[lang="ru"] { font-family: system-ui, 'Noto Sans', 'Roboto', 'Segoe UI', 'DejaVu Sans', sans-serif; font-feature-settings: 'ccmp' 1, 'mark' 1, 'mkmk' 1; text-rendering: optimizeLegibility; }
</style>

<style scoped>
.lg { max-width: 860px; margin: 0 auto; }
.errbox { margin: 0 0 12px; }
.pick-sub { margin: -6px 0 14px; }
.pcards { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; margin-bottom: 12px; }
.pc-name { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; font-size: 16px; }
.pc-info { margin: 0 0 12px; }
.pc-btn, .pc-cancel { min-height: 44px; width: 100%; }
.pc-prog { display: flex; flex-direction: column; gap: 6px; min-height: 44px; justify-content: center; }
.plist { list-style: none; margin: 0 0 10px; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.pl-pick { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 6px 12px; font: inherit; text-align: left; color: var(--text); background: none; border: 2px solid var(--line-2); border-radius: 14px; cursor: pointer; }
.pl-pick .due { white-space: nowrap; }
.pl-pick.on { border-color: var(--accent); background: var(--accent-soft); } .pl-pick > :deep(svg) { color: var(--accent); }
.pl-pick img, .pc-name img { border-radius: 6px; object-fit: cover; }
.plist li { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 44px; }
.plist .btn, .pl-add { min-height: 44px; }
.pl-name { flex: 1; min-width: 120px; }
.pl-ask { flex-basis: 100%; }
.ltitle { margin: 0 0 12px; font-size: 18px; font-weight: 650; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips .chip { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; }
.chips .chip:disabled { opacity: .55; cursor: default; }
.two { display: grid; gap: 12px; }
@media (min-width: 700px) { .two { grid-template-columns: 1fr 1fr; } }
.bar { position: relative; height: 8px; border-radius: 8px; background: var(--track); overflow: hidden; }
.bar i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--accent); border-radius: 8px; }
.num { text-align: right; }
.heat { display: grid; grid-template-rows: repeat(7, 11px); grid-auto-flow: column; grid-auto-columns: 11px; gap: 3px; margin-bottom: 8px; width: max-content; }
.heat i { border-radius: 2px; background: var(--track); }
.heat .l1 { background: var(--ok); opacity: .3; } .heat .l2 { background: var(--ok); opacity: .55; }
.heat .l3 { background: var(--ok); opacity: .8; } .heat .l4 { background: var(--ok); }
.fc { display: grid; grid-template-columns: repeat(14, minmax(0, 1fr)); gap: 3px; height: 90px; align-items: end; margin-bottom: 8px; }
.col { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; height: 100%; font-size: 10px; gap: 2px; }
.col i { width: 100%; min-height: 2px; background: var(--ok); opacity: .7; border-radius: 3px 3px 0 0; }
.col i.today { opacity: 1; }
.set { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
.set .chips { display: flex; flex-wrap: wrap; gap: 6px; }
.set > span { min-width: 140px; }
.stepper { display: flex; align-items: center; gap: 10px; }
.stepper b { min-width: 2ch; text-align: center; }
.setp { margin-top: 12px; }
.credit { margin-top: 14px; }
.kfade-enter-active { transition: opacity var(--dur) var(--ease-out); }
.kfade-leave-active { transition: opacity var(--dur-fast) var(--ease-in); }
.kfade-enter-from, .kfade-leave-to { opacity: 0; }
</style>
