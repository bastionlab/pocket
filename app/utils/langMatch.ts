// Is an answer right? Typed or spoken, in the language being learned or in English. Pure functions (tested in scripts/test-lang.mjs).
import { frFold, scriptNorm } from './langScript'

const PUNCT = /[\s.,!?;:·。、！？「」『』՝՞՜՛։"“”«»()（）¿¡…\-–—]/g
/** one-letter slips, for "right, small typo" */
export function editDistance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next }
  return row[b.length]!
}

const ROMA: Record<string, string> = {}
'あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ゔvu ぁa ぃi ぅu ぇe ぉo'
  .split(' ').forEach((x) => { ROMA[x[0]!] = x.slice(1) })
const hira = (s: string) => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
export function kanaRomaji(s: string) {
  let o = '', dbl = false
  for (const c of hira(s)) {
    if (c === 'っ') { dbl = true; continue }
    if (c === 'ー') { o += o.at(-1) ?? ''; continue }
    let r = ROMA[c] ?? c
    if ('ゃゅょ'.includes(c)) { const v = { ゃ: 'a', ゅ: 'u', ょ: 'o' }[c]!; o = /(sh|ch|j)i$/.test(o) ? o.slice(0, -1) + v : o.replace(/i$/, 'y') + v; continue }
    if ('ぁぃぅぇぉ'.includes(c) && /[aeiou]$/.test(o)) { o = o.slice(0, -1) + r; continue }
    if (dbl) { r = (r.startsWith('ch') ? 't' : r[0]) + r; dbl = false }
    o += r
  }
  return o
}
/** romaji as people type it: Kunrei spellings and long vowels fold together */
const romaFold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g, '').replace(PUNCT, '').replace(/wo/g, 'o').replace(/si/g, 'shi').replace(/ti/g, 'chi').replace(/tu/g, 'tsu').replace(/hu/g, 'fu').replace(/zi/g, 'ji')
  .replace(/([st]?)(sy|ty|zy|jy)(?=[auo])/g, (_m, p, x) => p + ({ sy: 'sh', ty: 'ch', zy: 'j', jy: 'j' } as Record<string, string>)[x]).replace(/m(?=[bpm])/g, 'n').replace(/ou|oo/g, 'o').replace(/uu/g, 'u')
const fold = (lang: string, s: string) => hira((lang === 'fr' ? frFold(s) : scriptNorm(lang, s)).replace(PUNCT, ''))

/** an optional part in brackets: "おやすみ（なさい）" is right with and without it; other brackets (m/f) just go */
export const variants = (s: string) => (/[（(][ぁ-ん]+[）)]/.test(s) ? [s.replace(/[（(）)]/g, ''), s.replace(/[（(].*?[）)]/g, '')] : [s.replace(/\s*\((?:m|f|m\/f)\)\s*$/, '')])
export function foreignOk(lang: string, said: string, answers: string[]) {
  const all = answers.flatMap(variants), g = fold(lang, said)
  if (!g) return false
  if (all.some(a => fold(lang, a) === g)) return true
  return lang === 'ja' && /^[a-z\s'’āīūēōâîûêô.-]+$/i.test(said) && all.some(a => !/[一-鿿]/.test(a) && romaFold(kanaRomaji(a)) === romaFold(said))
}

/** German answers: umlauts also typed as ae / oe / ue, articles, "zu" and "sich" don't count */
const deFold = (s: string) => s.toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/([aou])e/g, '$1').replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ')
  .replace(/^\s*(?:(?:der|die|das|ein|eine|einen|zu|sich)\s+)+(?=\S)/, '').replace(/\s+/g, ' ').trim()
const enFold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9' ]/g, ' ').replace(/^\s*(?:to|the|a|an)\s+/, '').replace(/\s+/g, ' ').trim()
/** every meaning on its own: "close; near" → close, near */
export const enSenses = (en: string[], de = false) => [...new Set(en.flatMap(s => [s, ...s.replace(/\(.*?\)/g, '').split(/[;,/]/)]).map(de ? deFold : enFold).filter(Boolean))]
/** is the typed meaning right? `de` = the course is shown in German */
export function englishOk(said: string, en: string[], de = false): 'ok' | 'typo' | '' {
  const g = (de ? deFold : enFold)(said), all = enSenses(en, de)
  if (!g) return ''
  if (all.includes(g)) return 'ok'
  return all.some(a => a.length >= 5 && editDistance(a, g) === 1) ? 'typo' : ''
}

/** what the recogniser heard (its best guesses): the word itself, alone or inside a short phrase; long words forgive one letter */
export function spokenOk(lang: string, heard: string[], answers: string[]) {
  const all = answers.flatMap(variants).map(a => fold(lang, a)).filter(Boolean)
  return heard.some((h) => {
    const g = fold(lang, h)
    const words = h.split(/\s+/).map(w => fold(lang, w))
    return all.some(a => g === a || words.includes(a) || (a.length >= 6 && editDistance(a, g) <= 1))
  })
}
