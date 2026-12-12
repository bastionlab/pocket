// Text of the app shell (nav, Home, Backup, Settings), English + German. st('key', { n }) reads the locale pref, so it updates live.
import { usePrefs } from '~/composables/usePrefs'

const en = {
  appName: 'Bastion Pocket',
  home: 'Home', habits: 'Habits', puzzles: 'Puzzles', languages: 'Languages', notes: 'Notes', backup: 'Backup', settings: 'Settings',
  back: 'Back',
  homeSub: 'Your add-ons, on this phone. Nothing leaves the device.',
  descHabits: 'Build streaks', descPuzzles: 'Daily puzzles and quizzes', descLanguages: 'Kana, kanji and more', descNotes: 'Quick notes with todos', descBackup: 'Save or restore your data',
  install: 'Install', installApp: 'Install app', installIos: 'Tap the Share button in Safari, then Add to Home Screen.',
  backupSub: 'Everything lives only on this phone. Save a backup file now and then, especially before clearing browser data.',
  backupBtn: 'Save backup file', restoreBtn: 'Restore from file', restored: 'Restored {n} items. Reload the app to see them.',
  appearance: 'Appearance', dark: 'Dark', light: 'Light',
  language: 'Language', tabs: 'Tabs', tabsSub: 'Choose which tabs show in the navigation. Hidden pages stay on Home.',
  backupRow: 'Backup', backupRowSub: 'Save or restore your data',
  deviceNote: 'These settings stay on this device and are not part of a backup.',
  today: 'Today', dailyPuzzle: 'Daily puzzle', solved: 'Solved', notSolved: 'Not solved yet', allDone: 'All done', nOfDone: '{done} of {n} done',
  cardDue: '1 card due', cardsDue: '{n} cards due', nothingDue: 'Nothing due', openTodo: '1 open todo', openTodos: '{n} open todos',
  addFirstHabit: 'Add your first habit', nothingYet: 'Nothing to show yet.',
  lang_ja: 'Japanese', lang_hy: 'Armenian', lang_ru: 'Russian', lang_fr: 'French',
}
const de: Partial<typeof en> = {
  home: 'Start', habits: 'Gewohnheiten', puzzles: 'Rätsel', languages: 'Sprachen', notes: 'Notizen', backup: 'Backup', settings: 'Einstellungen',
  back: 'Zurück',
  homeSub: 'Deine Add-ons auf diesem Handy. Nichts verlässt das Gerät.',
  descHabits: 'Serien aufbauen', descPuzzles: 'Tägliche Rätsel und Quiz', descLanguages: 'Kana, Kanji und mehr', descNotes: 'Schnelle Notizen mit Aufgaben', descBackup: 'Daten sichern oder wiederherstellen',
  install: 'Installieren', installApp: 'App installieren', installIos: 'Tippe in Safari auf Teilen und dann auf „Zum Home-Bildschirm“.',
  backupSub: 'Alles liegt nur auf diesem Handy. Speichere ab und zu eine Backup-Datei, besonders bevor du Browserdaten löschst.',
  backupBtn: 'Backup-Datei speichern', restoreBtn: 'Aus Datei wiederherstellen', restored: '{n} Einträge wiederhergestellt. Lade die App neu, um sie zu sehen.',
  appearance: 'Darstellung', dark: 'Dunkel', light: 'Hell',
  language: 'Sprache', tabs: 'Tabs', tabsSub: 'Wähle, welche Tabs in der Navigation erscheinen. Ausgeblendete Seiten bleiben auf der Startseite.',
  backupRow: 'Backup', backupRowSub: 'Daten sichern oder wiederherstellen',
  deviceNote: 'Diese Einstellungen bleiben auf diesem Gerät und sind nicht Teil eines Backups.',
  today: 'Heute', dailyPuzzle: 'Tagesrätsel', solved: 'Gelöst', notSolved: 'Noch nicht gelöst', allDone: 'Alles erledigt', nOfDone: '{done} von {n} erledigt',
  cardDue: '1 Karte fällig', cardsDue: '{n} Karten fällig', nothingDue: 'Nichts fällig', openTodo: '1 offenes Todo', openTodos: '{n} offene Todos',
  addFirstHabit: 'Leg deine erste Gewohnheit an', nothingYet: 'Noch nichts zu zeigen.',
  lang_ja: 'Japanisch', lang_hy: 'Armenisch', lang_ru: 'Russisch', lang_fr: 'Französisch',
}
export type ShellKey = keyof typeof en

export function st(key: ShellKey, p?: Record<string, any>): string {
  const s = (usePrefs().locale === 'de' ? de[key] : undefined) ?? en[key]
  return p ? s.replace(/\{(\w+)\}/g, (_m, k) => String(p[k] ?? '')) : s
}

/** a course's language name in the app language (falls back to the name it carries) */
export const langName = (l: { id: string, name?: string }) => (`lang_${l.id}` in en ? st(`lang_${l.id}` as ShellKey) : (l.name ?? l.id))
