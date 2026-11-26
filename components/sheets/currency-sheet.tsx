import React from 'react'
import OptionSheet, { SheetOption } from './option-sheet'

export const CURRENCY_OPTIONS: SheetOption[] = [
  { value: 'NGN', label: 'NGN (₦)' },
  { value: 'USD', label: 'USD ($)' },
  { value: 'GBP', label: 'GBP (£)' },
]

interface Props {
  visible: boolean
  onClose: () => void
  value: string
  onSelect: (value: string) => void
}

const CurrencySheet = ({ visible, onClose, value, onSelect }: Props) => (
  <OptionSheet
    visible={visible}
    onClose={onClose}
    title="Choose currency"
    options={CURRENCY_OPTIONS}
    value={value}
    onSelect={onSelect}
  />
)

export default CurrencySheet
