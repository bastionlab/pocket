import en from '~/utils/puzzles/en.json'
import de from '~/utils/puzzles/de.json'
import { usePrefs } from '~/composables/usePrefs'

// Minimal stand-in for vue-i18n (English + German, German first and English per missing key; reads the reactive locale pref): dotted keys, {name} params, "one | other" plurals on n.
const look = (dict: any, key: string): string | undefined => {
  let v: any = dict
  for (const p of key.split('.')) { v = v?.[p]; if (v === undefined) return undefined }
  return typeof v === 'string' ? v : undefined
}
const find = (key: string): string | undefined =>
  (usePrefs().locale === 'de' ? look(de, key) : undefined) ?? look(en, key)
export function usePuzzleI18n() {
  const te = (key: string) => find(key) !== undefined
  const t = (key: string, p: Record<string, any> | number = {}) => {
    let s = find(key)
    if (s === undefined) return key
    const params: Record<string, any> = typeof p === 'number' ? { n: p } : p
    if (s.includes(' | ')) { const [one, other] = s.split(' | '); s = Number(params.n ?? params.count) === 1 ? one! : (other ?? one!) }
    return s.replace(/\{(\w+)\}/g, (_m, k) => (params[k] ?? `{${k}}`))
  }
  return { t, te }
}
