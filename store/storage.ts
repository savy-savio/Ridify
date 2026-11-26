import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import type { StateStorage } from 'zustand/middleware'

// Login token: stored in the phone's secure keychain / keystore
export const secureStateStorage: StateStorage = {
  getItem: async (name) => (await SecureStore.getItemAsync(name)) ?? null,
  setItem: async (name, value) => {
    await SecureStore.setItemAsync(name, value)
  },
  removeItem: async (name) => {
    await SecureStore.deleteItemAsync(name)
  },
}

// Everything else (profile cache, onboarding choices)
export const asyncStateStorage: StateStorage = AsyncStorage
