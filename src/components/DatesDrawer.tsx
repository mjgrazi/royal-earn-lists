import { useEffect, useRef } from 'react'
import { formatLongDate, formatPoints } from '../lib/format'
import type { Offer } from '../lib/offers'

/** Lists every sail date for a merged row. */
export function DatesDrawer({ offer, onClose }: { offer: Offer; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="drawer"
      aria-labelledby="drawer-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="drawer-content">
        <div className="drawer-heading">
          <h2 id="drawer-title">{offer.dates.length === 1 ? '1 sail date' : `${offer.dates.length} sail dates`}</h2>
          <button type="button" className="button" onClick={onClose}>Close</button>
        </div>
        <p>
          <strong>{offer.ship}</strong>
          <br />
          {offer.itinerary}
          <br />
          From {offer.port}
          <br />
          {offer.room}, {formatPoints(offer.points)}
        </p>
        <ol>
          {offer.dates.map((date) => (
            <li key={date}><time dateTime={date}>{formatLongDate(date)}</time></li>
          ))}
        </ol>
      </div>
    </dialog>
  )
}
