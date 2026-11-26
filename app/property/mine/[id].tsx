import React from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons'
import { Href, Stack, router, useLocalSearchParams } from 'expo-router'
import { AUTH, AuthBackground } from '../../../components/auth/auth-ui'
import { getErrorMessage } from '../../../lib/api/client'
import { amenityLabels, availabilityToStatus } from '../../../lib/api/landlord'
import { useMyProperties, useProperty } from '../../../lib/api/queries/property'
import { allImages, allVideos, mediaFromRecord, playableVideo } from '../../../lib/image'
import { PropertyMediaCarousel } from '../../../components/property/media-carousel'
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const HERO_HEIGHT = 320

/** The full record from getSingleProperty (the server sends text for some numbers) */
interface FullProperty {
  _id: string
  title: string
  propertyType?: string
  category?: string
  beds?: number | string
  baths?: number | string
  area?: number | string
  description?: string
  state?: string
  city?: string
  streetAddress?: string
  rent?: number | string
  status?: string
  availability?: string
  archive?: boolean
  gallery?: unknown
  images?: unknown // other names the server may use for the photos
  photos?: unknown
  video?: unknown
  amenities?: string[]
  totalViews?: number
  uniqueViews?: number
  createdAt?: string
}

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)
const toNumber = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? n : 0
}
const optNumber = (v: unknown) =>
  v === undefined || v === null || v === '' ? undefined : toNumber(v)
const formatPrice = (n: number) =>
  `₦${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
const formatDate = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

const LandlordPropertyDetails = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const { id } = useLocalSearchParams<{ id: string }>()
  const q = useProperty(id)
  const p = (q.data ?? null) as unknown as FullProperty | null

  const insets = useSafeAreaInsets()
  const myList = useMyProperties() // the list rows also carry the photos

  if (!p) {
    return (
      <View style={[styles.notFound, { paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
        <AuthBackground />
        {q.isLoading ? (
          <>
            <ActivityIndicator color={AUTH.orange} />
            <Text style={styles.notFoundTitle}>Loading property…</Text>
          </>
        ) : (
          <>
            <Feather name={q.isError ? 'wifi-off' : 'home'} size={28} color={t.muted} />
            <Text style={styles.notFoundTitle}>
              {q.isError ? 'Couldn’t load this property' : 'Property not found'}
            </Text>
            {q.isError && <Text style={styles.metaText}>{getErrorMessage(q.error)}</Text>}
            {q.isError && (
              <Pressable style={styles.notFoundButton} onPress={() => q.refetch()}>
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

  // photos and videos: the usual fields first, then a search of the whole record,
  // then the same property in the landlord's list
  const found = mediaFromRecord(p)
  const listRow = (myList.data ?? []).find((r) => r._id === p._id)
  let images = allImages([p.gallery, p.images, p.photos])
  if (images.length === 0) images = found.images
  if (images.length === 0) images = allImages(listRow?.gallery)
  let videoLinks = allVideos(p.video)
  if (videoLinks.length === 0) videoLinks = found.videos
  const videos = videoLinks.map(playableVideo)
  if (__DEV__ && images.length === 0) {
    // shows in the Metro terminal: tells us where the server put the photos
    console.log('[landlord property] no photos found. keys =', Object.keys(p), 'gallery =', JSON.stringify(p.gallery))
  }
  const amenities = (p.amenities ?? []).map((a) => amenityLabels([a])[0] ?? titleCase(a))
  const status = availabilityToStatus(p.status ?? p.availability)
  const statusColor =
    status === 'Available' ? t.green : status === 'Unavailable' ? t.red : t.blue
  const address = [p.streetAddress, p.city, p.state].filter(Boolean).join(', ')
  const type = p.propertyType ? titleCase(p.propertyType) : ''
  const category = p.category ? titleCase(p.category) : ''

  const facts = [
    optNumber(p.beds) != null && { icon: 'bed-outline', value: String(optNumber(p.beds)), label: 'Bedrooms' },
    optNumber(p.baths) != null && { icon: 'shower', value: String(optNumber(p.baths)), label: 'Bathrooms' },
    optNumber(p.area) != null && { icon: 'ruler', value: `${optNumber(p.area)} m²`, label: 'Area' },
  ].filter(Boolean) as { icon: 'bed-outline' | 'shower' | 'ruler'; value: string; label: string }[]

  const edit = () =>
    router.push({
      pathname: '/landlarddashboard/upload',
      params: { id: p._id },
    } as unknown as Href)

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="light" translucent backgroundColor="transparent" />
      <AuthBackground />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Photos and videos in one carousel (tap a photo or video to see it full screen) */}
        <PropertyMediaCarousel images={images} videos={videos} height={HERO_HEIGHT} fullscreen />

        {/* Details */}
        <View style={styles.body}>
          <View style={styles.badgesRow}>
            <View style={[styles.statusPill, { backgroundColor: t.card, borderWidth: 1, borderColor: statusColor }]}>
              <Text style={[styles.statusPillText, { color: statusColor }]}>{status}</Text>
            </View>
            {!!type && (
              <View style={styles.typePill}>
                <Text style={styles.typeText}>{type}</Text>
              </View>
            )}
            {!!category && category !== type && (
              <View style={styles.typePill}>
                <Text style={styles.typeText}>{category}</Text>
              </View>
            )}
          </View>

          <Text style={styles.title}>{p.title}</Text>

          {!!address && (
            <View style={styles.metaRow}>
              <Feather name="map-pin" size={13} color={t.muted} />
              <Text style={styles.addressText}>{address}</Text>
            </View>
          )}
          {!!formatDate(p.createdAt) && (
            <View style={styles.metaRow}>
              <Feather name="calendar" size={13} color={t.muted} />
              <Text style={styles.metaText}>Listed {formatDate(p.createdAt)}</Text>
            </View>
          )}

          {/* Facts */}
          {facts.length > 0 && (
            <View style={styles.statsRow}>
              {facts.map((s) => (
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

          {/* Views */}
          <View style={styles.viewsRow}>
            <View style={styles.viewsCard}>
              <Text style={styles.statValue}>{p.totalViews ?? 0}</Text>
              <Text style={styles.statLabel}>Total views</Text>
            </View>
            <View style={styles.viewsCard}>
              <Text style={styles.statValue}>{p.uniqueViews ?? 0}</Text>
              <Text style={styles.statLabel}>Unique viewers</Text>
            </View>
          </View>

          {/* About */}
          {!!p.description && (
            <>
              <Text style={styles.sectionTitle}>About this home</Text>
              <Text style={styles.description}>{p.description}</Text>
            </>
          )}

          {/* Amenities */}
          {amenities.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Amenities</Text>
              <View style={styles.amenitiesGrid}>
                {amenities.map((a) => (
                  <View key={a} style={styles.amenityPill}>
                    <Feather name="check" size={14} color={t.green} />
                    <Text style={styles.amenityText}>{a}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {p.archive && (
            <View style={styles.notice}>
              <Text style={styles.metaText}>
                This listing is archived, so renters can’t see it. Unarchive it from the
                Listings tab to show it again.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Floating back button */}
      <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable style={styles.circleButton} onPress={() => router.back()}>
          <Feather name="chevron-left" size={20} color={'#FFFFFF'} />
        </Pressable>
      </View>

      {/* Fixed bottom bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View>
          <Text style={styles.priceLabel}>Rent</Text>
          <Text style={styles.price}>
            {formatPrice(toNumber(p.rent))}
            <Text style={styles.priceUnit}>/year</Text>
          </Text>
        </View>

        <Pressable style={styles.bookButton} onPress={edit}>
          <Feather name="edit-2" size={16} color="#FFFFFF" />
          <Text style={styles.bookText}>Edit listing</Text>
        </Pressable>
      </View>
    </View>
  )
}

export default LandlordPropertyDetails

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

  /* Success sheet */
  sheetContent: { alignItems: 'center', paddingTop: 8 },
  successCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: t.greenSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  sheetTitle: { fontSize: 20, fontFamily: 'PlusJakartaSans-Bold', color: t.text, marginBottom: 8 },
  sheetBody: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    fontFamily: 'PlusJakartaSans-Regular',
    color: t.muted,
    marginBottom: 22,
    paddingHorizontal: 12,
  },
  sheetButton: {
    alignSelf: 'stretch',
    height: 56,
    borderRadius: 28,
    backgroundColor: t.btn,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetButtonText: {
    fontSize: 13,
    letterSpacing: 2,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: t.onBtn,
  },

  statusPill: {
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    justifyContent: 'center',
  },
  statusPillText: { fontSize: 12, fontFamily: 'PlusJakartaSans-SemiBold' },
  addressText: { fontSize: 13, fontFamily: 'PlusJakartaSans-Regular', color: t.muted, flex: 1 },
  viewsRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  viewsCard: {
    flex: 1,
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    padding: 14,
    gap: 2,
  },
  notice: {
    marginTop: 18,
    padding: 14,
    borderRadius: 18,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
})