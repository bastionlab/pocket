// Languages reminder: settings + the in-page timer. Same best-effort mechanism as habitsRemind.ts (no server, no push service).
// kv `lang:remind` = { on, time: 'HH:MM' }, `lang:remind:last` = the day of the last notification, `lang:today` = written by languages.ts;
// public/sw.js reads all three when the installed app is woken by Periodic Background Sync.
import { kv } from './store'
import { registerPeriodic, type Remind } from './habitsRemind'
import type { LangToday } from './languages'

const KEY = 'lang:remind', LAST = 'lang:remind:last', TAG = 'lang-reminder'
const berlin = (d: Date) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d)

export async function getLangRemind(): Promise<Remind & { asked: boolean }> {
  const v = await kv.get<Remind>(KEY).catch(() => undefined)
  return { on: !!v?.on, time: /^\d{2}:\d{2}$/.test(v?.time ?? '') ? v!.time : '19:00', asked: !!v }
}
export async function setLangRemind(r: Remind) {
  await kv.set(KEY, { on: !!r.on, time: r.time })
  await registerPeriodic(r.on, TAG)
  await scheduleLangReminder()
}

/** title + body, or null when today already counts. Twin of langReminder() in public/sw.js: change both */
export function langReminderText(rec: LangToday | undefined, now = new Date()): { title: string, body: string } | null {
  const day = berlin(now)
  if (rec && rec.day === day && rec.xp > 0) return null
  const streak = rec && day <= rec.keep ? rec.streak : 0, de = rec?.locale === 'de'
  return streak
    ? { title: de ? `Rette deine Serie: ${streak} ${streak === 1 ? 'Tag' : 'Tage'}` : `Save your ${streak} day streak`, body: de ? 'Eine kurze Lektion reicht für heute.' : 'One short lesson is enough for today.' }
    : { title: de ? 'Zeit für deine Sprache' : 'Time for your language', body: de ? 'Eine Lektion, und eine neue Serie beginnt.' : 'One lesson and a new streak begins.' }
}

export async function notifyLang(force = false) {
  const rec = await kv.get<LangToday>('lang:today').catch(() => undefined)
  const x = langReminderText(rec) ?? (force ? langReminderText(rec && { ...rec, xp: 0 }) : null)
  if (!x) return false
  const opts = { body: x.body, tag: TAG, icon: '/icons/icon-192.png', data: { url: '/languages' } } as NotificationOptions
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) await reg.showNotification(x.title, opts); else new Notification(x.title, opts)
  return true
}

let timer: ReturnType<typeof setTimeout> | undefined
/** (re)arm the timer for the next reminder time while the app is open; at most one notification a day */
export async function scheduleLangReminder() {
  clearTimeout(timer)
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  const r = await getLangRemind()
  if (!r.on) return
  const now = new Date(), at = new Date(now)
  at.setHours(Number(r.time.slice(0, 2)), Number(r.time.slice(3, 5)), 0, 0)
  if (+at <= +now) at.setDate(at.getDate() + 1)
  clearTimeout(timer) // two calls may have waited for the settings together
  timer = setTimeout(async () => {
    try {
      const day = berlin(new Date())
      if ((await kv.get<string>(LAST)) !== day && await notifyLang()) await kv.set(LAST, day)
    } catch { /* best effort */ }
    scheduleLangReminder()
  }, +at - +now)
}
