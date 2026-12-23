import { Table, Text } from '@chakra-ui/react'
import { Row } from '@shared/components/ui'
import { fmt } from '@workshop-core/lib/calc'
import { useData } from '../store'
import type { MixPart } from '@workshop-core/types'

type RecipePart = MixPart & { color?: string; form?: string }
interface Recipe {
  water: RecipePart
  plaster: RecipePart
  plasticizer: RecipePart
  defoamer: RecipePart
  dye: RecipePart
  lossPct?: number
  comment: string
}

const dyeFormLabel = (form?: string) => (form === 'liquid' ? 'жидкий' : form === 'solid' ? 'твёрдый' : '')

/**
 * The recipe of a batch. `rows` — an item's own copy: only what was actually poured, because the
 * calculation of someone else's batch is noise on a product card. Water is a percent of the
 * solution, the additives a percent of the plaster; plaster shows only grams, its percent is the
 * water's mirror.
 * `table` — the mix itself: calculated and actual amounts side by side, the way step 2 of the mix
 * wizard asks for them.
 */
export function MixRecipe({ mix, variant = 'rows' }: { mix: Recipe; variant?: 'rows' | 'table' | 'inkwell' }) {
  const d = useData()
  const mat = (p: MixPart) => (p.materialId ? d.materials[p.materialId]?.name : undefined)

  if (variant === 'table') {
    const rows: { label: string; p: RecipePart; pct?: number }[] = [
      { label: 'Вода', p: mix.water, pct: mix.water.pct },
      { label: 'Гипс', p: mix.plaster },
      { label: 'Пластификатор', p: mix.plasticizer, pct: mix.plasticizer.pct },
      { label: 'Пеногаситель', p: mix.defoamer, pct: mix.defoamer.pct },
      { label: 'Краситель', p: mix.dye, pct: mix.dye.pct },
    ]
    return (
      <>
        <Table.ScrollArea>
          <Table.Root size="sm" variant="line">
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeader>Компонент</Table.ColumnHeader>
                <Table.ColumnHeader>Материал</Table.ColumnHeader>
                <Table.ColumnHeader>%</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">Расчёт, г</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="end">Факт, г</Table.ColumnHeader>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {rows.map((r) => (
                <Table.Row key={r.label}>
                  <Table.Cell fontWeight="medium">{r.label}</Table.Cell>
                  <Table.Cell>{mat(r.p) ?? '—'}</Table.Cell>
                  <Table.Cell>{r.pct ? fmt(r.pct) : ''}</Table.Cell>
                  <Table.Cell textAlign="end">{fmt(r.p.calcG)}</Table.Cell>
                  <Table.Cell textAlign="end">{fmt(r.p.factG)}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Table.ScrollArea>
        {(mix.dye.color || mix.dye.form) && <Row label="Краситель">{[mix.dye.color, dyeFormLabel(mix.dye.form)].filter(Boolean).join(' · ')}</Row>}
        {!!mix.lossPct && <Row label="Запас на потери">{fmt(mix.lossPct)}%</Row>}
        {mix.comment && <Row label="Комментарий">{mix.comment}</Row>}
      </>
    )
  }

  const inkwell = variant === 'inkwell'
  const renderRow = (label: string, text: string) => inkwell
    ? <p>{label} · {text}</p>
    : <Row label={label}>{text}</Row>
  const solutionG = mix.water.factG + mix.plaster.factG
  const line = (label: string, p: RecipePart, factBase?: number) => {
    const factPct = factBase && factBase > 0 ? (p.factG / factBase) * 100 : undefined
    const parts = [
      `${fmt(p.factG)} г`,
      factPct != null && `${fmt(factPct)}%`,
      mat(p),
      p.color,
      p.form && dyeFormLabel(p.form),
    ]
    return renderRow(label, parts.filter(Boolean).join(' · '))
  }
  return (
    <>
      {line('Вода', mix.water, solutionG)}
      {line('Гипс', mix.plaster)}
      {line('Пластификатор', mix.plasticizer, mix.plaster.factG)}
      {line('Пеногаситель', mix.defoamer, mix.plaster.factG)}
      {line('Краситель', mix.dye, mix.plaster.factG)}
      {!!mix.lossPct && renderRow(inkwell ? 'Потери' : 'Запас на потери', `${fmt(mix.lossPct)}%`)}
      {mix.comment && renderRow('Комментарий', mix.comment)}
    </>
  )
}
