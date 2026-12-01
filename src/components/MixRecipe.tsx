import { Text } from '@chakra-ui/react'
import { Row } from '@shared/components/ui'
import { fmt } from '@workshop-core/lib/calc'
import { useData } from '../store'
import type { MixPart } from '@workshop-core/types'

/**
 * A recipe line: actual grams, the percentage the actual grams give, then in parentheses the
 * calculation it was mixed by (grams and recipe percent), then the material. Water is a percent of
 * the solution, the additives a percent of the plaster — as in calcPlaster; plaster itself shows
 * only grams, its percent is the water's mirror.
 */
export function MixRecipe({ mix }: { mix: { water: MixPart; plaster: MixPart; plasticizer: MixPart; defoamer: MixPart; dye: MixPart & { color?: string; form?: string }; lossPct?: number; comment: string } }) {
  const d = useData()
  const mat = (p: MixPart) => (p.materialId ? d.materials[p.materialId]?.name : undefined)
  const solutionG = mix.water.factG + mix.plaster.factG
  const line = (label: string, p: MixPart, factBase?: number) => {
    const factPct = factBase && factBase > 0 ? (p.factG / factBase) * 100 : undefined
    return (
      <Row label={label}>
        {fmt(p.factG)} г{factPct != null && ` · ${fmt(factPct)}%`}
        {(p.calcG > 0 || !!p.pct) && (
          <Text as="span" color="fg.muted">
            {' '}
            ({fmt(p.calcG)} г{p.pct ? ` · ${fmt(p.pct)}%` : ''})
          </Text>
        )}
        {mat(p) ? ` · ${mat(p)}` : ''}
      </Row>
    )
  }
  return (
    <>
      {line('Вода', mix.water, solutionG)}
      {line('Гипс', mix.plaster)}
      {line('Пластификатор', mix.plasticizer, mix.plaster.factG)}
      {line('Пеногаситель', mix.defoamer, mix.plaster.factG)}
      <Row label="Краситель">
        {fmt(mix.dye.factG)} г{mix.plaster.factG > 0 && ` · ${fmt((mix.dye.factG / mix.plaster.factG) * 100)}%`}
        {(mix.dye.calcG > 0 || !!mix.dye.pct) && (
          <Text as="span" color="fg.muted">
            {' '}
            ({fmt(mix.dye.calcG)} г{mix.dye.pct ? ` · ${fmt(mix.dye.pct)}%` : ''})
          </Text>
        )}
        {mat(mix.dye) ? ` · ${mat(mix.dye)}` : ''}
        {mix.dye.color ? ` · ${mix.dye.color}` : ''}
        {mix.dye.form ? ` · ${mix.dye.form === 'liquid' ? 'жидкий' : 'твёрдый'}` : ''}
      </Row>
      {!!mix.lossPct && <Row label="Запас на потери">{fmt(mix.lossPct)}%</Row>}
      {mix.comment && <Row label="Комментарий">{mix.comment}</Row>}
    </>
  )
}
