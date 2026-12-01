import { Box, Button, HStack, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { LuArrowRight, LuDroplets, LuPencil, LuTrash2, LuUndo2, LuTriangleAlert } from 'react-icons/lu'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import { History } from '../components/History'
import { DefectDialog, HolderStepDialog } from '../components/StepDialogs'
import { confirmAction, Empty, IdBadge, Link, notify, PageHeader, Row, Section, Select } from '@shared/components/ui'
import { daysBetween, fmt, fmtDate, fmtDateTime } from '@workshop-core/lib/calc'
import { candleStageLabel, defectReasonLabel, holderNextTitle, holderStageLabel, moldPurposeLabel, varnishKindLabel } from '@workshop-core/lib/labels'
import { holderTitle } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions, nextHolderStage } from '@workshop-core/store/dataSlice'
import { MixRecipe } from '../components/MixRecipe'

export default function HolderPage() {
  const { id = '' } = useParams()
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const [dialog, setDialog] = useState<'next' | 'defect' | null>(null)
  const h = d.holders[id]
  if (!h) return <Empty>Изделие {id} не найдено</Empty>
  const mold = d.molds[h.moldId]
  const candle = h.candleId ? d.candles[h.candleId] : undefined
  const mat = (mid?: string) => (mid ? d.materials[mid]?.name ?? '—' : '—')
  const next = nextHolderStage(h)
  const lastStage = h.history[h.history.length - 1]?.stage
  const canUndo = h.history.length > 1 && lastStage !== 'candle' && !(lastStage === 'wicked' && candle && candle.stage !== 'wicked')

  return (
    <>
      <PageHeader title={holderTitle(d, h)} back="/holders">
        {h.stage === 'wicked' && candle?.stage === 'wicked' && (
          <Button size="sm" onClick={() => nav(`/pours/new?ids=${candle.id}`)}>
            <LuDroplets /> Залить
          </Button>
        )}
        {next && (
          <Button size="sm" onClick={() => setDialog('next')}>
            {holderNextTitle(h)} <LuArrowRight />
          </Button>
        )}
        {canUndo && (
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              if (!(await confirmAction('Вернуть на этап назад? Материалы этого этапа вернутся на склад.'))) return
              dispatch(actions.undoHolder({ id, date: new Date().toISOString() }))
              notify('Возвращено на этап назад')
            }}
          >
            <LuUndo2 /> Назад
          </Button>
        )}
        {h.stage !== 'defect' && (
          <Button size="sm" variant="outline" colorPalette="red" onClick={() => setDialog('defect')}>
            <LuTriangleAlert /> Брак
          </Button>
        )}
        <Button asChild size="sm" variant="outline">
          <RouterLink to={`/holders/${id}/edit`}>
            <LuPencil /> Редактировать
          </RouterLink>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          colorPalette="red"
          onClick={async () => {
            const withCandle = candle ? ` Вместе с ним удалится свеча ${candle.id} и её отзывы.` : ''
            if (!(await confirmAction(`Удалить подсвечник ${id}?${withCandle} Материалы на склад не вернутся.`))) return
            dispatch(actions.deleteItem({ kind: 'holder', id, date: new Date().toISOString() }))
            notify('Подсвечник удалён')
            nav('/holders')
          }}
        >
          <LuTrash2 /> Удалить
        </Button>
      </PageHeader>

      <Section title={moldPurposeLabel[h.purpose].replace(/^./, (c) => c.toUpperCase())}>
        <Row label="Этап">
          <Text color={h.stage === 'defect' ? 'red.400' : 'emerald.300'}>{holderStageLabel[h.stage]}</Text>
        </Row>
        <Row label="Форма">{mold ? <Link to={`/molds/${mold.id}`}>{mold.name}</Link> : '—'}</Row>
        {h.premade ? (
          <Row label="Добавлен готовым">{fmtDateTime(h.dryStart)}</Row>
        ) : (
          <>
            <Row label="Замес">
              {d.mixes[h.mixId ?? ''] ? <Link to={`/mixes/${h.mixId}`} state={{ back: `/holders/${id}` }}>{h.mixId}</Link> : h.mixId} · {fmtDate(h.dryStart)}
            </Row>
            <Row label="Сушка">
              {fmtDateTime(h.dryStart)} → {h.dryEnd ? fmtDateTime(h.dryEnd) : 'сохнет'}
              {h.dryEnd && ` · ${fmt(daysBetween(h.dryStart, h.dryEnd), 1)} дн.`}
            </Row>
          </>
        )}
        {h.comment && <Row label="Комментарий">{h.comment}</Row>}
        {h.varnishIn && (
          <Row label="Лак внутри">
            {mat(h.varnishIn.materialId)} · слоёв: {h.varnishIn.layers}
          </Row>
        )}
        {h.painting && (
          <Row label="Роспись">
            {h.painting.done
              ? `${h.painting.description || 'да'}${h.painting.paintIds.length ? ` · ${h.painting.paintIds.map(mat).join(', ')}` : ''}`
              : 'нет'}
          </Row>
        )}
        {h.varnishOut && (
          <Row label="Лак снаружи">
            {varnishKindLabel[h.varnishOut.kind]} · {mat(h.varnishOut.materialId)} · слоёв: {h.varnishOut.layers}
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
        {h.purpose === 'holder' && (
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

      {h.mix && (
        <Section title="Рецепт гипса">
          <MixRecipe mix={h.mix} />
        </Section>
      )}

      <Section title="История этапов">
        <Stack>
          <History entries={h.history} labels={holderStageLabel} />
        </Stack>
      </Section>

      {dialog === 'next' && <HolderStepDialog ids={[id]} onClose={() => setDialog(null)} />}
      {dialog === 'defect' && <DefectDialog kind="holder" ids={[id]} onClose={() => setDialog(null)} />}
    </>
  )
}
