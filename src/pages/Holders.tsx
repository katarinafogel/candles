import { Box, Button, Flex, Input, SimpleGrid, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { LuFlaskConical, LuPlus, LuTrash2 } from 'react-icons/lu'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import { ArcanaCard } from '../components/ArcanaCard'
import { WorkshopCardList } from '../components/inkwell/WorkshopCardList'
import { DryingProgress, HolderControls, useDryingClock } from '../components/HolderControls'
import { holderFilters } from '../components/holderFilters'
import { Check, confirmAction, Empty, notify, PageHeader } from '@shared/components/ui'
import { fmtDate } from '@workshop-core/lib/calc'
import { holderStageLabel, moldPurposeLabel, holderStageOrder, isPlaster } from '@workshop-core/lib/labels'
import { byId, sortMixes, sortMolds } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions } from '@workshop-core/store/dataSlice'
import { useFollowStage } from '@workshop-core/lib/followStage'
import { figureOf } from '../components/MoldIcons'

interface FilterProps {
  title: string
  options: { id: string; label: string }[]
  values: string[]
  onToggle: (value: string) => void
}

function Filter({ title, options, values, onToggle }: FilterProps) {
  return (
    <Box minW="0" borderWidth="1px" borderRadius="l2" px="3" py="1.5" fontSize="sm">
      <details>
        <summary style={{ cursor: 'pointer' }}>{title}{!!values.length && ` · ${values.length}`}</summary>
        <Stack maxH="56" overflowY="auto" pt="2">
          {options.map(({ id, label }) => (
            <Check key={id} checked={values.includes(id)} onChange={() => onToggle(id)}>{label}</Check>
          ))}
        </Stack>
      </details>
    </Box>
  )
}

export default function Holders() {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const now = useDryingClock()
  const [sp, setSp] = useSearchParams()
  const [sel, setSel] = useState<string[]>([])
  const { matches, list, stages, molds, mixes, query, follow, canSelectAll } = holderFilters(byId(d.holders), sp)
  const selected = list.filter((h) => sel.includes(h.id))
  const clear = () => setSel([])
  function setFilter(key: string, values: string[]) {
    const updated = new URLSearchParams(sp)
    updated.delete(key)
    for (const value of values) if (value) updated.append(key, value)
    setSp(updated, { replace: true })
    clear()
  }
  const toggle = (key: string, values: string[], value: string) =>
    setFilter(key, values.includes(value) ? values.filter((v) => v !== value) : [...values, value])
  useFollowStage(sp.toString(), follow, matches, (s) => setFilter('stage', [s]))

  async function removeSelected() {
    if (!(await confirmAction(`Удалить изделия (${selected.length})? Материалы на склад не вернутся.`))) return
    const date = new Date().toISOString()
    for (const h of selected) dispatch(actions.deleteItem({ kind: 'holder', id: h.id, date }))
    clear()
    notify('Удалено')
  }

  return (
    <>
      <PageHeader title="Подсвечники">
        <Button asChild size="sm" variant="outline">
          <RouterLink to="/holders/new"><LuPlus /> Добавить готовые</RouterLink>
        </Button>
        <Button asChild size="sm">
          <RouterLink to="/mixes/new"><LuFlaskConical /> Новый замес</RouterLink>
        </Button>
      </PageHeader>
      <Flex gap="2" mb="3" overflowX="auto" pb="1">
        <Button size="xs" borderRadius="full" variant={!stages.length ? 'solid' : 'outline'} onClick={() => setFilter('stage', [])}>
          В работе
        </Button>
        {holderStageOrder.map((stage) => (
          <Button key={stage} size="xs" borderRadius="full" flexShrink={0} aria-pressed={stages.includes(stage)}
            variant={stages.includes(stage) ? 'solid' : 'outline'} onClick={() => toggle('stage', stages, stage)}>
            {holderStageLabel[stage]} · {matches.filter((h) => h.stage === stage).length}
          </Button>
        ))}
      </Flex>
      <SimpleGrid columns={{ base: 2, md: 4 }} gap="2" alignItems="start" mb="4">
        <Filter title="Формы" values={molds} onToggle={(v) => toggle('mold', molds, v)}
          options={sortMolds(d, Object.values(d.molds).filter((m) => isPlaster(m.purpose))).map((m) => ({ id: m.id, label: m.name }))} />
        <Filter title="Замесы" values={mixes} onToggle={(v) => toggle('mix', mixes, v)}
          options={sortMixes(byId(d.mixes), 'new').map((m) => ({ id: m.id, label: `${m.id} · ${fmtDate(m.date)}` }))} />
        <Input type="search" aria-label="Поиск по ID" placeholder="Поиск по ID" size="sm" value={query}
          onChange={(e) => setFilter('q', [e.currentTarget.value])} />
        <Button size="sm" variant="outline" onClick={() => { setSp({}, { replace: true }); clear() }}>Сбросить</Button>
      </SimpleGrid>
      {canSelectAll && (
        <Box mb="2">
          <Check checked={selected.length === list.length} onChange={(v) => setSel(v ? list.map((h) => h.id) : [])}>
            Выбрать все ({list.length})
          </Check>
        </Box>
      )}
      <WorkshopCardList label="Подсвечники" resetKey={sp.toString()}>
        {!list.length && <Empty>Здесь пока пусто.</Empty>}
        <SimpleGrid columns={{ base: 2, sm: 3, lg: 4, xl: 5 }} gap={{ base: '3', md: '4' }}>
          {list.map((h) => {
            const mold = d.molds[h.moldId]
            const on = sel.includes(h.id)
            const mix = h.mixId ? d.mixes[h.mixId] : undefined
            const date = mix?.date ?? h.history[0]?.date
            const color = (mix ?? h.mix)?.dye.color
            const finishes = [
              h.primer && `Грунт ×${h.primer.layers}`,
              h.varnishIn && `Лак внутри ×${h.varnishIn.layers}`,
              h.painting?.done && (h.painting.description || 'Покраска'),
              h.varnishOut && `Лак снаружи ×${h.varnishOut.layers}`,
              h.hardware && `Фурнитура ×${h.hardware.count}`,
              h.dampers && `Демпферы ×${h.dampers.count}`,
            ].filter(Boolean)
            return (
              <ArcanaCard key={h.id} tone="pearl" figure={figureOf(mold)} title={mold?.name ?? '—'} sub={h.id}
                selected={on} dim={h.stage === 'defect'} corner={moldPurposeLabel[h.purpose]}
                select={<Check checked={on} onChange={(v) => setSel(v ? [...sel, h.id] : sel.filter((x) => x !== h.id))} />}
                onClick={() => nav(`/holders/${h.id}`, { state: { back: `/holders${sp.size ? `?${sp}` : ''}` } })}
                footer={h.stage !== 'used' && <HolderControls items={[h]} card />}>
                <Text color={h.stage === 'defect' ? 'red.600' : 'fg'} fontWeight="medium">{holderStageLabel[h.stage]}</Text>
                <DryingProgress item={h} now={now} />
                <Text>{h.mixId ? `Замес ${h.mixId}` : 'Добавлен вручную'}{date && ` · ${fmtDate(date)}`}</Text>
                {color && <Text>{color}</Text>}
                {!!finishes.length && <Text overflowWrap="anywhere">{finishes.join(' · ')}</Text>}
                {h.comment && <Text lineClamp={3} overflowWrap="anywhere">{h.comment}</Text>}
                {h.candleId && <Text>Свеча {h.candleId}</Text>}
                {h.useKind === 'gift' && <Text>Подарок · {d.people[h.personId ?? '']?.name || h.personId}</Text>}
              </ArcanaCard>
            )
          })}
        </SimpleGrid>
        {!!selected.length && <Box className="workshop-card-list__spacer" h="260px" />}
      </WorkshopCardList>
      {!!selected.length && (
        <Box className="workshop-card-actions" position="fixed" bottom={{ base: '72px', md: '6' }} left={{ base: '4', md: 'calc(240px + 2rem)' }} right="4" zIndex="docked">
          <Flex gap="2" p="3" bg="bg.panel" borderWidth="1px" borderColor="emerald.700" borderRadius="l3" maxW="560px" mx="auto"
            justify="center" align="center" wrap="wrap" maxH="50vh" overflowY="auto">
            <Button size="sm" variant="ghost" onClick={clear}>Снять выбор · {selected.length}</Button>
            <HolderControls items={selected} onFinish={clear} />
            {selected.every((h) => h.stage === 'defect' && !h.candleId) && (
              <Button size="sm" variant="outline" colorPalette="red" onClick={removeSelected}><LuTrash2 /> Удалить</Button>
            )}
          </Flex>
        </Box>
      )}
    </>
  )
}
