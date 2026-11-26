import React, { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Calendar } from 'react-native-calendars'
import { Feather } from '@expo/vector-icons'
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'
import { useLandlordInspections } from '../../lib/api/queries/inspection'
import { asPerson, asProperty } from '../../lib/api/inspection'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// "YYYY-MM-DD" — same format react-native-calendars uses for dateString
const toKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

interface Inspection {
  id: string
  dateKey: string
  time: string
  name: string
  property: string
}

const today = new Date()


type Marking = {
  marked?: boolean
  dotColor?: string
  selected?: boolean
  selectedColor?: string
}

interface Props {
  visible: boolean
  onClose: () => void
}

const CalendarModal = ({ visible, onClose }: Props) => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const [selectedKey, setSelectedKey] = useState(toKey(today))

    const { data } = useLandlordInspections()

  // Real requests from the server. Declined ones are left off the calendar.
  const INSPECTIONS: Inspection[] = useMemo(
    () =>
      (data ?? [])
        .filter((i) => !['declined', 'rejected', 'cancelled', 'canceled'].includes(String(i.status).toLowerCase()))
        .map((i) => ({
          id: i._id,
          // the date is saved as "2026-11-20T10:00:00.000Z": the first 10 characters are the day
          dateKey: String(i.preferredDate).slice(0, 10),
          time: i.preferredTime,
          name: asPerson(i.inspectorId)?.fullName ?? 'Someone',
          property: asProperty(i.propertyId)?.title ?? 'Property',
        })),
    [data],
  )

  // Start on today every time the popup opens
  useEffect(() => {
    if (visible) setSelectedKey(toKey(today))
  }, [visible])

  const eventCounts = useMemo(() => {
    const map: Record<string, number> = {}
    INSPECTIONS.forEach((i) => {
      map[i.dateKey] = (map[i.dateKey] ?? 0) + 1
    })
    return map
  }, [])

  // Dots on days with inspections + highlight for the selected day
  const markedDates = useMemo(() => {
    const marks: Record<string, Marking> = {}

    Object.keys(eventCounts).forEach((key) => {
      marks[key] = { marked: true, dotColor: '#F57C00' }
    })

    marks[selectedKey] = {
      ...marks[selectedKey],
      selected: true,
      selectedColor: t.primary,
      dotColor: '#FFFFFF',
    }

    return marks
  }, [eventCounts, selectedKey, t.primary])

  const selectedEvents = INSPECTIONS.filter((i) => i.dateKey === selectedKey)
  const selectedDate = new Date(selectedKey + 'T00:00:00')
  const selectedLabel =
    selectedKey === toKey(today)
      ? 'Today'
      : `${WEEKDAYS[(selectedDate.getDay() + 6) % 7]}, ${selectedDate.getDate()} ${MONTHS[selectedDate.getMonth()]}`

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        {/* Inner Pressable stops taps on the card from closing the popup */}
        <Pressable style={styles.card} onPress={() => {}}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={styles.title}>Calendar</Text>
            <Pressable style={styles.closeButton} onPress={onClose} hitSlop={8}>
              <Feather name="x" size={16} color={t.text} />
            </Pressable>
          </View>

          {/* Calendar */}
          <Calendar
            key={t.mode}
            firstDay={1}
            current={selectedKey}
            markedDates={markedDates}
            onDayPress={(day) => setSelectedKey(day.dateString)}
            enableSwipeMonths
            theme={{
              calendarBackground: t.sheet,
              textSectionTitleColor: t.faint,
              dayTextColor: t.text,
              todayTextColor: t.accentText,
              selectedDayBackgroundColor: t.primary,
              selectedDayTextColor: '#FFFFFF',
              textDisabledColor: t.faint,
              arrowColor: t.text,
              monthTextColor: t.text,
              dotColor: '#F57C00',
              selectedDotColor: '#FFFFFF',
              textDayFontFamily: 'PlusJakartaSans-SemiBold',
              textMonthFontFamily: 'PlusJakartaSans-Bold',
              textDayHeaderFontFamily: 'PlusJakartaSans-SemiBold',
              textDayFontSize: 13,
              textMonthFontSize: 15,
              textDayHeaderFontSize: 11,
            }}
          />

          {/* Selected day */}
          <View style={styles.divider} />
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{selectedLabel}</Text>
            <Text style={styles.sectionCount}>
              {selectedEvents.length} {selectedEvents.length === 1 ? 'inspection' : 'inspections'}
            </Text>
          </View>

          <ScrollView
            style={styles.eventsScroll}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.eventsContent}
          >
            {selectedEvents.length === 0 ? (
              <View style={styles.empty}>
                <Feather name="calendar" size={20} color={t.faint} />
                <Text style={styles.emptyText}>No inspections scheduled for this day.</Text>
              </View>
            ) : (
              selectedEvents.map((e) => (
                <View key={e.id} style={styles.eventCard}>
                  <View style={styles.eventAvatar}>
                    <Text style={styles.eventAvatarText}>{e.name.charAt(0)}</Text>
                  </View>
                  <View style={styles.eventInfo}>
                    <Text style={styles.eventName}>{e.name}</Text>
                    <Text style={styles.eventProperty} numberOfLines={1}>
                      {e.property}
                    </Text>
                  </View>
                  <View style={styles.timePill}>
                    <Feather name="clock" size={11} color={t.accentText} />
                    <Text style={styles.timeText}>{e.time}</Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

export default CalendarModal

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: t.scrim,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: t.sheet,
    borderRadius: 24,
    padding: 16,
    maxHeight: '88%',
  },

  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 18, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: t.pale,
    justifyContent: 'center',
    alignItems: 'center',
  },

  divider: { height: 1, backgroundColor: t.fill, marginVertical: 10 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  sectionCount: { fontSize: 12, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },

  eventsScroll: { maxHeight: 190 },
  eventsContent: { gap: 10 },
  eventCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: t.pale,
    borderRadius: 16,
    padding: 10,
  },
  eventAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: t.pale,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventAvatarText: { fontSize: 14, fontFamily: 'PlusJakartaSans-Bold', color: t.text },
  eventInfo: { flex: 1, gap: 2 },
  eventName: { fontSize: 13, fontFamily: 'PlusJakartaSans-SemiBold', color: t.text },
  eventProperty: { fontSize: 11, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: t.orangeSoft,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  timeText: { fontSize: 11, fontFamily: 'PlusJakartaSans-SemiBold', color: t.accentText },

  empty: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 20,
    backgroundColor: t.pale,
    borderRadius: 16,
  },
  emptyText: { fontSize: 12, fontFamily: 'PlusJakartaSans-Regular', color: t.muted },
})