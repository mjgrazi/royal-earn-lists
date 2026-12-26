export const DESTINATIONS = [
  'Eastern Caribbean',
  'Western Caribbean',
  'Southern Caribbean',
  'Bahamas',
  'Bermuda',
  'Alaska',
  'Mexican Riviera / Pacific Coastal',
  'Canada & New England',
  'Hawaii',
  'Transatlantic / Transpacific / Repositioning',
  'Europe: Mediterranean & Iberia',
  'Europe: Northern',
  'Asia',
  'Australia / NZ / South Pacific',
  'Other / unclassified',
] as const

export type Destination = (typeof DESTINATIONS)[number]

/** Ordered rules: the first matching pattern wins. */
const DESTINATION_RULES: [RegExp, Destination][] = [
  [/transat|transpac|reposition|\bto\b/i, 'Transatlantic / Transpacific / Repositioning'],
  [/bermuda/i, 'Bermuda'],
  [/\beast(ern)? cari/i, 'Eastern Caribbean'],
  [/\bwest(ern)? cari/i, 'Western Caribbean'],
  [/\bsouth(ern)? cari/i, 'Southern Caribbean'],
  [/\bcarib/i, 'Other / unclassified'],
  [/alaska|hubbard/i, 'Alaska'],
  [/hawaii/i, 'Hawaii'],
  [/canada|new england/i, 'Canada & New England'],
  [/mexican|cabo\b|vallarta|mazatlan|ensenada|catalina|la paz|pacific coastal/i, 'Mexican Riviera / Pacific Coastal'],
  [/new zealand|australia|south pacific|queensland|brisbane|sydney|hobart|tasmania|whitsunday|lelepa|melbourne|fiji/i, 'Australia / NZ / South Pacific'],
  [/japan|okinawa|ishigaki|taipei|taiwan|busan|jeju|seoul|korea|fukuoka|nagasaki|kagoshima|kumamoto|kobe|osaka|tokyo|fuji|beijing|hong kong|vietnam|ho chi minh|chan may|bangkok|penang|phuket|langkawi|klang|singapore/i, 'Asia'],
  [/norw|fjord|hamburg|bruges|rotterdam|paris|northern city|baltic|scandinavia|iceland|ireland|british isles|amsterdam|copenhagen|stockholm|arctic/i, 'Europe: Northern'],
  [/mediterranean|greece|greek|italy|spain|spanish|portugal|morocco|croatia|adriatic|turkey|malta|riviera|canaries|france|cyprus|egypt/i, 'Europe: Mediterranean & Iberia'],
  [/bahamas|coco ?cay|perfect day/i, 'Bahamas'],
]

/** Classify an itinerary by what its name states, without inferring an unstated region. */
export function classifyDestination(itinerary: string): Destination {
  return DESTINATION_RULES.find(([pattern]) => pattern.test(itinerary))?.[1] ?? 'Other / unclassified'
}

export const mentionsCocoCay = (itinerary: string) => /perfect day|coco ?cay/i.test(itinerary)

const SHIPS_BY_CLASS: Record<string, string[]> = {
  Icon: ['Icon', 'Star', 'Legend', 'Hero'],
  Oasis: ['Oasis', 'Allure', 'Harmony', 'Symphony', 'Wonder', 'Utopia'],
  Quantum: ['Quantum', 'Anthem', 'Ovation', 'Spectrum', 'Odyssey'],
  Freedom: ['Freedom', 'Liberty', 'Independence'],
  Voyager: ['Voyager', 'Explorer', 'Adventure', 'Navigator', 'Mariner'],
  Radiance: ['Radiance', 'Brilliance', 'Serenade', 'Jewel'],
  Vision: ['Vision', 'Rhapsody', 'Grandeur', 'Enchantment'],
}

export const SHIP_CLASSES = [...Object.keys(SHIPS_BY_CLASS), 'Other']

export function shipClass(ship: string): string {
  const name = ship.replace(/ of the seas$/i, '')
  return SHIP_CLASSES.find((shipClass) => SHIPS_BY_CLASS[shipClass]?.includes(name)) ?? 'Other'
}

const US_REGIONS = new Set(
  'Alabama,Alaska,California,Florida,Georgia,Hawaii,Louisiana,Maine,Maryland,Massachusetts,New Jersey,New York,Oregon,Pennsylvania,Puerto Rico,Rhode Island,South Carolina,Texas,Virginia,Washington'.split(','),
)
const COUNTRY_BY_REGION: Record<string, string> = {
  'British Columbia': 'Canada',
  Quebec: 'Canada',
  'Nova Scotia': 'Canada',
  England: 'United Kingdom',
  Scotland: 'United Kingdom',
}

export function portCountry(port: string): string {
  const region = port.split(',').at(-1)!.trim()
  return US_REGIONS.has(region) ? 'USA' : (COUNTRY_BY_REGION[region] ?? region)
}
