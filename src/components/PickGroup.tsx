import type { ReactNode } from 'react'
import { togglePick, type Picks } from '../lib/filters'
import { Pill, type Availability } from './Pill'

interface PickGroupProps {
  title: string
  options: string[]
  picks: Picks
  availability: (option: string) => Availability
  format?: (option: string) => ReactNode
  onPicks: (picks: Picks) => void
}

export function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="filter-group" role="group" aria-label={title}>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

/** A multi-select pill filter with an All pill. */
export function PickGroup({ title, options, picks, availability, format = (option) => option, onPicks }: PickGroupProps) {
  return (
    <FilterGroup title={title}>
      <div className="pills">
        <Pill isSelected={picks.size === 0} onClick={() => onPicks(new Set())}>All</Pill>
        {options.map((option) => (
          <Pill
            key={option}
            isSelected={picks.has(option)}
            availability={availability(option)}
            onClick={() => onPicks(togglePick(picks, option, options))}
          >
            {format(option)}
          </Pill>
        ))}
      </div>
    </FilterGroup>
  )
}
