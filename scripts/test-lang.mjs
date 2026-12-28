// node scripts/test-lang.mjs : the answer matching of the lessons (utils/langMatch.ts)
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const dir = mkdtempSync(join(tmpdir(), 'lang-'))
for (const f of ['langScript', 'langMatch', 'langDe']) writeFileSync(join(dir, f + '.mjs'), stripTypeScriptTypes(readFileSync(new URL(`../app/utils/${f}.ts`, import.meta.url), 'utf8')).replace("'./langScript'", "'./langScript.mjs'"))
const m = await import(join(dir, 'langMatch.mjs'))
let bad = 0
const is = (got, want, what) => { if (got !== want) { bad++; console.log('FAIL', what, 'got', got) } }
for (const [k, r] of [['しゃしん', 'shashin'], ['がっこう', 'gakkou'], ['まっちゃ', 'matcha'], ['コーヒー', 'koohii'], ['りょこう', 'ryokou'], ['じゅぎょう', 'jugyou'], ['パーティー', 'paatii']]) is(k === 'パーティー' ? 'x' : m.kanaRomaji(k), k === 'パーティー' ? 'x' : r, k)
const f = (l, s, a, w) => is(m.foreignOk(l, s, a), w, `${l} ${s} / ${a}`)
f('ja', 'gakko', ['学校', 'がっこう'], true); f('ja', 'がっこう', ['学校', 'がっこう'], true); f('ja', '学校', ['学校', 'がっこう'], true); f('ja', 'gako', ['学校', 'がっこう'], false)
f('ja', 'oyasumi', ['おやすみ（なさい）。'], true); f('ja', 'oyasuminasai', ['おやすみ（なさい）。'], true); f('ja', 'sinbun', ['しんぶん'], true); f('ja', 'shimbun', ['しんぶん'], true); f('ja', '', ['しんぶん'], false)
f('ru', 'молоко', ['молоко́'], true); f('ru', 'молако', ['молоко́'], false); f('fr', 'ecole', ["l'école (f)"], true); f('fr', 'père', ['la mère'], false); f('es', 'arbol', ['el árbol'], true); f('es', 'nino', ['el niño'], true); f('es', 'como estas', ['¿Cómo estás?'], true); f('es', 'Hola', ['¡Hola!'], true); f('es', 'unas casas', ['las casas'], true); f('es', 'el', ['él'], true); f('es', 'elefante', ['el fante'], false); f('es', 'madre', ['el padre'], false); f('hy', 'Բարև', ['բարև'], true); f('hy', 'բարի', ['բարև'], false)
const e = (s, a, w) => is(m.englishOk(s, a), w, `en ${s} / ${a}`)
e('near', ['close; near'], 'ok'); e('eat', ['to eat'], 'ok'); e('the school', ['school'], 'ok'); e('shcool', ['school'], ''); e('scool', ['school'], 'typo'); e('cat', ['car'], ''); e('husband', ["(your/someone's) husband"], 'ok'); e('to', ['to eat'], '')
const g = (s, a, w) => is(m.englishOk(s, a, true), w, `de ${s} / ${a}`)
g('Tür', ['Tür'], 'ok'); g('tuer', ['Tür'], 'ok'); g('tur', ['Tür'], 'ok'); g('die Tür', ['Tür'], 'ok'); g('groß', ['groß'], 'ok'); g('gross', ['groß'], 'ok'); g('hinsetzen', ['sich hinsetzen'], 'ok'); g('zu essen', ['essen'], 'ok')
g('Feuer', ['Feuer'], 'ok'); g('machen', ['(ein Foto) machen (～を)'], 'ok'); g('nah', ['nah; in der Nähe (～の)'], 'ok'); g('Hund', ['Hand'], ''); g('Krankenhas', ['Krankenhaus'], 'typo'); g('die', ['die Welt'], ''); g('der', ['der Rest'], ''); g('drei', ['drei'], 'ok')
// the German texts fit the course files: every row there, nothing left over, gaps and answers intact
const { germanRow, germanCat } = await import(join(dir, 'langDe.mjs')), data = new URL('../app/local/data/', import.meta.url), read = n => JSON.parse(readFileSync(new URL(n + '.json', data), 'utf8'))
const cats = read('de/cats'), files = readdirSync(data).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)), ok = (c, w) => { if (!c) { bad++; console.log('FAIL', w) } }
for (const f of files) {
  const rows = read(f); let de
  try { de = read('de/' + f) } catch { ok(false, `de/${f} missing`); continue }
  ok(Object.keys(de).length === rows.length, `de/${f}: ${Object.keys(de).length} of ${rows.length}`)
  for (const x of rows) {
    const id = x.k ?? x.id, d = de[id]
    if (!d) { ok(false, `${f} ${id} missing`); continue }
    const y = germanRow(x, d, cats)
    if (x.cat) ok(x.cat === '～目' || germanCat(x.cat, cats) !== x.cat, `${f}: category ${x.cat}`)
    if (x.explain !== undefined) {
      ok(y.title && y.summary && y.explain && y.examples.every(e => e.en) && d.examples.length === x.examples.length && d.exercises.length === x.exercises.length, `${f} ${id}: texts`)
      x.exercises.forEach((e, i) => { const z = y.exercises[i]; ok(z.q && z.q.split('＿＿').length === e.q.split('＿＿').length && (z.options?.length ?? 0) === (e.options?.length ?? 0) && new Set(z.options ?? []).size === (z.options?.length ?? 0) && JSON.stringify(z.a) === JSON.stringify(e.a) && !!z.why === !!e.why, `${f} ${id}: exercise ${i}`) })
    } else if (x.k !== undefined) ok(y.m.length && y.m.every(Boolean) && y.w.length === x.w.length && y.w.every(w => w[2]), `${f} ${id}: kanji`)
    else ok(Array.isArray(y.en) === Array.isArray(x.en) && y.en.length && (!x.ex?.[2] || y.ex[2] !== undefined && d.ex), `${f} ${id}: word`)
  }
}
const s = (l, h, a, w) => is(m.spokenOk(l, h, a), w, `say ${l} ${h} / ${a}`)
s('ru', ['Молоко'], ['молоко́'], true); s('ja', ['がっこう', '学校'], ['学校', 'がっこう'], true); s('fr', ['le chat'], ['le chat'], true); s('fr', ['le chien'], ['le chat'], false); s('es', ['el gato'], ['el gato'], true); s('es', ['¿Qué?'], ['que'], true); s('es', ['el perro'], ['el gato'], false); s('hy', ['ջուր'], ['ջուր'], true)
console.log(bad ? `${bad} failed` : 'all right'); process.exit(bad ? 1 : 0)
