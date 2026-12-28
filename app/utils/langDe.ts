// The course in German: one row of a data file with its German texts laid over it. Pure (tested in scripts/test-lang.mjs).

/** "Kanji: 一, 二, and 三" → "Kanji: 一, 二 und 三"; every other category by the list */
export const germanCat = (cat: string, cats: Record<string, string>) => (cat.startsWith('Kanji: ') ? cat.replace(/,? and /, ' und ') : cats[cat] ?? cat)

/** vocabulary and letters { en, ex, tr }, kanji { m, w }, grammar { title, summary, explain, examples, exercises }; a missing text stays English */
export function germanRow(x: any, d: any, cats: Record<string, string>): any {
  const out = { ...x }
  if (x.cat) out.cat = germanCat(x.cat, cats)
  if (!d) return out
  if (x.explain !== undefined) {
    return { ...out, title: d.title, summary: d.summary, explain: d.explain,
      examples: (x.examples ?? []).map((e: any, i: number) => ({ ...e, en: d.examples[i] ?? e.en })),
      exercises: (x.exercises ?? []).map((e: any, i: number) => ({ ...e, ...d.exercises[i] })) }
  }
  if (x.k !== undefined) return { ...out, m: d.m ?? x.m, w: x.w.map((w: string[], i: number) => [w[0], w[1], d.w[i] ?? w[2]]) }
  if (d.en) out.en = d.en
  if (d.tr) out.tr = d.tr
  if (d.ex && x.ex) out.ex = [x.ex[0], x.ex[1], d.ex]
  return out
}
