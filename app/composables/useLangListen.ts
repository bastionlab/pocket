/**
 * The speaking exercises: the browser's own speech recognition (Chrome and Samsung Internet on Android, Safari). `blocked` = it cannot be used
 * here (no API, no permission, no such language, offline); the exercise then turns into "say it, compare, judge yourself".
 */
const TAG: Record<string, string> = { ja: 'ja-JP', hy: 'hy-AM', ru: 'ru-RU', fr: 'fr-FR', es: 'es-ES' }
const blocked = ref<Record<string, boolean>>({})
export function useLangListen(lang: string) {
  const R = () => (import.meta.client ? (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition : null)
  const on = ref(false)
  let rec: any = null
  /** what was heard, best guess first; [] = nothing understood */
  function listen(): Promise<string[]> {
    return new Promise((resolve) => {
      let out: string[] = [], timer: any
      const r = rec = new (R())()
      r.lang = TAG[lang] ?? lang; r.maxAlternatives = 5; r.interimResults = false; r.continuous = false
      const end = () => { clearTimeout(timer); if (rec === r) { rec = null; on.value = false } resolve(out) }
      r.onresult = (e: any) => { out = [...e.results].flatMap((x: any) => [...x].map((a: any) => String(a.transcript))) }
      r.onerror = (e: any) => { if (['not-allowed', 'service-not-allowed', 'language-not-supported', 'audio-capture', 'network'].includes(e.error)) blocked.value[lang] = true }
      r.onend = end
      timer = setTimeout(() => { try { r.abort() } catch { /* already over */ } end() }, 10_000) // some browsers never end
      on.value = true
      try { r.start() } catch { blocked.value[lang] = true; end() }
    })
  }
  const stop = () => { try { rec?.abort() } catch { /* already over */ } rec = null; on.value = false }
  onUnmounted(stop)
  return { on, listen, stop, usable: computed(() => !!R() && !blocked.value[lang]) }
}
