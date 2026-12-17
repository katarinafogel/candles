import { candleStageParam } from '@workshop-core/lib/workflow'
// Adding ready-made holders and candles with everything known about them, and editing existing ones.
import { Input, SimpleGrid, Text } from '@chakra-ui/react'
import { nanoid } from '@reduxjs/toolkit'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CandleFields, HolderCommentField, HolderFields, type HolderSections } from '../components/ItemFields'
import { MoldPicker } from '../components/MoldPicker'
import { DateInput, Empty, Field, FormActions, notify, PageHeader, Section, Select, TextInput } from '@shared/components/ui'
import { nowLocal, toIso, toLocal } from '@shared/lib/dates'
import { candleToForm, emptyCandleForm, emptyHolderForm, formToDecor, formToHolder, formToPour, holderToForm, type CandleForm } from '@workshop-core/lib/itemForms'
import { candleStageLabel, holderStageLabel, isPlaster, plasterPurposes } from '@workshop-core/lib/labels'
import { sortMolds } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions, applicableStages } from '@workshop-core/store/dataSlice'
import type { Holder, HolderStage, CandleStage } from '@workshop-core/types'

const itemsOf = (counts: Record<string, number>) => Object.entries(counts).filter(([, n]) => n > 0).map(([moldId, count]) => ({ moldId, count }))
const total = (counts: Record<string, number>) => Object.values(counts).reduce((a, n) => a + n, 0)
const noStock = 'Со склада ничего не спишется.'
const sharesOk = (f: CandleForm) => Math.abs(f.waxes.reduce((a, w) => a + w.share, 0) - 100) <= 0.01

// Keep skipped steps editable without moving the item backwards.
const sectionsFor = (h: Holder, allowHardware?: boolean): HolderSections => ({
  mix: !h.mixId,
  primer: h.purpose !== 'figurine',
  varnishIn: h.purpose === 'holder',
  painting: true,
  varnishOut: true,
  hardware: allowHardware || !!h.hardware,
  dampers: true,
})

export function AddHolders() {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const molds = sortMolds(d, Object.values(d.molds).filter((m) => !m.archived && isPlaster(m.purpose)))
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [date, setDate] = useState(nowLocal())
  const [f, setF] = useState(emptyHolderForm)
  const n = total(counts)
  const selected = itemsOf(counts).map(({ moldId }) => d.molds[moldId])
  const [requested, setRequested] = useState<HolderStage>()
  const options = selected.map(applicableStages)
  const stages = (options[0] ?? []).filter((s) => s !== 'used' && s !== 'defect' && options.every((o) => o.includes(s)))
  const stage = requested && stages.includes(requested) ? requested : undefined
  const show = {
    mix: true, painting: true, varnishOut: true, dampers: true,
    varnishIn: selected.every((m) => m.purpose === 'holder'),
    primer: selected.every((m) => m.purpose !== 'figurine'),
    hardware: !!n && selected.every((m) => m.allowHardware),
  }
  function save() {
    dispatch(actions.addReadyHolders({ items: itemsOf(counts), date: toIso(date), stage, details: {
      ...formToHolder(f, d.settings.plasterDensity),
      ...(!show.primer && { primer: undefined }),
      ...(!show.hardware && { hardware: undefined }),
      ...(!show.varnishIn && { varnishIn: undefined }),
    } }))
    notify(`Добавлено: ${n} шт.`)
    const targets = new Set(selected.map((m) => stage ?? (m.purpose === 'holder' ? 'dampers' : 'ready')))
    nav(`/holders?stage=${[...targets].join(',')}`)
  }
  return (
    <>
      <PageHeader title="Добавить готовые изделия" back="/holders" />
      <Section>
        <Text fontSize="sm" color="fg.muted" mb="4">
          По умолчанию для подсвечников выбран этап «Демпферы», для остальных изделий — «Готов». Заполните что помните, всё необязательно. {noStock}
        </Text>
        <MoldPicker molds={molds} kinds={plasterPurposes} counts={counts} onChange={setCounts} />
      </Section>
      <Section>
        <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
          <Field label="Начальный этап">
            <Select value={stage} placeholder="По типу изделия" onChange={(v) => setRequested(v as HolderStage || undefined)}
              options={stages.map((value) => ({ value, label: holderStageLabel[value] }))} />
          </Field>
          <Field label="Дата">
            <DateInput kind="datetime-local" value={date} onChange={setDate} />
          </Field>
          <HolderCommentField value={f.comment} onChange={(v) => setF({ ...f, comment: v })} />
        </SimpleGrid>
      </Section>
      <HolderFields f={f} onChange={setF} show={show} />
      <FormActions onCancel={() => nav(-1)} onSave={save} disabled={!n || !date} saveLabel={`Сохранить · ${n}`} />
    </>
  )
}

const giftNew = '__new'

export function AddCandles() {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const molds = sortMolds(d, Object.values(d.molds).filter((m) => !m.archived && (m.purpose === 'holder' || m.purpose === 'candle')))
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [date, setDate] = useState(nowLocal())
  const [f, setF] = useState(emptyCandleForm)
  const [hf, setHf] = useState(emptyHolderForm)
  const [stage, setStage] = useState<CandleStage>('ready')
  const hasPour = stage !== 'pending' && stage !== 'wicked'
  const hasDecor = hasPour && stage !== 'decorating'
  const [gift, setGift] = useState('')
  const [newPerson, setNewPerson] = useState('')
  const [givenAt, setGivenAt] = useState(nowLocal())
  const n = total(counts)
  const anyHolder = itemsOf(counts).some((i) => d.molds[i.moldId]?.purpose === 'holder')
  function save() {
    if (hasPour && !sharesOk(f)) return notify('Доли воска должны давать 100%', 'warning')
    let personId = gift && gift !== giftNew ? gift : undefined
    if (gift === giftNew && newPerson.trim()) {
      personId = nanoid(8)
      dispatch(actions.upsertPerson({ id: personId, name: newPerson.trim(), contact: '', notes: '' }))
    }
    const given = personId ? { personId, givenAt: toIso(givenAt) } : undefined
    dispatch(
      actions.addReadyCandles({
        items: itemsOf(counts),
        date: toIso(date),
        stage,
        name: f.name.trim(),
        scheme: f.scheme,
        lengthCm: f.lengthCm,
        instructionId: f.instructionId,
        comment: f.comment.trim() || undefined,
        decor: hasDecor ? formToDecor(f) : [],
        pour: hasPour ? formToPour(f) : undefined,
        holder: formToHolder(hf, d.settings.plasterDensity),
        given,
      }),
    )
    notify(`Добавлено свечей: ${n}`)
    nav(`/candles?stage=${candleStageParam(stage)}`)
  }
  return (
    <>
      <PageHeader title="Добавить готовые свечи" back="/candles" />
      <Section>
        <Text fontSize="sm" color="fg.muted" mb="4">
          Заполните что помните, всё необязательно. Значения общие для всех выбранных свечей. {noStock}
        </Text>
        <MoldPicker molds={molds} kinds={['holder', 'candle']} counts={counts} onChange={setCounts} />
      </Section>
      <Section>
        <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
          <Field label="Начальный этап">
            <Select value={stage} onChange={(v) => { setStage(v as CandleStage); setGift('') }}
              options={Object.entries(candleStageLabel).filter(([s]) => s !== 'defect').map(([value, label]) => ({ value, label }))} />
          </Field>
          <Field label="Дата этапа">
            <DateInput kind="datetime-local" value={date} onChange={setDate} />
          </Field>
          {stage === 'given' && <Field label="Кому подарена">
            <Select
              value={gift}
              onChange={setGift}
              placeholder="— выберите получателя —"
              options={[
                { value: giftNew, label: '+ новый человек' },
                ...Object.values(d.people)
                  .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
                  .map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
          </Field>}
          {gift === giftNew && (
            <Field label="Имя нового человека">
              <TextInput value={newPerson} onChange={setNewPerson} />
            </Field>
          )}
          {gift && (
            <Field label="Дата выдачи">
              <DateInput kind="datetime-local" value={givenAt} onChange={setGivenAt} />
            </Field>
          )}
        </SimpleGrid>
      </Section>
      <CandleFields f={f} onChange={setF} show={{ wick: stage !== 'pending', pour: hasPour, decor: hasDecor }} wickHint={stage === 'wicked' ? 'пусто — из формы' : 'необязательно'} />
      {anyHolder && (
        <>
          <Text fontWeight="semibold" mb="2">
            Подсвечник
          </Text>
          <HolderFields f={hf} onChange={setHf} show={{ mix: true, primer: true, hardware: itemsOf(counts).some(({ moldId }) => d.molds[moldId]?.allowHardware), varnishIn: anyHolder, painting: true, varnishOut: true, dampers: true }} />
        </>
      )}
      <FormActions onCancel={() => nav(-1)} onSave={save} disabled={!n || !date || (stage === 'given' && (!gift || !givenAt || (gift === giftNew && !newPerson.trim())))} saveLabel={`Сохранить · ${n}`} />
    </>
  )
}

export function EditHolder() {
  const { id = '' } = useParams()
  const d = useData()
  const h = d.holders[id]
  if (!h) return <Empty>Изделие {id} не найдено</Empty>
  return <EditHolderForm key={id} h={h} />
}

function EditHolderForm({ h }: { h: Holder }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const [f, setF] = useState(() => holderToForm(h))
  const [dryStart, setDryStart] = useState(h.dryStart ? toLocal(h.dryStart).slice(0, 10) : '')
  const [dryEnd, setDryEnd] = useState(h.dryEnd ? toLocal(h.dryEnd) : '')
  function save() {
    dispatch(
      actions.editHolder({
        id: h.id,
        details: { ...formToHolder(f, d.settings.plasterDensity, h), dryStart: dryStart && dryStart !== (h.dryStart && toLocal(h.dryStart).slice(0, 10)) ? toIso(dryStart + 'T00:00') : h.dryStart, dryEnd: h.dryEnd && dryEnd ? toIso(dryEnd) : h.dryEnd },
      }),
    )
    notify('Сохранено')
    nav(-1)
  }
  return (
    <>
      <PageHeader title={`Редактировать ${h.id}`} back={`/holders/${h.id}`} />
      <Section>
        <Text fontSize="sm" color="fg.muted" mb="4">
          Правки меняют запись об изделии. Склад и себестоимость остаются как были.
        </Text>
        <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
          {h.dryStart && (!h.premade || h.history.some((e) => e.stage === 'drying')) && (
            <Field label="Дата распалубки">
              <DateInput value={dryStart} onChange={setDryStart} />
            </Field>
          )}
          {h.mixId && <Text>Рецепт гипса редактируется в замесе {h.mixId}.</Text>}
          {h.dryEnd && (
            <Field label="Конец сушки">
              <DateInput kind="datetime-local" value={dryEnd} onChange={setDryEnd} />
            </Field>
          )}
          <HolderCommentField value={f.comment} onChange={(v) => setF({ ...f, comment: v })} />
        </SimpleGrid>
      </Section>
      <HolderFields f={f} onChange={setF} holder={h} show={sectionsFor(h, d.molds[h.moldId]?.allowHardware)} />
      <FormActions onCancel={() => nav(-1)} onSave={save} />
    </>
  )
}

export function EditCandle() {
  const { id = '' } = useParams()
  const d = useData()
  if (!d.candles[id]) return <Empty>Свеча {id} не найдена</Empty>
  return <EditCandleForm key={id} id={id} />
}

function EditCandleForm({ id }: { id: string }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const c = d.candles[id]
  const h = c.holderId ? d.holders[c.holderId] : undefined
  const pour = c.pourId ? d.pours[c.pourId] : undefined
  const [f, setF] = useState(() => candleToForm(c, pour))
  const [hf, setHf] = useState(() => (h ? holderToForm(h) : emptyHolderForm()))
  const [readyAt, setReadyAt] = useState(c.readyAt ? toLocal(c.readyAt) : '')
  const [pouredAt, setPouredAt] = useState(c.pouredAt ? toLocal(c.pouredAt) : '')
  const [givenAt, setGivenAt] = useState(c.givenAt ? toLocal(c.givenAt) : '')
  const [personId, setPersonId] = useState(c.personId ?? '')
  const [firstBurnAt, setFirstBurnAt] = useState(c.firstBurnAt ? toLocal(c.firstBurnAt) : '')
  const [burnedAt, setBurnedAt] = useState(c.burnedAt ? toLocal(c.burnedAt) : '')
  const useStage = c.defect?.stage ?? c.stage
  const showFirstBurn = useStage === 'inUse' || useStage === 'burned'
  const showBurnedAt = useStage === 'burned'
  const canEditPour = !!pour || (!!c.premade && !!c.pouredAt)
  const canEditWick = !!c.wick || (!!c.premade && !!c.pouredAt)
  const others = pour ? pour.candleIds.length - 1 : 0
  function save() {
    if (canEditPour && !sharesOk(f)) return notify('Доли воска должны давать 100%', 'warning')
    const given = c.stage === 'given'
    dispatch(
      actions.editCandle({
        id,
        details: {
          name: f.name,
          wick: canEditWick && (f.scheme || f.lengthCm) ? { scheme: f.scheme ?? 'double05', lengthCm: f.lengthCm ?? 0 } : c.wick,
          instructionId: f.instructionId,
          comment: f.comment.trim() || undefined,
          decor: formToDecor(f),
          readyAt: c.readyAt && readyAt ? toIso(readyAt) : c.readyAt,
          pouredAt: c.pouredAt && pouredAt ? toIso(pouredAt) : c.pouredAt,
          ...(showFirstBurn && { firstBurnAt: firstBurnAt ? toIso(firstBurnAt) : c.firstBurnAt }),
          ...(showBurnedAt && { burnedAt: burnedAt ? toIso(burnedAt) : c.burnedAt }),
          ...(given && {
            givenAt: givenAt ? toIso(givenAt) : c.givenAt,
            personId: personId || undefined,
          }),
        },
        pour: canEditPour ? formToPour(f, pour) : undefined,
      }),
    )
    if (h) dispatch(actions.editHolder({ id: h.id, details: formToHolder(hf, d.settings.plasterDensity, h) }))
    notify('Сохранено')
    nav(-1)
  }
  return (
    <>
      <PageHeader title={`Редактировать ${id}`} back={`/candles/${id}`} />
      {(c.readyAt || c.pouredAt || c.stage === 'given' || showFirstBurn || showBurnedAt) && (
        <Section>
          <SimpleGrid columns={{ base: 1, md: 2 }} gap="4">
            {c.pouredAt && (
              <Field label="Дата заливки">
                <DateInput kind="datetime-local" value={pouredAt} onChange={setPouredAt} />
              </Field>
            )}
            {c.readyAt && (
              <Field label="Дата готовности">
                <DateInput kind="datetime-local" value={readyAt} onChange={setReadyAt} />
              </Field>
            )}
            {showFirstBurn && <Field label="Дата первого горения">
              <DateInput kind="datetime-local" value={firstBurnAt} onChange={setFirstBurnAt} />
            </Field>}
            {showBurnedAt && <Field label="Дата завершения горения">
              <DateInput kind="datetime-local" value={burnedAt} onChange={setBurnedAt} />
            </Field>}
            {c.stage === 'given' && (
              <>
                <Field label="Кому">
                  <Select
                    value={personId}
                    onChange={setPersonId}
                    placeholder="— не указано —"
                    options={Object.values(d.people).map((p) => ({ value: p.id, label: p.name }))}
                  />
                </Field>
                <Field label="Дата выдачи">
                  <DateInput kind="datetime-local" value={givenAt} onChange={setGivenAt} />
                </Field>
              </>
            )}
          </SimpleGrid>
        </Section>
      )}
      <Text fontSize="sm" color="fg.muted" mb="4">
        Правки меняют запись о свече. Склад и себестоимость остаются как были.
      </Text>
      <CandleFields
        f={f}
        onChange={setF}
        show={{ wick: canEditWick, pour: canEditPour, decor: (c.premade && !!c.pouredAt) || c.decor.length > 0 || c.history.some((e) => e.stage === 'decorated') }}
        sharedPour={others > 0 ? `Заливка ${c.pourId} общая ещё для свечей: ${others}. Изменения коснутся всех.` : undefined}
      />
      {h && (
        <>
          <Text fontWeight="semibold" mb="2">
            Подсвечник {h.id}
          </Text>
          <HolderFields f={hf} onChange={setHf} holder={h} show={sectionsFor(h, d.molds[h.moldId]?.allowHardware)} />
        </>
      )}
      <FormActions onCancel={() => nav(-1)} onSave={save} />
    </>
  )
}
