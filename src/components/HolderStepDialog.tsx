import { Button, Flex, HStack, IconButton, Stack, Text } from '@chakra-ui/react'
import { nanoid } from '@reduxjs/toolkit'
import { useState } from 'react'
import { LuPlus, LuTrash2 } from 'react-icons/lu'
import { nowLocal, toIso } from '@shared/lib/dates'
import { DateInput, Field, Modal, notify, NumInput, Select, TextArea, TextInput } from '@shared/components/ui'
import { holderStageLabel } from '@workshop-core/lib/labels'
import { dyeColorOf, materialOptions } from '@workshop-core/lib/selectors'
import { actions, coatingOf, lastVarnish, type HolderStepParams } from '@workshop-core/store/dataSlice'
import type { DataState, Holder, HolderStage } from '@workshop-core/types'
import { useAppDispatch, useData } from '../store'

export type HolderDialog = 'next' | 'skip' | 'gift' | 'candle'

const pieceCategory = (step?: HolderStage) => step === 'hardware' ? 'decor' : step === 'dampers' ? 'cork' : undefined
const defaultCount = (step?: HolderStage) => step === 'hardware' ? 1 : step === 'dampers' ? 3 : undefined

export function holderStepNeedsInput(step: HolderStage) {
  return !!coatingOf(step) || !!pieceCategory(step) || step === 'painted'
}

function stepMaterials(d: DataState, step?: HolderStage) {
  const pieces = pieceCategory(step)
  const category = (step && coatingOf(step)) ?? pieces
  return category ? materialOptions(d, category).filter(o => !pieces || d.materials[o.value].unit === 'pcs') : []
}

function defaultMaterial(d: DataState, step?: HolderStage) {
  const coating = step && coatingOf(step)
  if (coating) return lastVarnish(d, coating)?.materialId ?? ''
  const options = stepMaterials(d, step)
  return options.length === 1 ? options[0].value : ''
}

interface Props {
  items: Holder[]
  mode: HolderDialog
  options: HolderStage[]
  onClose: () => void
  onDone: () => void
}

export function HolderStepDialog({ items, mode, options, onClose, onDone }: Props) {
  const d = useData()
  const dispatch = useAppDispatch()
  const useKind = mode === 'gift' || mode === 'candle' ? mode : undefined
  const initialStep = useKind ? 'used' : options.length === 1 ? options[0] : undefined
  const [step, setStep] = useState<HolderStage | undefined>(initialStep)
  const [date, setDate] = useState(nowLocal)
  const [comment, setComment] = useState('')
  const [materialId, setMaterialId] = useState(() => defaultMaterial(d, initialStep))
  const [count, setCount] = useState(() => defaultCount(initialStep))
  const [description, setDescription] = useState('')
  const [paints, setPaints] = useState<{ materialId: string; qty: number }[]>([])
  const [personId, setPersonId] = useState('')
  const [newPerson, setNewPerson] = useState('')
  const [name, setName] = useState(items.length === 1 ? d.molds[items[0].moldId]?.name ?? '' : '')
  const [instructionId, setInstructionId] = useState(d.instructions.default ? 'default' : '')
  const coating = step && coatingOf(step)
  const pieces = pieceCategory(step)
  const category = coating ?? pieces
  const choices = stepMaterials(d, step)
  const title = mode === 'gift' ? 'Подарить' : mode === 'candle' ? 'Сделать свечу' : 'Следующий этап'

  function choose(next?: HolderStage) {
    setStep(next)
    setMaterialId(defaultMaterial(d, next))
    setCount(defaultCount(next))
  }

  function save() {
    if (!step || !options.includes(step) || !date) return
    const params: HolderStepParams = { step }
    if (category) {
      if (materialId && !choices.some((o) => o.value === materialId)) return notify('Выберите доступный материал', 'warning')
      params.materialId = materialId || undefined
      if (pieces) {
        if (!count || count < 0 || !Number.isInteger(count)) return notify('Укажите количество в штуках', 'warning')
        params.count = count
      }
    }
    if (step === 'painted') {
      if (paints.some((p) => !p.materialId || p.qty < 0)) return notify('Проверьте краску и расход', 'warning')
      params.description = description.trim()
      params.paints = paints
    }
    if (useKind === 'gift') {
      if (!personId && !newPerson.trim()) return notify('Укажите получателя', 'warning')
      params.useKind = useKind
      params.personId = personId || nanoid(8)
      if (!personId) dispatch(actions.upsertPerson({ id: params.personId, name: newPerson.trim(), contact: '', notes: '' }))
    }
    if (useKind === 'candle') {
      params.useKind = useKind
      params.name = name.trim() || undefined
      params.instructionId = instructionId || undefined
    }
    dispatch(actions.advanceHolders({ ids: items.map((h) => h.id), params, skip: mode === 'skip', date: toIso(date), comment }))
    notify(`${mode === 'candle' ? 'Ждёт фитиля' : holderStageLabel[step]} · ${items.length} шт.`)
    onDone()
  }

  return (
    <Modal open onClose={onClose} title={title} footer={
      <Flex w="100%" justify="space-between">
        <Button variant="ghost" onClick={onClose}>Отмена</Button>
        <Button disabled={!step || !options.includes(step) || !date} onClick={save}>{useKind ? title : 'Дальше'}</Button>
      </Flex>
    }>
      <Stack gap="4">
        <Text fontSize="sm" color="fg.muted">{items.map((h) => h.id).join(', ')}</Text>
        {mode === 'skip' && <Text>Пропускаем этап «{holderStageLabel[items[0].stage]}»</Text>}
        {!useKind && (
          <Field label="Следующий этап">
            <Select value={step} onChange={(v) => choose(options.find((s) => s === v))}
              placeholder="Выберите этап" options={options.map((value) => ({ value, label: holderStageLabel[value] }))} />
          </Field>
        )}
        <Field label="Дата и время">
          <DateInput kind="datetime-local" value={date} onChange={setDate} />
        </Field>
        {category && (
          <Field label="Материал">
            <Select value={materialId} onChange={setMaterialId} placeholder="— не списывать —" options={choices} />
          </Field>
        )}
        {pieces && (
          <Field label="Количество на изделие">
            <NumInput integer value={count} onChange={setCount} suffix="шт" />
          </Field>
        )}
        {step === 'painted' && (
          <>
            <Field label="Описание покраски">
              <TextArea value={description} onChange={setDescription} rows={2} />
            </Field>
            <Field label="Краски на одно изделие">
              <Stack gap="2" w="100%">
                {paints.map((p, i) => (
                  <HStack key={i}>
                    <Select value={p.materialId} placeholder="Краска" options={materialOptions(d, 'paint')}
                      onChange={(v) => {
                        setPaints(paints.map((x, j) => j === i ? { ...x, materialId: v } : x))
                        if (!description.trim()) setDescription(dyeColorOf(d, v))
                      }} />
                    <NumInput width="95px" value={p.qty} suffix="мл"
                      onChange={(v) => setPaints(paints.map((x, j) => j === i ? { ...x, qty: v ?? 0 } : x))} />
                    <IconButton aria-label="Убрать краску" variant="ghost" onClick={() => setPaints(paints.filter((_, j) => j !== i))}>
                      <LuTrash2 />
                    </IconButton>
                  </HStack>
                ))}
                <Button size="sm" variant="outline" onClick={() => {
                  const colors = materialOptions(d, 'paint')
                  const id = colors.length === 1 ? colors[0].value : ''
                  setPaints([...paints, { materialId: id, qty: 1 }])
                  if (id && !description.trim()) setDescription(dyeColorOf(d, id))
                }}>
                  <LuPlus /> Краска
                </Button>
              </Stack>
            </Field>
          </>
        )}
        {mode === 'gift' && (
          <>
            <Field label="Получатель">
              <Select value={personId} onChange={setPersonId} placeholder="Новый получатель"
                options={Object.values(d.people).map((p) => ({ value: p.id, label: p.name }))} />
            </Field>
            {!personId && <Field label="Имя"><TextInput value={newPerson} onChange={setNewPerson} /></Field>}
          </>
        )}
        {mode === 'candle' && (
          <>
            <Field label="Название свечи">
              <TextInput value={name} onChange={setName} placeholder="По названию формы" />
            </Field>
            <Field label="Инструкция">
              <Select value={instructionId} onChange={setInstructionId} placeholder="— без инструкции —"
                options={Object.values(d.instructions).map((i) => ({ value: i.id, label: i.title }))} />
            </Field>
          </>
        )}
        <Field label="Комментарий">
          <TextArea value={comment} onChange={setComment} rows={2} />
        </Field>
      </Stack>
    </Modal>
  )
}
