// The items of a workshop deed, in its card: which are done, which wait, which went to defects.
import { Box, Button, HStack, Stack, Text } from '@chakra-ui/react'
import { AppLink } from '../../lib/apps'
import { itemState } from '../../grimoire/workshop'
import type { Task } from '@grimoire-core/grimoire/types'
import { useAppSelector, useIsMaster } from '../../store'

const stateLabel = { open: 'в работе', done: 'сделано', defect: 'брак', gone: 'удалено', cancelled: 'отменено' } as const

export function WorkshopItems({ quest, onLeave }: { quest: Task; onLeave: () => void }) {
  const master = useIsMaster()
  const data = useAppSelector((s) => s.data)
  const tasks = useAppSelector((s) => s.grimoire.tasks)
  const steps = quest.workshop ? [quest] : Object.values(tasks)
    .filter((t) => t.parentId === quest.id && t.workshop)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const rows = steps.map((t) => ({
    t,
    link: t.workshop!,
    st: master ? itemState(data, t.workshop!) : t.status === 'done' ? 'done' : t.status === 'cancelled' ? 'cancelled' : 'open',
  } as const))
  return (
    <Box>
      <Text fontSize="sm" color="fg.muted" mb="2">
        {master ? 'Отметки обновляются в мастерской автоматически.' : 'Связано с мастерской.'}
      </Text>
      <Stack gap="1">
        {rows.map(({ t, link, st }) => (
          <HStack key={t.id} gap="2" fontSize="sm" opacity={st === 'defect' || st === 'gone' ? 0.55 : 1}>
            <Text flex="1" textDecoration={st === 'done' || st === 'defect' ? 'line-through' : undefined} color={st === 'done' ? 'fg.subtle' : undefined}>
              {t.title}
            </Text>
            <Text fontSize="xs" color={st === 'defect' ? 'red.300' : 'fg.subtle'}>{stateLabel[st]}</Text>
            {master && st !== 'gone' && (
              <Button asChild size="2xs" variant="ghost">
                <AppLink app="workshop" to={link.kind === 'holder' ? `/holders/${link.id}` : `/candles/${link.id}`} onClick={onLeave}>
                  →
                </AppLink>
              </Button>
            )}
          </HStack>
        ))}
      </Stack>
    </Box>
  )
}
