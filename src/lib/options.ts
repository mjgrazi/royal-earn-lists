import { DESTINATIONS } from './classify'
import { PICK_FILTERS, pickValue, type ListOptions, type PickFilter } from './filters'
import { ASSIGNED_ONLY, GTY_ONLY, NO_COCOCAY, VISITS_COCOCAY, type Offer } from './offers'

const FIXED_ORDER: Partial<Record<PickFilter, readonly string[]>> = {
  destination: DESTINATIONS,
  cocoCay: [VISITS_COCOCAY, NO_COCOCAY],
  guarantee: [GTY_ONLY, ASSIGNED_ONLY],
}

/** List every filter option that occurs in a list, in display order. */
export function listOptions(offers: Offer[]): ListOptions {
  const picks = Object.fromEntries(
    PICK_FILTERS.map((filter) => {
      const values = new Set(offers.map((offer) => pickValue(offer, filter)))
      const fixed = FIXED_ORDER[filter]
      if (fixed) return [filter, fixed.filter((value) => values.has(value))]
      return [filter, filter === 'points' ? [...values].sort((a, b) => Number(b) - Number(a)) : [...values].sort()]
    }),
  ) as ListOptions['picks']

  const portSets = Map.groupBy(offers, (offer) => offer.country)
  const countries = new Map(
    [...portSets]
      .sort(([a], [b]) => Number(b === 'USA') - Number(a === 'USA') || a.localeCompare(b))
      .map(([country, group]) => [country, [...new Set(group.map((offer) => offer.port))].sort()]),
  )
  const nights = offers.flatMap((offer) => offer.nights ?? [])
  return { picks, countries, nights: nights.length ? [Math.min(...nights), Math.max(...nights)] : null }
}
