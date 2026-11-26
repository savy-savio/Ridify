export interface Property {
  id: string
  title: string
  type: string
  location: string
  rating: number
  reviews: number
  beds: number
  baths: number
  area: number
  description: string
  amenities: string[]
  price: number // per year, in naira
  images: string[]
  landlord: string
  verified: boolean
}

// No fake listings. Fill this from your API once a browse endpoint exists.
export const PROPERTIES: Record<string, Property> = {}

export const getProperty = (id?: string) => (id ? PROPERTIES[id] : undefined)