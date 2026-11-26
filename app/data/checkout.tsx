import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import React, { useState } from 'react'
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'
import { StatusBar } from 'expo-status-bar'
import { router, useLocalSearchParams } from 'expo-router'
import { AUTH, AuthBackground } from '../../components/auth/auth-ui'
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'


type Method = 'card' | 'transfer' | 'wallet'

// TODO: keep in one shared file with the subscription screen
const PLAN_INFO: Record<string, { name: string; price: number }> = {
  starter: { name: 'Starter', price: 0 },
  pro: { name: 'Ridify Pro', price: 4900 },
  elite: { name: 'Ridify Elite', price: 12900 },
}

const PROCESSING_RATE = 0.016 // 1.6% – adjust to your gateway's real fee

// TODO: replace with real data from your API
const WALLET_BALANCE = 18400
const TRANSFER = {
  bank: 'Access Bank',
  accountName: 'Ridify Escrow',
  accountNumber: '0123 456 789',
  reference: 'RIDIFY-8421',
}

const naira = (n: number) => '₦' + n.toLocaleString('en-NG')

const METHODS: {
  id: Method
  label: string
  icon: (color: string) => React.ReactNode
}[] = [
  {
    id: 'card',
    label: 'Card',
    icon: (c) => <Feather name="credit-card" size={20} color={c} />,
  },
  {
    id: 'transfer',
    label: 'Transfer',
    icon: (c) => <MaterialCommunityIcons name="bank-outline" size={22} color={c} />,
  },
  {
    id: 'wallet',
    label: 'Wallet',
    icon: (c) => <Ionicons name="wallet-outline" size={21} color={c} />,
  },
]

const Checkout = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const { plan } = useLocalSearchParams<{ plan?: string }>()
  const insets = useSafeAreaInsets()
  const info = PLAN_INFO[plan ?? 'pro'] ?? PLAN_INFO.pro

  const fee = Math.round(info.price * PROCESSING_RATE)
  const total = info.price + fee

  const [method, setMethod] = useState<Method>('card')
  const [cardNumber, setCardNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvv, setCvv] = useState('')
  const [cardName, setCardName] = useState('')
  const [loading, setLoading] = useState(false)

  const formatCard = (v: string) =>
    v
      .replace(/\D/g, '')
      .slice(0, 16)
      .replace(/(.{4})/g, '$1 ')
      .trim()

  const formatExpiry = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 4)
    return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d
  }

  const cardValid =
    cardNumber.replace(/\s/g, '').length >= 15 &&
    expiry.replace(/\D/g, '').length === 4 &&
    cvv.length >= 3 &&
    cardName.trim().length > 1

  const walletEnough = WALLET_BALANCE >= total

  const canPay =
    !loading &&
    (method === 'card'
      ? cardValid
      : method === 'wallet'
      ? walletEnough
      : true)

  const handlePay = async () => {
    if (!canPay) return
    setLoading(true)
    try {
      // TODO: call your payment API here based on `method`
      // await api.pay({ plan, method, ... })
      // router.replace('/profile/subscription')
    } finally {
      setLoading(false)
    }
  }

  const secureText =
    method === 'wallet'
      ? 'Payments secured with 256-bit encryption'
      : 'Payments secured with Korapay encryption'

  return (
    <View style={styles.container}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Fixed header */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <View>
            <Text style={styles.headerTitle}>Payment</Text>
            <Text style={styles.headerSub}>Upgrade to {info.name}</Text>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Total card */}
          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>TOTAL TO PAY</Text>
            <Text style={styles.totalAmount}>{naira(total)}</Text>
            <Text style={styles.totalSub}>Includes {naira(fee)} processing</Text>
          </View>

          {/* Method selector */}
          <Text style={styles.sectionLabel}>METHOD</Text>
          <View style={styles.methodRow}>
            {METHODS.map((m) => {
              const selected = m.id === method
              return (
                <Pressable
                  key={m.id}
                  style={[styles.methodTile, selected && styles.methodTileSelected]}
                  onPress={() => setMethod(m.id)}
                >
                  {m.icon(selected ? AUTH.orange : t.text)}
                  <Text style={styles.methodLabel}>{m.label}</Text>
                </Pressable>
              )
            })}
          </View>

          {/* CARD */}
          {method === 'card' && (
            <View>
              <Text style={styles.fieldLabel}>Card number</Text>
              <View style={styles.inputWrap}>
                <Feather name="credit-card" size={17} color={t.muted} />
                <TextInput
                  style={styles.input}
                  placeholder="4242 4242 4242 4242"
                  placeholderTextColor={t.placeholder}
                  selectionColor={AUTH.orange}
                  keyboardType="number-pad"
                  value={cardNumber}
                  onChangeText={(v) => setCardNumber(formatCard(v))}
                  maxLength={19}
                />
              </View>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Expiry</Text>
                  <View style={styles.inputWrap}>
                    <TextInput
                      style={styles.input}
                      placeholder="MM / YY"
                      placeholderTextColor={t.placeholder}
                  selectionColor={AUTH.orange}
                      keyboardType="number-pad"
                      value={expiry}
                      onChangeText={(v) => setExpiry(formatExpiry(v))}
                      maxLength={7}
                    />
                  </View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>CVV</Text>
                  <View style={styles.inputWrap}>
                    <Feather name="lock" size={16} color={t.muted} />
                    <TextInput
                      style={styles.input}
                      placeholder="123"
                      placeholderTextColor={t.placeholder}
                  selectionColor={AUTH.orange}
                      keyboardType="number-pad"
                      secureTextEntry
                      value={cvv}
                      onChangeText={(v) => setCvv(v.replace(/\D/g, '').slice(0, 4))}
                      maxLength={4}
                    />
                  </View>
                </View>
              </View>

              <Text style={styles.fieldLabel}>Name on card</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.input}
                  placeholder="Ada Okafor"
                  placeholderTextColor={t.placeholder}
                  selectionColor={AUTH.orange}
                  autoCapitalize="words"
                  value={cardName}
                  onChangeText={setCardName}
                />
              </View>
            </View>
          )}

          {/* TRANSFER */}
          {method === 'transfer' && (
            <View style={styles.transferCard}>
              <Text style={styles.transferLabel}>Transfer to</Text>
              <Text style={styles.transferName}>
                {TRANSFER.accountName} · {TRANSFER.bank}
              </Text>
              <Text style={styles.transferNumber}>{TRANSFER.accountNumber}</Text>
              <Text style={styles.transferNote}>
                Use reference{' '}
                <Text style={styles.transferRef}>{TRANSFER.reference}</Text>. Payment
                confirms automatically.
              </Text>
            </View>
          )}

          {/* WALLET */}
          {method === 'wallet' && (
            <View>
              <View style={styles.walletCard}>
                <View>
                  <Text style={styles.walletLabel}>Ridify Wallet balance</Text>
                  <Text style={styles.walletBalance}>{naira(WALLET_BALANCE)}</Text>
                </View>
                <Pressable
                  style={styles.topUpPill}
                  // onPress={() => router.push('/profile/wallet-topup')}
                >
                  <Text style={styles.topUpText}>Top up</Text>
                </Pressable>
              </View>
              {!walletEnough && (
                <Text style={styles.insufficient}>
                  Your balance is too low for this payment. Top up to continue.
                </Text>
              )}
            </View>
          )}

          {/* Security note */}
          <View style={styles.secureRow}>
            <MaterialCommunityIcons name="shield-check-outline" size={16} color={t.green} />
            <Text style={styles.secureText}>{secureText}</Text>
          </View>
        </ScrollView>

        {/* Fixed pay button */}
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Pressable
            disabled={!canPay}
            style={[styles.payButton, !canPay && styles.payDisabled]}
            onPress={handlePay}
          >
            <Text style={styles.payText}>
              {loading ? 'Processing…' : `Pay ${naira(total)}`}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  )
}

export default Checkout

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  headerSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
    marginTop: 2,
  },

  scrollContent: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24 },

  /* Total */
  totalCard: {
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingVertical: 18,
    marginBottom: 24,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  totalLabel: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Medium',
    color: t.muted,
    letterSpacing: 1.2,
  },
  totalAmount: {
    fontSize: 30,
    fontFamily: 'PlusJakartaSans-Bold',
    color: t.text,
    marginTop: 6,
  },
  totalSub: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
    marginTop: 4,
  },

  sectionLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: t.w(0.5),
    letterSpacing: 1.5,
    marginBottom: 12,
    marginLeft: 4,
  },

  /* Methods */
  methodRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  methodTile: {
    flex: 1,
    height: 76,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: t.cardBorder,
    backgroundColor: t.card,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  methodTileSelected: {
    borderColor: AUTH.orange,
    backgroundColor: 'rgba(255,133,0,0.08)',
  },
  methodLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.text,
  },

  /* Card form */
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.w(0.85),
    marginBottom: 8,
    marginLeft: 4,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 56,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: t.cardBorder,
    backgroundColor: t.w(0.1),
    paddingHorizontal: 18,
    marginBottom: 16,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.text,
  },
  twoCol: { flexDirection: 'row', gap: 12 },

  /* Transfer */
  transferCard: {
    backgroundColor: t.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: t.cardBorder,
    padding: 18,
    marginBottom: 16,
  },
  transferLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
  },
  transferName: {
    fontSize: 17,
    fontFamily: 'PlusJakartaSans-Bold',
    color: t.text,
    marginTop: 10,
  },
  transferNumber: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-Medium',
    color: t.text,
    letterSpacing: 2,
    marginTop: 12,
  },
  transferNote: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
    marginTop: 12,
    lineHeight: 18,
  },
  transferRef: { fontFamily: 'PlusJakartaSans-Bold', color: t.accentText },

  /* Wallet */
  walletCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: t.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: t.cardBorder,
    padding: 18,
    marginBottom: 16,
  },
  walletLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
  },
  walletBalance: {
    fontSize: 22,
    fontFamily: 'PlusJakartaSans-Bold',
    color: t.text,
    marginTop: 6,
  },
  topUpPill: {
    backgroundColor: 'rgba(255,133,0,0.18)',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  topUpText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.accentText,
  },
  insufficient: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: t.red,
    marginBottom: 12,
  },

  /* Secure note */
  secureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  secureText: {
    fontSize: 11.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
  },

  /* Bottom */
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: t.bgA(0.94),
    borderTopWidth: 1,
    borderTopColor: t.cardBorder,
  },
  payButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: AUTH.orange,
    justifyContent: 'center',
    alignItems: 'center',
  },
  payDisabled: { opacity: 0.4 },
  payText: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: "#FFFFFF",
  },
})