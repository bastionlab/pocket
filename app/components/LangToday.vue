<script setup lang="ts">
/** the Today tab: the buddy with the streak and its freeze, the lesson button, the lesson path, then the card decks */
const props = defineProps<{ o: any, decks: { id: string, kind: string }[], name: string }>()
const emit = defineEmits<{ start: ['words' | 'alpha'], study: [string], open: [string], lesson: [number] }>()

const mood = computed(() => (props.o.xp ? 'happy' : 'hi'))
const say = computed(() => (props.o.xp ? langT('lang.buddy.done') : props.o.streak ? langT('lang.buddy.risk', { n: props.o.streak }) : langT('lang.buddy.start', { lang: props.name })))
const wd = (d: string) => langDate(`${d}T12:00:00Z`, { weekday: 'narrow' })
const due = (id: string) => { const d = props.o.decks[id]; return d.learn + d.review + (d.kind === 'grammar' ? 0 : d.new) }
const letters = computed(() => props.decks.some(d => d.kind === 'alpha' || d.kind === 'kana'))
const ICON: Record<string, string> = { kana: 'pencil', kanji: 'kanji', alpha: 'languages', vocab: 'book', grammar: 'file-text' }

// --- the path: one lesson back, the current one, the next three ---
const SWAY = [0, 48, 0, -48] // counted from the current lesson, so that one stands in the middle
const nodes = computed(() => (props.o.path as { n: number, words: number, seen: number }[])
  .filter(p => p.n >= props.o.lesson.n - 1 && p.n <= props.o.lesson.n + 3)
  .map(p => ({ ...p, x: SWAY[(p.n - props.o.lesson.n + SWAY.length) % SWAY.length]!, pct: p.words ? p.seen / p.words : 0, st: p.n === props.o.lesson.n ? 'cur' : p.n < props.o.lesson.n ? 'past' : 'later' })))
const full = computed(() => nodes.value.find(p => p.st === 'cur')?.pct === 1)
const lessonName = (n: number) => langT('lang.lessonN', { n })
const R = 40, C = 2 * Math.PI * R
</script>

<template>
  <div>
    <section class="hero">
      <div class="talk"><LangBuddy :mood="mood" /><p class="say">{{ say }}</p></div>
      <div class="two">
        <div class="box fire" :class="{ off: !o.xp }"><HabitsFlame :size="34" /><b>{{ o.streak }}</b><span>{{ langT(o.streak ? 'lang.streak.days' : 'lang.streak.start') }}</span></div>
        <div class="box ice" :class="{ off: !o.freeze }"><LangFlake :size="30" /><b>{{ langT('lang.streak.freeze') }}</b><span>{{ o.freeze ? langT('lang.streak.ready') : langT('lang.streak.next', { n: o.freezeIn }) }}</span></div>
      </div>
      <ol class="week">
        <li v-for="d in o.week" :key="d.d" :class="{ today: d.today, hit: d.xp, ice: d.frozen }"><span>{{ wd(d.d) }}</span><i><LangFlake v-if="d.frozen" :size="18" /><svg v-if="d.xp" viewBox="0 0 24 24" width="16" height="16"><path d="m6 12.5 4 4 8-9" /></svg></i></li>
      </ol>
      <button type="button" class="btn primary chunky go" @click="emit('start', 'words')">{{ langT('lang.less.start') }}</button>
      <button v-if="letters" type="button" class="btn chunky go2" @click="emit('start', 'alpha')">{{ langT('lang.less.alpha') }}</button>
    </section>

    <LangReminder nudge />

    <section class="decks">
      <h2>{{ langT('lang.less.cards') }}</h2>
      <button v-for="d in decks" :key="d.id" type="button" class="dk" :class="[d.kind, { idle: !due(d.id) }]" @click="due(d.id) ? emit('study', d.id) : emit('open', d.kind)">
        <i class="ic"><Icon :name="ICON[d.kind] ?? 'book'" :size="24" /></i>
        <span class="mid"><b>{{ langT(`lang.tabs.${d.kind}`) }}</b>
          <span class="gbar thin"><i :style="{ width: `${o.decks[d.id].total ? (100 * o.decks[d.id].seen) / o.decks[d.id].total : 0}%` }" /></span>
          <small>{{ o.decks[d.id].seen }}/{{ o.decks[d.id].total }}</small></span>
        <span v-if="due(d.id)" class="cnt">{{ due(d.id) }}</span>
        <span v-else-if="d.kind === 'grammar' && o.decks[d.id].new" class="sug">{{ langT('lang.suggestedN', { n: o.decks[d.id].new }) }}</span>
        <Icon v-else name="circle-check" :size="24" class="okc" />
      </button>
    </section>

    <section v-if="nodes.length" class="path">
      <h2>{{ langT('lang.path') }}</h2>
      <div v-for="p in nodes" :key="p.n" class="node" :class="p.st" :style="{ '--x': `${p.x}px` }">
        <component :is="p.st === 'cur' ? 'button' : 'div'" class="orb" :type="p.st === 'cur' ? 'button' : undefined" :aria-label="lessonName(p.n)" @click="p.st === 'cur' && emit('start', 'words')">
          <svg v-if="p.st !== 'later'" class="ring" viewBox="0 0 92 92"><circle cx="46" cy="46" :r="R" /><circle v-if="p.pct" class="v" cx="46" cy="46" :r="R" :stroke-dasharray="`${C * p.pct} ${C}`" /></svg>
          <span class="disc"><Icon :name="p.st === 'later' ? 'lock' : p.pct === 1 ? 'trophy' : 'star'" :size="28" /></span>
        </component>
        <b>{{ lessonName(p.n) }}</b>
        <small v-if="p.st !== 'later'">{{ langT('lang.pathWords', { n: p.seen, total: p.words }) }}</small>
      </div>
      <div class="two">
        <button type="button" class="btn" :disabled="o.lesson.n <= 1" @click="emit('lesson', -1)">{{ langT('lang.prevLesson') }}</button>
        <button type="button" class="btn" :class="{ primary: full }" :disabled="o.lesson.n >= o.lesson.max" @click="emit('lesson', 1)">{{ langT('lang.nextLesson') }}</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero { padding: 4px 0 16px; }
.talk { display: flex; align-items: center; gap: 16px; margin-bottom: 14px; }
.say { position: relative; flex: 1; margin: 0; padding: 14px 16px; border: 2px solid var(--line-2); border-radius: 16px; font-size: 17px; font-weight: 650; line-height: 1.35; }
.say::before { content: ''; position: absolute; left: -9px; top: 50%; width: 14px; height: 14px; background: var(--bg); border: solid var(--line-2); border-width: 0 0 2px 2px; transform: translateY(-50%) rotate(45deg); }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.box { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 12px 10px; text-align: center; background: var(--panel); border: 1px solid var(--line); border-radius: 16px; font-size: 12.500px; color: var(--muted); }
.box > svg { width: 32px; height: 32px; margin-bottom: 2px; } .box b { color: var(--text); font-size: 15px; line-height: 26px; } .fire b { font-size: 26px; }
.fire svg { color: var(--warn); } .ice svg { color: var(--accent); } .box.off svg { color: var(--faint); }
.gbar { display: block; height: 12px; border-radius: 12px; background: var(--track); overflow: hidden; }
.gbar i { display: block; height: 100%; border-radius: 12px; background: var(--warn); transition: width var(--dur-slow) var(--ease-out); }
.gbar.thin { height: 8px; }
.week { list-style: none; display: grid; grid-template-columns: repeat(7, 1fr); margin: 14px 0; padding: 0; text-align: center; font-size: 12px; font-weight: 600; color: var(--faint); }
.week i { display: grid; place-items: center; width: 30px; height: 30px; margin: 4px auto 0; border-radius: 50%; background: var(--track); }
.week path { fill: none; stroke: var(--bg); stroke-width: 3.5; stroke-linecap: round; stroke-linejoin: round; }
.week .ice i { color: var(--accent); background: var(--accent-soft); }
.week .hit i { background: var(--warn); }
.week .today { color: var(--text); } .week .today i { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--warn); }
.go { width: 100%; min-height: 58px; font-size: 18px; }
.go2 { width: 100%; margin-top: 10px; }
.decks { display: grid; gap: 10px; margin-bottom: 22px; }
.dk { --c: var(--accent); display: flex; align-items: center; gap: 14px; width: 100%; padding: 12px 14px; font: inherit; text-align: left; color: var(--text); background: var(--panel); border: 1px solid var(--line); border-bottom-width: 4px; border-radius: 16px; cursor: pointer; }
.dk:active { transform: translateY(2px); border-bottom-width: 2px; margin-bottom: 2px; }
.dk.vocab { --c: var(--ok); } .dk.grammar { --c: var(--warn); } .dk.kanji { --c: var(--claude); }
.ic { display: grid; place-items: center; flex: none; width: 48px; height: 48px; border-radius: 14px; color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); }
.mid { flex: 1; min-width: 0; display: grid; grid-template-columns: 1fr auto; gap: 6px 10px; align-items: center; }
.mid b { grid-column: 1 / -1; font-size: 16px; } .mid small { color: var(--muted); }
.mid .gbar i { background: var(--c); }
.cnt { min-width: 34px; padding: 5px 9px; text-align: center; font-weight: 750; border-radius: 12px; color: var(--bg); background: var(--c); }
.sug { color: var(--c); font-size: 12.500px; font-weight: 600; } .okc { color: var(--ok); }
.path { display: flex; flex-direction: column; align-items: center; gap: 14px; margin-bottom: 22px; }
h2 { margin: 0; text-align: center; font-size: 18px; font-weight: 700; }
.path .two { width: 100%; } .path .btn { min-height: 46px; }
.node { display: flex; flex-direction: column; align-items: center; transform: translateX(var(--x)); }
.node small { color: var(--muted); }
.orb { position: relative; display: grid; place-items: center; width: 92px; height: 92px; padding: 0; border: 0; background: none; cursor: default; }
button.orb { cursor: pointer; }
.ring { position: absolute; inset: 0; fill: none; stroke: var(--track); stroke-width: 7; transform: rotate(-90deg); }
.ring .v { stroke: var(--ok); stroke-linecap: round; }
.disc { display: grid; place-items: center; width: 64px; height: 60px; border-radius: 50%; color: var(--on-accent); background: var(--accent); box-shadow: 0 6px 0 color-mix(in srgb, var(--accent) 65%, #000); margin-top: -4px; }
button.orb:active .disc { transform: translateY(4px); box-shadow: 0 2px 0 color-mix(in srgb, var(--accent) 65%, #000); }
.past .disc { background: var(--ok); box-shadow: 0 6px 0 color-mix(in srgb, var(--ok) 65%, #000); }
.later .disc { color: var(--faint); background: var(--track); box-shadow: 0 6px 0 var(--line-2); } .later b { color: var(--faint); }
</style>
