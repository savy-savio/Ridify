import React from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'
import { Stack, router, useLocalSearchParams, type Href } from 'expo-router'
import { userIdFromToken } from '../../lib/token-user-id'
import { useAuthStore } from '../../store/auth-store'
import { useUserStore } from '../../store/user-store'
import { getErrorMessage } from '../../lib/api/client'
import { usePropertyDetails } from '../../lib/api/queries/propertyDetails'
import { useSavedToggle } from '../../lib/api/queries/saved'
import { AUTH, AuthBackground } from '../../components/auth/auth-ui'
import { PropertyMediaCarousel } from '../../components/property/media-carousel'
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'


const HERO_HEIGHT = 320

const formatPrice = (n: number) =>
  `₦${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`

const PropertyDetails = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const { id } = useLocalSearchParams<{ id: string }>()
  const { property, isLoading, isError, error, refetch, detailError } = usePropertyDetails(id)
  const saved = useSavedToggle()

    const token = useAuthStore((s) => s.token)
  const myId = useUserStore((s) => s.profile?.id) || userIdFromToken(token)

  const insets = useSafeAreaInsets()

  if (!property) {
    return (
      <View style={[styles.notFound, { paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
        <AuthBackground />
        {isLoading ? (
          <>
            <ActivityIndicator color={AUTH.orange} />
            <Text style={styles.notFoundTitle}>Loading property…</Text>
          </>
        ) : (
          <>
            <Feather name={isError ? 'wifi-off' : 'home'} size={28} color={t.muted} />
            <Text style={styles.notFoundTitle}>
              {isError ? 'Couldn’t load this property' : 'Property not found'}
            </Text>
            {isError && <Text style={styles.metaText}>{getErrorMessage(error)}</Text>}
            {isError && (
              <Pressable style={styles.notFoundButton} onPress={() => refetch()}>
                <Text style={styles.notFoundButtonText}>Try again</Text>
              </Pressable>
            )}
            <Pressable style={styles.notFoundButton} onPress={() => router.back()}>
              <Text style={styles.notFoundButtonText}>Go back</Text>
            </Pressable>
          </>
        )}
      </View>
    )
  }

  const favorite = saved.isSaved(property.id)

  const handleShare = () => {
    Share.share({
      message: `${property.title} · ${property.location} · ${formatPrice(property.price)}/year — on Ridify`,
    }).catch(() => {})
  }

  const toggleFavorite = () =>
    saved.toggle(property.id, {
      _id: property.id,
      title: property.title,
      city: property.location,
      state: '',
      price: property.price,
    })

  // Opens the booking screen (calendar + time + message) and sends POST /inspection/createInspection
  const canBook = !property.status || property.status === 'Available'
    const handleBook = () => {
    if (!canBook) return
    router.push({
      pathname: '/inspections/request',
      params: {
        propertyId: property.id,
        title: property.title,
        image: property.images[0] ?? '',
        location: property.location,
        price: String(property.price),
      },
    })
  }

    // Opens the chat with the landlord (the chat screen finds or creates the conversation)
  const canChat = !!property.landlordId && property.landlordId !== myId
  const handleChat = () => {
    if (!property.landlordId) return
    router.push({
      pathname: '/chats/[id]',
      params: {
        id: property.landlordId,
        name: property.landlordName || 'Landlord',
        context: [property.title, property.location].filter(Boolean).join(' · '),
      },
    } as Href)
  }

  // only show the facts the server actually sent
  const stats = [
    property.beds != null && { icon: 'bed-outline', value: String(property.beds), label: 'Bedrooms' },
    property.baths != null && { icon: 'shower', value: String(property.baths), label: 'Bathrooms' },
    property.area != null && { icon: 'ruler', value: `${property.area} m²`, label: 'Area' },
  ].filter(Boolean) as { icon: 'bed-outline' | 'shower' | 'ruler'; value: string; label: string }[]

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="light" translucent backgroundColor="transparent" />
      <AuthBackground />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Photos and videos in one carousel (tap a photo or video to see it full screen) */}
        <PropertyMediaCarousel
          images={property.images}
          videos={property.videos}
          height={HERO_HEIGHT}
          fullscreen
          // sits just left of the heart and share buttons (40 + 10 + 40 + 20 margin + 10 gap)
          expandRight={120}
        />

        {/* Details */}
        <View style={styles.body}>
          {(!!property.type || !!property.status) && (
            <View style={styles.badgesRow}>
              {!!property.type && (
                <View style={styles.typePill}>
                  <Text style={styles.typeText}>{property.type}</Text>
                </View>
              )}
              {!!property.status && (
                <View
                  style={[
                    styles.statusPill,
                    property.status !== 'Available' && styles.statusPillOff,
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      property.status !== 'Available' && styles.statusDotOff,
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      property.status !== 'Available' && styles.statusTextOff,
                    ]}
                  >
                    {property.status}
                  </Text>
                </View>
              )}
            </View>
          )}

          <Text style={styles.title}>{property.title}</Text>

          {!!property.location && (
            <View style={styles.metaRow}>
              <Feather name="map-pin" size={13} color={t.muted} />
              <Text style={styles.metaText}>{property.location}</Text>
            </View>
          )}

          {/* Stats */}
          {stats.length > 0 && (
            <View style={styles.statsRow}>
              {stats.map((s) => (
                <View key={s.label} style={styles.statCard}>
                  <View style={styles.statIcon}>
                    <MaterialCommunityIcons name={s.icon} size={18} color={AUTH.orange} />
                  </View>
                  <Text style={styles.statValue}>{s.value}</Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
              ))}
            </View>
          )}

          {/* About */}
          {!!property.description && (
            <>
              <Text style={styles.sectionTitle}>About this home</Text>
              <Text style={styles.description}>{property.description}</Text>
            </>
          )}

          {/* Amenities */}
          {property.amenities.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Amenities</Text>
              <View style={styles.amenitiesGrid}>
                {property.amenities.map((a) => (
                  <View key={a} style={styles.amenityPill}>
                    <Feather name="check" size={14} color={t.green} />
                    <Text style={styles.amenityText}>{a}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {property.partial && (
            <Text style={[styles.metaText, { marginTop: 18 }]}>
              Full details (photos, rooms and amenities) couldn’t be loaded
              {detailError ? `: ${getErrorMessage(detailError)}` : ' right now.'}
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Floating top buttons (stay visible while scrolling) */}
      <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable style={styles.circleButton} onPress={() => router.back()}>
          <Feather name="chevron-left" size={20} color={'#FFFFFF'} />
        </Pressable>
        <View style={styles.topRight}>
          <Pressable style={styles.circleButton} onPress={toggleFavorite}>
            <Ionicons
              name={favorite ? 'heart' : 'heart-outline'}
              size={18}
              color={favorite ? AUTH.orange : '#FFFFFF'}
            />
          </Pressable>
          <Pressable style={styles.circleButton} onPress={handleShare}>
            <Feather name="share-2" size={17} color={'#FFFFFF'} />
          </Pressable>
        </View>
      </View>

      {/* Fixed bottom bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View>
          <Text style={styles.priceLabel}>Price</Text>
          <Text style={styles.price}>
            {formatPrice(property.price)}
            <Text style={styles.priceUnit}>/year</Text>
          </Text>
        </View>

                <View style={styles.actions}>
          {canChat && (
            <Pressable style={styles.chatButton} onPress={handleChat}>
              <Feather name="message-circle" size={20} color={AUTH.orange} />
            </Pressable>
          )}
          <Pressable
            style={[styles.bookButton, !canBook && styles.bookButtonDim]}
            onPress={handleBook}
            disabled={!canBook}
          >
            <Feather name="calendar" size={16} color="#FFFFFF" />
            <Text style={styles.bookText}>{canBook ? 'Book inspection' : 'Not available'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  )
}

export default PropertyDetails

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },
  scrollContent: { paddingBottom: 24 },

  notFound: {
    flex: 1,
    backgroundColor: t.bg,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  notFoundTitle: { fontSize: 16, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  notFoundButton: {
    marginTop: 8,
    height: 44,
    paddingHorizontal: 24,
    borderRadius: 22,
    backgroundColor: t.btn,
    justifyContent: 'center',
  },
  notFoundButtonText: { fontSize: 14, fontFamily: 'PlusJakartaSans-SemiBold', color: t.onBtn },

  topBar: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  topRight: { flexDirection: 'row', gap: 10 },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(17,23,38,0.6)',
    borderWidth: 1,
    borderColor: t.w(0.18),
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* Body */
  body: { paddingHorizontal: 20, paddingTop: 6 },
  badgesRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: t.blueSoft,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  verifiedText: { fontSize: 12, fontFamily: 'PlusJakartaSans-SemiBold', color: t.blue },
  typePill: {
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    justifyContent: 'center',
  },
  typeText: { fontSize: 12, fontFamily: 'PlusJakartaSans-SemiBold', color: t.text },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: t.greenSoft,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusPillOff: { backgroundColor: 'rgba(255,133,0,0.14)' },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.green },
  statusDotOff: { backgroundColor: AUTH.orange },
  statusText: { fontSize: 12, fontFamily: 'PlusJakartaSans-SemiBold', color: t.green },
  statusTextOff: { color: AUTH.orange },

  title: {
    fontSize: 24,
    lineHeight: 30,
    fontFamily: 'PlusJakartaSans-Bold',
    color: t.text,
    marginBottom: 8,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
  metaText: { fontSize: 13, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },
  ratingText: { fontSize: 13, fontFamily: 'PlusJakartaSans-Bold', color: t.text },

  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 24 },
  statCard: {
    flex: 1,
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    padding: 14,
    gap: 2,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,133,0,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: { fontSize: 16, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  statLabel: { fontSize: 11, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },

  sectionTitle: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Bold',
    color: t.text,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.w(0.75),
  },

  amenitiesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  amenityPill: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  amenityText: { fontSize: 13, fontFamily: 'PlusJakartaSans-SemiBold', color: t.text },

  /* Fixed bottom bar */
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: t.bgA(0.94),
    borderTopWidth: 1,
    borderTopColor: t.cardBorder,
  },
  priceLabel: { fontSize: 11, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },
  price: { fontSize: 20, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  priceUnit: { fontSize: 12, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },
    actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chatButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: AUTH.orange,
    backgroundColor: 'rgba(255,133,0,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bookButton: {
    height: 50,
    paddingHorizontal: 24,
    borderRadius: 25,
    backgroundColor: AUTH.orange,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bookButtonDim: { opacity: 0.6 },
  bookText: { fontSize: 14, fontFamily: 'PlusJakartaSans-SemiBold', color: "#FFFFFF" },
})