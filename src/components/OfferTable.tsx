import type { Offer } from '../lib/offers'
import { COLUMNS, type Sort } from '../lib/table'

interface OfferTableProps {
  offers: Offer[]
  sort: Sort
  onSort: (sort: Sort) => void
  onShowDates: (offer: Offer) => void
}

export function OfferTable({ offers, sort, onSort, onShowDates }: OfferTableProps) {
  const renderCell = (offer: Offer, key: string, text: string) => {
    if (key === 'date') {
      return <button type="button" className="date-button" aria-haspopup="dialog" onClick={() => onShowDates(offer)}>{text}</button>
    }
    if (key === 'pdf') {
      return <a href={offer.pdf} target="_blank" rel="noreferrer" aria-label={`Source PDF, ${offer.points?.toLocaleString('en-US') ?? 'unlisted'} points`}>PDF</a>
    }
    return text
  }

  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Offers">
      <table>
        <thead>
          <tr>
            {COLUMNS.map(({ key, label, isNumeric }) => {
              const isSorted = sort.key === key
              return (
                <th key={key} scope="col" data-numeric={isNumeric} aria-sort={isSorted ? (sort.isDescending ? 'descending' : 'ascending') : undefined}>
                  <button type="button" onClick={() => onSort({ key, isDescending: isSorted && !sort.isDescending })}>
                    {label}
                    <span aria-hidden="true" className="sort-mark">{isSorted ? (sort.isDescending ? '↓' : '↑') : ''}</span>
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {offers.map((offer) => (
            <tr key={offer.id}>
              {COLUMNS.map(({ key, text, isNumeric }) => (
                <td key={key} data-numeric={isNumeric}>{renderCell(offer, key, text(offer))}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
