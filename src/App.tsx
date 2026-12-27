import { useEffect, useState } from 'react'
import { Browser } from './components/Browser'
import { ListPicker } from './components/ListPicker'
import { fetchManifest, fetchOffers, fetchStatus } from './lib/data'
import { NO_FILTERS, adaptFilters, type Filters } from './lib/filters'
import { formatTimestamp } from './lib/format'
import type { Manifest, Offer, Status } from './lib/offers'
import { listOptions } from './lib/options'

const TIP_URL = 'https://venmo.com/u/mikegraziano'

const listFromAddress = () => decodeURIComponent(location.hash.slice(1))

export function App() {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [status, setStatus] = useState<Status | null>(null)
  const [selectedId, setSelectedId] = useState(listFromAddress)
  const [loaded, setLoaded] = useState<{ id: string; offers: Offer[] } | null>(null)
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    fetchManifest().then(setManifest, () => setHasFailed(true))
    fetchStatus().then(setStatus)
    const followAddress = () => setSelectedId(listFromAddress())
    addEventListener('hashchange', followAddress)
    return () => removeEventListener('hashchange', followAddress)
  }, [])

  const list = manifest?.lists.find(({ id }) => id === selectedId) ?? manifest?.lists[0]

  useEffect(() => {
    if (!manifest || !list) return
    let isCurrent = true
    setHasFailed(false)
    fetchOffers(list.id, manifest.lastUpdated).then(
      (offers) => {
        if (!isCurrent) return
        setFilters((current) => adaptFilters(current, listOptions(offers)))
        setLoaded({ id: list.id, offers })
      },
      () => isCurrent && setHasFailed(true),
    )
    return () => {
      isCurrent = false
    }
  }, [manifest, list])

  return (
    <>
      <header className="masthead">
        <h1>Casino Earn Lists</h1>
        <p>Royal Caribbean cruises you can earn with casino points on a single sailing.</p>
        {manifest && (
          <p className="timestamps">
            <span>Last updated {formatTimestamp(manifest.lastUpdated)}</span>
            {status && <span>Last checked {formatTimestamp(status.lastChecked)}{status.complete ? '' : ' (some PDFs could not be checked)'}</span>}
          </p>
        )}
      </header>
      <main>
        {manifest && <ListPicker lists={manifest.lists} selectedId={list?.id} />}
        {hasFailed && (
          <p className="notice" role="alert">
            The earn list didn’t load. Check your connection, then <button onClick={() => location.reload()}>reload the page</button>.
          </p>
        )}
        {!hasFailed && loaded?.id !== list?.id && <p className="notice" role="status">Loading the earn list…</p>}
        {!hasFailed && !manifest && <p className="notice" role="status">Loading…</p>}
        {loaded && loaded.id === list?.id && (
          <Browser key={loaded.id} listId={loaded.id} offers={loaded.offers} filters={filters} onFilters={setFilters} />
        )}
      </main>
      <footer>
        <p>Unofficial. Confirm with your casino host before playing for an offer.</p>
        <a className="tip-link" href={TIP_URL} target="_blank" rel="noreferrer">Find this useful? Leave a tip on Venmo</a>
        <details>
          <summary>About this data</summary>
          <p>
            Data comes from Royal Caribbean’s public PDFs. Some itinerary names are cut off in those PDFs and are shown as printed.
            This site is not affiliated with Royal Caribbean.
          </p>
        </details>
      </footer>
    </>
  )
}
