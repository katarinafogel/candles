import { Button, Flex, SimpleGrid, Stack, Table, Text } from '@chakra-ui/react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chips, DateInput, Field, FormActions, Modal, notify, NumInput, PageHeader, Section, Select, TextArea, TextInput } from '@shared/components/ui'
import { MoldPicker } from '../components/MoldPicker'
import { StepBar } from '../components/StepBar'
import { StockHint } from '../components/StockHint'
import { calcPlaster, fmt, round2 } from '@workshop-core/lib/calc'
import { nowLocal, toIso } from '@shared/lib/dates'
import { materialOptions, sortMolds } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions, peekId } from '@workshop-core/store/dataSlice'
import { isPlaster, plasterPurposes } from '@workshop-core/lib/labels'
import type { MixPart } from '@workshop-core/types'

type PartKey = 'water' | 'plaster' | 'plasticizer' | 'defoamer' | 'dye'

const STEPS = ['Формы', 'Замес', 'Остатки']
const LAST = STEPS.length - 1

/** A mold list is a count per form; a mix stores one entry per cast, so counts unfold into ids. */
const idsOf = (counts: Record<string, number>) =>
  Object.entries(counts).flatMap(([id, n]) => Array<string>(n > 0 ? n : 0).fill(id))

export default function NewMix() {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const s = d.settings
  const molds = sortMolds(
    d,
    Object.values(d.molds).filter((m) => !m.archived && isPlaster(m.purpose)),
  )

  const [step, setStep] = useState(0)
  // How far the wizard is open: only «Далее» opens the next step, an edit closes the ones after it.
  const [open, setOpen] = useState(0)

  // ----- шаг 1: формы, из которых считается замес -----
  const [counts, setCounts] = useState<Record<string, number>>({})

  // ----- шаг 2: фактические параметры замеса -----
  const [date, setDate] = useState(nowLocal())
  const [waterPct, setWaterPct] = useState<number | undefined>(s.plasterWaterPct)
  const [lossPct, setLossPct] = useState<number | undefined>(s.plasterLossPct)
  const [pct, setPct] = useState({ plasticizer: s.plasticizerPct, defoamer: s.defoamerPct, dye: s.plasterDyePct })
  const [mat, setMat] = useState<Partial<Record<PartKey, string>>>({})
  const [dyeColor, setDyeColor] = useState('')
  const [dyeForm, setDyeForm] = useState<'liquid' | 'solid' | undefined>('solid')
  // null means «wiped by hand»: an empty fact field stays empty instead of taking the calculation back.
  const [fact, setFact] = useState<Partial<Record<PartKey, number | null>>>({})

  // ----- шаг 3: формы, долитые из остатков -----
  const [extra, setExtra] = useState<Record<string, number>>({})
  const [comment, setComment] = useState('')
  // The mix just saved: the dialog lets her undo it without leaving the step.
  const [saved, setSaved] = useState<{ id: string; items: number } | undefined>()

  const picked = molds.filter((m) => counts[m.id])
  // Only the step-1 forms make the batch: what is cast from the leftovers shares its mass.
  const volume = picked.reduce((a, m) => a + m.waterVolumeMl * counts[m.id], 0)

  const calc = useMemo(
    () =>
      calcPlaster(volume, {
        density: s.plasterDensity,
        waterPct: waterPct ?? 0,
        lossPct: lossPct ?? 0,
        plasticizerPct: pct.plasticizer,
        dyePct: pct.dye,
        defoamerPct: pct.defoamer,
      }),
    [volume, waterPct, lossPct, pct, s.plasterDensity],
  )
  const calcOf: Record<PartKey, number> = {
    water: calc.waterG,
    plaster: calc.plasterG,
    plasticizer: calc.plasticizerG,
    defoamer: calc.defoamerG,
    dye: calc.dyeG,
  }
  /** What the mix stores: an empty fact field (null, or never filled in) means «take the calculation». */
  const factOf = (k: PartKey) => fact[k] ?? calcOf[k]
  /** What the field shows: unlike factOf, a field wiped by hand stays empty. */
  const factInput = (k: PartKey) => (fact[k] === null ? undefined : factOf(k))

  // A dye that is part of the recipe has to say which colour it gave the batch.
  const dyeInMix = !!mat.dye || pct.dye > 0
  const colorMissing = dyeInMix && !dyeColor.trim()

  const rows: { key: PartKey; label: string; cats: Parameters<typeof materialOptions>[1][]; pctKey?: keyof typeof pct }[] = [
    { key: 'water', label: 'Вода', cats: [] },
    { key: 'plaster', label: 'Гипс', cats: ['plaster'] },
    { key: 'plasticizer', label: 'Пластификатор', cats: ['plasticizer'], pctKey: 'plasticizer' },
    { key: 'defoamer', label: 'Пеногаситель', cats: ['defoamer'], pctKey: 'defoamer' },
    { key: 'dye', label: 'Краситель', cats: ['plasterDye'], pctKey: 'dye' },
  ]

  const mainIds = idsOf(counts)
  const extraIds = idsOf(extra)
  const items = mainIds.length + extraIds.length
  // Forms the batch has no room for are the ones worth pouring the leftovers into.
  const freeMolds = molds.filter((m) => !counts[m.id])

  function resetStep2() {
    setWaterPct(s.plasterWaterPct)
    setLossPct(s.plasterLossPct)
    setPct({ plasticizer: s.plasticizerPct, defoamer: s.defoamerPct, dye: s.plasterDyePct })
    setMat({})
    setDyeColor('')
    setDyeForm('solid')
    setFact({})
  }

  function resetStep3() {
    setExtra({})
  }

  // Other amounts hang off the forms, so a change here clears both steps below — quietly.
  function pickMolds(c: Record<string, number>) {
    setCounts(c)
    resetStep2()
    resetStep3()
    setOpen(0)
  }

  // The leftovers are what is left of this batch, so any change here re-opens step 3 empty.
  function touchStep2() {
    resetStep3()
    setOpen((o) => Math.min(o, 1))
  }

  function next() {
    const to = Math.min(LAST, step + 1)
    setStep(to)
    setOpen((o) => Math.max(o, to))
  }

  function save() {
    const moldIds = [...mainIds, ...extraIds]
    if (!mainIds.length) return notify('Отметьте хотя бы одну форму', 'warning')
    const part = (k: PartKey, p: number): MixPart => ({
      materialId: mat[k],
      pct: p,
      calcG: calcOf[k],
      factG: round2(factOf(k)),
    })
    dispatch(
      actions.createMix({
        date: toIso(date),
        moldIds,
        mix: {
          water: part('water', waterPct ?? 0),
          plaster: part('plaster', 100 - (waterPct ?? 0)),
          plasticizer: part('plasticizer', pct.plasticizer),
          defoamer: part('defoamer', pct.defoamer),
          dye: { ...part('dye', pct.dye), color: dyeColor, form: dyeForm },
          density: s.plasterDensity,
          lossPct: lossPct ?? 0,
          comment,
        },
      }),
    )
    // No navigation: the dialog decides whether the batch stands or goes back on the shelf.
    setSaved({ id: peekId(d, 'G'), items: moldIds.length })
  }

  function cancelSaved() {
    if (!saved) return
    dispatch(actions.cancelMix({ id: saved.id, date: toIso(date) }))
    setSaved(undefined)
  }

  const toItems = () => nav('/holders?stage=drying')

  return (
    <>
      <PageHeader title="Создать подсвечники" back="/" />
      <StepBar names={STEPS} current={step} open={open} onGo={setStep} />

      {step === 0 && (
        <Section>
          <MoldPicker molds={molds} kinds={plasterPurposes} counts={counts} onChange={pickMolds} limitCopies showVolume={false} />
        </Section>
      )}

      {step === 1 && (
        <Section title="Фактические параметры замеса">
          <SimpleGrid columns={{ base: 1, md: 3 }} gap="4" mb="4">
            <Field label="Дата и время">
              <DateInput
                kind="datetime-local"
                value={date}
                onChange={(v) => {
                  setDate(v)
                  touchStep2()
                }}
              />
            </Field>
            <Field label="% воды">
              <NumInput
                value={waterPct}
                onChange={(v) => {
                  setWaterPct(v)
                  touchStep2()
                }}
                suffix="%"
              />
            </Field>
            <Field label="% раствора на потери">
              <NumInput
                value={lossPct}
                onChange={(v) => {
                  setLossPct(v)
                  touchStep2()
                }}
                suffix="%"
              />
            </Field>
          </SimpleGrid>

          <Table.ScrollArea>
            <Table.Root size="sm" variant="line">
              <Table.Header>
                <Table.Row>
                  <Table.ColumnHeader>Компонент</Table.ColumnHeader>
                  <Table.ColumnHeader>Материал</Table.ColumnHeader>
                  <Table.ColumnHeader>%</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="end">Расчёт, г</Table.ColumnHeader>
                  <Table.ColumnHeader>Факт, г</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {rows.map((r) => (
                  <Table.Row key={r.key}>
                    <Table.Cell fontWeight="medium">{r.label}</Table.Cell>
                    <Table.Cell minW="180px">
                      {r.cats.length ? (
                        <Stack gap="1">
                          <Select
                            size="sm"
                            value={mat[r.key]}
                            onChange={(v) => {
                              setMat({ ...mat, [r.key]: v || undefined })
                              touchStep2()
                            }}
                            placeholder="— не списывать —"
                            options={materialOptions(d, ...r.cats)}
                          />
                          <StockHint materialId={mat[r.key]} need={factOf(r.key)} />
                        </Stack>
                      ) : (
                        <Text color="fg.subtle" fontSize="xs">
                          не учитывается на складе
                        </Text>
                      )}
                    </Table.Cell>
                    <Table.Cell minW="90px">
                      {r.pctKey ? (
                        <NumInput
                          size="sm"
                          value={pct[r.pctKey]}
                          onChange={(v) => {
                            setPct({ ...pct, [r.pctKey!]: v ?? 0 })
                            touchStep2()
                          }}
                        />
                      ) : r.key === 'water' ? (
                        `${waterPct ?? '—'}`
                      ) : (
                        ''
                      )}
                    </Table.Cell>
                    <Table.Cell textAlign="end">{fmt(calcOf[r.key])}</Table.Cell>
                    <Table.Cell minW="100px">
                      <NumInput
                        size="sm"
                        value={factInput(r.key)}
                        onChange={(v) => {
                          setFact({ ...fact, [r.key]: v ?? null })
                          touchStep2()
                        }}
                      />
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Table.ScrollArea>

          <SimpleGrid columns={{ base: 1, md: 2 }} gap="4" mt="4">
            <Field label="Цвет красителя" invalid={colorMissing} error="Краситель в замесе — укажите цвет">
              <TextInput
                value={dyeColor}
                onChange={(v) => {
                  setDyeColor(v)
                  touchStep2()
                }}
                placeholder="например, терракота"
              />
            </Field>
            <Field label="Краситель">
              <Chips
                value={dyeForm}
                onChange={(v) => {
                  setDyeForm(v as typeof dyeForm)
                  touchStep2()
                }}
                options={[
                  { value: 'liquid', label: 'жидкий' },
                  { value: 'solid', label: 'твёрдый' },
                ]}
              />
            </Field>
          </SimpleGrid>
          {colorMissing && (
            <Text color="orange.300" fontSize="sm" mt="3">
              Без цвета дальше не уйти. Обнулите % красителя в таблице, если в этом замесе его нет.
            </Text>
          )}
        </Section>
      )}

      {step === 2 && (
        <>
          <Section title="Формы на остатки">
            <Text fontSize="sm" color="fg.muted" mb="3">
              Масса замеса делится на все изделия: и на те, что по расчёту, и на долитые из остатков.
            </Text>
            <MoldPicker molds={freeMolds} kinds={plasterPurposes} counts={extra} onChange={setExtra} limitCopies showVolume={false} />
          </Section>
          <Section>
            <Field label="Комментарий">
              <TextArea value={comment} onChange={setComment} rows={2} />
            </Field>
          </Section>
        </>
      )}

      {saved && (
        <Modal
          open
          onClose={toItems}
          title={`Замес сохранён · изделий: ${saved.items}`}
          footer={
            <Flex w="100%" justify="space-between">
              <Button variant="ghost" onClick={cancelSaved}>
                Отменить
              </Button>
              <Button onClick={toItems}>К изделиям</Button>
            </Flex>
          }
        >
          <Text fontSize="sm" color="fg.muted">
            {saved.id} · со склада списано по факту замеса. «Отменить» вернёт материалы и уберёт изделия,
            которые ещё сохнут, — форма останется здесь, на шаге 3, со всеми данными. Номера изделий
            при этом останутся пропущенными, как после удаления.
          </Text>
        </Modal>
      )}

      <FormActions
        onCancel={() => nav(-1)}
        onBack={step ? () => setStep(step - 1) : undefined}
        onSave={step === LAST ? save : next}
        saveLabel={step === LAST ? `Сохранить · ${items} подсвечн.` : 'Далее'}
        disabled={step === 0 ? !mainIds.length : colorMissing}
      />
    </>
  )
}
