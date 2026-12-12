import { useState } from 'react'
import { Check } from '@shared/components/ui'
import { Box, Flex, Stack, Text } from '@chakra-ui/react'
import { fmt, fmtDateTime } from '@workshop-core/lib/calc'
import { unitLabel, defectReasonLabel } from '@workshop-core/lib/labels'
import { useData } from '../store'
import type { DefectReason, StageEntry } from '@workshop-core/types'

/** Timeline "этап — дата — комментарий" with what each step took from stock. */
export function History({ entries, labels }: { entries: StageEntry[]; labels: Record<string, string> }) {
  const d = useData()
  const [showSkipped, setShowSkipped] = useState(false)
  const visible = entries.filter((e) => showSkipped || !e.skipped)
  return (
    <Stack gap="0">
      {entries.some((e) => e.skipped) && (
        <Box mb="3">
          <Check checked={showSkipped} onChange={setShowSkipped}>Показывать пропущенные этапы</Check>
        </Box>
      )}
      {visible.map((e, i) => (
        <Flex key={i} gap="3">
          <Stack align="center" gap="0">
            <Box w="2.5" h="2.5" mt="1.5" borderRadius="full" bg={e.stage === 'defect' ? 'red.400' : 'emerald.400'} />
            {i < visible.length - 1 && <Box w="1px" flex="1" bg="border.emphasized" />}
          </Stack>
          <Box pb="4" flex="1">
            <Text fontWeight="medium" fontSize="sm">
              {labels[e.stage] ?? e.stage}
              {e.skipped && ' · пропущено'}
              {e.auto && ' · автоматически'}
              {e.params?.undoDefect === true && ' · брак отменён'}
              {e.stage === 'defect' && typeof e.params?.reason === 'string' &&
                ` · ${defectReasonLabel[e.params.reason as DefectReason] ?? e.params.reason}`}
            </Text>
            <Text fontSize="xs" color="fg.muted">
              {fmtDateTime(e.date)}
            </Text>
            {e.comment && <Text fontSize="sm">{e.comment}</Text>}
            {e.consumption.length > 0 && (
              <Text fontSize="xs" color="fg.subtle">
                {e.skipped ? 'Списано и возвращено' : 'Списано'} ·{' '}
                {e.consumption
                  .map((c) => {
                    if (c.decorId) return `${c.decorId} × ${fmt(c.qty)}`
                    const m = c.materialId ? d.materials[c.materialId] : undefined
                    return m ? `${m.name} ${fmt(c.qty)} ${unitLabel[m.unit]}` : c.materialId ? `${c.materialId} × ${fmt(c.qty)}` : ''
                  })
                  .filter(Boolean)
                  .join(', ')}
              </Text>
            )}
          </Box>
        </Flex>
      ))}
    </Stack>
  )
}
