import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { normalizeNights, type NightsRange } from '../lib/filters'
import { FilterGroup } from './PickGroup'

interface NightsFilterProps {
  bounds: NightsRange
  value: NightsRange | null
  onChange: (value: NightsRange | null) => void
}

const HANDLES = ['Minimum nights', 'Maximum nights'] as const

function NightsInput({ label, value, bounds, onCommit }: { label: string; value: number; bounds: NightsRange; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft !== null && draft.trim() !== '' && Number.isFinite(Number(draft))) onCommit(Number(draft))
    setDraft(null)
  }
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      min={bounds[0]}
      max={bounds[1]}
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && commit()}
    />
  )
}

/** A two-handle range where overlapping handles separate in the direction of the drag. */
export function NightsFilter({ bounds, value, onChange }: NightsFilterProps) {
  const track = useRef<HTMLDivElement>(null)
  const drag = useRef<{ handle: 0 | 1 | null; startX: number } | null>(null)
  const handles = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)]
  const range = value ?? bounds
  const [lowest, highest] = bounds
  const span = Math.max(1, highest - lowest)
  const position = (nights: number) => `${((nights - lowest) / span) * 100}%`

  /** Move one handle, stopping at the other. */
  const move = (handle: 0 | 1, nights: number) => {
    const next: NightsRange = handle === 0 ? [Math.min(nights, range[1]), range[1]] : [range[0], Math.max(nights, range[0])]
    onChange(normalizeNights(next, bounds))
  }

  /** Apply a typed number, carrying the other end along when they would cross. */
  const type = (handle: 0 | 1, nights: number) => {
    const next: NightsRange = handle === 0 ? [nights, Math.max(nights, range[1])] : [Math.min(nights, range[0]), nights]
    onChange(normalizeNights(next, bounds))
  }

  const nightsAt = (clientX: number) => {
    const { left, width } = track.current!.getBoundingClientRect()
    return Math.round(lowest + Math.min(1, Math.max(0, (clientX - left) / width)) * span)
  }

  const startDrag = (event: PointerEvent) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const nights = nightsAt(event.clientX)
    const distances = range.map((end) => Math.abs(end - nights))
    const isTied = range[0] === range[1] && nights === range[0]
    const handle = isTied ? null : distances[0] < distances[1] || (distances[0] === distances[1] && nights < range[0]) ? 0 : 1
    drag.current = { handle, startX: event.clientX }
    if (handle !== null) {
      handles[handle].current?.focus()
      move(handle, nights)
    }
  }

  const continueDrag = (event: PointerEvent) => {
    if (!drag.current) return
    const nights = nightsAt(event.clientX)
    if (drag.current.handle === null) {
      if (nights === range[0]) return
      drag.current.handle = nights < range[0] ? 0 : 1
      handles[drag.current.handle].current?.focus()
    }
    move(drag.current.handle, nights)
  }

  const endDrag = () => {
    drag.current = null
  }

  const onKeyDown = (handle: 0 | 1) => (event: KeyboardEvent) => {
    const targets: Record<string, number> = {
      ArrowLeft: range[handle] - 1,
      ArrowDown: range[handle] - 1,
      ArrowRight: range[handle] + 1,
      ArrowUp: range[handle] + 1,
      Home: lowest,
      End: highest,
    }
    if (!(event.key in targets)) return
    event.preventDefault()
    move(handle, targets[event.key])
  }

  return (
    <FilterGroup title="Nights">
      <div className="nights">
        <NightsInput label="Minimum nights, typed" value={range[0]} bounds={bounds} onCommit={(nights) => type(0, nights)} />
        <div className="slider" onPointerDown={startDrag} onPointerMove={continueDrag} onPointerUp={endDrag} onPointerCancel={endDrag}>
          <div className="slider-track" ref={track}>
            <div className="slider-range" style={{ left: position(range[0]), width: `${((range[1] - range[0]) / span) * 100}%` }} />
            {([0, 1] as const).map((handle) => (
              <div
                key={handle}
                ref={handles[handle]}
                className="slider-handle"
                role="slider"
                tabIndex={0}
                aria-label={HANDLES[handle]}
                aria-valuemin={handle === 0 ? lowest : range[0]}
                aria-valuemax={handle === 0 ? range[1] : highest}
                aria-valuenow={range[handle]}
                style={{ left: position(range[handle]) }}
                onKeyDown={onKeyDown(handle)}
              />
            ))}
          </div>
        </div>
        <NightsInput label="Maximum nights, typed" value={range[1]} bounds={bounds} onCommit={(nights) => type(1, nights)} />
      </div>
    </FilterGroup>
  )
}
