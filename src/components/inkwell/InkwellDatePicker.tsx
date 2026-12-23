import { DatePicker, parseDate, useDatePickerContext } from '@chakra-ui/react'
import { forwardRef, useId } from 'react'
import { nowLocal } from '@shared/lib/dates'
import chevron from './assets/detail-chevron.svg'
import './inkwell-date-picker.css'

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const monthName = new Intl.DateTimeFormat('ru', { month: 'long', timeZone: 'UTC' })

function CalendarDays() {
  const calendar = useDatePickerContext()
  const first = calendar.visibleRange.start
  const month = monthName.format(first.toDate('UTC'))
  return (
    <DatePicker.View view="day">
      <DatePicker.ViewControl className="inkwell-calendar__header">
        <DatePicker.PrevTrigger>‹</DatePicker.PrevTrigger>
        <span aria-live="polite">{month[0].toUpperCase() + month.slice(1)} {first.year}</span>
        <DatePicker.NextTrigger>›</DatePicker.NextTrigger>
      </DatePicker.ViewControl>
      <DatePicker.Table className="inkwell-calendar__days">
        <DatePicker.TableHead>
          <DatePicker.TableRow>{weekdays.map(day => <DatePicker.TableHeader key={day}>{day}</DatePicker.TableHeader>)}</DatePicker.TableRow>
        </DatePicker.TableHead>
        <DatePicker.TableBody>
          {calendar.weeks.map(week => (
            <DatePicker.TableRow key={week[0].toString()}>
              {week.map(day => (
                <DatePicker.TableCell key={day.toString()} value={day}>
                  <DatePicker.TableCellTrigger asChild><button type="button">{day.day}</button></DatePicker.TableCellTrigger>
                </DatePicker.TableCell>
              ))}
            </DatePicker.TableRow>
          ))}
        </DatePicker.TableBody>
      </DatePicker.Table>
    </DatePicker.View>
  )
}

type Props = {
  label: string
  labelClassName?: string
  value: string
  onChange: (date: string) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  disabled?: boolean
  error?: string
}

/** Single local calendar day, passed to consumers as YYYY-MM-DD (no time or offset). */
export const InkwellDatePicker = forwardRef<HTMLButtonElement, Props>(function InkwellDatePicker({
  label, labelClassName, value, onChange, open, onOpenChange, disabled, error,
}, ref) {
  const id = useId()
  const today = parseDate(nowLocal().slice(0, 10))
  const selected = value ? parseDate(value) : undefined
  const visibleValue = selected ? selected.toString().split('-').reverse().join('.') : 'Выберите дату'
  return (
    <DatePicker.Root unstyled className="inkwell-calendar" locale="ru-RU" startOfWeek={1}
      timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
      maxView="day" disabled={disabled} invalid={Boolean(error)}
      value={selected ? [selected] : []} defaultFocusedValue={selected ?? today} open={open}
      onValueChange={event => onChange(event.value[0]?.toString() ?? '')}
      onOpenChange={event => onOpenChange?.(event.open)}
      ids={{ trigger: `${id}-trigger` }}
      translations={{
        content: 'Календарь', prevTrigger: () => 'Предыдущий месяц', nextTrigger: () => 'Следующий месяц',
        dayCell: state => state.valueText,
      }}
      positioning={{ strategy: 'fixed', placement: 'bottom-start', gutter: 6 }}>
      <label className={labelClassName ?? 'inkwell-calendar__label'} htmlFor={`${id}-trigger`} id={`${id}-label`}>{label}</label>
      <DatePicker.Control>
        <DatePicker.Trigger ref={ref} className="inkwell-calendar__trigger" aria-labelledby={`${id}-label ${id}-value`}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}>
          <span id={`${id}-value`}>{visibleValue}</span>
          <img src={chevron} alt="" />
        </DatePicker.Trigger>
      </DatePicker.Control>
      <DatePicker.Positioner className="inkwell-calendar__positioner">
        <DatePicker.Content className="inkwell-calendar__content">
          <CalendarDays />
          <DatePicker.PresetTrigger value={[today]} aria-label="Выбрать сегодняшнюю дату" className="inkwell-calendar__today"
            onClick={() => { const trigger = document.getElementById(`${id}-trigger`); trigger?.focus() }}>
            Сегодня
          </DatePicker.PresetTrigger>
        </DatePicker.Content>
      </DatePicker.Positioner>
      {error && <p id={`${id}-error`} className="inkwell-calendar__error" role="alert">{error}</p>}
    </DatePicker.Root>
  )
})
