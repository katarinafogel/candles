import { Box, Button, CloseButton, Flex, Input, InputGroup, SimpleGrid, Text } from '@chakra-ui/react'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import { LuArrowDown, LuArrowUp, LuFlaskConical, LuSearch } from 'react-icons/lu'
import { ArcanaCard } from '../components/ArcanaCard'
import { WorkshopCardList } from '../components/inkwell/WorkshopCardList'
import { Empty, PageHeader } from '@shared/components/ui'
import { fmtDate } from '@workshop-core/lib/calc'
import { byId, mixMatches, sortMixes } from '@workshop-core/lib/selectors'
import { useData } from '../store'
import type { PlasterMix } from '@workshop-core/types'

/** «Горшок ×2 · Птица ×1» — moldIds stores one entry per cast, so counts are folded back. */
const formsLine = (m: PlasterMix, name: (id: string) => string) => {
  const counts = new Map<string, number>()
  for (const mid of m.moldIds) counts.set(mid, (counts.get(mid) ?? 0) + 1)
  return [...counts].map(([mid, n]) => `${name(mid)}${n > 1 ? ` ×${n}` : ''}`).join(' · ')
}

export default function Mixes() {
  const d = useData()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') ?? ''
  const dir = sp.get('sort') === 'old' ? 'old' : 'new'
  const setParam = (k: string, v: string) => {
    const n = new URLSearchParams(sp)
    if (v) n.set(k, v)
    else n.delete(k)
    setSp(n, { replace: true })
  }
  const shown = sortMixes(byId(d.mixes).filter((m) => mixMatches(d, m, q)), dir)

  return (
    <>
      <PageHeader title="Замесы">
        <Button asChild size="sm">
          <RouterLink to="/mixes/new">
            <LuFlaskConical /> Создать подсвечники
          </RouterLink>
        </Button>
      </PageHeader>

      <Flex gap="2" mb="4" align="center">
        <InputGroup flex="1" maxW="sm" startElement={<LuSearch />} endElement={q && <CloseButton size="xs" onClick={() => setParam('q', '')} aria-label="Очистить" />}>
          <Input value={q} onChange={(e) => setParam('q', e.target.value)} placeholder="Номер замеса, изделия или дата" />
        </InputGroup>
        <Button size="xs" variant="outline" borderRadius="full" flexShrink={0} onClick={() => setParam('sort', dir === 'new' ? 'old' : '')}>
          {dir === 'new' ? <LuArrowDown /> : <LuArrowUp />} Сначала {dir === 'new' ? 'новые' : 'старые'}
        </Button>
      </Flex>

      <WorkshopCardList label="Замесы" resetKey={sp.toString()}>
        {!byId(d.mixes).length && <Empty>Замесов пока нет.</Empty>}
        {!!byId(d.mixes).length && !shown.length && <Empty>Ничего не найдено.</Empty>}

        <SimpleGrid columns={{ base: 2, sm: 3, lg: 4, xl: 5 }} gap={{ base: '3', md: '4' }} gridAutoRows="1fr">
          {shown.map((m) => {
            const items = m.holderIds.filter((hid) => d.holders[hid])
            return (
              <ArcanaCard
                key={m.id}
                tone="pearl"
                title={m.id}
                sub={fmtDate(m.date)}
                onClick={() => nav(`/mixes/${m.id}`, { state: { back: `/mixes${sp.size ? `?${sp}` : ''}` } })}
              >
                <Text>{formsLine(m, (mid) => d.molds[mid]?.name ?? 'форма?') || 'формы не указаны'}</Text>
                <Text>изделий: {items.length}</Text>
                {m.dye.color && <Text>краситель: {m.dye.color}</Text>}
              </ArcanaCard>
            )
          })}
        </SimpleGrid>
        <Box h="4" />
      </WorkshopCardList>
    </>
  )
}
