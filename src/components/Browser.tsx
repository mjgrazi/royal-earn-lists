import { useEffect, useMemo, useRef, useState } from 'react'
import { NO_FILTERS, applyFilters, countConstrained, type Filters } from '../lib/filters'
import type { Offer } from '../lib/offers'
import { listOptions } from '../lib/options'
import { PAGE_SIZE, sortOffers, toCsv, type Sort } from '../lib/table'
import { DatesDrawer } from './DatesDrawer'
import { FilterPanel } from './FilterPanel'
import { OfferTable } from './OfferTable'

interface BrowserProps {
  listId: string
  offers: Offer[]
  filters: Filters
  onFilters: (filters: Filters) => void
}

function downloadCsv(name: string, offers: Offer[]) {
  const address = URL.createObjectURL(new Blob(['\uFEFF', toCsv(offers)], { type: 'text/csv;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href: address, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(address), 1000)
}

export function Browser({ listId, offers, filters, onFilters }: BrowserProps) {
  const [sort, setSort] = useState<Sort>({ key: 'date', isDescending: false })
  const [page, setPage] = useState(0)
  const [isFilterOpen, setIsFilterOpen] = useState(false)
  const [datesFor, setDatesFor] = useState<Offer | null>(null)
  const filterButton = useRef<HTMLButtonElement>(null)
  const results = useRef<HTMLElement>(null)

  const options = useMemo(() => listOptions(offers), [offers])
  const { matches, facets } = useMemo(() => applyFilters(offers, filters, options.countries), [offers, filters, options])
  const sorted = useMemo(() => sortOffers(matches, sort), [matches, sort])

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const activeCount = countConstrained(filters)
  const rowLabel = `${sorted.length.toLocaleString('en-US')} ${sorted.length === 1 ? 'row' : 'rows'}`

  const change = (changes: Partial<Filters>) => {
    onFilters({ ...filters, ...changes })
    setPage(0)
  }
  const closeFilters = () => {
    setIsFilterOpen(false)
    filterButton.current?.focus()
  }
  const goTo = (next: number) => {
    setPage(next)
    results.current?.querySelector('.table-scroll')?.scrollTo({ top: 0 })
    results.current?.scrollIntoView({ block: 'start' })
  }

  useEffect(() => {
    document.body.classList.toggle('has-open-filters', isFilterOpen)
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && closeFilters()
    if (isFilterOpen) addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.classList.remove('has-open-filters')
      removeEventListener('keydown', closeOnEscape)
    }
  }, [isFilterOpen])

  const pages = [
    { label: 'First', target: 0, isDisabled: page === 0 },
    { label: 'Prev', target: page - 1, isDisabled: page === 0 },
    { label: 'Next', target: page + 1, isDisabled: page >= pageCount - 1 },
    { label: 'Last', target: pageCount - 1, isDisabled: page >= pageCount - 1 },
  ]

  return (
    <div className="browser">
      <aside className="filters" data-open={isFilterOpen || undefined} aria-label="Filters">
        <div className="filters-heading">
          <h2>Filters</h2>
          <button type="button" className="button" disabled={activeCount === 0} onClick={() => change(NO_FILTERS)}>Clear all</button>
        </div>
        <FilterPanel filters={filters} options={options} facets={facets} onChange={change} />
        <button type="button" className="button button-primary show-results" onClick={closeFilters}>Show {rowLabel}</button>
      </aside>

      <section className="results" ref={results} aria-label="Results">
        <div className="toolbar">
          <input
            type="search"
            aria-label="Search ship, port, itinerary, or room"
            placeholder="Search ship, port, itinerary, room"
            value={filters.search}
            onChange={(event) => change({ search: event.target.value })}
          />
          <button type="button" ref={filterButton} className="button filter-toggle" aria-expanded={isFilterOpen} onClick={() => setIsFilterOpen(true)}>
            Filters{activeCount ? ` (${activeCount})` : ''}
          </button>
          <button type="button" className="button" disabled={!sorted.length} onClick={() => downloadCsv(`${listId}${activeCount ? '-filtered' : ''}.csv`, sorted)}>
            Download CSV
          </button>
          <p role="status">{rowLabel}{activeCount ? ` of ${offers.length.toLocaleString('en-US')}` : ''}</p>
        </div>

        {sorted.length ? (
          <>
            <OfferTable
              offers={sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)}
              sort={sort}
              onSort={(next) => {
                setSort(next)
                setPage(0)
              }}
              onShowDates={setDatesFor}
            />
            <nav className="pagination" aria-label="Pages">
              {pages.slice(0, 2).map(({ label, target, isDisabled }) => (
                <button key={label} type="button" className="button" disabled={isDisabled} onClick={() => goTo(target)}>{label}</button>
              ))}
              <span>Page {page + 1} of {pageCount}</span>
              {pages.slice(2).map(({ label, target, isDisabled }) => (
                <button key={label} type="button" className="button" disabled={isDisabled} onClick={() => goTo(target)}>{label}</button>
              ))}
            </nav>
          </>
        ) : (
          <div className="notice">
            <p>No offers match every filter you’ve set.</p>
            <button type="button" className="button" onClick={() => change(NO_FILTERS)}>Clear all filters</button>
          </div>
        )}
      </section>
      {datesFor && <DatesDrawer offer={datesFor} onClose={() => setDatesFor(null)} />}
    </div>
  )
}
