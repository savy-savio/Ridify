import { getToken } from '../../lib/api/client'
import {
  LocalProperty,
  SESSION_PREFIX,
  loadAccounts,
  loadProperties,
  saveProperties,
} from '../../lib/api/local-db'

export interface CreatePropertyInput {
  title: string
  propertyType: string
  beds: string
  baths: string
  area: string
  description: string
  state: string
  city: string
  street: string
  rent: string // formatted with commas, e.g. "4,500,000"
  availability: string
  amenities: string[]
  photos: string[] // local file URIs, first one is the cover
}

/**
 * Saves a listing on this device. No request is made to any server.
 * (The admin screens read these same saved listings.)
 */
export async function createProperty(input: CreatePropertyInput) {
  const token = getToken()
  const email = token?.startsWith(SESSION_PREFIX)
    ? token.slice(SESSION_PREFIX.length)
    : ''
  const landlordName = email ? ((await loadAccounts())[email]?.fullName ?? '') : ''

  const property: LocalProperty = {
    id: `local-${Date.now()}`,
    title: input.title.trim(),
    address: [input.street, input.city, input.state]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(', '),
    price: Number(input.rent.replace(/,/g, '')) || 0,
    available: !/occupied|rented|unavailable/i.test(input.availability),
    image: input.photos[0] ?? '',
    bedrooms: Number(input.beds) || 0,
    bathrooms: Number(input.baths) || 0,
    area: Number(input.area) || 0,
    about: input.description.trim(),
    amenities: input.amenities,
    landlordId: email,
    landlordName,
    createdAt: new Date().toISOString(),
  }

  await new Promise((resolve) => setTimeout(resolve, 600))
  await saveProperties([property, ...(await loadProperties())])
  return property
}
