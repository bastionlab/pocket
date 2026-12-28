// The lessons of the Languages page: a short run of mixed exercises built from the words (or letters) and sentences of the course.
// They run beside the card decks and never touch their schedule; what they remember is kv `lang:met:<lang>` = { <id>: [seen, right, last] }.
import { defineLocal, LocalError } from './registry'
import { kv } from './store'
import { splitHint } from '../utils/lang'
import { getLangLesson, lessonOf, loadItems, nextSeq, streakInfo, studyDay, type LessonDone } from './languages'

/** `say` = what to read out, `bare` = the translation (`hint`) stays hidden until asked for or answered, `ids` = the words it trains */
export type LessonEx = { ids: string[], say?: string } & (
  | { type: 'choice', ask: 'means' | 'which' | 'hear' | 'sound' | 'letter' | 'fill', q: string, foreign: boolean, hint?: string, bare?: boolean, why?: string, opts: string[], a: number, optsForeign: boolean }
  | { type: 'typeEn', q: string, en: string[] }
  | { type: 'typeL', q: string, word: string, alt: string[], tr: string }
  | { type: 'say', q: string, word: string, alt: string[], tr: string }
  | { type: 'pairs', pairs: [string, string][] })

type Word = { id: string, f: string, alt: string[], tr: string, en: string[], cat: string, l: number, ex: [string, string, string] | null, letter: boolean }
const rnd = (n: number) => Math.floor(Math.random() * n)
const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j]!, a[i]!] } return a }
const plain = (s: string) => s.normalize('NFC').replace(/\u0301/g, '')
const senses = (w: Word) => w.en.flatMap(s => s.toLowerCase().replace(/\(.*?\)/g, '').split(/[,;/]/)).map(s => s.trim()).filter(Boolean)

async function words(lang: string, kind: string, lesson: number): Promise<Word[]> {
  if (kind === 'alpha') {
    if (lang === 'ja') return (await loadItems('ja-kana')).map((x: any) => ({ id: x.k, f: x.k, alt: [], tr: x.m[0], en: [x.m[0]], cat: String(x.n), l: x.n, ex: x.w?.[0] ? [x.w[0][0], x.w[0][1], x.w[0][2]] : null, letter: true }))
    return (await loadItems(`${lang}-alpha`)).map((x: any) => ({ id: x.id, f: x.f, alt: [], tr: x.tr, en: [x.tr], cat: 'alphabet', l: 0, ex: x.ex, letter: true }))
  }
  const v = await loadItems(`${lang}-vocab`)
  const all: Word[] = lang === 'ja'
    ? v.filter((x: any) => !/[～〜~／]/.test(x.ja + x.r)).map((x: any) => ({ id: x.id, f: x.ja, alt: [x.r], tr: x.r, en: [x.en], cat: x.cat, l: x.l, ex: null, letter: false }))
    : v.map((x: any) => ({ id: x.id, f: x.f, alt: [], tr: x.tr, en: x.en, cat: x.cat, l: x.l, ex: x.ex, letter: false }))
  return all.filter(w => lessonOf(w.l) <= lesson)
}

type Met = Record<string, [number, number, number]>
/** the words of this lesson: up to three new ones in course order (the current lesson first), the rest the ones known worst or met longest ago */
function pick(all: Word[], met: Met, n: number, lesson: number) {
  const fresh = all.filter(w => !met[w.id]).sort((a, b) => Number(lessonOf(b.l) === lesson) - Number(lessonOf(a.l) === lesson)) // stable: course order inside
  const t = Date.now() / 1000
  const need = (w: Word) => { const [seen, right, last] = met[w.id]!; return (1 - right / Math.max(1, seen)) * 3 + Math.min(3, (t - last) / 86400 / Math.max(1, right)) + Math.random() * 0.5 }
  const old = all.filter(w => met[w.id]).sort((a, b) => need(b) - need(a))
  const nNew = Math.min(fresh.length, Math.max(3, n - old.length))
  return shuffle([...fresh.slice(0, nNew), ...old.slice(0, n - nNew)].slice(0, n))
}

/** three wrong answers: like the word (category, lesson; `far`: unlike it, so a sentence without its translation still has one answer), never with a meaning in common, all different */
function wrong(w: Word, all: Word[], show: (x: Word) => string, far = false) {
  const mine = new Set(senses(w)), used = new Set([show(w).toLowerCase()]), out: string[] = []
  const near = (x: Word) => (x.cat === w.cat ? 2 : 0) + (lessonOf(x.l) === lessonOf(w.l) ? 1 : 0)
  for (const x of shuffle(all.filter(x => x.id !== w.id && !senses(x).some(s => mine.has(s)))).sort((a, b) => (far ? near(a) - near(b) : near(b) - near(a)))) {
    const s = show(x)
    if (!s || used.has(s.toLowerCase())) continue
    used.add(s.toLowerCase()); out.push(s)
    if (out.length === 3) break
  }
  return out
}
const enOf = (w: Word) => w.en.slice(0, 2).join(', ')
/** what the voice reads: letters by their small form, Japanese by its kana */
const sayOf = (w: Word) => (w.letter ? w.f.split(' ').at(-1)! : w.alt[0] ?? w.f)

function choice(ask: 'means' | 'which' | 'hear' | 'sound' | 'letter', w: Word, all: Word[]): LessonEx | null {
  const back = ask === 'which' || ask === 'letter' // English / sound → the foreign form
  const show = (x: Word) => (back ? x.f : x.letter ? x.tr : enOf(x))
  const no = wrong(w, all, show)
  if (no.length < 3) return null
  const opts = shuffle([show(w), ...no])
  return { type: 'choice', ask, ids: [w.id], q: back ? (w.letter ? w.tr : enOf(w)) : w.f, foreign: !back, opts, a: opts.indexOf(show(w)), optsForeign: back, say: sayOf(w) }
}
const BLANK = '＿＿'
/** the word cut out of its example sentence, when it stands there as it is */
function fillWord(w: Word, all: Word[], lang: string, bare: boolean): LessonEx | null {
  if (!w.ex || lang === 'ja') return null
  const noArt = (x: Word) => (lang === 'fr' ? x.f.replace(/\s*\(.*?\)$/, '').replace(/^(?:l'|(?:le|la|les|un|une|des)\s+)/i, '')
    : lang === 'es' ? x.f.replace(/\s*\(.*?\)$/, '').replace(/^(?:el|la|los|las|un|una|unos|unas)\s+/i, '') : x.f)
  const word = plain(noArt(w)), sent = plain(w.ex[0])
  if (word.length < 2) return null
  const m = new RegExp(`(?<![\\p{L}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'iu').exec(sent)
  if (!m || sent.length < word.length + 4) return null // the sentence is more than the word
  const no = wrong(w, all, x => plain(noArt(x)), bare)
  if (no.length < 3) return null
  const cap = (s: string) => (m.index === 0 ? s[0]!.toUpperCase() + s.slice(1) : s) // at the start of the sentence every option gets a capital
  const opts = shuffle([cap(word), ...no.map(cap)])
  return { type: 'choice', ask: 'fill', ids: [w.id], q: sent.slice(0, m.index) + BLANK + sent.slice(m.index + m[0].length), foreign: true, hint: w.ex[2], bare, opts, a: opts.indexOf(cap(word)), optsForeign: true, say: w.ex[0] }
}
/** gap sentences of the grammar course, up to the current lesson (all of Japanese, and more variety elsewhere) */
async function grammarFills(lang: string, lesson: number, n: number): Promise<LessonEx[]> {
  const out: LessonEx[] = []
  for (const p of await loadItems(`${lang}-grammar`)) {
    if (lessonOf(p.lesson) > lesson) continue
    for (const e of p.exercises ?? []) if (e.type === 'choice' && e.q.includes(BLANK) && e.options?.length === 4 && typeof e.a === 'number')
    {
      const { q, hint, free } = splitHint(e)
      // sentences from lessons already passed come without their translation (one tap away)
      out.push({ type: 'choice', ask: 'fill', ids: [], q, foreign: true, hint, bare: free && lessonOf(p.lesson) < lesson, why: e.why, opts: e.options, a: e.a, optsForeign: true, say: /[a-z]{3}.*:/i.test(q) && lang !== 'fr' && lang !== 'es' ? undefined : q.replace(BLANK, e.options[e.a]) })
    }
  }
  return shuffle(out).slice(0, n)
}

export async function makeLesson(lang: string, kind: string, speech = true): Promise<LessonEx[]> {
  const lesson = await getLangLesson(lang), all = await words(lang, kind, lesson)
  if (all.length < 6) throw new LocalError(409, 'Not enough words for a lesson yet')
  const met = (await kv.get<Met>(`lang:met:${lang}`)) ?? {}
  const ws = pick(all, met, 5, lesson), out: LessonEx[] = []
  const add = (x: LessonEx | null) => { if (x) out.push(x) }
  const typing = (w: Word): LessonEx => ({ type: 'typeL', ids: [w.id], q: enOf(w), word: w.f, alt: w.alt, tr: w.tr, say: sayOf(w) })
  const saying = (w: Word): LessonEx => ({ type: 'say', ids: [w.id], q: enOf(w), word: w.f, alt: w.alt, tr: w.tr, say: sayOf(w) })
  if (kind === 'alpha') {
    for (const w of ws) add(choice('sound', w, all))
    add({ type: 'pairs', ids: ws.map(w => w.id), pairs: uniquePairs(ws.map(w => [w.f, w.tr])) })
    for (const w of ws) add(choice('letter', w, all))
    // the example words of the letters: read them aloud
    const exs = shuffle(ws.filter(w => w.ex && w.ex[2])).slice(0, 2)
    for (const w of exs) add({ type: 'say', ids: [w.id], q: w.ex![2], word: w.ex![0], alt: lang === 'ja' ? [w.ex![1]] : [], tr: w.ex![1], say: lang === 'ja' ? w.ex![1] : w.ex![0] })
    for (const w of shuffle([...ws]).slice(0, 2)) if (speech) add(choice('hear', w, all))
    return out
  }
  // first recognise, then match, then produce
  ws.forEach((w, i) => add(choice(speech && i % 3 === 2 ? 'hear' : 'means', w, all)))
  add({ type: 'pairs', ids: ws.map(w => w.id), pairs: uniquePairs(ws.map(w => [w.f, enOf(w)])) })
  const rest: LessonEx[] = []
  const fills = ws.map(w => fillWord(w, all, lang, (met[w.id]?.[1] ?? 0) >= 2)).filter((x): x is LessonEx => !!x).slice(0, 2)
  rest.push(...fills, ...await grammarFills(lang, lesson, 3 - fills.length))
  const [a, b, c, d, e] = shuffle([...ws])
  rest.push(typing(a!), typing(b!), { type: 'typeEn', ids: [c!.id], q: c!.f, en: c!.en, say: sayOf(c!) }, saying(d!), saying(e!))
  const w = choice('which', c!, all); if (w) rest.push(w)
  out.push(...shuffle(rest))
  return out
}
/** two words with the same meaning would make a pair ambiguous: the first one stays */
function uniquePairs(p: [string, string][]) { const l = new Set<string>(), r = new Set<string>(); return p.filter(([a, b]) => { if (l.has(a) || r.has(b)) return false; l.add(a); r.add(b); return true }) }

defineLocal('GET', '/api/lang/lesson', async ({ query }) => ({ exercises: await makeLesson(String(query.l ?? 'ja').slice(0, 8), query.kind === 'alpha' ? 'alpha' : 'words', query.speech !== '0') }))

/** a finished lesson: keeps the day's streak, and what went right or wrong decides what the next lessons ask */
defineLocal('POST', '/api/lang/lesson', async ({ body }) => {
  const lang = String(body?.lang ?? '').slice(0, 8), res = (Array.isArray(body?.results) ? body.results : []).slice(0, 80) as { ids: string[], ok: boolean }[]
  if (!lang || !res.length) throw new LocalError(400, 'nothing to save')
  const met = (await kv.get<Met>(`lang:met:${lang}`)) ?? {}, t = Math.floor(Date.now() / 1000)
  for (const r of res) for (const id of r.ids ?? []) { const m = met[id] ?? [0, 0, 0]; met[id] = [m[0] + 1, m[1] + (r.ok ? 1 : 0), t] }
  await kv.set(`lang:met:${lang}`, met)
  const right = res.filter(r => r.ok).length
  const done: LessonDone = { ts: t, day: studyDay(), lang, kind: body.kind === 'alpha' ? 'alpha' : 'words', right, total: res.length, xp: right * 10 + (res.length - right) * 5, secs: Math.max(0, Math.min(7200, Number(body.secs) || 0)) }
  await kv.set(`lang:done:${String(await nextSeq()).padStart(10, '0')}`, done)
  const { streak, freeze } = await streakInfo()
  return { xp: done.xp, streak, freeze }
})
