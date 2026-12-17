import { Button, Flex, Stack, Text } from '@chakra-ui/react'
import { nanoid } from '@reduxjs/toolkit'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { DateInput, Field, Modal, notify, Select, TextArea, TextInput } from '@shared/components/ui'
import { nowLocal, toIso } from '@shared/lib/dates'
import { actions, type CandleStepParams } from '@workshop-core/store/dataSlice'
import type { Candle, ReviewAnswers, Settings } from '@workshop-core/types'
import { candleCuringProgress, canUndoBurn, canUndoGift } from '@workshop-core/lib/workflow'
import { useAppDispatch, useData } from '../store'
import { DecorateDialog } from './StepDialogs'
import { CandleWickDialog } from './CandleWickDialog'
import { ReviewForm } from './ReviewForm'

function GiveDialog({ ids, onClose, onDone }: { ids: string[]; onClose: () => void; onDone: () => void }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const [personId, setPersonId] = useState('')
  const [newName, setNewName] = useState('')
  const [comment, setComment] = useState('')
  const [date, setDate] = useState(nowLocal())
  return (
    <Modal
      open
      onClose={onClose}
      title={ids.length > 1 ? `Подарить · ${ids.length} шт.` : 'Подарить'}
      footer={
        <Flex w="100%" justify="space-between">
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            disabled={!date || (!personId && !newName.trim())}
            onClick={() => {
              let pid = personId || undefined
              if (!pid && newName.trim()) {
                pid = nanoid(8)
                dispatch(actions.upsertPerson({ id: pid, name: newName.trim(), contact: '', notes: '' }))
              }
              if (!pid) return
              const iso = toIso(date)
              dispatch(actions.advanceCandles({
                ids,
                date: iso,
                params: { step: 'given', personId: pid, givenAt: iso },
                comment: comment.trim() || undefined,
              }))
              notify('Подарок сохранён')
              onDone()
            }}
          >
            Подарить
          </Button>
        </Flex>
      }
    >
      <Stack gap="4">
        <Field label="Кому">
          <Select
            value={personId}
            onChange={setPersonId}
            placeholder="— новый человек —"
            options={Object.values(d.people)
              .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
              .map((p) => ({ value: p.id, label: p.name }))}
          />
        </Field>
        {!personId && (
          <Field label="Имя нового человека">
            <TextInput value={newName} onChange={setNewName} />
          </Field>
        )}
        <Field label="Дата выдачи">
          <DateInput kind="datetime-local" value={date} onChange={setDate} />
        </Field>
        <Field label="Комментарий"><TextArea value={comment} onChange={setComment} /></Field>
      </Stack>
    </Modal>
  )
}

export function ManualReview({ candleId, onClose }: { candleId: string; onClose: () => void }) {
  const dispatch = useAppDispatch()
  const [a, setA] = useState<ReviewAnswers>({})
  return (
    <Modal
      open
      onClose={onClose}
      title="Отзыв вручную"
      size="lg"
      footer={
        <Button
          onClick={() => {
            dispatch(
              actions.addReviews([{ ...a, id: crypto.randomUUID(), candleId, date: new Date().toISOString(), source: 'manual', read: true }]),
            )
            onClose()
          }}
        >
          Сохранить
        </Button>
      }
    >
      <ReviewForm value={a} onChange={setA} />
    </Modal>
  )
}

function ReadyDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const dispatch = useAppDispatch()
  const [date, setDate] = useState(nowLocal())
  return (
    <Modal
      open
      onClose={onClose}
      title={`Готова · ${ids.length} шт.`}
      footer={
        <Button
          disabled={!date}
          onClick={() => {
            const iso = toIso(date)
            dispatch(actions.advanceCandles({ ids, date: iso, params: { step: 'ready', readyAt: iso } }))
            notify('Свечи готовы')
            onClose()
          }}
        >
          Сохранить
        </Button>
      }
    >
      <Field label="Дата окончания дозревания">
        <DateInput kind="datetime-local" value={date} onChange={setDate} />
      </Field>
    </Modal>
  )
}

function BurnDialog({ items, finish, onClose, onDone }: {
  items: Candle[]
  finish: boolean
  onClose: () => void
  onDone: () => void
}) {
  const dispatch = useAppDispatch()
  const [date, setDate] = useState(nowLocal())
  const [comment, setComment] = useState('')
  const valid = !!date && (!finish || items.every(c => !c.firstBurnAt || Date.parse(date) >= Date.parse(c.firstBurnAt)))
  function save(withReview: boolean) {
    if (!valid) return
    const params: CandleStepParams = finish
      ? { step: 'burned', reviewComment: withReview ? comment.trim() : undefined }
      : { step: 'inUse' }
    dispatch(actions.advanceCandles({
      ids: items.map(c => c.id), date: toIso(date), params,
      comment: finish ? undefined : comment.trim() || undefined,
    }))
    onDone()
  }
  return (
    <Modal open onClose={onClose}
      title={finish ? 'Завершение горения · отзыв' : 'Начало использования'}
      footer={<Flex w="100%" justify="space-between" gap="2">
        {finish
          ? <Button variant="ghost" disabled={!valid} onClick={() => save(false)}>Без отзыва</Button>
          : <Button variant="ghost" onClick={onClose}>Отмена</Button>}
        <Button disabled={!valid} onClick={() => save(finish)}>{finish ? 'Сохранить' : 'Начать'}</Button>
      </Flex>}
    >
      <Stack gap="4">
        <Field label={finish ? 'Дата завершения' : 'Дата первого горения'}>
          <DateInput kind="datetime-local" value={date} onChange={setDate} />
        </Field>
        <Field label="Комментарий">
          <TextArea value={comment} onChange={setComment} placeholder={finish ? 'Ваши впечатления' : undefined} />
        </Field>
        <Text fontSize="sm" color="fg.muted">
          {finish ? 'Отзыв можно заполнить позднее.' : 'Подожжённую свечу нельзя подарить.'}
        </Text>
      </Stack>
    </Modal>
  )
}

export function CandleActions({ items, card = false, onFinish, onGift }: {
  items: Candle[]
  card?: boolean
  onFinish?: () => void
  onGift?: () => void
}) {
  const dispatch = useAppDispatch()
  const [dialog, setDialog] = useState<'wick' | 'decorating' | 'ready' | 'give' | 'start' | 'finish' | 'undoGift' | 'undoBurn' | 'review'>()
  const first = items[0]
  if (!first || !items.every(c => c.stage === first.stage)) return null
  const ids = items.map(c => c.id)
  const size = card ? 'xs' : 'sm'
  const details = `/candles/${first.id}`
  const close = () => setDialog(undefined)
  const done = () => { close(); onFinish?.() }
  function skip() {
    const date = new Date().toISOString()
    const params: CandleStepParams = first.stage === 'decorating' ? { step: 'curing', decor: [] }
      : { step: 'ready', readyAt: date, skipCuring: true }
    dispatch(actions.advanceCandles({ ids, date, params }))
    done()
  }
  const undoGift = dialog === 'undoGift'
  return (
    <>
      {card && ['pending', 'wicked', 'burned'].includes(first.stage) &&
        <Button asChild size={size} variant="outline"><RouterLink to={details}>Подробнее</RouterLink></Button>}
      {first.stage === 'pending' && <Button size={size} onClick={() => setDialog('wick')}>{card ? 'Дальше' : 'Приклеить фитиль'}</Button>}
      {first.stage === 'wicked' && <Button asChild size={size}>
        <RouterLink to={`/pours/new?stage=wicked&ids=${ids.join(',')}`}>{card ? 'Дальше' : 'Залить'}</RouterLink>
      </Button>}
      {(first.stage === 'decorating' || first.stage === 'curing') && <>
        <Button size={size} variant="outline" onClick={skip}>Пропустить</Button>
        <Button size={size} onClick={() => setDialog(first.stage === 'decorating' ? 'decorating' : 'ready')}>Дальше</Button>
      </>}
      {first.stage === 'ready' && <>
        <Button size={size} variant="outline" onClick={() => setDialog('start')}>Использовать</Button>
        <Button size={size} onClick={() => setDialog('give')}>Подарить</Button>
      </>}
      {items.every(canUndoGift) && <Button size={size} variant="outline" onClick={() => setDialog('undoGift')}>Отменить дарение</Button>}
      {items.every(canUndoBurn) && <>
        <Button size={size} variant="outline" onClick={() => setDialog('undoBurn')}>Отменить горение</Button>
        <Button size={size} onClick={() => setDialog('finish')}>Дальше</Button>
      </>}
      {first.stage === 'defect' && <Button size={size} variant="outline" onClick={() => {
        const date = new Date().toISOString()
        for (const id of ids) dispatch(actions.undoDefect({ kind: 'candle', id, date }))
        done()
      }}>Отменить брак</Button>}
      {card && (first.stage === 'given' || first.stage === 'burned') &&
        <Button size={size} onClick={() => setDialog('review')}>Отзыв</Button>}
      {dialog === 'wick' && <CandleWickDialog ids={ids} onClose={done} />}
      {dialog === 'decorating' && <DecorateDialog ids={ids} onClose={done} />}
      {dialog === 'ready' && <ReadyDialog ids={ids} onClose={done} />}
      {dialog === 'give' && <GiveDialog ids={ids} onClose={close} onDone={() => { onGift?.(); done() }} />}
      {(dialog === 'start' || dialog === 'finish') && <BurnDialog items={items} finish={dialog === 'finish'} onClose={close} onDone={done} />}
      {dialog === 'review' && <ManualReview candleId={first.id} onClose={close} />}
      {(undoGift || dialog === 'undoBurn') && (
        <Modal open onClose={close} title={undoGift ? 'Отменить дарение' : 'Отменить начало горения'}
          footer={<Flex w="100%" justify="space-between" gap="2">
            <Button variant="ghost" onClick={close}>Нет, не отменять</Button>
            <Button onClick={() => {
              const date = new Date().toISOString()
              const undo = undoGift ? actions.undoGift : actions.undoBurn
              for (const id of ids) dispatch(undo({ id, date }))
              done()
            }}>Да, отменить</Button>
          </Flex>}
        >
          {items.length === 1 ? 'Свеча вернётся в статус «Готова».' : 'Свечи вернутся в статус «Готова».'}
        </Modal>
      )}
    </>
  )
}

export function CandleMaturation({ candle, settings, now }: {
  candle: Candle
  settings: Pick<Settings, 'cureDays'>
  now: Date
}) {
  const time = candleCuringProgress(candle, settings, now)
  if (!time) return null
  return (
    <Stack gap="1" fontSize="sm">
      <span>{time.elapsed}/{time.total} дн.</span>
      <progress value={time.progress} max={1} aria-label="Дозревание" style={{ width: '100%' }} />
      <span>До готовности: {time.remaining} дн.</span>
    </Stack>
  )
}
