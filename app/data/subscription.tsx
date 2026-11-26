import { StyleSheet, Text, View, ScrollView, Pressable } from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import React, { useState } from 'react'
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons'
import { StatusBar } from 'expo-status-bar'
import { router } from 'expo-router'
import { AUTH, AuthBackground } from '../../components/auth/auth-ui'
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'


interface Plan {
  id: string
  name: string
  price: string
  features: string[]
  popular?: boolean
}

// TODO: replace with data from your API
const CURRENT = {
  planId: 'pro',
  plan: 'Ridify Pro',
  renews: '20 September 2026',
  creditsLeft: 32,
  creditsTotal: 60,
}

const PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter',
    price: 'Free',
    features: ['5 chat credits / month', 'Browse & save', 'Standard support'],
  },
  {
    id: 'pro',
    name: 'Ridify Pro',
    price: '₦4,900',
    popular: true,
    features: [
      '60 chat credits / month',
      'Priority in inspection queue',
      'Verified badge boost',
      'Priority support',
    ],
  },
  {
    id: 'elite',
    name: 'Ridify Elite',
    price: '₦12,900',
    features: [
      'Unlimited chat*',
      'Featured listings',
      'Dedicated account manager',
      'Priority support',
    ],
  },
]

const Subscription = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const insets = useSafeAreaInsets()
  const [selectedId, setSelectedId] = useState<string>(CURRENT.planId)

  const progress = (CURRENT.creditsLeft / CURRENT.creditsTotal) * 100
  const selectedPlan = PLANS.find((p) => p.id === selectedId)!
  const isCurrent = selectedId === CURRENT.planId
  const currentIndex = PLANS.findIndex((p) => p.id === CURRENT.planId)
  const selectedIndex = PLANS.findIndex((p) => p.id === selectedId)

  const ctaLabel = isCurrent
    ? 'Current plan'
    : selectedIndex > currentIndex
    ? `Upgrade to ${selectedPlan.name}`
    : `Switch to ${selectedPlan.name}`

  return (
    <View style={styles.container}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
      {/* FIXED HEADER */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <View>
            <Text style={styles.headerTitle}>Ridify Premium</Text>
            <Text style={styles.headerSub}>Chat more. Rent faster.</Text>
          </View>
        </View>

        <View style={styles.currentCard}>
          <Text style={styles.currentLabel}>CURRENT PLAN</Text>
          <View style={styles.currentRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.planNameRow}>
                <MaterialCommunityIcons
                  name="crown-outline"
                  size={22}
                  color={AUTH.orange}
                />
                <Text style={styles.currentPlan}>{CURRENT.plan}</Text>
              </View>
              <Text style={styles.renews}>Renews {CURRENT.renews}</Text>
            </View>
            <View style={styles.creditsBlock}>
              <Text style={styles.creditsBig}>
                {CURRENT.creditsLeft}
                <Text style={styles.creditsTotal}>/{CURRENT.creditsTotal}</Text>
              </Text>
              <Text style={styles.creditsSub}>chat credits left</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        </View>
      </View>

      {/* SCROLLABLE: Buy credits + Plans */}
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Pressable
          style={styles.buyCard}
          // onPress={() => router.push('/profile/buy-credits')}
        >
          <View style={styles.buyIcon}>
            <Feather name="zap" size={20} color={AUTH.orange} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.buyTitle}>Buy chat credits</Text>
            <Text style={styles.buySub}>Top up without upgrading</Text>
          </View>
          <Feather name="chevron-right" size={18} color={t.w(0.45)} />
        </Pressable>

        <Text style={styles.sectionLabel}>PLANS</Text>

        {PLANS.map((plan) => {
          const selected = plan.id === selectedId
          const isCurrentPlan = plan.id === CURRENT.planId
          return (
            <Pressable
              key={plan.id}
              style={[styles.planCard, selected && styles.planCardSelected]}
              onPress={() => setSelectedId(plan.id)}
            >
              <View style={styles.planTop}>
                <View style={styles.planTitleRow}>
                  <View style={[styles.radio, selected && styles.radioSelected]}>
                    {selected && <View style={styles.radioDot} />}
                  </View>
                  <Text style={styles.planName}>{plan.name}</Text>
                  {plan.popular && (
                    <View style={styles.popularPill}>
                      <Text style={styles.popularText}>POPULAR</Text>
                    </View>
                  )}
                  {isCurrentPlan && !plan.popular && (
                    <View style={styles.currentPill}>
                      <Text style={styles.currentPillText}>CURRENT</Text>
                    </View>
                  )}
                </View>
                <View style={styles.priceBlock}>
                  <Text style={styles.price}>{plan.price}</Text>
                  <Text style={styles.perMonth}>/month</Text>
                </View>
              </View>

              <View style={styles.featureList}>
                {plan.features.map((f) => (
                  <View key={f} style={styles.featureRow}>
                    <Feather name="check" size={14} color={t.green} />
                    <Text style={styles.featureText}>{f}</Text>
                  </View>
                ))}
              </View>
            </Pressable>
          )
        })}
      </ScrollView>

      {/* FIXED BOTTOM ACTION */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          disabled={isCurrent}
          style={[styles.ctaButton, isCurrent && styles.ctaDisabled]}
          onPress={() =>
            router.push({
              pathname: '/data/checkout',
              params: { plan: selectedId },
            })
          }
        >
          <Text style={[styles.ctaText, isCurrent && styles.ctaTextDisabled]}>
            {ctaLabel}
          </Text>
        </Pressable>
      </View>
      </SafeAreaView>
    </View>
  )
}

export default Subscription

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },

  /* Header (fixed) */
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.06),
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 18,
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

  currentCard: {
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    borderRadius: 24,
    padding: 16,
  },
  currentLabel: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Medium',
    color: t.muted,
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  currentRow: { flexDirection: 'row', alignItems: 'flex-end' },
  planNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  currentPlan: { fontSize: 20, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  renews: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
    marginTop: 4,
  },
  creditsBlock: { alignItems: 'flex-end' },
  creditsBig: { fontSize: 26, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  creditsTotal: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
  },
  creditsSub: { fontSize: 11, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: t.w(0.14),
    marginTop: 14,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: AUTH.orange,
  },

  /* Scroll area */
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
  },
  buyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: t.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: t.cardBorder,
    padding: 12,
    marginBottom: 24,
  },
  buyIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,133,0,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buyTitle: { fontSize: 14, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  buySub: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
    marginTop: 2,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: t.w(0.5),
    letterSpacing: 1.5,
    marginBottom: 12,
    marginLeft: 4,
  },

  /* Plan cards */
  planCard: {
    backgroundColor: t.card,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: t.cardBorder,
    padding: 18,
    marginBottom: 16,
  },
  planCardSelected: {
    borderColor: AUTH.orange,
    backgroundColor: 'rgba(255,133,0,0.08)',
  },
  planTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  planTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: t.w(0.35),
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: { borderColor: AUTH.orange },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: AUTH.orange,
  },
  planName: { fontSize: 16, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  popularPill: {
    backgroundColor: 'rgba(255,133,0,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  popularText: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.accentText,
    letterSpacing: 0.5,
  },
  currentPill: {
    backgroundColor: t.w(0.12),
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  currentPillText: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.text,
    letterSpacing: 0.5,
  },
  priceBlock: { alignItems: 'flex-end' },
  price: { fontSize: 20, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  perMonth: { fontSize: 11, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },
  featureList: { gap: 10 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureText: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.w(0.8),
  },

  /* Bottom bar (fixed) */
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: t.bgA(0.94),
    borderTopWidth: 1,
    borderTopColor: t.cardBorder,
  },
  ctaButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: AUTH.orange,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ctaDisabled: { backgroundColor: t.w(0.1) },
  ctaText: { fontSize: 15, fontFamily: 'PlusJakartaSans-Bold', color: '#FFFFFF' },
  ctaTextDisabled: { color: t.w(0.45) },
})