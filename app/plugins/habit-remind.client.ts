// Keeps the in-page reminder timers (habits, languages) armed while the app is open (see app/local/habitsRemind.ts, langRemind.ts).
import { scheduleReminder } from '../local/habitsRemind'
import { scheduleLangReminder } from '../local/langRemind'

export default defineNuxtPlugin(() => {
  const go = () => { scheduleReminder().catch(() => {}); scheduleLangReminder().catch(() => {}) }
  go()
  document.addEventListener('visibilitychange', () => { if (!document.hidden) go() })
})
