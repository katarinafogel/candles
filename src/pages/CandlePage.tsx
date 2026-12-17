import { Box, Button, Flex, HStack, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { LuPencil, LuPlus, LuQrCode, LuTrash2, LuTriangleAlert, LuUndo2 } from 'react-icons/lu'
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom'
import { History } from '../components/History'
import { QrBlock } from '../components/QrBlock'
import { ReviewCard } from '../components/ReviewForm'
import { DefectDialog } from '../components/StepDialogs'
import { confirmAction, Empty, Link, Modal, notify, PageHeader, Row, Section, Select, TextInput } from '@shared/components/ui'
import { candleCost, daysBetween, fmt, fmtDate, fmtDateTime } from '@workshop-core/lib/calc'
import { candleStageLabel, decorKindLabel, defectReasonLabel, holderStageLabel, wickSchemeLabel } from '@workshop-core/lib/labels'
import { moldOfCandle, reviewsOf } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions } from '@workshop-core/store/dataSlice'
import { canCancelCandle, candleHistoryStage } from '@workshop-core/lib/workflow'
import { MixRecipe } from '../components/MixRecipe'
import { CandleActions, CandleMaturation, ManualReview } from '../components/CandleActions'
import { useDryingClock } from '../components/HolderControls'

export default function CandlePage() {
  const { id = '' } = useParams()
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const [dialog, setDialog] = useState<'cancel' | 'defect' | 'qr' | 'review' | null>(null)
  const now = useDryingClock()
  const c = d.candles[id]
  if (!c) return <Empty>Свеча {id} не найдена</Empty>
  const h = c.holderId ? d.holders[c.holderId] : undefined
  const mold = moldOfCandle(d, c)
  const pour = c.pourId ? d.pours[c.pourId] : undefined
  const reviews = reviewsOf(d, id)
  const cost = candleCost(d, id)
  const mat = (mid?: string) => (mid ? d.materials[mid]?.name ?? '—' : '—')
  const person = c.personId ? d.people[c.personId] : undefined
  const close = () => setDialog(null)
  const cancellable = canCancelCandle(d, c) && (!h || h.candleId === id)

  return (
    <>
      <PageHeader title={`${c.id} · ${c.name || mold?.name || ''}`} back="/candles">
        <CandleActions items={[c]} onGift={() => setDialog('qr')} />
        <Button size="sm" variant="outline" onClick={() => setDialog('qr')}>
          <LuQrCode /> QR
        </Button>
        {cancellable && (
          <Button size="sm" variant="outline" onClick={() => setDialog('cancel')}>
            <LuUndo2 /> Отменить создание
          </Button>
        )}
        {c.stage !== 'defect' && (
          <Button size="sm" variant="outline" colorPalette="red" onClick={() => setDialog('defect')}>
            <LuTriangleAlert /> Брак
          </Button>
        )}
        <Button asChild size="sm" variant="outline">
          <RouterLink to={`/candles/${id}/edit`}>
            <LuPencil /> Редактировать
          </RouterLink>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          colorPalette="red"
          onClick={async () => {
            const withHolder = c.holderId ? ` Вместе с ней удалится подсвечник ${c.holderId}.` : ''
            if (!(await confirmAction(`Удалить свечу ${id} и её отзывы?${withHolder} QR перестанет работать, материалы на склад не вернутся.`))) return
            dispatch(actions.deleteItem({ kind: 'candle', id, date: new Date().toISOString() }))
            notify('Свеча удалена')
            nav('/candles')
          }}
        >
          <LuTrash2 /> Удалить
        </Button>
      </PageHeader>

      <Section title="Свеча">
        <Row label="Этап">
          <Text color={c.stage === 'defect' ? 'red.400' : 'emerald.300'}>{candleStageLabel[c.stage]}</Text>
        </Row>
        <Row label="Название / дизайн">
          <Box maxW="sm">
            <TextInput value={c.name} onChange={(v) => dispatch(actions.updateCandle({ id, name: v }))} />
          </Box>
        </Row>
        <Row label="Инструкция">
          <Box maxW="sm">
            <Select
              size="sm"
              value={c.instructionId}
              onChange={(v) => dispatch(actions.updateCandle({ id, instructionId: v || undefined }))}
              placeholder="— без инструкции —"
              options={Object.values(d.instructions).map((i) => ({ value: i.id, label: i.title }))}
            />
          </Box>
        </Row>
        <Row label="Подсвечник">
          {h ? (
            <Link to={`/holders/${h.id}`} state={{ back: `/candles/${id}` }}>
              {h.id} · {mold?.name}
            </Link>
          ) : (
            `формовая · ${mold?.name ?? '—'}`
          )}
        </Row>
        <Row label="Фитиль">
          {c.wick ? <>{wickSchemeLabel[c.wick.scheme]}, {fmt(c.wick.lengthCm)} см</> : '—'}
        </Row>
        <Row label="Дозревание">
          {c.pouredAt ? fmtDate(c.pouredAt) : '—'}
          {c.readyAt && ` → ${fmtDate(c.readyAt)}`}
          {c.readyAt && c.pouredAt && ` · ${fmt(daysBetween(c.pouredAt, c.readyAt), 0)} дн.`}
        </Row>
        <CandleMaturation candle={c} settings={d.settings} now={now} />
        {c.firstBurnAt && <Row label="Первое горение">{fmtDateTime(c.firstBurnAt)}</Row>}
        {c.burnedAt && <Row label="Завершение горения">{fmtDateTime(c.burnedAt)}</Row>}
        {c.decor.length > 0 && (
          <Row label="Декор">
            {c.decor
              .map((x) => {
                const b = x.decorId ? d.decor[x.decorId] : undefined
                const name = b ? `${b.name} (${decorKindLabel[b.kind]})` : mat(x.materialId)
                return `${name} × ${x.qty}${x.dyed ? ', окрашен' : ''}`
              })
              .join('; ')}
          </Row>
        )}
        <Row label="Кому">
          {c.burnedBySelf ? 'сожгла сама' : person ? <Link to={`/people/${person.id}`}>{person.name}</Link> : '—'}
          {c.stage === 'given' && c.givenAt && ` · ${fmtDate(c.givenAt)}`}
        </Row>
        {c.defect && (
          <Row label="Брак">
            <Text color="red.400">
              {defectReasonLabel[c.defect.reason]} на этапе «{candleStageLabel[c.defect.stage as never] ?? c.defect.stage}»
              {c.defect.comment && ` — ${c.defect.comment}`}
            </Text>
          </Row>
        )}
        {c.comment && <Row label="Комментарий">{c.comment}</Row>}
        <Row label="Себестоимость">
          {cost.total || cost.complete ? `${fmt(cost.total)} ₽` : '—'}
          {!cost.complete && (
            <Text as="span" color="orange.300" fontSize="xs">
              {' '}
              {c.premade || h?.premade ? 'неполная (добавлено готовым)' : 'неполная (нет цен у части материалов)'}
            </Text>
          )}
        </Row>
      </Section>

      <Section
        title={`Отзывы · ${reviews.length}`}
        actions={
          <Button size="xs" variant="outline" onClick={() => setDialog('review')}>
            <LuPlus /> Вручную
          </Button>
        }
      >
        {!reviews.length && (
          <Text color="fg.muted" fontSize="sm">
            Отзывов пока нет.
          </Text>
        )}
        <Stack gap="2">
          {reviews.map((r) => (
            <ReviewCard key={r.id} r={r}>
              {!r.read && (
                <Button size="xs" variant="ghost" mt="2" onClick={() => dispatch(actions.setReviewRead({ ids: [r.id], read: true }))}>
                  Отметить прочитанным
                </Button>
              )}
            </ReviewCard>
          ))}
        </Stack>
      </Section>

      {pour && (
        <Section title={`Заливка ${pour.id}`}>
          <Row label="Дата">{fmtDateTime(pour.date)}</Row>
          <Row label="Воск">
            {pour.waxes.map((w, i) => `${mat(w.materialId)} ${fmt(w.share)}%${pour.fact.waxG[i] ? ` (${fmt(pour.fact.waxG[i])} г на всю заливку)` : ''}`).join(' + ')}
          </Row>
          <Row label="Отдушка">
            {mat(pour.fragrance.materialId)} · {fmt(pour.fragrance.pct)}%
          </Row>
          <Row label="Краситель">
            {mat(pour.dye.materialId)} · {fmt(pour.dye.pct)}%{pour.dye.color ? ` · ${pour.dye.color}` : ''}
          </Row>
          <Row label="Температуры">
            ввод отдушки {pour.tempFragranceC ?? '—'} °C · заливка {pour.tempPourC ?? '—'} °C · форма{' '}
            {pour.tempMoldC === 'none' ? 'не грела' : `${pour.tempMoldC ?? '—'} °C`}
          </Row>
          <Row label="Свечей в заливке">{pour.candleIds.length}</Row>
          {pour.comment && <Row label="Комментарий">{pour.comment}</Row>}
        </Section>
      )}

      {h && (
        <Section title={`Подсвечник ${h.id}`}>
          {h.mix && <MixRecipe mix={h.mix} />}
          <Box mt="4">
            <History entries={h.history} labels={holderStageLabel} />
          </Box>
        </Section>
      )}

      <Section title="История свечи">
        <History entries={c.history.map(entry => ({ ...entry, stage: candleHistoryStage(entry) }))}
          labels={{ ...candleStageLabel, decorated: 'Украшена' }} />
      </Section>

      {dialog === 'cancel' && (
        <Modal
          open
          onClose={close}
          title="Отменить создание свечи?"
          footer={
            <Flex gap="2" wrap="wrap">
              <Button variant="ghost" onClick={close}>Оставить свечу</Button>
              <Button
                colorPalette="red"
                disabled={!cancellable}
                onClick={() => {
                  dispatch(actions.cancelCandle({ id, date: new Date().toISOString() }))
                  nav('/candles', { replace: true })
                  notify('Создание свечи отменено')
                }}
              >
                Отменить создание
              </Button>
            </Flex>
          }
        >
          <Text>
            Свеча {id} исчезнет. Списанные на неё материалы вернутся на склад.
            {c.holderId && ' Подсвечник снова будет готов, без фитиля.'} Остальные свечи партии сохранятся.
          </Text>
        </Modal>
      )}
      {dialog === 'defect' && <DefectDialog kind="candle" ids={[id]} onClose={close} />}
      {dialog === 'review' && <ManualReview candleId={id} onClose={close} />}
      {dialog === 'qr' && (
        <Modal open onClose={close} title={`QR · ${id}`}>
          <QrBlock candleId={id} />
          <HStack justify="center" mt="4">
            <Link to={`/print?ids=${id}`}>Печать листом →</Link>
          </HStack>
        </Modal>
      )}
    </>
  )
}
