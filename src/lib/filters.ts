import type { Offer } from './offers'

export type PickFilter = 'points' | 'offer' | 'ship' | 'destination' | 'cocoCay' | 'roomCategory' | 'guarantee'
export type FilterName = PickFilter | 'port' | 'nights' | 'search'
export type Picks = ReadonlySet<string>
export type NightsRange = [minimum: number, maximum: number]

/** An empty set means All. A null nights range means the full range. */
export interface Filters {
  picks: Record<PickFilter, Picks>
  ports: Picks
  excludedCountries: Picks
  nights: NightsRange | null
  search: string
}

export type Facets = Record<PickFilter | 'port', Set<string>>

const NONE: Picks = new Set()
export const PICK_FILTERS: PickFilter[] = ['points', 'offer', 'ship', 'destination', 'cocoCay', 'roomCategory', 'guarantee']

export const NO_FILTERS: Filters = {
  picks: { points: NONE, offer: NONE, ship: NONE, destination: NONE, cocoCay: NONE, roomCategory: NONE, guarantee: NONE },
  ports: NONE,
  excludedCountries: NONE,
  nights: null,
  search: '',
}

export const pickValue = (offer: Offer, filter: PickFilter) => String(offer[filter])

/** Collapse a selection to All when it is empty or covers every option. */
export const normalizePicks = (picks: Iterable<string>, options: string[]): Picks => {
  const selected = new Set(picks)
  return options.every((option) => selected.has(option)) ? NONE : selected
}

export function togglePick(picks: Picks, option: string, options: string[]): Picks {
  const next = new Set(picks)
  if (!next.delete(option)) next.add(option)
  return normalizePicks(next, options)
}

/** Select a whole group, or clear it when every member is already selected. */
export function toggleGroup(picks: Picks, group: string[], options: string[]): Picks {
  const next = new Set(picks)
  const isSelected = group.every((option) => next.has(option))
  for (const option of group) isSelected ? next.delete(option) : next.add(option)
  return normalizePicks(next, options)
}

export type PortsByCountry = Map<string, string[]>

type PortFilters = Pick<Filters, 'ports' | 'excludedCountries'>

/** Return port picks that are not overridden by an excluded country. */
export function effectivePorts({ ports, excludedCountries }: PortFilters, countries: PortsByCountry): Picks {
  return new Set([...countries].flatMap(([country, options]) => (excludedCountries.has(country) ? [] : options.filter((port) => ports.has(port)))))
}

const allPorts = (countries: PortsByCountry) => [...countries.values()].flat()

export function togglePort(filters: PortFilters, port: string, countries: PortsByCountry): PortFilters {
  return { ...filters, ports: togglePick(filters.ports, port, allPorts(countries)) }
}

export function selectCountry(filters: PortFilters, country: string, countries: PortsByCountry): PortFilters {
  const excludedCountries = new Set(filters.excludedCountries)
  excludedCountries.delete(country)
  const ports = filters.ports.size
    ? normalizePicks([...filters.ports, ...countries.get(country)!], allPorts(countries))
    : NONE
  return { ports, excludedCountries }
}

export function toggleExcluded(filters: PortFilters, country: string, countries: PortsByCountry): PortFilters {
  return { ...filters, excludedCountries: togglePick(filters.excludedCountries, country, [...countries.keys()]) }
}

export function isOnlyCountry({ excludedCountries }: PortFilters, country: string, countries: PortsByCountry): boolean {
  return countries.size > 1 && !excludedCountries.has(country) && excludedCountries.size === countries.size - 1
}

export function toggleOnlyCountry(filters: PortFilters, country: string, countries: PortsByCountry): PortFilters {
  if (isOnlyCountry(filters, country, countries)) return { ...filters, excludedCountries: NONE }
  const own = new Set(countries.get(country))
  return {
    ports: new Set([...filters.ports].filter((port) => own.has(port))),
    excludedCountries: new Set([...countries.keys()].filter((other) => other !== country)),
  }
}

/** Order a typed or dragged range inside the available bounds, using null for the full range. */
export function normalizeNights([minimum, maximum]: NightsRange, [lowest, highest]: NightsRange): NightsRange | null {
  const clamp = (value: number) => Math.min(highest, Math.max(lowest, Math.round(value)))
  const range: NightsRange = [clamp(Math.min(minimum, maximum)), clamp(Math.max(minimum, maximum))]
  return range[0] === lowest && range[1] === highest ? null : range
}

export function isConstrained(filters: Filters, filter: FilterName): boolean {
  if (filter === 'port') return filters.ports.size > 0 || filters.excludedCountries.size > 0
  if (filter === 'nights') return filters.nights !== null
  if (filter === 'search') return filters.search.trim() !== ''
  return filters.picks[filter].size > 0
}

export const countConstrained = (filters: Filters) =>
  ([...PICK_FILTERS, 'port', 'nights', 'search'] as FilterName[]).filter((filter) => isConstrained(filters, filter)).length

/** Filter offers and find which options would still match under every other filter. */
export function applyFilters(offers: Offer[], filters: Filters, countries: PortsByCountry): { matches: Offer[]; facets: Facets } {
  const facets: Facets = {
    points: new Set(),
    offer: new Set(),
    ship: new Set(),
    destination: new Set(),
    cocoCay: new Set(),
    roomCategory: new Set(),
    guarantee: new Set(),
    port: new Set(),
  }
  const matches: Offer[] = []
  const ports = effectivePorts(filters, countries)
  const terms = filters.search.toLowerCase().split(/\s+/).filter(Boolean)
  const { nights } = filters

  for (const offer of offers) {
    if (nights && (offer.nights === null || offer.nights < nights[0] || offer.nights > nights[1])) continue
    if (!terms.every((term) => offer.searchText.includes(term))) continue

    const failures: (PickFilter | 'port')[] = PICK_FILTERS.filter((filter) => {
      const picks = filters.picks[filter]
      return picks.size > 0 && !picks.has(pickValue(offer, filter))
    })
    if (filters.excludedCountries.has(offer.country) || (ports.size > 0 && !ports.has(offer.port))) failures.push('port')

    if (failures.length === 0) {
      matches.push(offer)
      for (const filter of PICK_FILTERS) facets[filter].add(pickValue(offer, filter))
      facets.port.add(offer.port)
    } else if (failures.length === 1) {
      const [filter] = failures
      facets[filter].add(filter === 'port' ? offer.port : pickValue(offer, filter))
    }
  }
  return { matches, facets }
}

export interface ListOptions {
  picks: Record<PickFilter, string[]>
  countries: PortsByCountry
  nights: NightsRange | null
}

/** Carry filters to another list, dropping choices that list does not offer. */
export function adaptFilters(filters: Filters, options: ListOptions): Filters {
  const keep = (picks: Picks, available: string[]) => normalizePicks(available.filter((option) => picks.has(option)), available)
  const countries = [...options.countries.keys()]
  return {
    ...filters,
    picks: Object.fromEntries(PICK_FILTERS.map((filter) => [filter, keep(filters.picks[filter], options.picks[filter])])) as Filters['picks'],
    ports: keep(filters.ports, allPorts(options.countries)),
    excludedCountries: keep(filters.excludedCountries, countries),
    nights: filters.nights && options.nights ? normalizeNights(filters.nights, options.nights) : null,
  }
}
