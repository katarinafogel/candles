import { Text } from '@chakra-ui/react'
import { Row } from '@shared/components/ui'
import { fmt } from '@workshop-core/lib/calc'
import { useData } from '../store'
import type { MixPart } from '@workshop-core/types'

export function MixRecipe({ mix }: { mix: { water: MixPart; plaster: MixPart; plasticizer: MixPart; defoamer: MixPart; dye: MixPart & { color?: string; form?: string }; lossPct?: number; comment: string } }) {
  const d = useData()
  const mat = (p: MixPart) => (p.materialId ? d.materials[p.materialId]?.name : undefined)
  const line = (label: string, p: MixPart, showPct = true) => (
    <Row label={label}>
      {fmt(p.factG)} г{showPct && !!p.pct ? ` · ${fmt(p.pct)}%` : ''}
      {mat(p) ? ` · ${mat(p)}` : ''}
      {p.factG !== p.calcG && (
        <Text as="span" color="fg.muted">
          {' '}
          (расчёт {fmt(p.calcG)})
        </Text>
      )}
    </Row>
  )
  return (
    <>
      {line('Вода', mix.water)}
      {line('Гипс', mix.plaster, false)}
      {line('Пластификатор', mix.plasticizer)}
      {line('Пеногаситель', mix.defoamer)}
      <Row label="Краситель">
        {fmt(mix.dye.factG)} г{mix.dye.pct ? ` · ${fmt(mix.dye.pct)}%` : ''}{mat(mix.dye) ? ` · ${mat(mix.dye)}` : ''}
        {mix.dye.color ? ` · ${mix.dye.color}` : ''}
        {mix.dye.form ? ` · ${mix.dye.form === 'liquid' ? 'жидкий' : 'твёрдый'}` : ''}
      </Row>
      {!!mix.lossPct && <Row label="Запас на потери">{fmt(mix.lossPct)}%</Row>}
      {mix.comment && <Row label="Комментарий">{mix.comment}</Row>}
    </>
  )
}
