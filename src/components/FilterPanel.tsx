import { SHIP_CLASSES, shipClass } from '../lib/classify'
import {
  countConstrained, isConstrained, toggleGroup,
  type Facets, type Filters, type ListOptions, type PickFilter, type Picks,
} from '../lib/filters'
import { formatOffer, formatPoints } from '../lib/format'
import { NightsFilter } from './NightsFilter'
import { FilterGroup, PickGroup } from './PickGroup'
import { Pill, type Availability } from './Pill'
import { PortFilter } from './PortFilter'

interface FilterPanelProps {
  filters: Filters
  options: ListOptions
  facets: Facets
  onChange: (changes: Partial<Filters>) => void
}

const shortShipName = (ship: string) => ship.replace(/ of the seas$/i, '')

export function FilterPanel({ filters, options, facets, onChange }: FilterPanelProps) {
  const hasFilters = countConstrained(filters) > 0
  const availability = (filter: PickFilter | 'port') => (option: string): Availability => {
    if (!hasFilters || isConstrained(filters, filter)) return undefined
    return facets[filter].has(option) ? 'available' : 'empty'
  }
  const setPicks = (filter: PickFilter) => (picks: Picks) => onChange({ picks: { ...filters.picks, [filter]: picks } })
  const pickGroup = (title: string, filter: PickFilter, format?: (option: string) => string) => (
    <PickGroup
      title={title}
      options={options.picks[filter]}
      picks={filters.picks[filter]}
      availability={availability(filter)}
      format={format}
      onPicks={setPicks(filter)}
    />
  )

  const ships = options.picks.ship
  const shipPicks = filters.picks.ship
  const shipsByClass = SHIP_CLASSES.map((name) => ({ name, members: ships.filter((ship) => shipClass(ship) === name) })).filter(({ members }) => members.length)
  const shipAvailability = availability('ship')

  return (
    <>
      {pickGroup('Earn tier', 'points', (points) => formatPoints(points === 'null' ? null : Number(points)))}
      {pickGroup('Free cruise fare for', 'offer', formatOffer)}
      {options.nights && <NightsFilter bounds={options.nights} value={filters.nights} onChange={(nights) => onChange({ nights })} />}
      {pickGroup('Destination', 'destination')}
      {pickGroup('CocoCay', 'cocoCay')}
      <PortFilter filters={filters} countries={options.countries} availability={availability('port')} onChange={onChange} />
      <FilterGroup title="Ship class">
        <div className="pills">
          <Pill isSelected={shipPicks.size === 0} onClick={() => setPicks('ship')(new Set())}>All</Pill>
          {shipsByClass.map(({ name, members }) => {
            const picked = members.filter((ship) => shipPicks.has(ship)).length
            const states = members.map(shipAvailability)
            return (
              <Pill
                key={name}
                isSelected={picked === members.length ? true : picked ? 'mixed' : false}
                availability={states.includes('available') ? 'available' : states[0]}
                onClick={() => setPicks('ship')(toggleGroup(shipPicks, members, ships))}
              >
                {name}
              </Pill>
            )
          })}
        </div>
      </FilterGroup>
      {pickGroup('Ship', 'ship', shortShipName)}
      {pickGroup('Room category', 'roomCategory')}
      {pickGroup('Room assignment', 'guarantee')}
      <p className="filter-help">GTY means Royal Caribbean assigns your room later. Dotted options still have matches with your other filters.</p>
    </>
  )
}
