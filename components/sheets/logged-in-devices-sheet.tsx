import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { Feather } from '@expo/vector-icons'
import BottomSheet, { SheetTitle } from '../bottom-sheet'
import {
  getLoggedInDevices,
  logOutDevice,
  LoggedInDevice,
} from '../../lib/account-api'
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

interface Props {
  visible: boolean
  onClose: () => void
}

const formatLastActive = (device: LoggedInDevice) => {
  const minutes = Math.floor((Date.now() - device.lastActive) / 60000)
  if (device.isCurrent || minutes < 5) return 'Active now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

const LoggedInDevicesSheet = ({ visible, onClose }: Props) => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const [devices, setDevices] = useState<LoggedInDevice[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      setDevices(await getLoggedInDevices())
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (visible) load()
  }, [visible, load])

  const handleLogOut = (device: LoggedInDevice) => {
    Alert.alert(
      'Log out this device?',
      `${device.name} will be signed out of your account.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: async () => {
            setBusyId(device.id)
            try {
              await logOutDevice(device.id)
              setDevices((prev) => prev.filter((d) => d.id !== device.id))
            } catch {
              Alert.alert('Could not log out the device', 'Please try again.')
            } finally {
              setBusyId(null)
            }
          },
        },
      ]
    )
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <SheetTitle>Logged-in devices</SheetTitle>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={t.text} />
        </View>
      ) : failed ? (
        <View style={styles.centered}>
          <Text style={styles.message}>Could not load your devices.</Text>
          <Pressable onPress={load} hitSlop={8}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      ) : devices.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.message}>No other devices are logged in.</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {devices.map((device) => (
            <View key={device.id} style={styles.card}>
              <Feather name="monitor" size={20} color={t.text} />

              <View style={styles.cardText}>
                <Text style={styles.deviceName} numberOfLines={1}>
                  {device.name}
                </Text>
                <Text style={styles.deviceMeta}>{formatLastActive(device)}</Text>
              </View>

              {device.isCurrent ? (
                <Text style={styles.thisDevice}>This device</Text>
              ) : busyId === device.id ? (
                <ActivityIndicator size="small" color={t.red} />
              ) : (
                <Pressable onPress={() => handleLogOut(device)} hitSlop={8}>
                  <Text style={styles.logOut}>Log out</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      )}
    </BottomSheet>
  )
}

export default LoggedInDevicesSheet

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  list: {
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: t.cardBorder,
    backgroundColor: t.card,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  cardText: {
    flex: 1,
  },
  deviceName: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.text,
  },
  deviceMeta: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
    marginTop: 2,
  },
  thisDevice: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.green,
  },
  logOut: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.red,
  },
  centered: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 10,
  },
  message: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
  },
  retry: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.accentText,
  },
})
