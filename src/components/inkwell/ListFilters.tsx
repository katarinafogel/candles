import { Popover, useFieldContext } from '@chakra-ui/react'
import type { SelectProps } from '@shared/components/ui'
import { forwardRef, useCallback, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import { LuChevronDown } from 'react-icons/lu'
import './list.css'

export function InkwellCheck({ label, checked, onChange, mixed = false, showLabel = false, disabled = false }: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  mixed?: boolean
  showLabel?: boolean
  disabled?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (input.current) input.current.indeterminate = mixed
  }, [mixed])
  return (
    <label className="inkwell-check" data-checked={checked || undefined} data-mixed={mixed || undefined}>
      <input ref={input} type="checkbox" disabled={disabled} checked={checked} aria-label={label}
        aria-checked={mixed ? 'mixed' : undefined} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span className="inkwell-check__diamond" aria-hidden="true" />
      {showLabel && <span>{label}</span>}
    </label>
  )
}

type FilterOption = { id: string; label: string }

export function filterInkwellOptions(options: FilterOption[], query: string) {
  const normalize = (text: string) => text.toLowerCase().replace(/ё/g, 'е')
  const term = normalize(query.trim())
  return term ? options.filter((option) => normalize(option.label).includes(term)) : options
}

type SearchSelectProps = {
  label: string
  placeholder: string
  options: FilterOption[]
  values: string[]
  onToggle: (value: string) => void
  onClear?: () => void
  clearLabel?: string
  inputId?: string
  labelledBy?: string
  describedBy?: string
  className?: string
  single?: boolean
  floating?: boolean
  size?: 'sm' | 'md'
  disabled?: boolean
  invalid?: boolean
  required?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  openOnFocus?: boolean
}
export const InkwellSearchSelect = forwardRef<HTMLInputElement, SearchSelectProps>(function InkwellSearchSelect({
  label, placeholder, options, values, onToggle, onClear, clearLabel = placeholder, inputId,
  labelledBy, describedBy, className, single = false, floating = false, size = 'md',
  disabled = false, invalid, required, open: controlledOpen, onOpenChange, openOnFocus = true,
}, ref) {
  const [internalOpen, setInternalOpen] = useState(false)
  const open = !disabled && (controlledOpen ?? internalOpen)
  const setOpen = useCallback((next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next)
    onOpenChange?.(next)
  }, [controlledOpen, onOpenChange])
  const [query, setQuery] = useState('')
  useEffect(() => { if (!open) setQuery('') }, [open])
  const popupId = useId()
  const root = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  useImperativeHandle(ref, () => input.current!, [])
  const selected = options.find((item) => item.id === values[0])?.label
  const summary = values.length > 1 ? `Выбрано: ${values.length}` : selected ?? (values.length ? 'Выбрано: 1' : placeholder)
  const visibleOptions = filterInkwellOptions(options, query)

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
  }, [setOpen])

  function closeAndFocusInput() {
    input.current?.focus()
    close()
  }

  useEffect(() => {
    if (!open) return
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) close()
    }
    document.addEventListener('pointerdown', onOutside)
    return () => document.removeEventListener('pointerdown', onOutside)
  }, [close, open])

  useEffect(() => {
    const anchor = root.current
    const menu = popup.current
    if (floating || !open || !anchor || !menu) return

    const fitMenu = () => {
      const available = document.documentElement.clientWidth - anchor.getBoundingClientRect().left - 16
      menu.style.setProperty('--inkwell-filter-menu-available-width', `${Math.max(0, available)}px`)
    }
    fitMenu()
    const observer = new ResizeObserver(fitMenu)
    observer.observe(anchor)
    if (anchor.parentElement) observer.observe(anchor.parentElement)
    window.addEventListener('resize', fitMenu)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fitMenu)
    }
  }, [floating, open])

  const trigger = (
    <div className="inkwell-filter-trigger" data-open={open || undefined} data-invalid={invalid || undefined}>
      <input ref={input} id={inputId} type="text" autoComplete="off" aria-label={label}
        aria-labelledby={labelledBy} aria-describedby={describedBy} aria-invalid={invalid || undefined}
        aria-required={required || undefined} disabled={disabled}
        aria-controls={open ? popupId : undefined}
        placeholder={open ? 'Найти…' : summary} value={open ? query : ''}
        onFocus={() => { if (openOnFocus) setOpen(true) }} onClick={() => setOpen(true)}
        onChange={(e) => { setQuery(e.currentTarget.value); setOpen(true) }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (!open) setOpen(true)
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (open) popup.current?.querySelector<HTMLInputElement | HTMLButtonElement>('input, button')?.focus()
            else setOpen(true)
          }
        }} />
      <button type="button" disabled={disabled} aria-label={`${label}: ${summary}`} aria-expanded={open}
        aria-controls={open ? popupId : undefined}
        onClick={() => {
          if (open) close()
          else {
            setOpen(true)
            input.current?.focus()
          }
        }}>
        <LuChevronDown aria-hidden="true" />
      </button>
    </div>
  )
  const clear = () => { onClear?.(); closeAndFocusInput() }
  const menu = (
    <div ref={popup} id={popupId} className="inkwell-multifilter__options" role="group" aria-label={label}
      data-floating={floating || undefined}>
      {onClear && !query.trim() && (single
        ? <button type="button" className="inkwell-search-select__option" aria-pressed={!values.length} onClick={clear}>{clearLabel}</button>
        : <InkwellCheck showLabel checked={!values.length} label={clearLabel} onChange={clear} />)}
      {!visibleOptions.length && <p className="inkwell-multifilter__empty" role="status">
        {query.trim() ? 'Ничего не найдено' : 'Нет вариантов'}
      </p>}
      {visibleOptions.map((item) => single
        ? <button key={item.id} type="button" className="inkwell-search-select__option" aria-pressed={values.includes(item.id)}
            onClick={() => { onToggle(item.id); closeAndFocusInput() }}>{item.label}</button>
        : <InkwellCheck key={item.id} showLabel label={item.label} checked={values.includes(item.id)}
            onChange={() => onToggle(item.id)} />)}
    </div>
  )

  return (
    <div className={['inkwell inkwell-multifilter', className].filter(Boolean).join(' ')} ref={root}
      data-floating={floating || undefined} data-open={open || undefined} data-size={size} data-disabled={disabled || undefined}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) close() }}
      onKeyDown={(e) => {
        if (open && !e.defaultPrevented && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          const choices = Array.from(popup.current?.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input, button') ?? [])
          const index = choices.findIndex(choice => choice === e.target)
          if (choices.length) {
            e.preventDefault()
            const step = e.key === 'ArrowDown' ? 1 : -1
            choices[index < 0 ? (step === 1 ? 0 : choices.length - 1) : (index + step + choices.length) % choices.length]?.focus()
          }
        }
        if (open && e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          closeAndFocusInput()
        }
      }}>
      {floating ? (
        <Popover.Root unstyled open={open} autoFocus={false} restoreFocus={false} portalled={false}
          closeOnInteractOutside={false} closeOnEscape={false} ids={{ content: popupId }}
          positioning={{ strategy: 'fixed', placement: 'bottom-start', sameWidth: true, gutter: 6 }}>
          <Popover.Anchor asChild>{trigger}</Popover.Anchor>
          {open && <Popover.Positioner className="inkwell-search-select__positioner">
            <Popover.Content asChild>{menu}</Popover.Content>
          </Popover.Positioner>}
        </Popover.Root>
      ) : <>{trigger}{open && menu}</>}
    </div>
  )
})

export const InkwellMultiFilter = InkwellSearchSelect

/** Adapts the app's existing labelled dropdowns without changing their values or call sites. */
export function WorkshopSearchSelect({ value, onChange, options, placeholder, size }: SelectProps) {
  const field = useFieldContext()
  const canClear = placeholder != null && !options.some(option => option.value === '')
  return <InkwellSearchSelect floating single label={placeholder || 'Выберите вариант'}
    labelledBy={field?.ids.label} describedBy={field?.ariaDescribedby}
    inputId={field?.ids.control} disabled={field?.disabled || field?.readOnly} invalid={field?.invalid}
    required={field?.required} size={size} placeholder={placeholder ?? 'Выберите вариант'}
    options={options.map(option => ({ id: option.value, label: option.label }))}
    values={value == null || (value === '' && !options.some(option => option.value === '')) ? [] : [value]}
    onToggle={onChange} onClear={canClear ? () => onChange('') : undefined} />
}
