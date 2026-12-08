'use client'

import { loc, tt } from '@/lib/i18n'

/** Un parametro del form Artigiani (GET /artigiani/config → parametri[mestiere]). */
import type { ParamDef } from '@/lib/artigiani'

type CascadeVal = { categoria?: string; elemento?: string }
type SelectVal = { id?: string; text?: string }

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`text-sm border rounded-lg px-3 py-1.5 ${on ? 'border-jobby-accent bg-jobby-accent/10 text-jobby-accent font-medium' : 'border-gray-200'}`}
    >
      {children}
    </button>
  )
}

export default function ParamField({
  def,
  value,
  onChange,
}: {
  def: ParamDef
  value: unknown
  onChange: (v: unknown) => void
}) {
  const label = (
    <p className="block text-sm font-medium">
      {loc(def.label)}
      {def.required && <span className="text-jobby-accent"> *</span>}
    </p>
  )

  if (def.type === 'cascade') {
    const v = (value as CascadeVal) ?? {}
    const cat = def.options?.find((o) => o.id === v.categoria)
    return (
      <div className="space-y-2">
        {label}
        <div className="flex flex-wrap gap-2">
          {def.options?.map((o) => (
            <Chip key={o.id} on={v.categoria === o.id} onClick={() => onChange({ categoria: o.id, elemento: '' })}>
              {loc(o.label)}
            </Chip>
          ))}
        </div>
        {cat?.sub && (
          <div className="flex flex-wrap gap-2 pl-3 border-l-2 border-gray-100">
            {cat.sub.map((s) => (
              <Chip key={s.id} on={v.elemento === s.id} onClick={() => onChange({ ...v, elemento: s.id })}>
                {loc(s.label)}
              </Chip>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (def.type === 'select') {
    const v = (value as SelectVal) ?? {}
    const sel = def.options?.find((o) => o.id === v.id)
    return (
      <div className="space-y-2">
        {label}
        <div className="flex flex-wrap gap-2">
          {def.options?.map((o) => (
            <Chip key={o.id} on={v.id === o.id} onClick={() => onChange(o.needs_text ? { id: o.id, text: '' } : { id: o.id })}>
              {loc(o.label)}
            </Chip>
          ))}
        </div>
        {sel?.needs_text && (
          <input
            className="input"
            placeholder={tt('ui.param.specify')}
            value={v.text ?? ''}
            onChange={(e) => onChange({ ...v, text: e.target.value })}
          />
        )}
      </div>
    )
  }

  if (def.type === 'number') {
    return (
      <div className="space-y-2">
        {label}
        <input
          className="input"
          type="number"
          min={0}
          value={(value as string | number | undefined) ?? ''}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {label}
      <textarea
        className="input min-h-[70px]"
        value={(value as string | undefined) ?? ''}
        onChange={(e) => onChange(e.target.value)}
        maxLength={1000}
      />
    </div>
  )
}
