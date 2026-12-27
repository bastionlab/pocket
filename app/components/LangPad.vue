<script setup lang="ts">
/**
 * One writing pad for one form of a letter (the capital or the small one), ruled like a school notebook: capital line, x-height,
 * baseline and descender line, measured from the font so every letter of the alphabet sits on the same four lines. The target is
 * painted at that size and place, so writing at the right height is part of the score; left / right of centre is forgiven.
 */
const props = defineProps<{ text: string, lang: string, label: string, fit: string[], ghost?: boolean, locked?: boolean }>()
const emit = defineEmits<{ inked: [boolean] }>()

const cv = ref<HTMLCanvasElement>(), gcv = ref<HTMLCanvasElement>()
const font = computed(() => SCRIPT_FONT[props.lang] ?? 'sans-serif')
let ctx: CanvasRenderingContext2D | null = null
let last: [number, number] | null = null
let W = 0, H = 0
let geo = { em: 100, base: 0, cap: 0, x: 0, desc: 0 }
let revealed = false
const inked = ref(false)
const verdict = ref<'' | 'ok' | 'bad'>('')
watch(inked, v => emit('inked', v))

/** the four lines and the letter size: the tallest and the deepest letter of the alphabet fit, and so does this card's widest form */
function measure(c: CanvasRenderingContext2D) {
  const r = SCRIPT_RULE[props.lang]!
  c.font = `100px ${font.value}`
  const m = (s: string) => c.measureText(s)
  const asc = Math.max(...[...r.all].map(s => m(s).actualBoundingBoxAscent)), desc = Math.max(...[...r.all].map(s => m(s).actualBoundingBoxDescent))
  const wide = Math.max(...props.fit.map(s => m(s).width))
  const k = Math.min((H * 0.84) / (asc + desc), (W * 0.84) / wide)
  const base = (H - (asc + desc) * k) / 2 + asc * k
  geo = { em: 100 * k, base, cap: base - m(r.cap).actualBoundingBoxAscent * k, x: base - m(r.x).actualBoundingBoxAscent * k, desc: base + m(r.desc).actualBoundingBoxDescent * k }
}
function setup() {
  const el = cv.value!, g = gcv.value!, r = el.getBoundingClientRect(), dpr = window.devicePixelRatio || 1
  W = Math.round(r.width); H = Math.round(r.height)
  for (const c of [el, g]) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr) }
  ctx = el.getContext('2d')!
  ctx.scale(dpr, dpr)
  ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.strokeStyle = getComputedStyle(el).color
  const gc = g.getContext('2d')!
  gc.scale(dpr, dpr)
  measure(gc)
  drawGuide()
}
const at = (e: PointerEvent): [number, number] => { const r = cv.value!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
function down(e: PointerEvent) {
  if (props.locked) return
  cv.value!.setPointerCapture(e.pointerId)
  last = at(e); inked.value = true
  ctx!.beginPath(); ctx!.arc(last[0], last[1], 3, 0, 7); ctx!.fillStyle = ctx!.strokeStyle; ctx!.fill()
}
function move(e: PointerEvent) {
  if (!last) return
  for (const c of (e.getCoalescedEvents?.() ?? [e])) {
    const p = at(c)
    ctx!.beginPath(); ctx!.moveTo(last[0], last[1]); ctx!.lineTo(p[0], p[1]); ctx!.stroke()
    last = p
  }
}
const up = () => { last = null }
function clear() { ctx!.clearRect(0, 0, W, H); inked.value = false }

/** the target on the lines, thickened a little so a finger can follow it */
function paintGlyph(c: CanvasRenderingContext2D, fill: string) {
  c.font = `${geo.em}px ${font.value}`
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'
  c.fillStyle = fill; c.strokeStyle = fill; c.lineWidth = Math.max(3, geo.em * 0.04); c.lineJoin = 'round'
  c.strokeText(props.text, W / 2, geo.base); c.fillText(props.text, W / 2, geo.base)
}
function drawGuide() {
  const g = gcv.value!.getContext('2d')!, css = getComputedStyle(gcv.value!), v = (n: string) => css.getPropertyValue(n).trim()
  g.save(); g.clearRect(0, 0, W, H)
  const accent = v('--accent') || css.color
  g.globalAlpha = 0.07; g.fillStyle = accent; g.fillRect(0, geo.x, W, geo.base - geo.x) // the band small letters live in
  const line = (y: number, alpha: number, width: number, dash: number[]) => {
    g.globalAlpha = alpha; g.strokeStyle = accent; g.lineWidth = width; g.setLineDash(dash)
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke()
  }
  line(geo.cap, 0.55, 1, []); line(geo.x, 0.6, 1, [5, 5]); line(geo.base, 0.95, 2, []); line(geo.desc, 0.45, 1, [2, 4])
  g.setLineDash([])
  if (props.ghost && !revealed) { g.globalAlpha = 0.2; paintGlyph(g, css.color) }
  g.restore()
}
watch(() => props.ghost, drawGuide)

/** the target in the accent colour over the ink (after Check / giving up) */
function reveal() {
  if (revealed || !ctx) return
  revealed = true
  drawGuide()
  ctx.save(); ctx.globalAlpha = 0.5; paintGlyph(ctx, getComputedStyle(cv.value!).getPropertyValue('--accent').trim() || 'currentColor'); ctx.restore()
}

/** is the ink this letter, and not another one? (utils/langTrace.ts: a small grid with the em and the baseline at fixed places) */
function check() {
  const c = document.createElement('canvas'); c.width = GW; c.height = GH
  const x = c.getContext('2d', { willReadFrequently: true })!
  const bits = () => { const d = x.getImageData(0, 0, GW, GH).data, o = new Uint8Array(GW * GH); for (let n = 0; n < o.length; n++) o[n] = d[n * 4 + 3]! > 90 ? 1 : 0; x.clearRect(0, 0, GW, GH); return o }
  // a capital of two letters (ԵՒ) is wider than the grid: everything shrinks together
  x.font = `${EM}px ${font.value}`
  const k = Math.min(1, (GW - 16) / x.measureText(props.text).width), z = (EM / geo.em) * k
  const put = (s: string) => { x.font = `${EM * k}px ${font.value}`; x.textAlign = 'center'; x.fillText(s, GW / 2, BASE); return bits() }
  const own = props.fit // the letter's other form is no rival: it has the same shape in many letters
  const glyphs = new Map([props.text, ...[...SCRIPT_RULE[props.lang]!.all].filter(s => !own.includes(s))].map(s => [s, put(s)]))
  x.imageSmoothingQuality = 'high'
  x.drawImage(cv.value!, GW / 2 - (W / 2) * z, BASE - geo.base * z, W * z, H * z)
  const r = traceCheck(bits(), props.text, glyphs)
  verdict.value = r.pass ? 'ok' : 'bad'
  return r
}
onMounted(setup)
defineExpose({ check, reveal, clear, inked })
</script>

<template>
  <div class="lp" :class="verdict">
    <div class="cap"><span>{{ label }}</span>
      <Icon v-if="verdict" :name="verdict === 'ok' ? 'check' : 'x'" :size="16" />
      <button v-else type="button" class="clr" :disabled="!inked || locked" @click="clear">{{ langT('lang.hy.clear') }}</button>
    </div>
    <div class="wrap2">
      <canvas ref="gcv" class="pad guide" />
      <canvas ref="cv" class="pad ink" @pointerdown.prevent="down" @pointermove="move" @pointerup="up" @pointercancel="up" />
    </div>
  </div>
</template>

<style scoped>
.lp { min-width: 0; }
.cap { display: flex; align-items: center; justify-content: space-between; min-height: 36px; padding: 0 4px; font-size: 13px; font-weight: 650; color: var(--muted); }
.clr { border: 0; background: none; color: var(--accent); font: inherit; font-size: 12.5px; padding: 6px 4px; min-height: 36px; cursor: pointer; }
.clr:disabled { color: var(--faint); opacity: .5; }
.wrap2 { position: relative; }
.pad { display: block; width: 100%; height: clamp(170px, 32vh, 250px); color: var(--text); background: var(--panel); border: 2px solid var(--line-2); border-radius: 16px; touch-action: none; user-select: none; -webkit-user-select: none; cursor: crosshair; }
.pad.guide { position: absolute; inset: 0; pointer-events: none; }
.pad.ink { position: relative; background: transparent; }
.ok .cap { color: var(--ok); } .bad .cap { color: var(--bad); }
.ok .pad { border-color: var(--ok); } .bad .pad { border-color: var(--bad); }
</style>
