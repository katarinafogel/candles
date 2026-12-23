import { createListCollection, Dialog, Portal, Select } from '@chakra-ui/react'
import { useId, useRef, useState } from 'react'
import { nowLocal } from '@shared/lib/dates'
import { notify } from '@shared/components/ui'
import { candleDefectReasons, defectReasonLabel, holderDefectReasons } from '@workshop-core/lib/labels'
import { actions } from '@workshop-core/store/dataSlice'
import type { DefectReason } from '@workshop-core/types'
import { useAppDispatch } from '../../store'
import { InkwellButton, InkwellInput } from './Controls'
import { InkwellTextarea } from './InkwellTextarea'
import { defectDateIso } from './defectDate'
import chevron from './assets/detail-chevron.svg'
import './defect-dialog.css'

const reasonLists = {
  holder: createListCollection({ items: holderDefectReasons.map(value => ({ value, label: defectReasonLabel[value] })) }),
  candle: createListCollection({ items: candleDefectReasons.map(value => ({ value, label: defectReasonLabel[value] })) }),
}

export function DefectDialog({ kind, ids, onClose }: {
  kind: 'holder' | 'candle'
  ids: string[]
  onClose: () => void
}) {
  const dispatch = useAppDispatch()
  const [openedAt] = useState(nowLocal)
  const [day, setDay] = useState(() => openedAt.slice(0, 10))
  const [reason, setReason] = useState<DefectReason>()
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [reasonOpen, setReasonOpen] = useState(false)
  const close = useRef<HTMLButtonElement>(null)
  const reasonTrigger = useRef<HTMLButtonElement>(null)
  const dateInput = useRef<HTMLInputElement>(null)
  const rootId = useId()
  const date = defectDateIso(day, openedAt)
  const reasonError = submitted && !reason
  const dateError = submitted && !date
  const submit = () => {
    setSubmitted(true)
    if (!reason) { reasonTrigger.current?.focus(); return }
    if (!date) { dateInput.current?.focus(); return }
    dispatch(actions.markDefect({ kind, ids, reason, comment, date }))
    notify('Отмечено как брак. Материалы не возвращаются.', 'info')
    onClose()
  }

  return (
    <Dialog.Root open onOpenChange={event => { if (!event.open) onClose() }}
      closeOnInteractOutside={!reasonOpen}
      onEscapeKeyDown={event => {
        if (reasonOpen) { event.preventDefault(); setReasonOpen(false); reasonTrigger.current?.focus() }
      }}
      initialFocusEl={() => close.current} placement="center" scrollBehavior="inside">
      <Portal>
        <Dialog.Backdrop className="inkwell inkwell-defect__backdrop" />
        <Dialog.Positioner className="inkwell-defect__positioner">
          <Dialog.Content className="inkwell inkwell-defect">
            <header className="inkwell-defect__heading">
              <Dialog.Title>Отметить брак</Dialog.Title>
              <Dialog.CloseTrigger asChild>
                <button type="button" ref={close} aria-label="Закрыть окно">×</button>
              </Dialog.CloseTrigger>
            </header>
            <form className="inkwell-defect__form" noValidate onSubmit={e => { e.preventDefault(); submit() }}>
              <Select.Root collection={reasonLists[kind]} value={reason ? [reason] : []} open={reasonOpen} invalid={reasonError}
                onOpenChange={event => setReasonOpen(event.open)}
                onValueChange={event => setReason(event.items[0]?.value)}
                positioning={{ strategy: 'fixed', placement: 'bottom-start', sameWidth: true, gutter: 6 }}>
                <Select.Label className="inkwell-defect__label">Причина</Select.Label>
                <Select.Control>
                  <Select.Trigger ref={reasonTrigger} className="inkwell-defect__reason" aria-required="true"
                    aria-describedby={reasonError ? `${rootId}-reason-error` : undefined}>
                    <Select.ValueText placeholder="Выберите причину" />
                    <img src={chevron} alt="" />
                  </Select.Trigger>
                </Select.Control>
                <Select.Positioner className="inkwell-defect__menu-positioner">
                  <Select.Content className="inkwell-defect__menu">
                    {reasonLists[kind].items.map(item => <Select.Item item={item} key={item.value}>
                      <Select.ItemText>{item.label}</Select.ItemText>
                    </Select.Item>)}
                  </Select.Content>
                </Select.Positioner>
                {reasonError && <p className="inkwell-defect__error" id={`${rootId}-reason-error`} role="alert">Выберите причину брака</p>}
              </Select.Root>
              <div className="inkwell-defect__field">
                <label className="inkwell-defect__label" htmlFor={`${rootId}-day`}>Дата</label>
                <span className="inkwell-defect__day">
                  <InkwellInput id={`${rootId}-day`} ref={dateInput} type="date" lang="ru" required
                    value={day} onChange={e => setDay(e.currentTarget.value)}
                    aria-invalid={dateError || undefined}
                    aria-describedby={dateError ? `${rootId}-day-error` : undefined} />
                  <img src={chevron} alt="" />
                </span>
                {dateError && <p className="inkwell-defect__error" id={`${rootId}-day-error`} role="alert">Укажите дату</p>}
              </div>
              <label className="inkwell-defect__field">
                <span className="inkwell-defect__label">Комментарий</span>
                <InkwellTextarea value={comment} onChange={e => setComment(e.currentTarget.value)} placeholder="Необязательно" />
              </label>
              <Dialog.Description className="inkwell-defect__warning">Материалы не возвращаются на склад.</Dialog.Description>
              <div className="inkwell-defect__actions">
                <InkwellButton tone="secondary" className="inkwell-button--compact" onClick={onClose}>Отмена</InkwellButton>
                <InkwellButton tone="danger" className="inkwell-button--compact" type="submit">В брак</InkwellButton>
              </div>
            </form>
            <div className="inkwell-defect__menu-scrim" data-state={reasonOpen ? 'open' : 'closed'}
              aria-hidden="true" onClick={() => setReasonOpen(false)} />
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
