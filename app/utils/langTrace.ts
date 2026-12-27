/**
 * Is this handwritten ink that letter? Pure (masks in, numbers out), so it can be tested without a page.
 * Everything happens on one small grid where an em is EM px and the baseline sits on row BASE. The ink is first moved and gently
 * stretched onto the glyph (hands differ), but only within limits: a small letter written at capital height does not fit any more.
 * Then: `cov` = share of the letter that was drawn, `prec` = share of the ink that lies on the letter, `score` = the weaker mix.
 * The letter must reach PASS and no other letter of the alphabet may fit the ink better (that is what tells ե from է).
 */
export const EM = 64, GW = 128, GH = 112, BASE = 78
const NEAR = 4, PASS = 0.86, RIVAL = 0.012

type Box = { x0: number, x1: number, y0: number, y1: number }
function box(m: Uint8Array): Box | null {
  let x0 = GW, x1 = -1, y0 = GH, y1 = -1
  for (let i = 0; i < m.length; i++) if (m[i]) { const x = i % GW, y = (i / GW) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  return x1 < 0 ? null : { x0, x1, y0, y1 }
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** grow a mask by r px, round */
function grow(m: Uint8Array, r: number) {
  const o = new Uint8Array(m.length), off: [number, number][] = []
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1) off.push([x, y])
  for (let i = 0; i < m.length; i++) {
    if (!m[i]) continue
    const x = i % GW, y = (i / GW) | 0
    for (const [dx, dy] of off) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < GW && b < GH) o[b * GW + a] = 1 }
  }
  return o
}
/** the ink moved and stretched onto the glyph's box, within the limits */
function fit(ink: Uint8Array, ib: Box, gb: Box) {
  const o = new Uint8Array(ink.length), iw = ib.x1 - ib.x0 + 1, ih = ib.y1 - ib.y0 + 1, gw = gb.x1 - gb.x0 + 1, gh = gb.y1 - gb.y0 + 1
  const sx = clamp(gw / iw, 0.72, 1.4), sy = clamp(gh / ih, 0.82, 1.22)
  const icx = (ib.x0 + ib.x1) / 2, icy = (ib.y0 + ib.y1) / 2, gcx = (gb.x0 + gb.x1) / 2, gcy = (gb.y0 + gb.y1) / 2
  const cy = icy + clamp(gcy - icy, -7, 7) // the lines are there to be used: at most a ninth of an em up or down
  for (let i = 0; i < ink.length; i++) {
    if (!ink[i]) continue
    const x = Math.round(gcx + ((i % GW) - icx) * sx), y = Math.round(cy + (((i / GW) | 0) - icy) * sy)
    for (let a = x; a <= x + (sx > 1 ? 1 : 0); a++) for (let b = y; b <= y + (sy > 1 ? 1 : 0); b++) if (a >= 0 && b >= 0 && a < GW && b < GH) o[b * GW + a] = 1
  }
  return o
}
export interface TraceFit { cov: number, prec: number, score: number }
export function traceFit(ink: Uint8Array, glyph: Uint8Array): TraceFit {
  const ib = box(ink), gb = box(glyph)
  if (!ib || !gb) return { cov: 0, prec: 0, score: 0 }
  const f = fit(ink, ib, gb), fg = grow(f, NEAR), gg = grow(glyph, 2)
  let g = 0, gc = 0, k = 0, kc = 0
  for (let i = 0; i < glyph.length; i++) { if (glyph[i]) { g++; if (fg[i]) gc++ } if (f[i]) { k++; if (gg[i]) kc++ } }
  const cov = gc / g, prec = kc / k, fat = k / g // a scribble that floods the letter is not the letter
  return { cov, prec, score: ((2 * cov * prec) / (cov + prec || 1)) * (fat > 1.5 ? 1.5 / fat : 1) }
}
/** `glyphs`: every form that may be meant (letter → mask), the target included. `like` = the other letter it looks more like */
export function traceCheck(ink: Uint8Array, target: string, glyphs: Map<string, Uint8Array>): TraceFit & { pass: boolean, like: string } {
  const own = traceFit(ink, glyphs.get(target)!)
  let like = '', best = 0
  for (const [c, m] of glyphs) { if (c === target) continue; const s = traceFit(ink, m).score; if (s > best) { best = s; like = c } }
  const beaten = best > own.score + RIVAL
  return { ...own, pass: own.score >= PASS && !beaten, like: beaten && best >= PASS - 0.06 ? like : '' }
}
