import React from 'react'
import OptionSheet, { SheetOption } from './option-sheet'

export const LANGUAGE_OPTIONS: SheetOption[] = [
  { value: 'English', label: 'English' },
  { value: 'Yoruba', label: 'Yoruba' },
  { value: 'Igbo', label: 'Igbo' },
  { value: 'Hausa', label: 'Hausa' },
  { value: 'Pidgin', label: 'Pidgin' },
]

interface Props {
  visible: boolean
  onClose: () => void
  value: string
  onSelect: (value: string) => void
}

const LanguageSheet = ({ visible, onClose, value, onSelect }: Props) => (
  <OptionSheet
    visible={visible}
    onClose={onClose}
    title="Choose language"
    options={LANGUAGE_OPTIONS}
    value={value}
    onSelect={onSelect}
  />
)

export default LanguageSheet
