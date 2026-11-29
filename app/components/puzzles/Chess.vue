<script setup lang="ts">
import { applyMove, applyUci, colorOf, inCheck, isMate, legalMoves, parseFen, parseUci, sqName, uciOf, type Move, type Pos } from '../../utils/puzzles/chess'
import { pieceUrl } from '../../utils/puzzles/chessPieces'
import { armSound, playSfx, setSoundOn, soundOn } from '../../utils/puzzles/chessSound'
import { BOARD_THEMES, humanTheme } from '../../utils/puzzles/chessUi'
import { burst, shake } from '../../utils/puzzles/fx'
import { gameKey } from '../../utils/puzzles/registry'

/**
 * Chess puzzles (Lichess database, CC0): 3 puzzles per day and level, fetched from /api/puzzles/chess (the data stays on the
 * server). `moves[0]` is the opponent's move (auto-played), then the player's move, the reply, ... Any move that gives
 * checkmate counts as right. A wrong move is shown for a moment, taken back and counted as a mistake. Tap a piece, then a
 * square, or drag it (pointer events: mouse and touch). "Show solution" plays the rest of the line and makes the day's
 * result a failed one (like Give up in the other games). Pieces: cburnett set (chessPieces.ts), sounds: WebAudio (chessSound.ts).
 * Save: which puzzle (`n`), how many right moves in it (`k`), puzzles whose solution was shown (`peeked`).
 */
interface Puz { id: string, fen: string, moves: string[], rating: number, themes: string[] }
type Res = PuzzleResult & { summary: string }
type Tone = 'ok' | 'warn' | 'bad'
const props = defineProps<{ day: string, level?: string }>()
const emit = defineEmits<{ finish: [r: PuzzleResult] }>()
const { t } = usePuzzleI18n()
const key = gameKey('chess', props.level)
const st = usePuzzleState(key, props.day, () => ({ n: 0, k: 0, mistakes: 0, hints: 0, hintAt: '', per: [] as number[], peeked: [] as number[], res: null as Res | null }))
useFinish(st, emit)

const puz = ref<Puz[] | null>(null)
const failed = ref(false)
const pos = shallowRef<Pos | null>(null) // the position on the board (not always replayable from the list: an own mate may differ from it)
const ghost = shallowRef<Pos | null>(null) // a wrong move shown for a moment
const ply = ref(0) // how many of the listed moves were played
const last = ref<Move | null>(null)
const sel = ref(-1)
const busy = ref(true)
const wrong = ref<Move | null>(null)
const note = ref('')
const noteTone = ref<Tone>('warn')
const noteDot = ref<'w' | 'b' | 'ok' | 'bad'>('w')
const glide = ref<{ from: number, to: number, id: number } | null>(null) // the piece that glides in (its square, and where it came from)
const fade = ref<{ sq: number, pc: string, id: number } | null>(null) // a captured piece fading out
const badge = ref<{ sq: number, kind: 'ok' | 'bad' } | null>(null)
const banner = ref<'solved' | 'shown' | null>(null)
const promo = ref<Move | null>(null) // a promotion waiting for its piece
const boardEl = ref<HTMLElement | null>(null)
const sure = ref(false) // "Show solution" waits for a second tap
const theme = ref(BOARD_THEMES[0]!.id)
const sound = ref(true)
let gid = 0

const cur = computed(() => puz.value?.[st.n] ?? null)
const total = computed(() => puz.value?.length ?? 3)
const done = computed(() => !!st.res)
const me = computed(() => (cur.value ? (parseFen(cur.value.fen).turn === 'w' ? 'b' : 'w') : 'w')) // the FEN is before the opponent's move
const flip = ref(false)
const shown = computed(() => ghost.value ?? pos.value)
const myTurn = computed(() => !!pos.value && !busy.value && !done.value && pos.value.turn === me.value)
const legal = computed(() => (pos.value && myTurn.value ? legalMoves(pos.value) : []))
const targets = computed(() => new Set(legal.value.filter(m => m.from === sel.value).map(m => m.to)))
const checkSq = computed(() => (shown.value && inCheck(shown.value) ? shown.value.board.indexOf(shown.value.turn === 'w' ? 'K' : 'k') : -1))
const hintSq = computed(() => {
  if (!cur.value || !myTurn.value || st.hintAt !== `${st.n}:${st.k}`) return -1
  const u = cur.value.moves[ply.value]
  return u ? parseUci(u).from : -1
})
const canHint = computed(() => myTurn.value && hintSq.value < 0)
const order = computed(() => Array.from({ length: 64 }, (_, d) => (flip.value ? 63 - d : d))) // display cell -> square
const th = computed(() => BOARD_THEMES.find(x => x.id === theme.value) ?? BOARD_THEMES[0]!)
const chips = computed(() => (cur.value?.themes ?? []).slice(0, 2).map(humanTheme))
const lastPuzzle = computed(() => st.n >= total.value - 1)

const timers: ReturnType<typeof setTimeout>[] = []
const later = (fn: () => void, ms: number) => { timers.push(setTimeout(fn, ms)) }
onBeforeUnmount(() => timers.forEach(clearTimeout))
const sideName = () => t(me.value === 'w' ? 'puzzles.chess.white' : 'puzzles.chess.black')
const setNote = (s: string, tone: Tone = 'warn', dot?: 'w' | 'b' | 'ok' | 'bad') => {
  note.value = s; noteTone.value = tone
  noteDot.value = dot ?? (tone === 'ok' ? 'ok' : tone === 'bad' ? 'bad' : me.value)
}
const toMove = () => setNote(t('puzzles.chess.toMove', { c: sideName() }))

async function load() {
  failed.value = false
  try { puz.value = await $fetch<Puz[]>('/api/puzzles/chess', { query: { level: props.level ?? 'medium', day: props.day } }) } catch { failed.value = true; return }
  begin()
}
onMounted(() => {
  try { theme.value = localStorage.getItem('puzzles:chess:theme') || theme.value } catch { /* blocked */ }
  sound.value = soundOn()
  armSound()
  load()
})

function pickTheme(id: string) {
  theme.value = id
  try { localStorage.setItem('puzzles:chess:theme', id) } catch { /* blocked */ }
}
function toggleSound() {
  sound.value = !sound.value
  setSoundOn(sound.value)
  if (sound.value) playSfx('correct')
}

/** set up the board of puzzle `st.n` at `st.k` right moves (the opponent's first move is played with a short delay) */
function begin() {
  const p = cur.value
  if (!p) return
  let b = parseFen(p.fen)
  last.value = null; sel.value = -1; wrong.value = null; ghost.value = null; promo.value = null; glide.value = null; fade.value = null; badge.value = null; banner.value = null; sure.value = false
  flip.value = me.value === 'b'
  const upTo = Math.min(p.moves.length, st.res ? p.moves.length : st.k > 0 ? 2 * st.k + 1 : 0)
  let n = 0
  for (; n < upTo; n++) { const nx = applyUci(b, p.moves[n]!); if (!nx) break; last.value = parseUci(p.moves[n]!); b = nx }
  pos.value = b; ply.value = n
  if (st.res) { busy.value = true; banner.value = st.peeked.includes(st.n) ? 'shown' : 'solved'; return }
  if (n >= p.moves.length) { busy.value = true; solved(st.peeked.includes(st.n), true); return } // the puzzle was finished just before a reload
  if (n === 0) { busy.value = true; setNote(t('puzzles.chess.opp'), 'warn', me.value === 'w' ? 'b' : 'w'); later(() => play(p.moves[0]!), 650); return }
  busy.value = false
  toMove()
}

/** the piece taken by a move (also en passant), with its square */
function capturedBy(p: Pos, m: Move): { sq: number, pc: string } | null {
  const pc = p.board[m.to]
  if (pc) return { sq: m.to, pc }
  const mover = p.board[m.from]
  if (mover && mover.toLowerCase() === 'p' && (m.from & 7) !== (m.to & 7)) { const sq = (m.from & ~7) + (m.to & 7); const x = p.board[sq]; if (x) return { sq, pc: x } }
  return null
}

/** put a move on the board: glide, captured piece fades, sound by kind of move. `anim` false = the piece was dragged there already */
function commit(m: Move, anim = true): Pos {
  const p = pos.value!, next = applyMove(p, m), cp = capturedBy(p, m), id = ++gid
  last.value = m; badge.value = null
  glide.value = anim ? { from: m.from, to: m.to, id } : null
  fade.value = cp ? { ...cp, id } : null
  if (cp) later(() => { if (fade.value?.id === id) fade.value = null }, 300)
  pos.value = next
  playSfx(inCheck(next) ? 'check' : cp ? 'capture' : 'move')
  return next
}

/** play a listed move on the board (the opponent's) */
function play(u: string) {
  if (!pos.value) return
  commit(parseUci(u))
  ply.value++
  busy.value = false
  toMove()
}

function tap(sq: number) {
  if (!myTurn.value || promo.value) return
  const p = pos.value!
  if (sel.value >= 0 && targets.value.has(sq)) {
    const ms = legal.value.filter(m => m.from === sel.value && m.to === sq)
    if (ms.length > 1) { promo.value = { from: sel.value, to: sq }; return } // a promotion: pick the piece
    attempt(ms[0]!, !dragged)
    return
  }
  const pc = p.board[sq]
  sel.value = pc && colorOf(pc) === me.value && sel.value !== sq ? sq : -1
}

function pickPromo(piece: string) {
  const m = promo.value
  promo.value = null
  if (m) attempt({ ...m, promo: piece }, true)
}

function attempt(m: Move, anim: boolean) {
  const p = pos.value, c = cur.value
  if (!p || !c) return
  sel.value = -1
  const next = applyMove(p, m)
  if (uciOf(m) === c.moves[ply.value] || isMate(next)) { right(m, anim); return }
  // wrong: show it for a moment, shake, then take it back
  st.mistakes++
  st.per[st.n] = (st.per[st.n] ?? 0) + 1
  const id = ++gid, cp = capturedBy(p, m)
  busy.value = true; wrong.value = m; ghost.value = next; badge.value = { sq: m.to, kind: 'bad' }
  glide.value = anim ? { from: m.from, to: m.to, id } : null
  fade.value = cp ? { ...cp, id } : null
  setNote(t('puzzles.chess.tryAgain'), 'bad')
  playSfx('wrong')
  navigator.vibrate?.([30, 50, 30])
  later(() => { // the piece returns
    ghost.value = null; wrong.value = null; badge.value = null; fade.value = null
    glide.value = { from: m.to, to: m.from, id: ++gid }
    busy.value = false; toMove()
  }, 850)
}

function right(m: Move, anim: boolean) {
  const c = cur.value!
  const clean = !st.per[st.n] && st.hintAt === '' && st.k === 0
  const next = commit(m, anim)
  badge.value = { sq: m.to, kind: 'ok' }
  ply.value++; st.k++; st.hintAt = ''
  busy.value = true
  if (isMate(next) || ply.value >= c.moves.length) { solved(); return }
  later(() => playSfx('correct'), 120)
  setNote(t(clean ? 'puzzles.chess.best' : 'puzzles.chess.keepGoing'), 'ok')
  later(() => { const u = c.moves[ply.value]; if (u) play(u); else solved() }, 700)
}

/** `peek` = the solution was shown, `quiet` = restored after a reload (no sound / confetti) */
function solved(peek = false, quiet = false) {
  banner.value = peek ? 'shown' : 'solved'
  sure.value = false
  if (!quiet && !peek) {
    later(() => playSfx('solved'), 180)
    if (boardEl.value) burst(boardEl.value, { color: '--ok', count: 14, spread: 80 })
    navigator.vibrate?.([20, 40, 20, 40, 60])
  }
  if (!lastPuzzle.value || st.res) return
  later(() => {
    const m = st.mistakes, h = st.hints, pk = st.peeked.length
    st.res = {
      solved: pk === 0, attempts: m + 1, score: m,
      summary: pk ? t('puzzles.chess.sumShown', { n: pk }) : m || h ? t('puzzles.chess.sumMiss', { m, h }) : t('puzzles.chess.sumClean'),
      detail: { level: props.level ?? 'medium', mistakes: m, hints: h, peeked: pk, per: st.per.slice() },
    }
  }, 1500)
}

function next() {
  if (!banner.value || lastPuzzle.value) return
  st.n++; st.k = 0; st.hintAt = ''
  begin()
}

function hint() {
  if (!canHint.value) return
  st.hints++
  st.hintAt = `${st.n}:${st.k}`
  sel.value = -1
  setNote(t('puzzles.chess.hinted'), 'warn')
}

/** plays the rest of the line (a second tap confirms): the puzzle, and so the day, counts as failed */
function showSolution() {
  if (!myTurn.value) return
  if (!sure.value) { sure.value = true; later(() => { sure.value = false }, 3000); return }
  sure.value = false
  if (!st.peeked.includes(st.n)) st.peeked.push(st.n)
  const c = cur.value!
  busy.value = true; sel.value = -1; promo.value = null; st.hintAt = ''
  setNote(t('puzzles.chess.showing'), 'warn')
  const step = () => {
    const u = c.moves[ply.value]
    if (!u) { solved(true); return }
    const idx = ply.value
    commit(parseUci(u))
    ply.value++
    if (idx % 2 === 1) st.k++
    later(step, 800)
  }
  step()
}

// --- pointer input: tap, tap (select, then the square) or drag with mouse and touch ---
interface Drag { from: number, at: number, x: number, y: number, ox: number, oy: number, x0: number, y0: number, size: number, touch: boolean, wasSel: boolean, moved: boolean, back: boolean }
const drag = ref<Drag | null>(null)
let dragged = false // the move being made was dragged (the piece is already there: no glide)
let tapAt = 0
function sqAt(e: PointerEvent): number {
  const el = boardEl.value
  if (!el) return -1
  const r = el.getBoundingClientRect()
  const col = Math.floor((e.clientX - r.left) / r.width * 8), row = Math.floor((e.clientY - r.top) / r.height * 8)
  return col < 0 || col > 7 || row < 0 || row > 7 ? -1 : order.value[row * 8 + col]!
}
function cellCenter(sq: number) {
  const r = boardEl.value!.getBoundingClientRect(), d = order.value.indexOf(sq)
  return { x: r.left + ((d & 7) + 0.5) * r.width / 8, y: r.top + ((d >> 3) + 0.5) * r.height / 8 }
}
function down(e: PointerEvent) {
  if (drag.value || e.button > 0 || !myTurn.value || promo.value || !boardEl.value) return
  const sq = sqAt(e)
  if (sq < 0) return
  const pc = pos.value!.board[sq], own = !!pc && colorOf(pc) === me.value
  const touch = e.pointerType !== 'mouse'
  const c = own ? cellCenter(sq) : { x: 0, y: 0 }
  drag.value = { from: own ? sq : -1, at: sq, x: e.clientX, y: e.clientY, ox: c.x, oy: c.y, x0: e.clientX, y0: e.clientY, size: boardEl.value.getBoundingClientRect().width / 8, touch, wasSel: sel.value === sq, moved: false, back: false }
  if (own) { if (sel.value !== sq && !targets.value.has(sq)) sel.value = sq }
  boardEl.value.setPointerCapture?.(e.pointerId)
  e.preventDefault()
}
function move(e: PointerEvent) {
  const d = drag.value
  if (!d || d.back) return
  d.x = e.clientX; d.y = e.clientY
  if (d.from >= 0 && !d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > (d.touch ? 8 : 5)) { d.moved = true; sel.value = d.from }
}
function up(e: PointerEvent) {
  const d = drag.value, el = boardEl.value
  if (!d || d.back || !el) return
  el.releasePointerCapture?.(e.pointerId)
  const sq = sqAt(e)
  tapAt = Date.now()
  if (d.moved) {
    if (sq >= 0 && sq !== d.from && targets.value.has(sq)) { drag.value = null; dragged = true; tap(sq); dragged = false; return }
    // illegal or cancelled: the piece flies back
    sel.value = d.from
    d.back = true; d.x = d.ox; d.y = d.oy
    later(() => { drag.value = null }, 170)
    return
  }
  drag.value = null
  if (d.from >= 0) { if (d.wasSel) sel.value = -1 } else if (sq >= 0) tap(sq)
}
function cancel() {
  const d = drag.value
  if (!d || d.back) return
  if (d.moved) { d.back = true; d.x = d.ox; d.y = d.oy; later(() => { drag.value = null }, 170) } else drag.value = null
}
/** keyboard (Enter / Space on a focused square); pointer clicks are handled by the pointer events above */
function key2(e: MouseEvent, sq: number) {
  if (e.detail !== 0 || Date.now() - tapAt < 400) return
  tap(sq)
}

const label = (sq: number) => {
  const pc = shown.value?.board[sq]
  return pc ? t('puzzles.chess.cell', { sq: sqName(sq), p: t(`puzzles.chess.piece.${pc.toLowerCase()}`), c: t(colorOf(pc) === 'w' ? 'puzzles.chess.white' : 'puzzles.chess.black') }) : sqName(sq)
}
/** glide-in offsets (in squares) for the piece that just moved */
const slideVars = (sq: number) => {
  const g = glide.value
  if (!g || g.to !== sq) return undefined
  const f = flip.value ? -1 : 1
  return { '--dx': ((g.from & 7) - (g.to & 7)) * f, '--dy': ((g.from >> 3) - (g.to >> 3)) * f }
}
const promoPieces = computed(() => ['q', 'r', 'b', 'n'].map(x => (me.value === 'w' ? x.toUpperCase() : x)))
const ghostStyle = computed(() => {
  const d = drag.value
  if (!d) return {}
  const s = d.size * (d.touch ? 1.45 : 1.15), lift = d.touch && !d.back ? d.size * 0.9 : 0
  return { left: `${d.x}px`, top: `${d.y - lift}px`, width: `${s}px`, height: `${s}px` }
})
</script>

<template>
  <div class="ch" :style="{ '--lt': th.light, '--dk': th.dark }">
    <PuzzlesStage
      :stats="[{ label: $t('puzzles.chess.puzzle'), value: `${Math.min(st.n + 1, total)}/${total}` }, { label: $t('puzzles.chess.mistakes'), value: st.mistakes, tone: st.mistakes ? 'bad' : undefined }, { label: $t('puzzles.chess.rating'), value: cur?.rating ?? '-' }]"
    >
      <div v-if="shown" ref="boardEl" class="ch-board" :class="{ locked: !myTurn }" role="grid" :aria-label="$t('puzzles.chess.board')" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel">
        <button
          v-for="(sq, d) in order" :key="sq" type="button" class="ch-sq" role="gridcell" :aria-label="label(sq)" :tabindex="myTurn ? 0 : -1"
          :class="[((sq >> 3) + (sq & 7)) % 2 ? 'dk' : 'lt', {
            last: last && (last.from === sq || last.to === sq), sel: sel === sq, tgt: targets.has(sq), cap: targets.has(sq) && !!shown.board[sq],
            chk: checkSq === sq, hint: hintSq === sq, glide: !!slideVars(sq), shk: !!wrong && wrong.to === sq, src: drag?.moved && drag.from === sq,
          }]"
          :style="slideVars(sq)" @click="key2($event, sq)"
        >
          <span v-if="(d & 7) === 0" class="ch-rank" aria-hidden="true">{{ 8 - (sq >> 3) }}</span>
          <span v-if="d >> 3 === 7" class="ch-file" aria-hidden="true">{{ 'abcdefgh'[sq & 7] }}</span>
          <img v-if="fade && fade.sq === sq" :key="`f${fade.id}`" class="ch-pc ch-fade" :src="pieceUrl(fade.pc)" alt="" draggable="false">
          <img v-if="shown.board[sq]" :key="glide && glide.to === sq ? `g${glide.id}` : 'p'" class="ch-pc" :src="pieceUrl(shown.board[sq]!)" alt="" draggable="false">
          <span v-if="badge && badge.sq === sq" class="ch-badge" :class="badge.kind" aria-hidden="true">
            <svg v-if="badge.kind === 'ok'" viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2 8.8-9.2" /></svg>
            <svg v-else viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" /></svg>
          </span>
        </button>

        <div v-if="promo" class="ch-promo" role="dialog" :aria-label="$t('puzzles.chess.promote')" @pointerdown.stop @click.self="promo = null">
          <div class="ch-pick">
            <button v-for="x in promoPieces" :key="x" type="button" class="ch-pp" :aria-label="$t(`puzzles.chess.piece.${x.toLowerCase()}`)" @click="pickPromo(x.toLowerCase())">
              <img class="ch-pc" :src="pieceUrl(x)" alt="" draggable="false">
            </button>
          </div>
        </div>
      </div>
      <div v-else-if="failed" class="ch-fail"><p>{{ $t('puzzles.loadError') }}</p><button type="button" class="btn sm" @click="load">{{ $t('puzzles.retry') }}</button></div>
      <div v-else class="ch-board ch-load" aria-busy="true" />

      <div v-if="banner" class="ch-info ch-banner" :class="banner" role="status" aria-live="polite">
        <div class="ch-brow">
          <b class="ch-btitle">{{ $t(banner === 'solved' ? 'puzzles.chess.solved' : 'puzzles.chess.shown') }}</b>
          <button v-if="!lastPuzzle" type="button" class="btn sm primary ch-next" @click="next">{{ $t('puzzles.chess.next') }}</button>
        </div>
        <div v-if="chips.length" class="ch-chips">
          <span v-for="c in chips" :key="c" class="ch-chip">{{ c }}</span>
        </div>
      </div>
      <div v-else class="ch-info ch-status" :class="noteTone" role="status" aria-live="polite">
        <span class="ch-dot" :class="noteDot" aria-hidden="true" />
        <span class="ch-stxt">{{ failed ? $t('puzzles.loadError') : note }}</span>
      </div>

      <template #tools>
        <PuzzlesHintButton :game="key" :day="day" :disabled="!canHint" @bought="hint" />
        <PuzzlesTool icon="eye" :label="sure ? $t('puzzles.chess.sure') : $t('puzzles.chess.solution')" :on="sure" :disabled="!myTurn" @click="showSolution" />
        <button type="button" class="btn sm ghost pzs-tool ico ch-ico" :aria-label="$t('puzzles.chess.flip')" :title="$t('puzzles.chess.flip')" @click="flip = !flip">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v14M3.5 14.5L7 18l3.5-3.5M17 20V6M13.5 9.5L17 6l3.5 3.5" /></svg>
        </button>
        <button type="button" class="btn sm ghost pzs-tool ico ch-ico" :class="{ on: sound }" :aria-pressed="sound" :aria-label="sound ? $t('puzzles.chess.soundOff') : $t('puzzles.chess.soundOn')" :title="sound ? $t('puzzles.chess.soundOff') : $t('puzzles.chess.soundOn')" @click="toggleSound">
          <svg v-if="sound" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" /></svg>
        </button>
        <span class="ch-themes" role="group" :aria-label="$t('puzzles.chess.theme')">
          <button
            v-for="x in BOARD_THEMES" :key="x.id" type="button" class="ch-sw" :class="{ on: theme === x.id }" :aria-label="x.name" :aria-pressed="theme === x.id" :title="x.name"
            :style="{ '--lt': x.light, '--dk': x.dark }" @click="pickTheme(x.id)"
          />
        </span>
      </template>
    </PuzzlesStage>

    <img
      v-if="drag?.moved && shown?.board[drag.from]" class="ch-ghost" :class="{ back: drag.back }" :src="pieceUrl(shown.board[drag.from]!)" alt="" draggable="false"
      :style="ghostStyle"
    >
  </div>
</template>

<style scoped>
.ch { width: 100%; }
.ch-board {
  position: relative; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); grid-template-rows: repeat(8, minmax(0, 1fr)); width: 100%; max-width: 560px; aspect-ratio: 1; box-sizing: border-box;
  border-radius: 6px; overflow: hidden; box-shadow: 0 2px 4px rgba(0, 0, 0, .25), 0 8px 24px rgba(0, 0, 0, .28);
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
}
.ch-load { background: var(--panel-2); }
.ch-fail { display: grid; place-items: center; align-content: center; gap: 8px; width: 100%; aspect-ratio: 1; color: var(--muted); }
.ch-sq {
  position: relative; display: grid; place-items: center; min-width: 0; min-height: 0; height: auto; padding: 0; border: 0; border-radius: 0; font: inherit; cursor: pointer;
  -webkit-tap-highlight-color: transparent; touch-action: none; background-color: var(--lt); background-image: var(--g1, none), var(--g2, none);
}
.ch-sq.dk { background-color: var(--dk); }
.ch-sq.last { --g2: linear-gradient(rgba(255, 255, 51, .5), rgba(255, 255, 51, .5)); }
.ch-sq.sel { --g2: linear-gradient(rgba(255, 255, 51, .62), rgba(255, 255, 51, .62)); }
.ch-sq.chk { --g1: radial-gradient(circle at center, rgb(255, 0, 0) 0%, rgb(231, 0, 0) 25%, rgba(169, 0, 0, 0) 89%, rgba(158, 0, 0, 0) 100%); }
.ch-sq.hint::before { content: ''; position: absolute; inset: 4px; border: 3px dashed rgb(255, 170, 0); border-radius: 50%; pointer-events: none; z-index: 3; }
.ch-sq.tgt::after { content: ''; position: absolute; width: 30%; height: 30%; border-radius: 50%; background: rgba(20, 20, 20, .26); pointer-events: none; z-index: 3; }
.ch-sq.tgt.cap::after { width: 100%; height: 100%; background: none; border-radius: 50%; box-shadow: inset 0 0 0 .55vmin rgba(20, 20, 20, .28); box-shadow: inset 0 0 0 clamp(3px, 1.1vw, 6px) rgba(20, 20, 20, .26); }
.ch-sq.glide { z-index: 4; }
.ch-sq.src .ch-pc:not(.ch-fade) { opacity: .3; }
.ch-sq:focus-visible { outline: 3px solid var(--accent); outline-offset: -3px; z-index: 5; }
.ch-board.locked .ch-sq { cursor: default; }
.ch-rank, .ch-file { position: absolute; font-size: clamp(9px, 2.6vw, 13px); font-weight: 700; line-height: 1; pointer-events: none; z-index: 1; }
.ch-rank { top: 4%; left: 5%; }
.ch-file { right: 5%; bottom: 3%; }
.ch-sq.lt .ch-rank, .ch-sq.lt .ch-file { color: var(--dk); }
.ch-sq.dk .ch-rank, .ch-sq.dk .ch-file { color: var(--lt); }

.ch-pc { position: relative; z-index: 2; width: 100%; height: 100%; object-fit: contain; pointer-events: none; -webkit-user-drag: none; }
.ch-fade { position: absolute; inset: 0; z-index: 1; animation: ch-fade 220ms ease-out forwards; }
.ch-ghost { position: fixed; z-index: 60; transform: translate(-50%, -50%); pointer-events: none; filter: drop-shadow(0 6px 8px rgba(0, 0, 0, .4)); }
.ch-ghost.back { transition: left 150ms ease-out, top 150ms ease-out; filter: none; }

.ch-badge { position: absolute; top: 3%; right: 3%; z-index: 6; display: grid; place-items: center; width: 38%; height: 38%; border-radius: 50%; box-shadow: 0 1px 3px rgba(0, 0, 0, .45); pointer-events: none; }
.ch-badge.ok { background: rgb(88, 160, 40); }
.ch-badge.bad { background: rgb(205, 55, 50); }
.ch-badge svg { width: 78%; height: 78%; fill: none; stroke: white; stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; }

.ch-promo { position: absolute; inset: 0; z-index: 10; display: grid; place-items: center; background: rgba(0, 0, 0, .5); }
.ch-pick { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; width: 84%; padding: 8px; border: 1px solid var(--line-2); border-radius: var(--radius); background: var(--panel); }
.ch-pp { display: grid; place-items: center; aspect-ratio: 1; padding: 0; border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--lt); cursor: pointer; }
.ch-pp:focus-visible { outline: 2px solid var(--accent); }
@media (hover: hover) { .ch-pp:hover { background: var(--dk); } }
.ch-pp .ch-pc { width: 100%; height: 100%; }

.ch-info { box-sizing: border-box; width: 100%; max-width: 560px; min-height: 52px; display: flex; flex-direction: column; justify-content: center; padding: 8px 12px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--panel-2); }
.ch-status { flex-direction: row; align-items: center; gap: 10px; }
.ch-dot { flex: none; width: 16px; height: 16px; border-radius: 50%; box-sizing: border-box; border: 1px solid rgba(0, 0, 0, .5); }
.ch-dot.w { background: white; }
.ch-dot.b { background: rgb(38, 36, 33); border-color: rgba(255, 255, 255, .55); }
.ch-dot.ok { background: rgb(88, 160, 40); border-color: transparent; }
.ch-dot.bad { background: rgb(205, 55, 50); border-color: transparent; }
.ch-stxt { font-size: 15px; font-weight: 600; line-height: 1.3; color: var(--text); }
.ch-status.ok .ch-stxt { color: var(--ok); }
.ch-status.bad .ch-stxt { color: var(--bad); }
.ch-banner.solved { border-color: color-mix(in srgb, var(--ok) 55%, transparent); background: color-mix(in srgb, var(--ok) 14%, var(--panel)); }
.ch-banner.shown { border-color: color-mix(in srgb, var(--warn) 55%, transparent); background: color-mix(in srgb, var(--warn) 12%, var(--panel)); }
.ch-brow { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ch-btitle { font-size: 18px; line-height: 1.2; }
.ch-banner.solved .ch-btitle { color: var(--ok); }
.ch-banner.shown .ch-btitle { color: var(--warn); }
.ch-next { min-height: 40px; padding: 0 18px; font-weight: 700; }
.ch-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.ch-chip { padding: 2px 10px; border: 1px solid var(--line-2); border-radius: 999px; font-size: 12.5px; line-height: 1.6; color: var(--muted); background: var(--panel); }

.ch-ico svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.ch-themes { display: inline-flex; align-items: center; gap: 8px; margin-left: 4px; }
.ch-sw {
  width: 30px; height: 30px; padding: 0; border: 2px solid transparent; border-radius: 6px; cursor: pointer; -webkit-tap-highlight-color: transparent;
  background: linear-gradient(135deg, var(--lt) 50%, var(--dk) 50%); box-shadow: 0 0 0 1px var(--line-2);
}
.ch-sw.on { border-color: var(--accent); box-shadow: 0 0 0 2px var(--panel), 0 0 0 4px var(--accent); }
.ch-sw:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (pointer: coarse) { .ch-sw { width: 34px; height: 34px; } }

@media (prefers-reduced-motion: no-preference) {
  .ch-sq.glide .ch-pc { animation: ch-glide 170ms cubic-bezier(.3, .7, .3, 1); }
  .ch-sq.glide.shk .ch-pc { animation: ch-glide 170ms cubic-bezier(.3, .7, .3, 1), ch-shake 420ms 170ms; }
  .ch-sq.shk:not(.glide) .ch-pc { animation: ch-shake 420ms; }
  .ch-banner { animation: ch-pop 260ms cubic-bezier(.3, 1.4, .5, 1); }
}
@media (prefers-reduced-motion: reduce) { .ch-fade { animation-duration: 1ms; } .ch-ghost.back { transition: none; } }
@keyframes ch-glide {
  from { transform: translate(calc(var(--dx) * 100%), calc(var(--dy) * 100%)); }
  to { transform: none; }
}
@keyframes ch-shake {
  0%, 100% { transform: none; }
  20% { transform: translateX(-9%); } 40% { transform: translateX(8%); } 60% { transform: translateX(-6%); } 80% { transform: translateX(4%); }
}
@keyframes ch-fade { from { opacity: 1; transform: none; } to { opacity: 0; transform: scale(.8); } }
@keyframes ch-pop { from { opacity: 0; transform: translateY(6px) scale(.98); } to { opacity: 1; transform: none; } }
</style>
