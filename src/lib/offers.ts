import { classifyDestination, mentionsCocoCay, portCountry, shipClass } from './classify'

export interface ListSummary {
  id: string
  month: string
  letter: 'A' | 'C' | 'D'
  offers: number
  sailings: number
  mergedRows: number
  issues: string[]
}

export interface Manifest {
  version: number
  lastUpdated: string
  lists: ListSummary[]
}

export interface Status {
  lastChecked: string
  complete: boolean
}

type EncodedRow = [
  tier: number,
  date: string,
  nights: number | null,
  ship: number,
  port: number,
  itinerary: number,
  room: number,
  offer: number,
  bonus: number,
  obc: number,
]

export interface EncodedList {
  id: string
  tiers: { code: string; points: number | null; taxes: string; offerName: string; pdf: string }[]
  dictionaries: Record<'ship' | 'port' | 'itinerary' | 'room' | 'offer' | 'bonus' | 'obc', string[]>
  rows: EncodedRow[]
}

export interface Offer {
  id: string
  dates: string[]
  nights: number | null
  ship: string
  shipClass: string
  port: string
  country: string
  destination: string
  cocoCay: string
  itinerary: string
  room: string
  roomCategory: string
  guarantee: string
  points: number | null
  offer: string
  bonus: string
  obc: string
  taxes: string
  pdf: string
  searchText: string
}

export const VISITS_COCOCAY = 'Visits CocoCay'
export const NO_COCOCAY = 'No mention'
export const GTY_ONLY = 'GTY only'
export const ASSIGNED_ONLY = 'Assigned only'

const GTY_SUFFIX = / - GTY$/i

/** Decode a list, merging rows that differ only by sail date. */
export function decodeOffers({ tiers, dictionaries, rows }: EncodedList): Offer[] {
  const merged = new Map<string, Offer>()
  for (const [tierIndex, date, nights, ...positions] of rows) {
    const id = [tierIndex, nights, ...positions].join('|')
    const existing = merged.get(id)
    if (existing) {
      existing.dates.push(date)
      continue
    }
    const tier = tiers[tierIndex]
    const [shipAt, portAt, itineraryAt, roomAt, offerAt, bonusAt, obcAt] = positions
    const ship = dictionaries.ship[shipAt]
    const port = dictionaries.port[portAt]
    const itinerary = dictionaries.itinerary[itineraryAt]
    const room = dictionaries.room[roomAt]
    const destination = classifyDestination(itinerary)
    merged.set(id, {
      id,
      dates: [date],
      nights,
      ship,
      shipClass: shipClass(ship),
      port,
      country: portCountry(port),
      destination,
      cocoCay: mentionsCocoCay(itinerary) ? VISITS_COCOCAY : NO_COCOCAY,
      itinerary,
      room,
      roomCategory: room.replace(GTY_SUFFIX, ''),
      guarantee: GTY_SUFFIX.test(room) ? GTY_ONLY : ASSIGNED_ONLY,
      points: tier.points,
      offer: dictionaries.offer[offerAt],
      bonus: dictionaries.bonus[bonusAt],
      obc: dictionaries.obc[obcAt],
      taxes: tier.taxes,
      pdf: tier.pdf,
      searchText: [ship, port, itinerary, destination, room, dictionaries.offer[offerAt]].join(' ').toLowerCase(),
    })
  }
  const offers = [...merged.values()]
  for (const offer of offers) offer.dates.sort()
  return offers
}
