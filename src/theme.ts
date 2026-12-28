/**
 * Theme choice, kept per device.
 *
 * "Auto" follows the season and the device: the Christmas family (Noel when
 * the device is dark, Snow when light) all through December, the AM Asset
 * Obsidian / Ivory the rest of the year.
 */

export type Appearance =
  | 'obsidian' | 'ivory' | 'midnight' | 'daylight' | 'amethyst' | 'lavender' | 'charcoal' | 'linen' | 'noel' | 'snow'

export type ThemePref = 'auto' | Appearance

export const THEMES: { id: Appearance; name: string; family: string; dark: boolean; swatch: [string, string] }[] = [
  { id: 'noel', name: 'Noel', family: 'Christmas', dark: true, swatch: ['#112019', '#e3bf6e'] },
  { id: 'snow', name: 'Snow', family: 'Christmas', dark: false, swatch: ['#ffffff', '#b3232f'] },
  { id: 'obsidian', name: 'Obsidian', family: 'Gold', dark: true, swatch: ['#10141c', '#d9b877'] },
  { id: 'ivory', name: 'Ivory', family: 'Gold', dark: false, swatch: ['#ffffff', '#9a7428'] },
  { id: 'midnight', name: 'Midnight', family: 'Sapphire', dark: true, swatch: ['#0e1829', '#6fb6ff'] },
  { id: 'daylight', name: 'Daylight', family: 'Sapphire', dark: false, swatch: ['#ffffff', '#1f63d1'] },
  { id: 'amethyst', name: 'Amethyst', family: 'Violet', dark: true, swatch: ['#171029', '#b48cff'] },
  { id: 'lavender', name: 'Lavender', family: 'Violet', dark: false, swatch: ['#ffffff', '#6d3ad6'] },
  { id: 'charcoal', name: 'Charcoal', family: 'Sage', dark: true, swatch: ['#1d1b18', '#9fbf94'] },
  { id: 'linen', name: 'Linen', family: 'Sage', dark: false, swatch: ['#fffdf8', '#4f7a48'] }
]

const KEY = 'xt.theme'

export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY) as ThemePref | null
  return v && (v === 'auto' || THEMES.some(t => t.id === v)) ? v : 'auto'
}

export function setThemePref(p: ThemePref): void {
  localStorage.setItem(KEY, p)
  applyTheme()
}

export function resolveTheme(p: ThemePref, now = new Date()): Appearance {
  if (p !== 'auto') return p
  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
  if (now.getMonth() === 11) return dark ? 'noel' : 'snow'
  return dark ? 'obsidian' : 'ivory'
}

export function applyTheme(): void {
  const a = resolveTheme(getThemePref())
  document.documentElement.dataset['theme'] = a
  const meta = document.querySelector('meta[name="theme-color"]')
  const t = THEMES.find(x => x.id === a)
  if (meta && t) meta.setAttribute('content', t.swatch[0])
}

export function watchSystemTheme(): void {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme)
}
