import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface AppSettings {
  pushNotifications: boolean
  emailUpdates: boolean
  chatAlerts: boolean
  offers: boolean
  language: string // e.g. "English"
  currency: string // e.g. "NGN"
  darkMode: boolean // false = light theme (the default), true = dark theme
  useLocation: boolean
  dataSaver: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  pushNotifications: true,
  emailUpdates: true,
  chatAlerts: true,
  offers: false,
  language: 'English',
  currency: 'NGN',
  darkMode: false,
  useLocation: false,
  dataSaver: false,
}

const STORAGE_KEY = 'ridify.settings.v1'

interface SettingsContextValue {
  settings: AppSettings
  loaded: boolean
  updateSettings: (patch: Partial<AppSettings>) => void
  /** Puts every setting back to its default (used when the account is deleted) */
  resetSettings: () => void
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  updateSettings: () => {},
  resetSettings: () => {},
})

const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (active && raw) {
          try {
            setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(raw) })
          } catch {
            // ignore corrupted data
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!loaded) return
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings)).catch(() => {})
  }, [settings, loaded])

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    // TODO: also sync notification preferences to your backend here
    setSettings((prev) => ({ ...prev, ...patch }))
  }, [])

  const resetSettings = useCallback(() => setSettings(DEFAULT_SETTINGS), [])

  return (
    <SettingsContext.Provider
      value={{ settings, loaded, updateSettings, resetSettings }}
    >
      {children}
    </SettingsContext.Provider>
  )
}

export const useSettings = () => useContext(SettingsContext)

export default SettingsProvider