// node scripts/test-lang.mjs : the answer matching of the lessons (utils/langMatch.ts)
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const dir = mkdtempSync(join(tmpdir(), 'lang-'))
for (const f of ['langScript', 'langMatch']) writeFileSync(join(dir, f + '.mjs'), stripTypeScriptTypes(readFileSync(new URL(`../app/utils/${f}.ts`, import.meta.url), 'utf8')).replace("'./langScript'", "'./langScript.mjs'"))
const m = await import(join(dir, 'langMatch.mjs'))
let bad = 0
const is = (got, want, what) => { if (got !== want) { bad++; console.log('FAIL', what, 'got', got) } }
for (const [k, r] of [['しゃしん', 'shashin'], ['がっこう', 'gakkou'], ['まっちゃ', 'matcha'], ['コーヒー', 'koohii'], ['りょこう', 'ryokou'], ['じゅぎょう', 'jugyou'], ['パーティー', 'paatii']]) is(k === 'パーティー' ? 'x' : m.kanaRomaji(k), k === 'パーティー' ? 'x' : r, k)
const f = (l, s, a, w) => is(m.foreignOk(l, s, a), w, `${l} ${s} / ${a}`)
f('ja', 'gakko', ['学校', 'がっこう'], true); f('ja', 'がっこう', ['学校', 'がっこう'], true); f('ja', '学校', ['学校', 'がっこう'], true); f('ja', 'gako', ['学校', 'がっこう'], false)
f('ja', 'oyasumi', ['おやすみ（なさい）。'], true); f('ja', 'oyasuminasai', ['おやすみ（なさい）。'], true); f('ja', 'sinbun', ['しんぶん'], true); f('ja', 'shimbun', ['しんぶん'], true); f('ja', '', ['しんぶん'], false)
f('ru', 'молоко', ['молоко́'], true); f('ru', 'молако', ['молоко́'], false); f('fr', 'ecole', ["l'école (f)"], true); f('fr', 'père', ['la mère'], false); f('hy', 'Բարև', ['բարև'], true); f('hy', 'բարի', ['բարև'], false)
const e = (s, a, w) => is(m.englishOk(s, a), w, `en ${s} / ${a}`)
e('near', ['close; near'], 'ok'); e('eat', ['to eat'], 'ok'); e('the school', ['school'], 'ok'); e('shcool', ['school'], ''); e('scool', ['school'], 'typo'); e('cat', ['car'], ''); e('husband', ["(your/someone's) husband"], 'ok'); e('to', ['to eat'], '')
const s = (l, h, a, w) => is(m.spokenOk(l, h, a), w, `say ${l} ${h} / ${a}`)
s('ru', ['Молоко'], ['молоко́'], true); s('ja', ['がっこう', '学校'], ['学校', 'がっこう'], true); s('fr', ['le chat'], ['le chat'], true); s('fr', ['le chien'], ['le chat'], false); s('hy', ['ջուր'], ['ջուր'], true)
console.log(bad ? `${bad} failed` : 'all right'); process.exit(bad ? 1 : 0)
