import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface Profile {
  fullName: string
  email: string
  phone: string
  city: string
  dob: string // DD/MM/YYYY
  gender: string
  about: string
  avatar: string // image URI, empty = use default
}

// Name, email, phone and photo now come from the server (see store/user-store.ts).
// Only city, date of birth, gender and "about you" are kept here, on the phone,
// because the API doesn't have fields for them yet.
export const DEFAULT_PROFILE: Profile = {
  fullName: '',
  email: '',
  phone: '',
  city: '',
  dob: '',
  gender: '',
  about: '',
  avatar: '',
}

const STORAGE_KEY = 'ridify.profile.v1'

interface ProfileContextValue {
  profile: Profile
  loaded: boolean
  updateProfile: (patch: Partial<Profile>) => void
  /** Puts the profile back to its starting values (used when the account is deleted) */
  resetProfile: () => void
}

const ProfileContext = createContext<ProfileContextValue>({
  profile: DEFAULT_PROFILE,
  loaded: false,
  updateProfile: () => {},
  resetProfile: () => {},
})

const ProfileProvider = ({ children }: { children: ReactNode }) => {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (active && raw) {
          try {
            setProfile({ ...DEFAULT_PROFILE, ...JSON.parse(raw) })
          } catch {
            // ignore corrupted data
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!loaded) return
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile)).catch(() => {})
  }, [profile, loaded])

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    // TODO: also send the update to your backend here
    setProfile((prev) => ({ ...prev, ...patch }))
  }, [])

  const resetProfile = useCallback(() => setProfile(DEFAULT_PROFILE), [])

  return (
    <ProfileContext.Provider
      value={{ profile, loaded, updateProfile, resetProfile }}
    >
      {children}
    </ProfileContext.Provider>
  )
}

export const useProfile = () => useContext(ProfileContext)

export default ProfileProvider