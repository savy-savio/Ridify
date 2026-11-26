import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import {RoleProvider} from './context/rolecontext'
import ListingsProvider from './context/listingscontext'
import ChatProvider from './context/chatcontext'
import ProfileProvider from './context/profilecontext'
import SettingsProvider, { useSettings } from './context/settingscontext'
import { AppThemeProvider, useTheme } from '@/hooks/use-app-theme'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '../lib/query-client'
import '../store/auth-store' // registers the saved-session hook

SplashScreen.preventAutoHideAsync()

/**
 * Everything that needs the saved settings (so the right light/dark theme is
 * ready before the first screen shows, with no flash of the wrong colours).
 */
function AppShell() {
  const { loaded } = useSettings()
  const { theme } = useTheme()

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync()
  }, [loaded])

  if (!loaded) return null

  return (
    <>
      <StatusBar style={theme.statusBar} backgroundColor={theme.bg} translucent={false} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bg },
        }}
      />
    </>
  )
}

export default function RootLayout() {
  const [fontsLoaded, error] = useFonts({
    'PlusJakartaSans-Regular': require('../assets/fonts/PlusJakartaSans-Regular.ttf'),
    'PlusJakartaSans-Medium': require('../assets/fonts/PlusJakartaSans-Medium.ttf'),
    'PlusJakartaSans-SemiBold': require('../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    'PlusJakartaSans-Bold': require('../assets/fonts/PlusJakartaSans-Bold.ttf'),
    'PlusJakartaSans-Light': require('../assets/fonts/PlusJakartaSans-Light.ttf'),
  })

  if (!fontsLoaded && !error) {
    return null
  }

  return (
    <QueryClientProvider client={queryClient}>
      <RoleProvider>
        <SettingsProvider>
          <ProfileProvider>
            <ListingsProvider>
              <ChatProvider>
                <AppThemeProvider>
                  <AppShell />
                </AppThemeProvider>
              </ChatProvider>
            </ListingsProvider>
          </ProfileProvider>
        </SettingsProvider>
      </RoleProvider>
    </QueryClientProvider>
  )
}