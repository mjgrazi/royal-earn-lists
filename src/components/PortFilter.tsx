import {
  effectivePorts, isOnlyCountry, selectCountry, toggleExcluded, toggleOnlyCountry, togglePort,
  type Filters, type PortsByCountry,
} from '../lib/filters'
import { FilterGroup } from './PickGroup'
import { Pill, type Availability } from './Pill'

interface PortFilterProps {
  filters: Filters
  countries: PortsByCountry
  availability: (port: string) => Availability
  onChange: (changes: Partial<Filters>) => void
}

export function PortFilter({ filters, countries, availability, onChange }: PortFilterProps) {
  const activePorts = effectivePorts(filters, countries)
  const others = [...countries.keys()].filter((country) => country !== 'USA')
  const excludedCount = others.filter((country) => filters.excludedCountries.has(country)).length
  const pickedCount = others.flatMap((country) => countries.get(country)!).filter((port) => activePorts.has(port)).length
  const hints = [excludedCount && `${excludedCount} excluded`, pickedCount && `${pickedCount} picked`].filter(Boolean)

  const renderCountry = (country: string) => {
    const ports = countries.get(country)!
    const isExcluded = filters.excludedCountries.has(country)
    const isWhole = !isExcluded && (activePorts.size === 0 || ports.every((port) => activePorts.has(port)))
    return (
      <div className="country" key={country} role="group" aria-label={country} data-excluded={isExcluded || undefined}>
        <div className="country-header">
          <h4>{country}</h4>
          <Pill isSelected={isWhole} label={`All ${country} ports`} onClick={() => onChange(selectCountry(filters, country, countries))}>All</Pill>
          <Pill isSelected={isExcluded} tone="exclude" label={`Exclude ${country}`} onClick={() => onChange(toggleExcluded(filters, country, countries))}>✕ Exclude</Pill>
          <Pill isSelected={isOnlyCountry(filters, country, countries)} label={`Only ${country}`} onClick={() => onChange(toggleOnlyCountry(filters, country, countries))}>Only</Pill>
        </div>
        <div className="pills">
          {ports.map((port) => (
            <Pill
              key={port}
              isSelected={activePorts.has(port)}
              isDisabled={isExcluded}
              availability={availability(port)}
              onClick={() => onChange(togglePort(filters, port, countries))}
            >
              {country === 'USA' ? port : port.replace(/, [^,]+$/, '')}
            </Pill>
          ))}
        </div>
      </div>
    )
  }

  return (
    <FilterGroup title="Departure port">
      <div className="pills">
        <Pill
          isSelected={filters.ports.size === 0 && filters.excludedCountries.size === 0}
          label="All departure ports"
          onClick={() => onChange({ ports: new Set(), excludedCountries: new Set() })}
        >
          All
        </Pill>
      </div>
      {countries.has('USA') && renderCountry('USA')}
      {others.length > 0 && (
        <details>
          <summary>
            Other countries ({others.length}){hints.map((hint) => ` · ${hint}`)}
          </summary>
          {others.map(renderCountry)}
        </details>
      )}
    </FilterGroup>
  )
}
