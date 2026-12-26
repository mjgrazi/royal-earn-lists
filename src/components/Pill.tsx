import type { ReactNode } from 'react'

export type Availability = 'available' | 'empty' | undefined

interface PillProps {
  children: ReactNode
  isSelected: boolean | 'mixed'
  availability?: Availability
  tone?: 'exclude'
  label?: string
  isDisabled?: boolean
  onClick: () => void
}

/** A toggle whose border shows whether it would still match any offers. */
export function Pill({ children, isSelected, availability, tone, label, isDisabled, onClick }: PillProps) {
  const hint = availability === 'empty' ? 'No matches with the other filters' : undefined
  return (
    <button
      type="button"
      className="pill"
      aria-pressed={isSelected}
      aria-label={label}
      data-availability={isSelected === true ? undefined : availability}
      data-tone={tone}
      title={hint}
      disabled={isDisabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
