import { SimpleGrid, Stack, Table, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Chips, DateInput, Empty, Field, FormActions, notify, NumInput, PageHeader, Section, Select, TextArea, TextInput } from '@shared/components/ui'
import { toIso, toLocal } from '@shared/lib/dates'
import { fmt, round2 } from '@workshop-core/lib/calc'
import { dyeColorOf, materialOptions } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions } from '@workshop-core/store/dataSlice'
import type { PlasterMix } from '@workshop-core/types'

type PartKey = 'water' | 'plaster' | 'plasticizer' | 'defoamer' | 'dye'

const ROWS: { key: PartKey; label: string; cats: Parameters<typeof materialOptions>[1][]; pctKey?: 'plasticizer' | 'defoamer' | 'dye' }[] = [
  { key: 'water', label: 'Вода', cats: [] },
  { key: 'plaster', label: 'Гипс', cats: ['plaster'] },
  { key: 'plasticizer', label: 'Пластификатор', cats: ['plasticizer'], pctKey: 'plasticizer' },
  { key: 'defoamer', label: 'Пеногаситель', cats: ['defoamer'], pctKey: 'defoamer' },
  { key: 'dye', label: 'Краситель', cats: ['plasterDye'], pctKey: 'dye' },
]

function EditForm({ mix }: { mix: PlasterMix }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const [date, setDate] = useState(toLocal(mix.date).slice(0, 10))
  const [waterPct, setWaterPct] = useState<number | undefined>(mix.water.pct)
  const [lossPct, setLossPct] = useState<number | undefined>(mix.lossPct)
  const [pct, setPct] = useState({ plasticizer: mix.plasticizer.pct, defoamer: mix.defoamer.pct, dye: mix.dye.pct })
  const [mat, setMat] = useState<Partial<Record<PartKey, string | undefined>>>({
    water: mix.water.materialId,
    plaster: mix.plaster.materialId,
    plasticizer: mix.plasticizer.materialId,
    defoamer: mix.defoamer.materialId,
    dye: mix.dye.materialId,
  })
  const [fact, setFact] = useState<Partial<Record<PartKey, number | undefined>>>({
    water: mix.water.factG,
    plaster: mix.plaster.factG,
    plasticizer: mix.plasticizer.factG,
    defoamer: mix.defoamer.factG,
    dye: mix.dye.factG,
  })
  const [dyeColor, setDyeColor] = useState(mix.dye.color ?? '')
  const [dyeForm, setDyeForm] = useState<'liquid' | 'solid' | undefined>(mix.dye.form)
  const [comment, setComment] = useState(mix.comment)

  const dyeInMix = !!mat.dye || pct.dye > 0
  const colorMissing = dyeInMix && !dyeColor.trim()

  const save = () => {
    if (colorMissing) return notify('Краситель в замесе — укажите цвет', 'warning')
    const part = (k: PartKey, p: number) => ({
      materialId: mat[k],
      pct: p,
      calcG: mix[k].calcG,
      // A wiped fact field goes back to the recorded calculation, as in the wizard.
      factG: round2(fact[k] ?? mix[k].calcG),
    })
    dispatch(
      actions.updateMix({
        id: mix.id,
        patch: {
          date: toIso(date),
          water: part('water', waterPct ?? 0),
          plaster: part('plaster', 100 - (waterPct ?? 0)),
          plasticizer: part('plasticizer', pct.plasticizer),
          defoamer: part('defoamer', pct.defoamer),
          dye: { ...part('dye', pct.dye), color: dyeColor, form: dyeForm },
          lossPct: lossPct ?? 0,
          comment,
        },
      }),
    )
    notify('Замес обновлён')
    nav(`/mixes/${mix.id}`)
  }

  return (
    <>
      <Text fontSize="sm" color="fg.muted" mb="3">
        Правка меняет только записи замеса: списания со склада остаются как были. Перенос даты задвинет
        начало сушки у всех изделий этого замеса, даже уже ушедших с сушки.
      </Text>
      <Section>
        <SimpleGrid columns={{ base: 1, md: 3 }} gap="4" mb="4">
          <Field label="Дата">
            <DateInput kind="date" value={date} onChange={setDate} />
          </Field>
          <Field label="% воды">
            <NumInput value={waterPct} onChange={setWaterPct} suffix="%" />
          </Field>
          <Field label="% раствора на потери">
            <NumInput value={lossPct} onChange={setLossPct} suffix="%" />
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
              {ROWS.map((r) => (
                <Table.Row key={r.key}>
                  <Table.Cell fontWeight="medium">{r.label}</Table.Cell>
                  <Table.Cell minW="180px">
                    {r.cats.length ? (
                      <Select
                        size="sm"
                        value={mat[r.key] ?? ''}
                        onChange={(v) => {
                          setMat({ ...mat, [r.key]: v || undefined })
                          // A dye carries its colour in its card — no need to type it twice.
                          if (r.key === 'dye' && !dyeColor) setDyeColor(dyeColorOf(d, v))
                        }}
                        placeholder="— не списывать —"
                        options={materialOptions(d, ...r.cats)}
                      />
                    ) : (
                      <Text color="fg.subtle" fontSize="xs">
                        не учитывается на складе
                      </Text>
                    )}
                  </Table.Cell>
                  <Table.Cell minW="90px">
                    {r.pctKey ? (
                      <NumInput size="sm" value={pct[r.pctKey]} onChange={(v) => setPct({ ...pct, [r.pctKey!]: v ?? 0 })} />
                    ) : r.key === 'water' ? (
                      `${waterPct ?? '—'}`
                    ) : (
                      ''
                    )}
                  </Table.Cell>
                  <Table.Cell textAlign="end">{fmt(mix[r.key].calcG)}</Table.Cell>
                  <Table.Cell minW="100px">
                    <NumInput size="sm" value={fact[r.key]} onChange={(v) => setFact({ ...fact, [r.key]: v ?? undefined })} />
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>

        <SimpleGrid columns={{ base: 1, md: 2 }} gap="4" mt="4">
          <Field label="Цвет красителя" invalid={colorMissing} error="Краситель в замесе — укажите цвет">
            <TextInput value={dyeColor} onChange={setDyeColor} placeholder="например, терракота" />
          </Field>
          <Field label="Краситель">
            <Chips
              value={dyeForm}
              onChange={(v) => setDyeForm(v as typeof dyeForm)}
              options={[
                { value: 'liquid', label: 'жидкий' },
                { value: 'solid', label: 'твёрдый' },
              ]}
            />
          </Field>
        </SimpleGrid>
        {colorMissing && (
          <Text color="orange.300" fontSize="sm" mt="3">
            Без цвета сохранить не выйдет. Обнулите % красителя в таблице, если в этом замесе его нет.
          </Text>
        )}
        <Field label="Комментарий">
          <TextArea value={comment} onChange={setComment} rows={2} />
        </Field>
      </Section>

      <FormActions onCancel={() => nav(`/mixes/${mix.id}`)} onSave={save} />
    </>
  )
}

export default function EditMix() {
  const { id = '' } = useParams()
  const d = useData()
  const mix = d.mixes[id]
  return (
    <Stack gap="0">
      <PageHeader title={`Правка замеса ${id}`} back={`/mixes/${id}`} />
      {!mix && <Empty>Замес {id} не найден</Empty>}
      {mix && <EditForm mix={mix} key={mix.id} />}
    </Stack>
  )
}
