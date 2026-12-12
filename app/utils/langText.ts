import en from './langText.json'
import de from './langTextDe.json'
import { usePrefs } from '~/composables/usePrefs'

/** English/German UI strings of the Languages add-on (the dashboard's $t, minus the translation layer): langT('lang.packN', { n: 2 }) */
export function langT(key: string, p?: Record<string, any>): string {
  const parts = key.replace(/^lang\./, '').split('.')
  const look = (d: any) => { let x: any = d; for (const part of parts) x = x?.[part]; return typeof x === 'string' ? x : undefined }
  const v = (usePrefs().locale === 'de' ? look(de) : undefined) ?? look(en)
  if (typeof v !== 'string') return key
  return p ? v.replace(/\{(\w+)\}/g, (_m, k) => String(p[k] ?? '')) : v
}

/** a date in the chosen language's format (unix seconds, ms, or an ISO string) */
export function langDate(t: number | string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (t == null || t === '') return '–'
  const d = t instanceof Date ? t : new Date(typeof t === 'number' && t < 1e12 ? t * 1000 : t)
  return isNaN(+d) ? String(t) : d.toLocaleString(usePrefs().locale === 'de' ? 'de-DE' : 'en-GB', opts)
}
