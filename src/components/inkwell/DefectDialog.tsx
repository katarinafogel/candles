import { Dialog, Portal } from '@chakra-ui/react'
import { useId, useRef, useState } from 'react'
import { nowLocal } from '@shared/lib/dates'
import { notify } from '@shared/components/ui'
import { candleDefectReasons, defectReasonLabel, holderDefectReasons } from '@workshop-core/lib/labels'
import { actions } from '@workshop-core/store/dataSlice'
import type { DefectReason } from '@workshop-core/types'
import { useAppDispatch } from '../../store'
import { InkwellButton, InkwellField } from './Controls'
import { InkwellDatePicker } from './InkwellDatePicker'
import { InkwellTextarea } from './InkwellTextarea'
import { defectDateIso } from './defectDate'
import { InkwellSearchSelect } from './ListFilters'
import './defect-dialog.css'

const reasonLists = {
  holder: holderDefectReasons.map(id => ({ id, label: defectReasonLabel[id] })),
  candle: candleDefectReasons.map(id => ({ id, label: defectReasonLabel[id] })),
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
  const [dateOpen, setDateOpen] = useState(false)
  const close = useRef<HTMLButtonElement>(null)
  const reasonTrigger = useRef<HTMLInputElement>(null)
  const dateTrigger = useRef<HTMLButtonElement>(null)
  const rootId = useId()
  const date = defectDateIso(day, openedAt)
  const reasonError = submitted && !reason
  const dateError = submitted && !date
  const submit = () => {
    setSubmitted(true)
    if (!reason) { reasonTrigger.current?.focus(); return }
    if (!date) { dateTrigger.current?.focus(); return }
    dispatch(actions.markDefect({ kind, ids, reason, comment, date }))
    notify('Отмечено как брак. Материалы не возвращаются.', 'info')
    onClose()
  }

  return (
    <Dialog.Root open onOpenChange={event => { if (!event.open) onClose() }}
      closeOnInteractOutside={!reasonOpen && !dateOpen}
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
              <InkwellField label="Причина" controlId={`${rootId}-reason`} labelId={`${rootId}-reason-label`}
                error={reasonError ? 'Выберите причину брака' : undefined} errorId={`${rootId}-reason-error`}>
                <InkwellSearchSelect ref={reasonTrigger} className="inkwell-defect__reason" floating single required
                  label="Причина" inputId={`${rootId}-reason`} labelledBy={`${rootId}-reason-label`}
                  describedBy={reasonError ? `${rootId}-reason-error` : undefined} invalid={reasonError}
                  open={reasonOpen} openOnFocus={false} onOpenChange={setReasonOpen}
                  placeholder="Выберите причину" options={reasonLists[kind]} values={reason ? [reason] : []}
                  onToggle={id => setReason(reasonLists[kind].find(option => option.id === id)?.id)} />
              </InkwellField>
              <InkwellDatePicker ref={dateTrigger} label="Дата"
                value={day} onChange={setDay} open={dateOpen} onOpenChange={setDateOpen}
                error={dateError ? 'Укажите дату' : undefined} />
              <InkwellField label="Комментарий">
                <InkwellTextarea value={comment} onChange={e => setComment(e.currentTarget.value)} placeholder="Необязательно" />
              </InkwellField>
              <Dialog.Description className="inkwell-defect__warning">Материалы не возвращаются на склад.</Dialog.Description>
              <div className="inkwell-defect__actions">
                <InkwellButton tone="secondary" className="inkwell-button--compact" onClick={onClose}>Отмена</InkwellButton>
                <InkwellButton tone="danger" className="inkwell-button--compact" type="submit">В брак</InkwellButton>
              </div>
            </form>
            <div className="inkwell-defect__menu-scrim" data-state={reasonOpen ? 'open' : 'closed'}
              aria-hidden="true" onClick={() => { setReasonOpen(false); reasonTrigger.current?.focus() }} />
            {dateOpen && <div className="inkwell-defect__calendar-shield" aria-hidden="true"
              onClick={() => { setDateOpen(false); dateTrigger.current?.focus() }} />}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
