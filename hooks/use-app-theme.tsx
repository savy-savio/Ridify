import React, { ReactNode, useEffect, useMemo } from 'react'
import { Appearance } from 'react-native'
import * as SystemUI from 'expo-system-ui'
import { useSettings } from '@/app/context/settingscontext'
import { AppTheme, THEMES, ThemeMode } from '@/constants/app-theme'

interface ThemeContextValue {
  theme: AppTheme
  mode: ThemeMode
  isDark: boolean
}

const ThemeContext = React.createContext<ThemeContextValue>({
  theme: THEMES.light,
  mode: 'light',
  isDark: false,
})

/**
 * Reads the "Dark mode" switch from the app settings and hands the matching
 * palette to the whole app. Light is the default.
 */
export const AppThemeProvider = ({ children }: { children: ReactNode }) => {
  const { settings } = useSettings()
  const mode: ThemeMode = settings.darkMode ? 'dark' : 'light'
  const theme = THEMES[mode]

  useEffect(() => {
    // Make native things (alerts, keyboard, scroll bars) follow the in-app choice
    // instead of the phone's own setting.
    try {
      Appearance.setColorScheme(mode)
    } catch {}
    SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {})
  }, [mode, theme.bg])

  const value = useMemo(
    () => ({ theme, mode, isDark: mode === 'dark' }),
    [theme, mode],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/** `const { theme: t } = useTheme()` then use `t.text`, `t.card`, ... */
export const useTheme = () => React.useContext(ThemeContext)

/**
 * Builds a StyleSheet from the current theme (rebuilt only when the theme changes).
 * Pass a function that is defined once at module level.
 */
export function useThemedStyles<T>(factory: (t: AppTheme) => T): T {
  const { theme } = useTheme()
  return useMemo(() => factory(theme), [factory, theme])
}
