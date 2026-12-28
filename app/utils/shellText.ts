// Text of the app shell (nav, Home, Backup, Settings), English + German. st('key', { n }) reads the locale pref, so it updates live.
import { usePrefs } from '~/composables/usePrefs'

const en = {
  appName: 'Bastion Pocket',
  home: 'Home', habits: 'Habits', puzzles: 'Puzzles', languages: 'Languages', notes: 'Notes', backup: 'Backup', settings: 'Settings',
  back: 'Back',
  install: 'Install', installApp: 'Install app', installIos: 'Tap the Share button in Safari, then Add to Home Screen.',
  backupSub: 'Your data is only on this phone.',
  backupBtn: 'Save backup file', restoreBtn: 'Restore from file', restored: 'Restored {n} items. Reload the app to see them.',
  appearance: 'Appearance', dark: 'Dark', light: 'Light',
  language: 'Language', tabs: 'Tabs',
  backupRow: 'Backup', backupRowSub: 'Save or restore your data',
  today: 'Today', dailyPuzzle: 'Daily puzzle', solved: 'Solved', notSolved: 'Not solved yet', allDone: 'All done', nOfDone: '{done} of {n} done',
  cardDue: '1 card due', cardsDue: '{n} cards due', nothingDue: 'Nothing due',
  addFirstHabit: 'Add your first habit', nothingYet: 'Nothing to show yet.',
  lang_ja: 'Japanese', lang_hy: 'Armenian', lang_ru: 'Russian', lang_fr: 'French', lang_es: 'Spanish',
}
const de: Partial<typeof en> = {
  home: 'Start', habits: 'Gewohnheiten', puzzles: 'Rätsel', languages: 'Sprachen', notes: 'Notizen', backup: 'Backup', settings: 'Einstellungen',
  back: 'Zurück',
  install: 'Installieren', installApp: 'App installieren', installIos: 'Tippe in Safari auf Teilen und dann auf „Zum Home-Bildschirm“.',
  backupSub: 'Deine Daten liegen nur auf diesem Handy.',
  backupBtn: 'Backup-Datei speichern', restoreBtn: 'Aus Datei wiederherstellen', restored: '{n} Einträge wiederhergestellt. Lade die App neu, um sie zu sehen.',
  appearance: 'Darstellung', dark: 'Dunkel', light: 'Hell',
  language: 'Sprache', tabs: 'Tabs',
  backupRow: 'Backup', backupRowSub: 'Daten sichern oder wiederherstellen',
  today: 'Heute', dailyPuzzle: 'Tagesrätsel', solved: 'Gelöst', notSolved: 'Noch nicht gelöst', allDone: 'Alles erledigt', nOfDone: '{done} von {n} erledigt',
  cardDue: '1 Karte fällig', cardsDue: '{n} Karten fällig', nothingDue: 'Nichts fällig',
  addFirstHabit: 'Leg deine erste Gewohnheit an', nothingYet: 'Noch nichts zu zeigen.',
  lang_ja: 'Japanisch', lang_hy: 'Armenisch', lang_ru: 'Russisch', lang_fr: 'Französisch', lang_es: 'Spanisch',
}
export type ShellKey = keyof typeof en

export function st(key: ShellKey, p?: Record<string, any>): string {
  const s = (usePrefs().locale === 'de' ? de[key] : undefined) ?? en[key]
  return p ? s.replace(/\{(\w+)\}/g, (_m, k) => String(p[k] ?? '')) : s
}

/** a course's language name in the app language (falls back to the name it carries) */
export const langName = (l: { id: string, name?: string }) => (`lang_${l.id}` in en ? st(`lang_${l.id}` as ShellKey) : (l.name ?? l.id))
