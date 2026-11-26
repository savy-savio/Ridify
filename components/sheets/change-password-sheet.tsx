import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { router, Href } from 'expo-router'
import BottomSheet, { SheetTitle } from '../bottom-sheet'
import { useAuthStore } from '../../store/auth-store'
import { getErrorMessage } from '../../lib/api/client'
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const MIN_LENGTH = 8

interface Props {
  visible: boolean
  onClose: () => void
}

type Errors = { current?: string; next?: string; confirm?: string }

const ChangePasswordSheet = ({ visible, onClose }: Props) => {
  const { theme: th } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const changePassword = useAuthStore((s) => s.changePassword)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Start with an empty form every time the sheet opens
  useEffect(() => {
    if (visible) {
      setCurrent('')
      setNext('')
      setConfirm('')
      setErrors({})
      setFormError('')
      setSaving(false)
    }
  }, [visible])

  const validate = () => {
    const result: Errors = {}
    if (!current) result.current = 'Enter your current password'
    if (next.length < MIN_LENGTH) {
      result.next = `Use at least ${MIN_LENGTH} characters`
    } else if (next === current) {
      result.next = 'New password must be different from the current one'
    }
    if (confirm !== next) result.confirm = 'Passwords do not match'
    setErrors(result)
    return Object.keys(result).length === 0
  }

  const handleSubmit = async () => {
    if (saving || !validate()) return
    setFormError('')
    setSaving(true)
    try {
      const message = await changePassword({
        password: current,
        newPassword: next,
        confirmPassword: confirm,
      })
      onClose()
      Alert.alert('Password updated', message || 'Your password has been changed.')
    } catch (error) {
      // e.g. "current password is incorrect" from the server
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const handleForgot = () => {
    onClose()
    router.push('/forgot-password' as Href)
  }

  const clearError = (key: keyof Errors) =>
    setErrors((prev) => ({ ...prev, [key]: undefined }))

  return (
    <BottomSheet visible={visible} onClose={onClose} dismissable={!saving}>
      <SheetTitle>Change password</SheetTitle>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>Current password</Text>
        <TextInput
          style={[styles.input, !!errors.current && styles.inputError]}
          value={current}
          onChangeText={(t) => {
            setCurrent(t)
            clearError('current')
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        {!!errors.current && <Text style={styles.error}>{errors.current}</Text>}

        <Text style={[styles.label, styles.labelGap]}>New password</Text>
        <TextInput
          style={[styles.input, !!errors.next && styles.inputError]}
          value={next}
          onChangeText={(t) => {
            setNext(t)
            clearError('next')
          }}
          placeholder="Min. 8 characters"
          placeholderTextColor={th.placeholder}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        {!!errors.next && <Text style={styles.error}>{errors.next}</Text>}

        <Text style={[styles.label, styles.labelGap]}>Confirm new password</Text>
        <TextInput
          style={[styles.input, !!errors.confirm && styles.inputError]}
          value={confirm}
          onChangeText={(t) => {
            setConfirm(t)
            clearError('confirm')
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        {!!errors.confirm && <Text style={styles.error}>{errors.confirm}</Text>}

        {!!formError && <Text style={styles.formError}>{formError}</Text>}

        <Pressable onPress={handleForgot} hitSlop={8} style={styles.forgotWrap}>
          <Text style={styles.forgot}>Forgot current password?</Text>
        </Pressable>

        <Pressable
          style={[styles.button, saving && styles.buttonBusy]}
          onPress={handleSubmit}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Update password</Text>
          )}
        </Pressable>
        <View style={styles.bottomSpace} />
      </ScrollView>
    </BottomSheet>
  )
}

export default ChangePasswordSheet

const makeStyles = (th: AppTheme) =>
  StyleSheet.create({
  label: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: th.text,
    marginBottom: 8,
  },
  labelGap: {
    marginTop: 14,
  },
  input: {
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: th.divider,
    backgroundColor: th.card,
    paddingHorizontal: 18,
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Medium',
    color: th.text,
  },
  inputError: {
    borderColor: th.red,
  },
  error: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Medium',
    color: th.red,
    marginTop: 6,
    marginLeft: 8,
  },
  formError: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: th.red,
    marginTop: 12,
    marginLeft: 8,
  },
  forgotWrap: {
    alignSelf: 'flex-start',
    marginTop: 18,
    marginBottom: 14,
  },
  forgot: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: th.accentText,
  },
  button: {
    height: 52,
    borderRadius: 26,
    backgroundColor: th.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonBusy: {
    opacity: 0.8,
  },
  buttonText: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: '#FFFFFF',
  },
  bottomSpace: {
    height: 4,
  },
})
