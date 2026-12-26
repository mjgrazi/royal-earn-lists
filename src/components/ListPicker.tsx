import { LETTER_LABELS, formatMonth } from '../lib/format'
import type { ListSummary } from '../lib/offers'

/** Links to each earn list, grouped visually by month and letter. */
export function ListPicker({ lists, selectedId }: { lists: ListSummary[]; selectedId?: string }) {
  return (
    <nav className="lists" aria-label="Earn lists">
      {lists.map((list) => (
        <a key={list.id} href={`#${list.id}`} aria-current={list.id === selectedId ? 'true' : undefined}>
          <span className="list-month">{formatMonth(list.month)}</span>
          <span className="list-letter">{list.letter} ({LETTER_LABELS[list.letter]})</span>
          <dl>
            {([['offers', list.offers], ['sailings', list.sailings], ['merged rows', list.mergedRows]] as const).map(([label, count]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{count.toLocaleString('en-US')}</dd>
              </div>
            ))}
          </dl>
        </a>
      ))}
    </nav>
  )
}
