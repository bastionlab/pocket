// Helpers for the alphabet languages with a letter trace pad and typed words (Armenian hy, Russian ru; first ported from the Armenian
// add-on, 2026-11-22): the on-screen keyboards, answer matching (the letter pad's scoring is in langTrace.ts). Pure functions,
// auto-imported with the rest of utils/.

import type { HyItem } from './lang'

/** the languages whose letter / word cards use the trace pad and the typing keyboard */
export const SCRIPT_LANGS = ['hy', 'ru']
/** the pack courses whose cards are typed words (SCRIPT_LANGS plus French and Spanish, which have no trace pad and no on-screen keyboard) */
export const TYPED_LANGS = [...SCRIPT_LANGS, 'fr', 'es']
export const isScript = (lang?: string) => TYPED_LANGS.includes(lang ?? '')
/** French: case, accents and a leading article (le / la / l' / les / un / une / des) don't count, nor the (m) / (f) tag */
export const frFold = (s: string, article = true) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’‘`]/g, "'")
  .replace(/\s*\((?:m|f)\)\s*$/, '').replace(article ? /^(?:l'|(?:le|la|les|un|une|des)\s+)\s*/ : /^$/, '')

/** Spanish: as lenient as French (case, accents and so ñ = n), the article (el / la / los / las / un / una / unos / unas) and ¿¡ / punctuation don't count */
export const esFold = (s: string, article = true) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[¿?¡!.,;:…"“”«»]/g, ' ').replace(/\s+/g, ' ').trim()
  .replace(/\s*\((?:m|f)\)$/, '').replace(article ? /^(?:el|la|los|las|un|una|unos|unas)\s+/ : /^$/, '')

/** the on-screen keyboards, one array per row. hy: the lowercase alphabet in order plus the ligature և; ru: the standard ЙЦУКЕН layout */
export const SCRIPT_KEYS: Record<string, string[][]> = {
  hy: [[...'աբգդեզէըթժիլխծկհձղճմյնշոչպջռսվտրցւփքօֆ', 'և']],
  ru: [[...'йцукенгшщзхъ'], [...'фывапролджэ'], [...'ячсмитьбюё-']],
}
/** the Cyrillic stress mark (U+0301): shown on the display forms, never part of an answer */
export const RU_STRESS = /\u0301/g

/** what the learner has to produce for a card: a letter's lowercase glyph, a word as written */
export const scriptAnswer = (c: Pick<HyItem, 't' | 'f' | 'id'>) => (c.t === 'l' ? c.id.replace(/^w:/, '') : c.f)
/** both written forms of a letter, capital first ("Ա ա" → ["Ա", "ա"]) */
export const scriptForms = (f: string) => [...new Set(f.trim().split(/\s+/))]
/** what the writing pads take their four guide lines from: every letter (the tallest and deepest must fit) and a flat reference
 *  letter per line: capital height, x-height, descender */
export const SCRIPT_RULE: Record<string, { all: string, cap: string, x: string, desc: string }> = {
  hy: { all: 'ԱԲԳԴԵԶԷԸԹԺԻԼԽԾԿՀՁՂՃՄՅՆՇՈՉՊՋՌՍՎՏՐՑՒՓՔՕՖաբգդեզէըթժիլխծկհձղճմյնշոչպջռսվտրցւփքօֆև', cap: 'Ս', x: 'ս', desc: 'ր' },
  ru: { all: 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдеёжзийклмнопрстуфхцчшщъыьэюя', cap: 'Н', x: 'н', desc: 'р' },
}
/** case, spacing and composition don't count; Russian also ignores stress marks and reads ё as е */
export const scriptNorm = (lang: string | undefined, s: string) => {
  let o = s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
  if (lang === 'ru') o = o.replace(RU_STRESS, '').replace(/ё/g, 'е')
  if (lang === 'fr') o = frFold(o).replace(/\s+/g, ' ').trim()
  if (lang === 'es') o = esFold(o)
  return o
}
/** the font stack the trace pad paints the target glyph with (it has to cover the script) */
export const SCRIPT_FONT: Record<string, string> = {
  hy: "'Noto Sans Armenian', 'DejaVu Sans', sans-serif",
  ru: "system-ui, 'Noto Sans', 'Roboto', 'Segoe UI', 'DejaVu Sans', sans-serif",
}
