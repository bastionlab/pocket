<script setup lang="ts">
import type { GrammarPoint } from '../utils/lang'
/**
 * The Grammar tab: lessons → points → one point (explanation, examples with audio, practice, mark learned).
 * The open point is ?p=<id> in the URL, so the phone's back button returns to the list.
 */
const props = defineProps<{ lang: string, lesson: number }>()
const emit = defineEmits<{ changed: [], study: [] }>()
const t = langT
const route = useRoute(), router = useRouter()

type Status = { state: string, ivl: number, due: number, mature: boolean }
const data = ref<{ points: GrammarPoint[], status: Record<string, Status> } | null>(null)
const error = ref('')
async function load() {
  try { data.value = await $fetch('/api/lang/grammar', { query: { l: props.lang } }); error.value = '' } catch (e: any) { error.value = e?.data?.statusMessage || e?.message }
}
onMounted(load)
defineExpose({ load })

const pid = computed(() => (typeof route.query.p === 'string' ? route.query.p : ''))
const point = computed(() => data.value?.points.find(p => p.id === pid.value) ?? null)
const open = (id: string) => router.push({ query: { ...route.query, p: id } })
function back() { if (window.history.state?.back) router.back(); else router.replace({ query: { ...route.query, p: undefined } }) }

const lessons = computed(() => {
  const m = new Map<number, GrammarPoint[]>()
  for (const p of data.value?.points ?? []) { const l = effLesson(p.lesson); m.set(l, [...(m.get(l) ?? []), p]) }
  return [...m.entries()].sort((a, b) => a[0] - b[0])
})
const folded = ref<Record<number, boolean>>({})
const isOpen = (l: number) => folded.value[l] ?? l === props.lesson
const st = (id: string) => data.value?.status[id]
const learnedIn = (pts: GrammarPoint[]) => pts.filter(p => st(p.id)).length
/** the first point not learned yet, up to the current lesson (the order the deck suggests them in) */
const nextUp = computed(() => lessons.value.filter(([l]) => l <= props.lesson).flatMap(([, pts]) => pts).find(p => !st(p.id)))
const level = (id: string) => ['', langT('lang.state.learning'), langT('lang.young'), langT('lang.matureWord')][tone(id)]
const tone = (id: string) => { const s = st(id); return !s ? 0 : s.state !== 'review' ? 1 : s.mature ? 3 : 2 }

// practice + learned
const practicing = ref(false)
const practiceKey = ref(0)
const busy = ref(false)
watch(pid, () => { practicing.value = false })
const prac = ref<HTMLElement>()
function practise() { practicing.value = true; nextTick(() => prac.value?.scrollIntoView({ block: 'start' })) }
async function learn() {
  if (!point.value || busy.value) return
  busy.value = true
  try { await $fetch('/api/lang/action', { method: 'POST', body: { action: 'grammar-learn', lang: props.lang, k: point.value.id } }); await load(); emit('changed') } catch (e: any) { error.value = e?.data?.statusMessage || e?.message }
  finally { busy.value = false }
}
const { armed, arm } = useArm()
async function forget() {
  if (!point.value || !arm('forget')) return
  try { await $fetch('/api/lang/action', { method: 'POST', body: { action: 'forget', deck: `${props.lang}-grammar`, k: `g:${point.value.id}` } }); await load(); emit('changed') } catch (e: any) { error.value = e?.data?.statusMessage || e?.message }
}
</script>

<template>
  <div class="gr">
    <p v-if="error" class="errbox">{{ error }}</p>
    <Skeleton v-if="!data && !error" kind="rows" :n="5" />

    <!-- one point -->
    <template v-else-if="data && point">
      <button type="button" class="btn ghost back" @click="back"><Icon name="chevron-left" :size="18" />{{ langT('lang.grammar.all') }}</button>
      <header class="top">
        <div class="meta">
          <span class="pill">{{ langT('lang.lessonN', { n: effLesson(point.lesson) }) }}</span>
          <span v-if="st(point.id)" class="pill ok">{{ langT('lang.grammar.learned') }}</span>
        </div>
        <h2>{{ point.title }}</h2>
        <p class="muted">{{ point.summary }}</p>
      </header>
      <Panel>
        <LangMd class="explain" :md="point.explain" />
      </Panel>

      <section v-if="point.examples?.length" class="exsec">
        <h3>{{ langT('lang.grammar.examples') }}</h3>
        <ul class="exs">
          <li v-for="(e, i) in point.examples" :key="i">
            <div class="txt">
              <b :lang="props.lang">{{ e.t }}</b>
              <span v-if="e.tr" class="faint small">{{ e.tr }}</span>
              <span class="muted">{{ e.en }}</span>
            </div>
            <LangSpeak :text="e.t" :size="22" />
          </li>
        </ul>
      </section>

      <div v-if="point.exercises?.length" ref="prac" class="prac-box">
        <Panel v-if="practicing" :title="langT('lang.grammar.practice')">
          <LangPractice :key="practiceKey" :exercises="point.exercises" :lang="props.lang" :known="(st(point.id)?.ivl ?? 0) >= 7">
            <button type="button" class="btn chunky" @click="practiceKey++">{{ langT('lang.grammar.again') }}</button>
          </LangPractice>
        </Panel>
        <button v-else type="button" class="btn primary chunky wide" @click="practise">{{ langT('lang.grammar.start', { n: point.exercises.length }) }}</button>
      </div>

      <div class="learn">
        <button v-if="st(point.id)" type="button" class="btn ghost sm" :class="{ sure: armed === 'forget' }" @click="forget">{{ armed === 'forget' ? langT('lang.sure') : langT('lang.reset') }}</button>
        <template v-else>
          <button type="button" class="btn chunky wide" :disabled="busy || effLesson(point.lesson) > lesson" @click="learn">{{ langT('lang.grammar.markLearned') }}</button>
          <span v-if="effLesson(point.lesson) > lesson" class="faint small">{{ langT('lang.grammar.reachLesson', { n: effLesson(point.lesson) }) }}</span>
        </template>
      </div>
    </template>

    <!-- lessons -->
    <template v-else-if="data">
      <p v-if="!data.points.length" class="empty-state">{{ langT('lang.grammar.empty') }}</p>
      <button v-if="nextUp" type="button" class="gp next" @click="open(nextUp.id)">
        <i class="ic"><Icon name="file-text" :size="24" /></i>
        <span class="tt"><small>{{ langT('lang.grammar.nextUp') }} · {{ langT('lang.lessonN', { n: effLesson(nextUp.lesson) }) }}</small><b>{{ nextUp.title }}</b><span class="muted small">{{ nextUp.summary }}</span></span>
        <Icon name="chevron-right" :size="20" />
      </button>
      <section v-for="[l, pts] in lessons" :key="l" class="les" :class="{ later: l > lesson }">
        <button type="button" class="head" :aria-expanded="isOpen(l)" @click="folded[l] = !isOpen(l)">
          <span class="line">
            <b>{{ langT('lang.lessonN', { n: l }) }}</b>
            <span v-if="l === lesson" class="pill accent">{{ langT('lang.current') }}</span>
            <span class="muted small count">{{ langT('lang.grammar.progress', { n: learnedIn(pts), total: pts.length }) }}</span>
            <Icon :name="isOpen(l) ? 'chevron-down' : 'chevron-right'" :size="20" />
          </span>
          <span class="gbar thin"><i :style="{ width: `${(100 * learnedIn(pts)) / pts.length}%` }" /></span>
        </button>
        <ul v-if="isOpen(l)" class="pts">
          <li v-for="(p, i) in pts" :key="p.id">
            <button type="button" class="gp" :class="[`s${tone(p.id)}`, { up: p.id === nextUp?.id }]" @click="open(p.id)">
              <i class="ic"><Icon v-if="st(p.id)" name="circle-check" :size="24" /><template v-else>{{ i + 1 }}</template></i>
              <span class="tt"><b>{{ p.title }}</b><span class="muted small">{{ p.summary }}</span><small v-if="st(p.id)">{{ level(p.id) }}</small></span>
              <Icon name="chevron-right" :size="20" />
            </button>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped>
.gr { display: flex; flex-direction: column; gap: 14px; }
.back { align-self: flex-start; min-height: 40px; margin-bottom: -6px; font-size: 14px; }
.top { text-align: center; }
.meta { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
.top h2 { margin: 8px 0 4px; font-size: 24px; font-weight: 750; line-height: 1.25; overflow-wrap: anywhere; }
.top p { margin: 0; font-size: 15px; }
.explain { font-size: 15.5px; } .explain > :deep(:first-child) { margin-top: 0; } .explain > :deep(:last-child) { margin-bottom: 0; }
h3 { margin: 0 0 10px; text-align: center; font-size: 18px; font-weight: 700; }
.exs { list-style: none; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin: 0; padding: 0; }
.exs li { display: flex; align-items: center; gap: 10px; padding: 12px 8px 12px 14px; background: var(--panel); border: 1px solid var(--line); border-radius: 16px; }
.txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; overflow-wrap: anywhere; }
.txt b { font-size: 18px; font-weight: 650; line-height: 1.4; }
.prac-box { scroll-margin-top: calc(60px + env(safe-area-inset-top)); }
.wide { width: 100%; }
.learn { display: flex; flex-direction: column; align-items: center; gap: 8px; }
.les { display: flex; flex-direction: column; gap: 10px; margin-top: 6px; }
.head { display: grid; gap: 8px; width: 100%; min-height: 52px; padding: 4px 2px; font: inherit; text-align: left; color: var(--text); background: none; border: 0; cursor: pointer; }
.line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.line b { font-size: 18px; font-weight: 700; }
.count { margin-left: auto; }
.later .head b { color: var(--faint); }
.head .gbar { --c: var(--ok); }
.pts { list-style: none; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; margin: 0; padding: 0; }
.gp { --c: var(--warn); display: flex; align-items: center; gap: 14px; width: 100%; padding: 12px 14px; font: inherit; text-align: left; color: var(--text); background: var(--panel); border: 1px solid var(--line); border-bottom-width: 4px; border-radius: 16px; cursor: pointer; }
.gp:active { transform: translateY(2px); border-bottom-width: 2px; margin-bottom: 2px; }
.gp.s0 { --c: var(--muted); } .gp.s0.up, .gp.s1 { --c: var(--warn); } .gp.s2 { --c: var(--accent); } .gp.s3 { --c: var(--ok); }
.gp.up, .gp.next { border-color: var(--warn); border-width: 2px 2px 4px; }
.ic { display: grid; place-items: center; flex: none; width: 48px; height: 48px; border-radius: 14px; font-style: normal; font-size: 18px; font-weight: 750; color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); }
.tt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; overflow-wrap: anywhere; }
.tt b { font-size: 16px; }
.tt .muted { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
.tt small { color: var(--c); font-size: 12.5px; font-weight: 600; }
.gp > :deep(svg) { flex: none; color: var(--faint); }
</style>
