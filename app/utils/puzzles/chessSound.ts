/**
 * Chess game sounds, synthesised with WebAudio (no audio files). Nothing is created or played before the first user gesture
 * (browsers keep audio locked until then); `soundOn` is a per-device setting in localStorage (default on).
 */
const KEY = 'puzzles:chess:sound'
let ctx: AudioContext | null = null
let unlocked = false
let hooked = false

export const soundOn = (): boolean => { try { return localStorage.getItem(KEY) !== '0' } catch { return true } }
export const setSoundOn = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* blocked */ } }

function unlock() {
  if (unlocked) return
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx = new AC()
    void ctx.resume?.()
    unlocked = true
  } catch { /* no audio */ }
}
/** arm the first-gesture unlock (idempotent, client only) */
export function armSound() {
  if (hooked || typeof window === 'undefined') return
  hooked = true
  for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { once: false, passive: true })
}

function tone(f: number, at: number, dur: number, type: OscillatorType, vol: number, f2?: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + at
  o.type = type
  o.frequency.setValueAtTime(f, t0)
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(c.destination)
  o.start(t0); o.stop(t0 + dur + 0.02)
}
/** a short filtered noise tick: the "wood on wood" part of a piece landing */
function knock(at: number, dur: number, freq: number, vol: number) {
  const c = ctx!, n = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t0 = c.currentTime + at
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2; g.gain.value = vol
  s.connect(f).connect(g).connect(c.destination)
  s.start(t0)
}

export type Sfx = 'move' | 'capture' | 'check' | 'correct' | 'wrong' | 'solved'
export function playSfx(k: Sfx) {
  if (!unlocked || !ctx || !soundOn()) return
  if (ctx.state === 'suspended') void ctx.resume()
  switch (k) {
    case 'move': knock(0, 0.06, 900, 0.9); tone(190, 0, 0.07, 'sine', 0.18, 130); break
    case 'capture': knock(0, 0.09, 700, 1.3); tone(150, 0, 0.12, 'triangle', 0.25, 90); knock(0.05, 0.05, 1400, 0.5); break
    case 'check': tone(880, 0, 0.09, 'sine', 0.13); tone(1175, 0.09, 0.14, 'sine', 0.13); break
    case 'correct': tone(660, 0, 0.1, 'sine', 0.14); tone(990, 0.07, 0.16, 'sine', 0.13); break
    case 'wrong': tone(220, 0, 0.16, 'triangle', 0.16, 160); tone(165, 0.13, 0.22, 'triangle', 0.16, 110); break
    case 'solved': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, i === 3 ? 0.4 : 0.16, 'sine', 0.14)); break
  }
}
