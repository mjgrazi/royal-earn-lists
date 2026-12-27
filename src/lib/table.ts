import { formatDate, formatTaxes } from './format'
import { VISITS_COCOCAY, type Offer } from './offers'

export const PAGE_SIZE = 50

export interface Column {
  key: string
  label: string
  isNumeric?: boolean
  text: (offer: Offer) => string
  sortValue: (offer: Offer) => string | number | null
}

const dollars = (value: string) => Number(value.replace(/[^\d.]/g, '')) || null
const textColumn = (key: string, label: string, text: (offer: Offer) => string): Column => ({
  key,
  label,
  text,
  sortValue: (offer) => text(offer) || null,
})

export const COLUMNS: Column[] = [
  {
    key: 'date',
    label: 'Sail date(s)',
    text: ({ dates }) => (dates.length === 1 ? formatDate(dates[0]) : `${dates.length} dates from ${formatDate(dates[0])}`),
    sortValue: ({ dates }) => dates[0],
  },
  { key: 'nights', label: 'Nights', isNumeric: true, text: ({ nights }) => String(nights ?? ''), sortValue: ({ nights }) => nights },
  textColumn('shipClass', 'Class', ({ shipClass }) => shipClass),
  textColumn('ship', 'Ship', ({ ship }) => ship),
  textColumn('port', 'Departure port', ({ port }) => port),
  textColumn('destination', 'Destination', ({ destination }) => destination),
  textColumn('cocoCay', 'CocoCay', ({ cocoCay }) => (cocoCay === VISITS_COCOCAY ? 'Yes' : '')),
  textColumn('itinerary', 'Itinerary', ({ itinerary }) => itinerary),
  textColumn('room', 'Room category', ({ room }) => room),
  { key: 'points', label: 'Earn points', isNumeric: true, text: ({ points }) => points?.toLocaleString('en-US') ?? '', sortValue: ({ points }) => points },
  textColumn('offer', "What's free", ({ offer }) => offer),
  { key: 'bonus', label: 'NextCruise bonus', isNumeric: true, text: ({ bonus }) => bonus, sortValue: ({ bonus }) => dollars(bonus) },
  { key: 'obc', label: 'NextCruise OBC', isNumeric: true, text: ({ obc }) => obc, sortValue: ({ obc }) => dollars(obc) },
  textColumn('taxes', 'Taxes & fees', ({ taxes }) => formatTaxes(taxes)),
  textColumn('pdf', 'Source PDF', ({ pdf }) => pdf),
]

export interface Sort {
  key: string
  isDescending: boolean
}

/** Sort offers by a column, keeping blanks last and breaking ties by earliest date. */
export function sortOffers(offers: Offer[], { key, isDescending }: Sort): Offer[] {
  const { sortValue } = COLUMNS.find((column) => column.key === key)!
  const direction = isDescending ? -1 : 1
  return offers
    .map((offer) => ({ offer, value: sortValue(offer) }))
    .sort((a, b) => {
      if (a.value !== b.value) {
        if (a.value === null) return 1
        if (b.value === null) return -1
        return a.value < b.value ? -direction : direction
      }
      return a.offer.dates[0] < b.offer.dates[0] ? -1 : a.offer.dates[0] > b.offer.dates[0] ? 1 : 0
    })
    .map(({ offer }) => offer)
}

const quote = (value: string) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value)

/** Export offers with one line per sail date. */
export function toCsv(offers: Offer[]): string {
  const header = ['Sail date', ...COLUMNS.slice(1).map(({ label }) => label)]
  const lines = offers.flatMap((offer) => {
    const values = COLUMNS.slice(1).map(({ key, text }) => (key === 'points' ? String(offer.points ?? '') : text(offer)))
    return offer.dates.map((date) => [date, ...values])
  })
  return [header, ...lines].map((line) => line.map(quote).join(',')).join('\r\n')
}
