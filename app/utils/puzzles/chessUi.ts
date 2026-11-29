/** Board colour themes (fixed on purpose: the board looks the same in every skin) and small text helpers for the chess game. */
export interface BoardTheme { id: string, name: string, light: string, dark: string }
export const BOARD_THEMES: BoardTheme[] = [
  { id: 'green', name: 'Green', light: 'rgb(238,238,210)', dark: 'rgb(118,150,86)' },
  { id: 'brown', name: 'Brown', light: 'rgb(240,217,181)', dark: 'rgb(181,136,99)' },
  { id: 'blue', name: 'Blue', light: 'rgb(222,227,230)', dark: 'rgb(140,162,173)' },
]

/** "mateIn2" -> "Mate in 2", "backRankMate" -> "Back rank mate" */
export function humanTheme(s: string): string {
  const w = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([a-zA-Z])(\d)/g, '$1 $2').toLowerCase()
  return w.charAt(0).toUpperCase() + w.slice(1)
}
