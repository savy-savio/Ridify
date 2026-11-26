/**
 * Ridify light + dark themes.
 *
 * The DARK values are the exact colours the app already used, so dark mode looks
 * the same as before. The LIGHT values come from the app's original light palette
 * (#001D40 ink, #F7F8FA page, #E5E7EB borders, orange accent).
 *
 * Use them through the `useTheme()` hook (see hooks/use-app-theme.tsx).
 */

export type ThemeMode = 'light' | 'dark'

export interface AppTheme {
  mode: ThemeMode
  isDark: boolean
  /** Value for <StatusBar style=...> (the icons' colour) */
  statusBar: 'light' | 'dark'

  /* page background (flat + the 3 gradient stops) */
  bg: string
  bgTop: string
  bgBottom: string
  /** soft glow shapes behind auth-style screens */
  glowBlue: string
  glowOpacity: number

  /* surfaces */
  card: string
  cardBorder: string
  sheet: string
  tabBar: string
  scrim: string
  /** thin divider lines inside cards */
  divider: string
  /** chips, inputs, round buttons */
  fill: string
  /** pale background for pill/badge-like things on a light page */
  pale: string

  /* text */
  text: string
  textSoft: string
  muted: string
  faint: string
  placeholder: string

  /* brand */
  orange: string
  /** orange used for text / icons (darker on light so it stays readable) */
  accentText: string
  /** fill for primary buttons & selected chips that sit on the page */
  primary: string
  /** text that sits on `primary` / orange fills — always white */
  onPrimary: string
  /** the solid main action button (white in dark mode, navy in light mode) and its label */
  btn: string
  onBtn: string

  /* status colours (for text & icons) */
  green: string
  greenSoft: string
  red: string
  redSoft: string
  amber: string
  amberSoft: string
  blue: string
  blueSoft: string
  orangeSoft: string

  /** overlay of "ink" at the given opacity: white in dark mode, navy in light mode */
  w: (alpha: number) => string
  /** the page colour at the given opacity (for floating bars that fade over content) */
  bgA: (alpha: number) => string
  /** a bright accent colour (for the dark theme) turned into a readable one on the light theme */
  tone: (color: string) => string
}

const LIGHT_TONES: Record<string, string> = {
  '#FBBF24': '#D97706',
  '#60A5FA': '#2563EB',
  '#F472B6': '#DB2777',
  '#22D3EE': '#0891B2',
  '#FB923C': '#EA580C',
  '#34D399': '#059669',
  '#F87171': '#DC2626',
  '#A78BFA': '#7C3AED',
  '#A5B4FC': '#4F46E5',
}

const ORANGE = '#FF8500'

export const darkTheme: AppTheme = {
  mode: 'dark',
  isDark: true,
  statusBar: 'light',

  bg: '#1C2435',
  bgTop: '#2B3652',
  bgBottom: '#111726',
  glowBlue: '#6C7DB0',
  glowOpacity: 0.018,

  card: 'rgba(255,255,255,0.06)',
  cardBorder: 'rgba(255,255,255,0.10)',
  sheet: '#1C2435',
  tabBar: '#111726',
  scrim: 'rgba(5,10,20,0.6)',
  divider: 'rgba(255,255,255,0.07)',
  fill: 'rgba(255,255,255,0.10)',
  pale: 'rgba(255,255,255,0.08)',

  text: '#FFFFFF',
  textSoft: 'rgba(255,255,255,0.8)',
  muted: 'rgba(255,255,255,0.6)',
  faint: 'rgba(255,255,255,0.45)',
  placeholder: 'rgba(255,255,255,0.35)',

  orange: ORANGE,
  accentText: '#FF9A2E',
  primary: ORANGE,
  onPrimary: '#FFFFFF',
  btn: '#FFFFFF',
  onBtn: '#1C2435',

  green: '#34D399',
  greenSoft: 'rgba(52,211,153,0.16)',
  red: '#F87171',
  redSoft: 'rgba(248,113,113,0.12)',
  amber: '#FBBF24',
  amberSoft: 'rgba(251,191,36,0.16)',
  blue: '#60A5FA',
  blueSoft: 'rgba(59,130,246,0.18)',
  orangeSoft: 'rgba(255,133,0,0.16)',

  w: (a) => `rgba(255,255,255,${a})`,
  bgA: (a) => `rgba(17,23,38,${a})`,
  tone: (c) => c,
}

export const lightTheme: AppTheme = {
  mode: 'light',
  isDark: false,
  statusBar: 'dark',

  bg: '#F7F8FA',
  bgTop: '#FFFFFF',
  bgBottom: '#EEF1F6',
  glowBlue: '#9FB0D8',
  glowOpacity: 0.012,

  card: '#FFFFFF',
  cardBorder: '#E5E7EB',
  sheet: '#FFFFFF',
  tabBar: '#FFFFFF',
  scrim: 'rgba(0,29,64,0.45)',
  divider: '#EEF0F3',
  fill: '#F1F3F6',
  pale: '#F3F4F6',

  text: '#001D40',
  textSoft: '#374151',
  muted: '#6B7280',
  faint: '#9CA3AF',
  placeholder: '#9CA3AF',

  orange: ORANGE,
  accentText: '#D96200',
  primary: '#183153',
  onPrimary: '#FFFFFF',
  btn: '#001D40',
  onBtn: '#FFFFFF',

  green: '#16A34A',
  greenSoft: '#E6F7EE',
  red: '#DC2626',
  redSoft: '#FDECEC',
  amber: '#B45309',
  amberSoft: '#FEF3E2',
  blue: '#2563EB',
  blueSoft: '#E6F0FF',
  orangeSoft: '#FEF3E2',

  w: (a) => `rgba(0,29,64,${a})`,
  bgA: (a) => `rgba(255,255,255,${a})`,
  tone: (c) => LIGHT_TONES[c.toUpperCase()] ?? c,
}

export const THEMES: Record<ThemeMode, AppTheme> = {
  light: lightTheme,
  dark: darkTheme,
}
