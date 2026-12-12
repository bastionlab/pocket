// Device-only settings (theme, language, hidden tabs) in localStorage. A module-level reactive singleton so t() functions can read it outside setup.
export interface Prefs { theme: 'dark' | 'light', locale: 'en' | 'de', hidden: string[] }
const KEY = 'pocket:prefs'

const prefs = reactive<Prefs>({ theme: 'dark', locale: 'en', hidden: [] })
let loaded = false

function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || '{}')
    if (o.theme === 'light' || o.theme === 'dark') prefs.theme = o.theme
    if (o.locale === 'de' || o.locale === 'en') prefs.locale = o.locale
    if (Array.isArray(o.hidden)) prefs.hidden = o.hidden.filter((x: unknown) => typeof x === 'string')
  } catch {}
  watch(prefs, () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch {} }, { deep: true })
}
load()

export function usePrefs(): Prefs { return prefs }

/** theme + lang attribute on <html>, and the browser bar colour follows --bg */
export function applyTheme() {
  if (typeof document === 'undefined') return
  const el = document.documentElement
  el.dataset.theme = prefs.theme
  el.lang = prefs.locale
  let m = document.querySelector('meta[name="theme-color"]')
  if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'theme-color'); document.head.appendChild(m) }
  const bg = getComputedStyle(el).getPropertyValue('--bg').trim()
  if (bg) m.setAttribute('content', bg)
}
