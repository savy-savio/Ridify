/**
 * Account helpers. Nothing here talks to a server: they run on the device.
 */
import { userApi } from './api/user'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// ---------- logged-in devices ----------

export interface LoggedInDevice {
  id: string
  name: string // e.g. "iPhone 14 · Lagos"
  lastActive: number // timestamp (ms)
  isCurrent: boolean
}

// Sample data (matches your design) kept in memory so "Log out" sticks while the app is open.
let devices: LoggedInDevice[] = [
  {
    id: 'device-current',
    name: 'iPhone 14 · Lagos',
    lastActive: Date.now(),
    isCurrent: true,
  },
  {
    id: 'device-2',
    name: 'Tecno Camon 20 · Abuja',
    lastActive: Date.now() - 2 * 24 * 60 * 60 * 1000,
    isCurrent: false,
  },
]

export async function getLoggedInDevices(): Promise<LoggedInDevice[]> {
  // Sample data only: there is no server tracking real sessions.
  await wait(300)
  return devices
}

export async function logOutDevice(id: string): Promise<void> {
  // Sample data only: just removes it from the in-memory list.
  await wait(400)
  devices = devices.filter((d) => d.id !== id)
}

// ---------- delete account ----------

export async function deleteAccount(): Promise<void> {
  // Removes this account (and its password) from the device
  await wait(400)
  await userApi.deleteAccount()
}
