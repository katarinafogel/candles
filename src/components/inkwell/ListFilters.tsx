import { useEffect, useId, useRef, useState } from 'react'
import { LuChevronDown } from 'react-icons/lu'
import './list.css'

export function InkwellCheck({ label, checked, onChange, mixed = false, showLabel = false }: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  mixed?: boolean
  showLabel?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (input.current) input.current.indeterminate = mixed
  }, [mixed])
  return (
    <label className="inkwell-check" data-checked={checked || undefined} data-mixed={mixed || undefined}>
      <input ref={input} type="checkbox" checked={checked} aria-label={label}
        aria-checked={mixed ? 'mixed' : undefined} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span className="inkwell-check__diamond" aria-hidden="true" />
      {showLabel && <span>{label}</span>}
    </label>
  )
}

export function InkwellMultiFilter({ label, placeholder, options, values, onToggle, onClear }: {
  label: string
  placeholder: string
  options: { id: string; label: string }[]
  values: string[]
  onToggle: (value: string) => void
  onClear?: () => void
}) {
  const [open, setOpen] = useState(false)
  const popupId = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const selected = options.find((item) => item.id === values[0])?.label
  useEffect(() => {
    if (!open) return
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onOutside)
    return () => document.removeEventListener('pointerdown', onOutside)
  }, [open])

  return (
    <div className="inkwell-multifilter" ref={root}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.stopPropagation()
          setOpen(false)
          trigger.current?.focus()
        }
      }}>
      <button ref={trigger} type="button" className="inkwell-filter-trigger" aria-expanded={open}
        aria-label={label + (values.length ? ': выбрано ' + values.length : '')}
        aria-controls={open ? popupId : undefined} onClick={() => setOpen(!open)}>
        <span>{values.length > 1 ? `Выбрано: ${values.length}` : values.length ? selected ?? 'Выбрано: 1' : placeholder}</span>
        <LuChevronDown aria-hidden="true" />
      </button>
      {open && <div id={popupId} className="inkwell-multifilter__options" role="group" aria-label={label}>
        {onClear && <InkwellCheck showLabel checked={!values.length} label={placeholder}
          onChange={() => { onClear(); setOpen(false); trigger.current?.focus() }} />}
        {!options.length && <p className="inkwell-multifilter__empty">Нет вариантов</p>}
        {options.map((item) => <InkwellCheck key={item.id} showLabel label={item.label}
          checked={values.includes(item.id)} onChange={() => onToggle(item.id)} />)}
      </div>}
    </div>
  )
}
