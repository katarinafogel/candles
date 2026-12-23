import { WorkshopCreateMenu } from '../components/inkwell/WorkshopCreateMenu'
import { Box, Button, Flex, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { useRef, useState } from 'react'
import { LuDroplets, LuFlame, LuPrinter, LuTrash2, LuTriangleAlert } from 'react-icons/lu'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import { InkwellButton } from '../components/inkwell/Controls'
import { DefectDialog } from '../components/StepDialogs'
import { ArcanaCard } from '../components/ArcanaCard'
import { WorkshopCardList } from '../components/inkwell/WorkshopCardList'
import { Check, confirmAction, Empty, Field, Modal, notify, NumInput, PageHeader, Select, TextInput } from '@shared/components/ui'
import { fmt, fmtDate } from '@workshop-core/lib/calc'
import { candleStageLabel, candleStageOrder, defectReasonLabel, wickSchemeLabel } from '@workshop-core/lib/labels'
import { byId, candleRating, materialOptions, moldOfCandle, sootShare, sortMolds } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { appHref } from '../lib/apps'
import { actions } from '@workshop-core/store/dataSlice'
import type { Candle, CandleStage } from '@workshop-core/types'
import { useFollowStage } from '@workshop-core/lib/followStage'
import { figureOf } from '../components/MoldIcons'
import { CandleActions, CandleMaturation } from '../components/CandleActions'
import { useDryingClock } from '../components/HolderControls'
import { candleStageParam, candleStagesFromParams } from '@workshop-core/lib/workflow'

function MoldedCandleDialog({ onClose }: { onClose: () => void }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const molds = sortMolds(d, Object.values(d.molds).filter((m) => m.purpose === 'candle' && !m.archived))
  const [moldId, setMoldId] = useState(molds[0]?.id ?? '')
  const mold = d.molds[moldId]
  const [name, setName] = useState(mold?.name ?? '')
  const [count, setCount] = useState<number | undefined>(1)
  return (
    <Modal
      open
      onClose={onClose}
      title="Формовая свеча"
      footer={
        <Button
          disabled={!moldId || !count || count < 1 || !Number.isInteger(count)}
          onClick={() => {
            for (let i = 0; i < (count ?? 1); i++)
              dispatch(
                actions.createMoldedCandle({
                  moldId,
                  name: name || mold?.name || '',
                  instructionId: 'default',
                  date: new Date().toISOString(),
                }),
              )
            notify('Свечи созданы и ждут фитиля')
            onClose()
          }}
        >
          Создать
        </Button>
      }
    >
      <Stack gap="4">
        {!molds.length && <Text color="orange.300">Нет форм с назначением «формовая свеча».</Text>}
        <Field label="Форма">
          <Select
            value={moldId}
            onChange={(v) => {
              setMoldId(v)
              const m = d.molds[v]
              setName(m?.name ?? '')
            }}
            options={molds.map((m) => ({ value: m.id, label: m.name }))}
          />
        </Field>
        <Field label="Название">
          <TextInput value={name} onChange={setName} />
        </Field>
        <Field label="Сколько штук">
          <NumInput integer value={count} onChange={setCount} />
        </Field>
      </Stack>
    </Modal>
  )
}

type Sort = 'id' | 'rating' | 'soot'

export default function Candles() {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const stageFilter = candleStagesFromParams(sp.getAll('stage'))
  const now = useDryingClock()
  const [f, setF] = useState({ fragrance: '', wax: '', person: '', scheme: '', moldTemp: '', minRating: '' })
  const [sort, setSort] = useState<Sort>('id')
  const [sel, setSel] = useState<string[]>([])
  const [dialog, setDialog] = useState<'defect' | 'create' | 'molded' | null>(null)
  const bulkActions = useRef<HTMLDivElement>(null)

  const all = byId(d.candles)
  const passes = (c: Candle) => {
    const pour = c.pourId ? d.pours[c.pourId] : undefined
    if (f.fragrance && pour?.fragrance.materialId !== f.fragrance) return false
    if (f.wax && !pour?.waxes.some((w) => w.materialId === f.wax)) return false
    if (f.person && (f.person === 'self' ? !c.burnedBySelf && c.stage !== 'burned' && c.stage !== 'inUse' && !c.firstBurnAt && !c.burnedAt : c.personId !== f.person)) return false
    if (f.scheme && (c.wick?.scheme ?? 'none') !== f.scheme) return false
    if (f.moldTemp === 'none' && pour?.tempMoldC !== 'none') return false
    if (f.moldTemp === 'heated' && (pour?.tempMoldC == null || pour.tempMoldC === 'none')) return false
    if (f.minRating && (candleRating(d, c.id) ?? -1) < Number(f.minRating)) return false
    return true
  }
  const filtered = all.filter(passes)
  const list = filtered.filter((c) => !stageFilter.length || stageFilter.includes(c.stage))
  if (sort === 'rating') list.sort((a, b) => (candleRating(d, b.id) ?? -1) - (candleRating(d, a.id) ?? -1))
  if (sort === 'soot') list.sort((a, b) => (sootShare(d, b.id) ?? -1) - (sootShare(d, a.id) ?? -1))

  const selected = sel.filter((i) => list.some((c) => c.id === i))
  const stages = selected.map((i) => d.candles[i].stage)
  const allIn = (...s: CandleStage[]) => stages.length > 0 && stages.every((x) => s.includes(x))
  const close = () => {
    setDialog(null)
    setSel([])
  }
  const setStages = (values: CandleStage[]) => {
    const n = new URLSearchParams(sp)
    n.delete('stage')
    for (const value of values) n.append('stage', candleStageParam(value))
    setSp(n, { replace: true })
    setSel([])
  }
  const toggleStage = (value: CandleStage) => setStages(stageFilter.includes(value)
    ? stageFilter.filter(s => s !== value)
    : [...stageFilter, value])
  useFollowStage(JSON.stringify([stageFilter, f]), stageFilter.length === 1 ? stageFilter[0] : '', filtered, v => setStages([v as CandleStage]))
  const removeCandles = async (ids: string[]) => {
    const holders = ids.filter(id => d.candles[id]?.holderId).length
    const withHolders = holders ? ` Вместе с ними удалятся их подсвечники: ${holders}.` : ''
    if (!(await confirmAction(`Удалить свечи (${ids.length}) и их отзывы?${withHolders} QR перестанет работать.`))) return
    const date = new Date().toISOString()
    for (const id of ids) {
      if (d.candles[id]?.stage === 'defect') dispatch(actions.deleteItem({ kind: 'candle', id, date }))
    }
    notify('Удалено')
    setSel([])
  }

  return (
    <>
      <PageHeader title="Свечи" />

      {/* Still scrolls sideways on a narrow screen, just without a visible bar. */}
      <Flex gap="2" mb="3" overflowX="auto" pb="1" css={{ scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        <Button size="xs" borderRadius="full" variant={!stageFilter.length ? 'solid' : 'outline'} onClick={() => setStages([])}>
          Все · {all.length}
        </Button>
        {candleStageOrder.map((s) => (
          <Button key={s} size="xs" flexShrink={0} borderRadius="full" aria-pressed={stageFilter.includes(s)} variant={stageFilter.includes(s) ? 'solid' : 'outline'} onClick={() => toggleStage(s)}>
            {candleStageLabel[s]} · {all.filter((c) => c.stage === s).length}
          </Button>
        ))}
      </Flex>

      <SimpleGrid columns={{ base: 2, md: 4 }} gap="2" mb="4">
        <Select size="sm" value={f.fragrance} onChange={(v) => setF({ ...f, fragrance: v })} placeholder="Любая отдушка" options={materialOptions(d, 'fragrance')} />
        <Select size="sm" value={f.wax} onChange={(v) => setF({ ...f, wax: v })} placeholder="Любой воск" options={materialOptions(d, 'wax')} />
        <Select
          size="sm"
          value={f.person}
          onChange={(v) => setF({ ...f, person: v })}
          placeholder="Любой человек"
          options={[{ value: 'self', label: 'сожгла сама' }, ...Object.values(d.people).map((p) => ({ value: p.id, label: p.name }))]}
        />
        <Select
          size="sm"
          value={f.scheme}
          onChange={(v) => setF({ ...f, scheme: v })}
          placeholder="Любой фитиль"
          options={[{ value: 'none', label: 'Фитиль не указан' }, ...Object.entries(wickSchemeLabel).map(([value, label]) => ({ value, label }))]}
        />
        <Select
          size="sm"
          value={f.moldTemp}
          onChange={(v) => setF({ ...f, moldTemp: v })}
          placeholder="Прогрев формы: любой"
          options={[
            { value: 'none', label: 'не грела' },
            { value: 'heated', label: 'грела' },
          ]}
        />
        <Select
          size="sm"
          value={f.minRating}
          onChange={(v) => setF({ ...f, minRating: v })}
          placeholder="Любая оценка"
          options={[9, 8, 7, 5].map((n) => ({ value: String(n), label: `оценка ≥ ${n}` }))}
        />
        <Select
          size="sm"
          value={sort}
          onChange={(v) => setSort((v || 'id') as Sort)}
          options={[
            { value: 'id', label: 'Сначала новые' },
            { value: 'rating', label: 'По оценке' },
            { value: 'soot', label: 'По доле «коптила»' },
          ]}
        />
      </SimpleGrid>

      {list.length > 0 && (
        <Box mb="2">
          <Check checked={selected.length === list.length} onChange={(v) => setSel(v ? list.map((c) => c.id) : [])}>
            <Text fontSize="sm">Выбрать все ({list.length})</Text>
          </Check>
        </Box>
      )}
      <WorkshopCardList label="Свечи" resetKey={JSON.stringify([stageFilter, f, sort])}>
        {!list.length && <Empty>Свечей с такими условиями нет.</Empty>}

        <SimpleGrid columns={{ base: 2, sm: 3, lg: 4, xl: 5 }} gap={{ base: '3', md: '4' }} gridAutoRows="1fr">
          {list.map((c) => {
            const on = sel.includes(c.id)
            const pour = c.pourId ? d.pours[c.pourId] : undefined
            const rating = candleRating(d, c.id)
            const soot = sootShare(d, c.id)
            const person = c.personId ? d.people[c.personId]?.name : c.burnedBySelf ? 'сожгла сама' : undefined
            return (
              <ArcanaCard
                key={c.id}
                tone="olive"
                figure={figureOf(moldOfCandle(d, c))}
                title={c.name || moldOfCandle(d, c)?.name}
                sub={c.id}
                selected={on}
                dim={c.stage === 'defect'}
                corner={rating != null ? `${rating}/10` : undefined}
                select={<Check checked={on} onChange={(v) => setSel(v ? [...sel, c.id] : sel.filter((x) => x !== c.id))} />}
                footer={<>
                  {c.stage === 'defect' && <Button size="xs" variant="outline" colorPalette="red" onClick={() => void removeCandles([c.id])}>Удалить</Button>}
                  <CandleActions items={[c]} card />
                </>}
                onClick={() => nav(`/candles/${c.id}`, { state: { back: `/candles${sp.size ? `?${sp}` : ''}` } })}
              >
                <Text color={c.stage === 'defect' ? 'red.300' : 'fg'} fontWeight="medium">
                  {candleStageLabel[c.stage]}
                </Text>
                {c.wick && <Text>{wickSchemeLabel[c.wick.scheme]}, {fmt(c.wick.lengthCm)} см</Text>}
                {pour?.fragrance.materialId && <Text lineClamp={2}>{d.materials[pour.fragrance.materialId]?.name}</Text>}
                {person && <Text>{person}</Text>}
                {c.stage === 'defect' && c.defect && <Text>{defectReasonLabel[c.defect.reason]}</Text>}
                {c.stage === 'inUse' && c.firstBurnAt && <Text>Начало горения: {fmtDate(c.firstBurnAt)}</Text>}
                {c.stage === 'burned' && c.burnedAt && <Text>Завершение: {fmtDate(c.burnedAt)}</Text>}
                <CandleMaturation candle={c} settings={d.settings} now={now} />
                {soot != null && soot > 0 && <Text color="orange.200">коптила {Math.round(soot * 100)}%</Text>}
              </ArcanaCard>
            )
          })}
        </SimpleGrid>
        {selected.length > 0 && <Box className="workshop-card-list__spacer" h="140px" />}
      </WorkshopCardList>


      <WorkshopCreateMenu label="Добавить свечу" avoid={selected.length ? bulkActions : undefined} actions={[
        { id: 'ready', icon: 'ready', label: 'Добавить готовую', to: '/candles/new' },
        { id: 'create', icon: 'batch', label: 'Создать свечи', onSelect: () => setDialog('create') },
      ]} />
      {selected.length > 0 && (
        <Box ref={bulkActions} className="workshop-card-actions" position="fixed" bottom={{ base: '72px', md: '6' }} left={{ base: '4', md: 'calc(240px + 2rem)' }} right="4" zIndex="docked">
          <Flex gap="2" p="2" bg="bg.panel" borderWidth="1px" borderColor="emerald.700" borderRadius="l3" maxW="720px" mx="auto" wrap="wrap" justify="center">
            <CandleActions items={selected.map(id => d.candles[id])} onFinish={close}
              onGift={() => window.open(appHref('workshop', `/print?ids=${selected.join(',')}`), '_blank')} />
            <Button size="sm" variant="outline" onClick={() => nav(`/print?ids=${selected.join(',')}`)}>
              <LuPrinter /> QR-лист
            </Button>
            {allIn('defect') ? (
              <Button size="sm" variant="outline" colorPalette="red" onClick={() => void removeCandles(selected)}>
                <LuTrash2 /> Удалить · {selected.length}
              </Button>
            ) : !stages.includes('defect') && (
              <Button size="sm" variant="outline" colorPalette="red" onClick={() => setDialog('defect')}>
                <LuTriangleAlert /> Брак
              </Button>
            )}
          </Flex>
        </Box>
      )}

      {dialog === 'defect' && <DefectDialog kind="candle" ids={selected} onClose={close} />}
      {dialog === 'create' && (
        <Modal open onClose={() => setDialog(null)} title="Создать свечи" size="sm">
          <Stack className="inkwell" gap="3">
            <InkwellButton tone="primary" asChild>
              <RouterLink to="/pours/new"><LuDroplets aria-hidden="true" />Залить свечи</RouterLink>
            </InkwellButton>
            <InkwellButton tone="secondary" onClick={() => setDialog('molded')}>
              <LuFlame aria-hidden="true" />Формовая
            </InkwellButton>
          </Stack>
        </Modal>
      )}
      {dialog === 'molded' && <MoldedCandleDialog onClose={() => setDialog(null)} />}
    </>
  )
}
