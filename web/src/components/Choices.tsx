import { useId, type ReactNode } from 'react'

export interface Choice<T extends string> {
  id: T
  label: string
  icon?: ReactNode
}

/** A pill-shaped single choice. Real radio inputs, so arrow keys work for free. */
export function Choices<T extends string>({ label, options, value, onChange }: {
  label: string
  options: Choice<T>[]
  value: T
  onChange: (value: T) => void
}) {
  const name = useId()
  return (
    <fieldset className="flex w-fit max-w-full min-w-0 flex-wrap gap-0.5 rounded-[26px] bg-card p-[5px] shadow-card">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          key={option.id}
          className="relative flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground has-checked:bg-brand-gradient has-checked:text-primary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
        >
          <input
            type="radio"
            name={name}
            checked={option.id === value}
            onChange={() => onChange(option.id)}
            className="absolute inset-0 cursor-pointer appearance-none outline-none"
          />
          {option.icon}
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
