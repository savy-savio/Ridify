import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Feather } from '@expo/vector-icons'
import BottomSheet, { SheetTitle } from '../bottom-sheet'
import { AUTH } from '../auth/auth-ui'
import { useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

export interface SheetOption {
  value: string
  label: string
}

interface OptionSheetProps {
  visible: boolean
  onClose: () => void
  title: string
  options: SheetOption[]
  value: string
  onSelect: (value: string) => void
}

/** Bottom sheet with a single-choice list and an orange tick on the selected row */
const OptionSheet = ({
  visible,
  onClose,
  title,
  options,
  value,
  onSelect,
}: OptionSheetProps) => {
  const styles = useThemedStyles(makeStyles)
  return (
  <BottomSheet visible={visible} onClose={onClose} variant="dark">
    <SheetTitle dark>{title}</SheetTitle>
    <View style={styles.list}>
      {options.map((option, index) => {
        const active = option.value === value
        return (
          <Pressable
            key={option.value}
            style={[
              styles.row,
              index === options.length - 1 && styles.rowLast,
            ]}
            onPress={() => {
              onSelect(option.value)
              onClose()
            }}
          >
            <Text style={[styles.label, active && styles.labelActive]}>
              {option.label}
            </Text>
            {active && <Feather name="check" size={18} color={AUTH.orange} />}
          </Pressable>
        )
      })}
    </View>
  </BottomSheet>
)
}

export default OptionSheet

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  list: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: t.w(0.1),
    backgroundColor: t.w(0.06),
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.07),
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  label: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Medium',
    color: t.w(0.8),
  },
  labelActive: {
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.text,
  },
})