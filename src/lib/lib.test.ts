import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { classifyDestination, portCountry, shipClass } from './classify'
import {
  NO_FILTERS, adaptFilters, applyFilters, effectivePorts, isOnlyCountry, normalizeNights, selectCountry,
  toggleExcluded, toggleGroup, toggleOnlyCountry, togglePick, togglePort, type Filters,
} from './filters'
import { formatOffer, formatTaxes } from './format'
import { decodeOffers, type EncodedList, type Manifest } from './offers'
import { listOptions } from './options'
import { sortOffers, toCsv } from './table'

const list: EncodedList = {
  id: '2612A',
  tiers: [
    { code: '2612A01', points: 25000, taxes: 'T', offerName: '', pdf: 'one.pdf' },
    { code: '2612A10', points: 400, taxes: 'T', offerName: '', pdf: 'ten.pdf' },
  ],
  dictionaries: {
    ship: ['Oasis Of The Seas', 'Icon Of The Seas', 'Anthem Of The Seas'],
    port: ['Miami, Florida', 'Galveston, Texas', 'Barcelona, Spain', 'Sydney, Australia'],
    itinerary: ['3 Night Bahamas & Perfect Day Cruise', '7 Night Spain & France Cruise', 'New Zealand Cruise'],
    room: ['Balcony - GTY', 'Balcony', 'Interior'],
    offer: ['Cruise Fare For 2 Guests', 'Cruise Fare For 1 Guest'],
    bonus: ['$1,000 FreePlay', ''],
    obc: ['$50'],
  },
  rows: [
    [0, '2027-02-01', 3, 0, 0, 0, 0, 0, 0, 0],
    [0, '2027-01-01', 3, 0, 0, 0, 0, 0, 0, 0],
    [0, '2027-03-01', 3, 1, 1, 0, 1, 0, 0, 0],
    [1, '2027-04-01', 7, 0, 2, 1, 2, 1, 1, 0],
    [1, '2027-05-01', null, 2, 3, 2, 2, 0, 1, 0],
  ],
}
const offers = decodeOffers(list)
const options = listOptions(offers)
const { countries } = options
const run = (changes: Partial<Filters>) => applyFilters(offers, { ...NO_FILTERS, ...changes }, countries)

describe('decoding', () => {
  it('merges rows that differ only by date and sorts the dates', () => {
    expect(offers).toHaveLength(4)
    expect(offers[0].dates).toEqual(['2027-01-01', '2027-02-01'])
    expect(offers[0]).toMatchObject({ roomCategory: 'Balcony', guarantee: 'GTY only', cocoCay: 'Visits CocoCay' })
  })
})

describe('pill selection', () => {
  const all = ['a', 'b', 'c']
  it('follows the All rule', () => {
    const one = togglePick(new Set(), 'a', all)
    expect([...one]).toEqual(['a'])
    expect(togglePick(one, 'a', all).size).toBe(0)
    expect(togglePick(new Set(['a', 'b']), 'c', all).size).toBe(0)
  })
  it('selects and clears whole groups', () => {
    const group = toggleGroup(new Set(['a']), ['a', 'b'], all)
    expect([...group]).toEqual(['a', 'b'])
    expect(toggleGroup(group, ['a', 'b'], all).size).toBe(0)
  })
})

describe('ports', () => {
  it('lists USA first', () => expect([...countries.keys()]).toEqual(['USA', 'Australia', 'Spain']))
  it('excludes every other country with Only and reverses it', () => {
    const only = toggleOnlyCountry(NO_FILTERS, 'Spain', countries)
    expect([...only.excludedCountries]).toEqual(['USA', 'Australia'])
    expect(isOnlyCountry(only, 'Spain', countries)).toBe(true)
    expect(run(only).matches.map((offer) => offer.port)).toEqual(['Barcelona, Spain'])
    expect(toggleOnlyCountry(only, 'Spain', countries).excludedCountries.size).toBe(0)
  })
  it('lets an exclusion override port picks and restores them afterward', () => {
    const picked = togglePort(NO_FILTERS, 'Miami, Florida', countries)
    const excluded = toggleExcluded(picked, 'USA', countries)
    expect(effectivePorts(excluded, countries).size).toBe(0)
    expect(run(excluded).matches.every((offer) => offer.country !== 'USA')).toBe(true)
    expect([...effectivePorts(toggleExcluded(excluded, 'USA', countries), countries)]).toEqual(['Miami, Florida'])
  })
  it('snaps back when every country is excluded', () => {
    let filters: Pick<Filters, 'ports' | 'excludedCountries'> = NO_FILTERS
    for (const country of countries.keys()) filters = toggleExcluded(filters, country, countries)
    expect(filters.excludedCountries.size).toBe(0)
  })
  it('adds a whole country to existing picks', () => {
    const picked = selectCountry(togglePort(NO_FILTERS, 'Miami, Florida', countries), 'USA', countries)
    expect([...picked.ports]).toEqual(['Miami, Florida', 'Galveston, Texas'])
  })
})

describe('filtering', () => {
  it('reports options available under the other filters', () => {
    const { matches, facets } = run({ picks: { ...NO_FILTERS.picks, points: new Set(['400']) } })
    expect(matches).toHaveLength(2)
    expect([...facets.port]).toEqual(['Barcelona, Spain', 'Sydney, Australia'])
    expect([...facets.points].sort()).toEqual(['25000', '400'])
  })
  it('filters by how many guests sail free', () => {
    const { matches } = run({ picks: { ...NO_FILTERS.picks, offer: new Set(['Cruise Fare For 1 Guest']) } })
    expect(matches.map((offer) => offer.port)).toEqual(['Barcelona, Spain'])
    expect(options.picks.offer.map(formatOffer)).toEqual(['1 guest', '2 guests'])
    expect(formatOffer('Something Else')).toBe('Something Else')
  })
  it('handles equal nights and leaves unknown nights out of a narrowed range', () => {
    expect(options.nights).toEqual([3, 7])
    expect(run({ nights: [7, 7] }).matches).toHaveLength(1)
    expect(run({}).matches).toHaveLength(4)
  })
  it('clamps, orders and widens nights', () => {
    expect(normalizeNights([5, 5], [3, 7])).toEqual([5, 5])
    expect(normalizeNights([6, 4], [3, 7])).toEqual([4, 6])
    expect(normalizeNights([-2, 99], [3, 7])).toBeNull()
  })
  it('drops choices another list does not offer', () => {
    const adapted = adaptFilters({ ...NO_FILTERS, ports: new Set(['Atlantis', 'Miami, Florida']), nights: [7, 20] }, options)
    expect([...adapted.ports]).toEqual(['Miami, Florida'])
    expect(adapted.nights).toEqual([7, 7])
  })
})

describe('table', () => {
  it('sorts numerically with blanks last in both directions', () => {
    const nights = (isDescending: boolean) => sortOffers(offers, { key: 'nights', isDescending }).map((offer) => offer.nights)
    expect(nights(false)).toEqual([3, 3, 7, null])
    expect(nights(true)).toEqual([7, 3, 3, null])
  })
  it('exports one quoted line per date', () => {
    const lines = toCsv([offers[0]]).split('\r\n')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toContain('2027-01-01,3,Oasis,Oasis Of The Seas,"Miami, Florida",Bahamas,Yes')
  })
  it('shortens taxes only when the wording is familiar', () => {
    expect(formatTaxes('JUST PAY BETWEEN $34.00 AND $371.18 IN TAXES AND FEES')).toBe('$34.00–$371.18')
    expect(formatTaxes('SOMETHING ELSE')).toBe('SOMETHING ELSE')
  })
})

describe('classification', () => {
  it.each([
    ['7 Night Eastern Carib & Perfect Day Holi', 'Eastern Caribbean'],
    ['6 Night Perfect Day Cococay & South Cari', 'Southern Caribbean'],
    ['4 Night Perfect Day Cococay & Bahamas', 'Bahamas'],
    ['6 Night Caribbean & Perfect Day', 'Other / unclassified'],
    ['5 Night Bermuda & Bahamas Cruise', 'Bermuda'],
    ['12 Night Spain & Azores Transatlanightic', 'Transatlantic / Transpacific / Repositioning'],
    ['7 Night Southbound Alaska & Hubbard Glacier', 'Alaska'],
    ['7 Night Mexican Riviera Cruise', 'Mexican Riviera / Pacific Coastal'],
    ['7 Night Western Mediterranean Cruise', 'Europe: Mediterranean & Iberia'],
    ['7 Night Italy, Spain & French Riviera', 'Europe: Mediterranean & Iberia'],
    ['7 Night Norwegian Fjords Cruise', 'Europe: Northern'],
    ['8 Night Royal Beach Club Lelepa & South', 'Australia / NZ / South Pacific'],
    ['4 Night Weekend Getaway Cruise', 'Other / unclassified'],
  ])('%s', (itinerary, expected) => expect(classifyDestination(itinerary)).toBe(expected))
  it('groups ships by class', () => {
    expect(['Legend Of The Seas', 'Jewel Of The Seas', 'Unknown Of The Seas'].map(shipClass)).toEqual(['Icon', 'Radiance', 'Other'])
  })
  it('maps ports to countries', () => {
    expect(['San Juan, Puerto Rico', 'Honolulu, Oahu, Hawaii', 'Vancouver, British Columbia', 'Southampton, England', 'Singapore'].map(portCountry))
      .toEqual(['USA', 'USA', 'Canada', 'United Kingdom', 'Singapore'])
  })
})

describe('published data', () => {
  const folder = 'public/data'
  const manifest: Manifest = JSON.parse(readFileSync(`${folder}/manifest.json`, 'utf8'))
  it('has a file for every list', () => {
    const files = readdirSync(folder).filter((name) => /^\d{4}[ACD]\.json$/.test(name)).sort()
    expect(files).toEqual(manifest.lists.map(({ id }) => `${id}.json`).sort())
  })
  it.each(manifest.lists)('$id decodes to its manifest count', ({ id, mergedRows, offers: total }) => {
    const decoded = decodeOffers(JSON.parse(readFileSync(`${folder}/${id}.json`, 'utf8')))
    expect(decoded).toHaveLength(mergedRows)
    expect(decoded.reduce((sum, offer) => sum + offer.dates.length, 0)).toBe(total)
    const unknown = [...new Set(decoded.filter((offer) => offer.shipClass === 'Other').map((offer) => offer.ship))]
    if (unknown.length) console.warn(`${id} has ships without a class: ${unknown}`)
  })
})
