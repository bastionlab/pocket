/** on'yomi are written in katakana, like in every dictionary */
export const kata = (s: string) => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))

/** "ひと.つ" → stem + okurigana, "-び" → suffix marker kept */
export function kun(r: string) {
  const [stem, oku = ''] = r.split('.')
  return { stem: stem!, oku }
}

// 0 new, 1 learning, 2 young, 3 mature (server: overview().status)
export const STATUS = ['New', 'Learning', 'Young', 'Mature'] as const

/** 6 = hiragana, 7 = katakana (the deck's kana cards: romaji as the meaning, no readings) */
export const LEVELS = [5, 4, 3, 2, 1, 6, 7] as const
export const lvName = (n: number) => (n === 6 ? 'Hiragana' : n === 7 ? 'Katakana' : `N${n}`)
export const isKana = (n: number) => n >= 6

export type KanjiCard = { k: string, n: number, s: number, m: string[], on: string[], kun: string[], w: [string, string, string][] }

export type VocabItem = { id: string, l: number, cat: string, ja: string, r: string, ru?: [string, string | null][], en: string }
/** an Armenian / Russian letter or word: `en` is a list; l = word pack (0 for letters); f = the display form (hy / ru field, Russian
 *  with stress marks U+0301) */
export type HyItem = { id: string, t: 'l' | 'w', g: number, l: number, f: string, hy?: string, tr: string, en: string[], cat: string, ex: [string, string, string] | null }
/** the card key of a vocabulary item: Genki words keep their v: prefix, plain decks (Armenian, Russian) use the word itself */
export const vocabKey = (deck: string, id: string) => (deck.startsWith('ja-') ? `v:${id}` : id)
export type Exercise = { type: 'choice' | 'fill' | 'order', q: string, options?: string[], a: number | string | string[], tokens?: string[], why?: string }
export type GrammarPoint = { id: string, lesson: number, title: string, summary: string, explain: string, examples: { t: string, en: string, tr?: string }[], exercises: Exercise[] }

/** XP for one answer: right 10, missed 5 (practice still counts); app/local/languages.ts sums the day with it */
export const langXp = (rating: number) => (rating > 1 ? 10 : 5)
/** a language's flag (the puzzles' flag files) */
export const LANG_FLAG: Record<string, string> = { ja: 'jp', hy: 'am', ru: 'ru', fr: 'fr', es: 'es' }
export const langFlag = (id: string) => (LANG_FLAG[id] ? `/puzzles-flags/${LANG_FLAG[id]}.svg` : '')

/**
 * An exercise question without its trailing bracket: "J'ai ＿＿ frère. (I have a brother.)" → the sentence and, on its own line, the hint.
 * `free` = the hint is only a translation, so it can be left out for someone who knows the point: a whole English (or German) sentence under a question
 * with answers to pick from. Anything needed to answer stays: the word to put in, a gap to type, a missing subject (he / she?).
 */
export function splitHint(ex: Pick<Exercise, 'q' | 'type'>): { q: string, hint: string, free: boolean } {
  const clean = (s: string) => s.replace(/\*+/g, '').trim() // the course texts carry **bold** marks
  const m = /^(.+?)\s*[(（]([^()（）]+)[)）]\s*[.。]?\s*$/s.exec(ex.q)
  if (!m) return { q: clean(ex.q), hint: '', free: false }
  const q = clean(m[1]!), hint = clean(m[2]!)
  return { q, hint, free: ex.type !== 'fill' && !/^[＿_]/.test(q) && /^[A-ZÄÖÜ][\x20-\x7eÄÖÜäöüß’‘„“–]*$/.test(hint) && /\s/.test(hint) && !hint.includes(':') }
}
/** answers too long to stand two in a row (a kana or kanji is about two Latin letters wide) */
export const longOptions = (o: string[] = []) => o.some(s => [...s].reduce((n, c) => n + (/[\u3000-\u9fff\uff00-\uffef]/.test(c) ? 2 : 1), 0) > 13)

/** a deck's static data: fetched once per app load */
export function useLangDeck<T = KanjiCard>(deck: string) {
  const d = useState<T[] | null>(`lang:deck:${usePrefs().locale}:${deck}`, () => null)
  if (!d.value && import.meta.client) $fetch<T[]>('/api/lang/deck', { query: { deck } }).then(x => (d.value = x)).catch(() => {})
  return d
}

/** Genki lesson 0 (greetings) counts as part of lesson 1 */
export const effLesson = (l: number) => Math.max(l, 1)

export type Strokes = { paths: string[], nums: number[][] }
/** stroke data per kanji, kept for the app's lifetime so the pad never waits twice for the same kanji */
const STROKES = new Map<string, Strokes>()
const PENDING = new Map<string, Promise<Strokes>>()
export const cachedStrokes = (k: string) => STROKES.get(k) ?? null
/** one retry: an app rebuild briefly answers 502 */
export function loadStrokes(k: string): Promise<Strokes> {
  if (STROKES.has(k)) return Promise.resolve(STROKES.get(k)!)
  if (!PENDING.has(k)) {
    const get = () => $fetch<Strokes>('/api/lang/strokes', { query: { k } })
    PENDING.set(k, get().catch(() => new Promise(r => setTimeout(r, 1500)).then(get))
      .then((d) => { STROKES.set(k, d); return d })
      .finally(() => PENDING.delete(k)))
  }
  return PENDING.get(k)!
}
/** warm the cache for every kanji in a word (the pad moves on without a Loading… between them) */
export const prefetchStrokes = (s: string) => { for (const c of new Set(s)) if (/[一-鿿ぁ-ゟァ-ヿ]/.test(c) && c !== 'ー') loadStrokes(c).catch(() => {}) }

/** the card's main reading as kana to read out: first on-yomi, else first kun-yomi, without the . and - */
export const kjMain = (c: Pick<KanjiCard, 'on' | 'kun'> & { k?: string, n?: number }) => (c.n && c.n >= 6 ? c.k! : (c.on[0] ?? c.kun[0] ?? '')).replace(/[.-]/g, '')

// read-out audio: a recorded clip where there is one (public/lang-audio/<lang>/), else the browser's own speech synthesis; one at a time
type SpeakState = 'idle' | 'load' | 'play' | 'err'
const spk = reactive({ key: '', st: 'idle' as SpeakState })
/** can the language on screen be read out? (the page sets it from /api/lang; false hides the speaker buttons) */
export const useLangSpeech = () => useState<boolean>('lang:speech', () => true)
export const langSpeakState = (text: string): SpeakState => (spk.key === text ? spk.st : 'idle')
const TAGS: Record<string, string> = { ja: 'ja-JP', hy: 'hy-AM', ru: 'ru-RU', fr: 'fr-FR', es: 'es-ES' }
/** the voice language of a text: by its script, else (Latin letters) the language being learned */
const voiceLang = (t: string, cur?: string) => (/[\u0530-\u058F]/.test(t) ? 'hy-AM' : /[\u0400-\u04FF]/.test(t) ? 'ru-RU'
  : /[\u3040-\u30FF\u4E00-\u9FFF]/.test(t) ? 'ja-JP' : TAGS[cur ?? ''] ?? 'ja-JP')
/** stop whatever is being read out (leaving the study screen) */
export function langHush() { if (!import.meta.client) return; if ('speechSynthesis' in window) speechSynthesis.cancel(); stopClip(); run++; spk.key = ''; spk.st = 'idle' }
export function langSpeak(text: string, cur?: string) {
  if (!import.meta.client || !text) return
  const was = spk.key === text && (spk.st === 'play' || spk.st === 'load')
  langHush()
  if (was) return
  const lang = voiceLang(text, cur), me = run
  if (!CLIPS.includes(lang.slice(0, 2))) { synth(text, lang); return }
  spk.key = text; spk.st = 'load'
  playClip(text, lang.slice(0, 2), () => me === run).catch(() => { if (me === run) synth(text, lang) })
}

/** languages with recorded clips: a good voice that sounds the same on every phone */
export const CLIPS = ['fr', 'es', 'hy']
let run = 0 // counts up with every start / stop, so a clip that arrives late stays silent
let player: HTMLAudioElement | null = null, clipUrl = ''
function stopClip() { if (player) { player.onended = player.onerror = null; player.pause() } if (clipUrl) { URL.revokeObjectURL(clipUrl); clipUrl = '' } }
/** the clip's file name: the text without stress marks and the (m) / (f) tag, hashed */
export async function clipName(text: string) {
  const s = text.normalize('NFC').replace(/\u0301/g, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/’/g, "'").trim()
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('')
}
/** fetched as a whole (not streamed) so the service worker can keep it: a word heard once also plays offline */
async function playClip(text: string, lang: string, current: () => boolean) {
  const r = await fetch(`/lang-audio/${lang}/${await clipName(text)}.mp3`)
  if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('audio')) throw new Error('no clip')
  const blob = await r.blob()
  if (!current()) return
  player ??= new Audio()
  clipUrl = URL.createObjectURL(blob)
  const end = () => { if (current()) { spk.key = ''; spk.st = 'idle' } }
  player.onended = end; player.onerror = end
  player.src = clipUrl
  await player.play()
  if (current()) spk.st = 'play'
}
function synth(text: string, lang: string) {
  spk.key = ''; spk.st = 'idle'
  if (!('speechSynthesis' in window)) return
  const u = new SpeechSynthesisUtterance(text.normalize('NFC').replace(/\u0301/g, ''))
  u.lang = lang
  const vs = speechSynthesis.getVoices(), norm = (x: SpeechSynthesisVoice) => x.lang.replace('_', '-').toLowerCase()
  const v = vs.find(x => norm(x) === lang.toLowerCase()) ?? vs.find(x => { const n = norm(x), b = lang.slice(0, 2).toLowerCase(); return n === b || n.startsWith(b + '-') })
  if (v) u.voice = v
  spk.key = text; spk.st = 'load'
  u.onstart = () => { if (spk.key === text) spk.st = 'play' }
  u.onend = () => { if (spk.key === text) { spk.key = ''; spk.st = 'idle' } }
  u.onerror = () => { if (spk.key === text) { spk.key = ''; spk.st = 'idle' } } // a missing voice is silent, not an error
  speechSynthesis.speak(u)
}
