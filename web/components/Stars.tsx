'use client'

export default function Stars({
  value,
  onChange,
  size = 'text-2xl',
}: {
  value: number
  onChange?: (v: number) => void
  size?: string
}) {
  return (
    <div className="flex gap-1" role={onChange ? 'radiogroup' : undefined} aria-label="Valutazione">
      {[1, 2, 3, 4, 5].map((i) =>
        onChange ? (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={i === value}
            aria-label={`${i} stell${i === 1 ? 'a' : 'e'}`}
            onClick={() => onChange(i)}
            className={`${size} leading-none ${i <= value ? 'text-amber-400' : 'text-gray-300'}`}
          >
            ★
          </button>
        ) : (
          <span key={i} aria-hidden className={`${size} leading-none ${i <= value ? 'text-amber-400' : 'text-gray-300'}`}>
            ★
          </span>
        ),
      )}
    </div>
  )
}
