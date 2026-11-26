import React from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import BottomSheet, { SheetTitle } from '../bottom-sheet'
import { useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

interface Props {
  visible: boolean
  onClose: () => void
  onConfirm: () => void
  deleting?: boolean
}

const DeleteAccountSheet = ({ visible, onClose, onConfirm, deleting }: Props) => {
  const styles = useThemedStyles(makeStyles)
  return (
  <BottomSheet visible={visible} onClose={onClose} dismissable={!deleting}>
    <SheetTitle>Delete your account?</SheetTitle>

    <Text style={styles.body}>
      This permanently removes your profile, listings, saved items and chats.
      This can’t be undone.
    </Text>

    <View style={styles.buttons}>
      <Pressable
        style={[styles.button, styles.cancelButton]}
        onPress={onClose}
        disabled={deleting}
      >
        <Text style={styles.cancelText}>Cancel</Text>
      </Pressable>

      <Pressable
        style={[styles.button, styles.deleteButton]}
        onPress={onConfirm}
        disabled={deleting}
      >
        {deleting ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.deleteText}>Delete</Text>
        )}
      </Pressable>
    </View>
  </BottomSheet>
)
}

export default DeleteAccountSheet

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  body: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.textSoft,
    lineHeight: 22,
    marginBottom: 24,
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: t.cardBorder,
    backgroundColor: t.card,
  },
  cancelText: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.text,
  },
  deleteButton: {
    backgroundColor: '#DC2626',
  },
  deleteText: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: "#FFFFFF",
  },
})
