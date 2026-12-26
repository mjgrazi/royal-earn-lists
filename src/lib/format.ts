import type { ListSummary } from './offers'

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const longDateFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const timestampFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })

export const LETTER_LABELS: Record<ListSummary['letter'], string> = {
  A: '5 nights or less',
  C: '6+ nights',
  D: 'Europe cruises',
}

export const formatDate = (iso: string) => dateFormat.format(new Date(iso))
export const formatLongDate = (iso: string) => longDateFormat.format(new Date(iso))
export const formatTimestamp = (iso: string) => timestampFormat.format(new Date(iso))
export const formatMonth = (yymm: string) => monthFormat.format(new Date(`20${yymm.slice(0, 2)}-${yymm.slice(2)}-01`))
export const formatPoints = (points: number | null) => (points === null ? 'Points not posted' : `${points.toLocaleString('en-US')} pts`)

/** Shorten an offer to the guests it covers when it has the usual wording. */
export const formatOffer = (offer: string) => offer.match(/^Cruise Fare For (\d+ Guests?)$/i)?.[1].toLowerCase() ?? offer

/** Shorten the PDF's taxes sentence to its dollar range when it has the usual shape. */
export function formatTaxes(taxes: string): string {
  const range = taxes.match(/^JUST PAY BETWEEN (\$[\d,.]+) AND (\$[\d,.]+) IN TAXES AND FEES$/i)
  return range ? `${range[1]}–${range[2]}` : taxes
}
