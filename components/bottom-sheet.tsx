import React, { ReactNode, useEffect, useRef, useState } from 'react'
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AuthBackground } from './auth/auth-ui'
import { useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const SCREEN_HEIGHT = Dimensions.get('window').height

interface BottomSheetProps {
  visible: boolean
  onClose: () => void
  children: ReactNode
  /** Set to false to block backdrop taps / dragging / back button (e.g. while saving) */
  dismissable?: boolean
  /** "dark" paints the sheet with the same navy background as the auth / settings screens */
  variant?: 'light' | 'dark'
}

export const SheetTitle = ({
  children,
  dark,
}: {
  children: string
  dark?: boolean
}) => {
  const styles = useThemedStyles(makeStyles)
  return <Text style={[styles.title, dark && styles.titleDark]}>{children}</Text>
}

const BottomSheet = ({
  visible,
  onClose,
  children,
  dismissable = true,
  variant = 'light',
}: BottomSheetProps) => {
  const styles = useThemedStyles(makeStyles)
  const dark = variant === 'dark'
  const insets = useSafeAreaInsets()
  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current
  const backdrop = useRef(new Animated.Value(0)).current
  const [mounted, setMounted] = useState(visible)

  // Keep the latest props available to the (created-once) pan responder
  const onCloseRef = useRef(onClose)
  const dismissableRef = useRef(dismissable)
  onCloseRef.current = onClose
  dismissableRef.current = dismissable

  useEffect(() => {
    if (visible) {
      setMounted(true)
      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          speed: 16,
          bounciness: 0,
          useNativeDriver: true,
        }),
      ]).start()
    } else if (mounted) {
      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: SCREEN_HEIGHT,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false)
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => dismissableRef.current,
      onMoveShouldSetPanResponder: (_, g) =>
        dismissableRef.current && Math.abs(g.dy) > 4,
      onPanResponderMove: (_, g) => {
        if (g.dy > 0) translateY.setValue(g.dy)
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100 || g.vy > 0.9) {
          onCloseRef.current()
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            bounciness: 0,
            useNativeDriver: true,
          }).start()
        }
      },
    })
  ).current

  const requestClose = () => {
    if (dismissableRef.current) onCloseRef.current()
  }

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={requestClose}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} />
        </Animated.View>

        <KeyboardAvoidingView
          style={styles.keyboardWrapper}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Animated.View
            style={[
              styles.sheet,
              dark && styles.sheetDark,
              {
                paddingBottom: insets.bottom + 20,
                transform: [{ translateY }],
              },
            ]}
          >
            {dark && <AuthBackground />}
            <View {...panResponder.panHandlers} style={styles.handleZone}>
              <View style={[styles.handle, dark && styles.handleDark]} />
            </View>
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  )
}

export default BottomSheet

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: t.scrim,
  },
  keyboardWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    pointerEvents: 'box-none',
  },
  sheet: {
    backgroundColor: t.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    maxHeight: '90%',
  },
  sheetDark: {
    backgroundColor: t.bg,
    overflow: 'hidden',
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: t.w(0.1),
  },
  handleZone: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: t.w(0.18),
  },
  handleDark: {
    backgroundColor: t.w(0.28),
  },
  title: {
    fontSize: 17,
    fontFamily: 'PlusJakartaSans-Bold',
    color: t.text,
    marginBottom: 16,
  },
  titleDark: {
    color: t.text,
  },
})