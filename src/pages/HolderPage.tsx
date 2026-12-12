import { Button, HStack, Stack, Text } from '@chakra-ui/react'
import { LuPencil, LuTrash2 } from 'react-icons/lu'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import { History } from '../components/History'
import { DryingProgress, HolderControls, useDryingClock } from '../components/HolderControls'
import { confirmAction, Empty, IdBadge, Link, notify, PageHeader, Row, Section } from '@shared/components/ui'
import { fmtDate, fmtDateTime } from '@workshop-core/lib/calc'
import { candleStageLabel, defectReasonLabel, holderStageLabel, moldPurposeLabel } from '@workshop-core/lib/labels'
import { holderTitle } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions, canCancelCandle } from '@workshop-core/store/dataSlice'
import { MixRecipe } from '../components/MixRecipe'

export default function HolderPage() {
  const { id = '' } = useParams()
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const now = useDryingClock()
  const h = d.holders[id]
  if (!h) return <Empty>Изделие {id} не найдено</Empty>
  const mold = d.molds[h.moldId]
  const candle = h.candleId ? d.candles[h.candleId] : undefined
  const mat = (mid?: string) => (mid ? d.materials[mid]?.name ?? '—' : '—')
  const mix = h.mixId ? d.mixes[h.mixId] : undefined
  const recipe = mix ?? h.mix
  const added = h.history[0]?.date
  const canDelete = candle ? candle.holderId === id && canCancelCandle(d, candle)
    : !h.candleId && !Object.values(d.candles).some((c) => c.holderId === id)

  return (
    <>
      <PageHeader title={holderTitle(d, h)} back="/holders">
        <HolderControls items={[h]} />
        <Button asChild size="sm" variant="outline">
          <RouterLink to={`/holders/${id}/edit`}>
            <LuPencil /> Редактировать
          </RouterLink>
        </Button>
        {canDelete && <Button
          size="sm"
          variant="ghost"
          colorPalette="red"
          onClick={async () => {
            const withCandle = candle ? ` Вместе с ним удалится свеча ${candle.id} и её отзывы.` : ''
            if (!(await confirmAction(`Удалить изделие ${id}?${withCandle} Материалы на склад не вернутся.`))) return
            dispatch(actions.deleteItem({ kind: 'holder', id, date: new Date().toISOString() }))
            notify('Изделие удалено')
            nav('/holders')
          }}
        >
          <LuTrash2 /> Удалить
        </Button>}
      </PageHeader>

      <Section title={moldPurposeLabel[h.purpose].replace(/^./, (c) => c.toUpperCase())}>
        <Row label="Этап">
          <Text color={h.stage === 'defect' ? 'red.400' : 'emerald.300'}>{holderStageLabel[h.stage]}</Text>
        </Row>
        <DryingProgress item={h} now={now} />
        <Row label="Форма">{mold ? <Link to={`/molds/${mold.id}`}>{mold.name}</Link> : '—'}</Row>
        {h.mixId ? (
          <Row label="Замес">
            {mix ? <Link to={`/mixes/${mix.id}`} state={{ back: `/holders/${id}` }}>{mix.id} · {fmtDate(mix.date)}</Link> : h.mixId}
          </Row>
        ) : added && <Row label="Дата добавления">{fmtDateTime(added)}</Row>}
        {h.dryStart && (!h.premade || h.history.some((e) => e.stage === 'drying')) && (
          <Row label="Распалубка">{fmtDate(h.dryStart)}</Row>
        )}
        {h.dryEnd && <Row label="Конец сушки гипса">{fmtDateTime(h.dryEnd)}</Row>}
        {recipe?.dye.color && <Row label="Цвет">{recipe.dye.color}</Row>}
        {h.primer && (
          <Row label="Грунтовка">
            {mat(h.primer.materialId)} · слоёв: {h.primer.layers}
          </Row>
        )}
        {h.comment && <Row label="Комментарий">{h.comment}</Row>}
        {h.varnishIn && (
          <Row label="Лак внутри">
            {mat(h.varnishIn.materialId)} · слоёв: {h.varnishIn.layers}
          </Row>
        )}
        {h.painting && (
          <Row label="Покраска">
            {h.painting.done
              ? `${h.painting.description || 'да'}${h.painting.paintIds.length ? ` · ${h.painting.paintIds.map(mat).join(', ')}` : ''}`
              : 'нет'}
          </Row>
        )}
        {h.varnishOut && (
          <Row label="Лак снаружи">
            {mat(h.varnishOut.materialId)} · слоёв: {h.varnishOut.layers}
          </Row>
        )}
        {h.hardware && (
          <Row label="Фурнитура">
            {mat(h.hardware.materialId)} · {h.hardware.count} шт
          </Row>
        )}
        {h.dampers && (
          <Row label="Демпферы">
            {mat(h.dampers.materialId)} · {h.dampers.count} шт
          </Row>
        )}
        {h.defect && (
          <Row label="Брак">
            <Text color="red.400">
              {defectReasonLabel[h.defect.reason]} на этапе «{holderStageLabel[h.defect.stage as never] ?? h.defect.stage}»
              {h.defect.comment && ` — ${h.defect.comment}`}
            </Text>
          </Row>
        )}
        {h.usedAt && <Row label="Дата использования">{fmtDateTime(h.usedAt)}</Row>}
        {h.useKind === 'gift' && <Row label="Подарок">{d.people[h.personId ?? '']?.name ?? h.personId ?? '—'}</Row>}
        {(h.purpose === 'holder' || candle) && h.useKind !== 'gift' && (
          <Row label="Свеча">
            {candle ? (
              <HStack>
                <IdBadge id={candle.id} to={`/candles/${candle.id}`} state={{ back: `/holders/${id}` }} />
                <Text>
                  {candle.name} · {candleStageLabel[candle.stage]}
                </Text>
              </HStack>
            ) : (
              '—'
            )}
          </Row>
        )}
      </Section>

      {recipe && (
        <Section title="Рецепт гипса">
          <MixRecipe mix={recipe} />
        </Section>
      )}

      <Section title="История этапов">
        <Stack>
          <History entries={h.history} labels={holderStageLabel} />
        </Stack>
      </Section>
    </>
  )
}
