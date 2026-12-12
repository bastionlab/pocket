// Apply the saved theme/language before the app mounts (no flash) and again on every change.
import { usePrefs, applyTheme } from '~/composables/usePrefs'

export default defineNuxtPlugin(() => {
  const prefs = usePrefs()
  applyTheme()
  watch(() => [prefs.theme, prefs.locale], applyTheme)
})
