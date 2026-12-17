import { Button, Flex, HStack, IconButton, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { LuPlus, LuTrash2 } from 'react-icons/lu'
import { nowLocal, toIso } from '@shared/lib/dates'
import { candleDefectReasons, decorKindLabel, defectReasonLabel, holderDefectReasons } from '@workshop-core/lib/labels'
import { materialOptions } from '@workshop-core/lib/selectors'
import { actions } from '@workshop-core/store/dataSlice'
import { useAppDispatch, useData } from '../store'
import type { DecorUse, DefectReason } from '@workshop-core/types'
import { Check, Chips, DateInput, Field, Modal, notify, NumInput, Select, TextArea } from '@shared/components/ui'

export function DefectDialog({
  kind,
  ids,
  onClose,
}: {
  kind: 'holder' | 'candle'
  ids: string[]
  onClose: () => void
}) {
  const dispatch = useAppDispatch()
  const [reason, setReason] = useState<DefectReason>()
  const [comment, setComment] = useState('')
  const [date, setDate] = useState(nowLocal())
  return (
    <Modal
      open
      onClose={onClose}
      title={`Брак · ${ids.length} шт.`}
      footer={
        <Flex w="100%" justify="space-between">
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            colorPalette="red"
            disabled={!reason || !date}
            onClick={() => {
              dispatch(actions.markDefect({ kind, ids, reason: reason!, comment, date: toIso(date) }))
              notify('Отмечено как брак. Материалы не возвращаются.', 'info')
              onClose()
            }}
          >
            В брак
          </Button>
        </Flex>
      }
    >
      <Stack gap="4">
        <Text fontSize="sm" color="fg.muted">
          {ids.join(', ')}
        </Text>
        <Field label="Причина">
          <Chips
            value={reason}
            onChange={(v) => setReason(v as DefectReason)}
            options={(kind === 'holder' ? holderDefectReasons : candleDefectReasons).map((value) => ({ value, label: defectReasonLabel[value] }))}
          />
        </Field>
        <Field label="Дата">
          <DateInput kind="datetime-local" value={date} onChange={setDate} />
        </Field>
        <Field label="Комментарий">
          <TextArea value={comment} onChange={setComment} rows={2} />
        </Field>
      </Stack>
    </Modal>
  )
}

/** Decorating candles: decor batches or plain decor materials, amounts per candle. */
export function DecorateDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const [items, setItems] = useState<(DecorUse & { key: string })[]>([])
  const [date, setDate] = useState(nowLocal())
  const options = [
    ...Object.values(d.decor)
      .filter((b) => b.qty - b.used > 0)
      .map((b) => ({ value: `d:${b.id}`, label: `${b.id} · ${b.name} (${decorKindLabel[b.kind]}, ост. ${b.qty - b.used})` })),
    ...materialOptions(d, 'decor').map((o) => ({ ...o, value: `m:${o.value}` })),
  ]
  return (
    <Modal
      open
      onClose={onClose}
      title={ids.length === 1 ? 'Украшение' : `Украшение · ${ids.length} шт.`}
      footer={
        <Flex w="100%" justify="space-between">
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            disabled={!date || !items.some(i => i.key && i.qty > 0) || items.some(i => !i.key || !Number.isFinite(i.qty) || i.qty <= 0)}
            onClick={() => {
              const decor: DecorUse[] = items
                .filter((i) => i.key)
                .map((i) => ({
                  decorId: i.key.startsWith('d:') ? i.key.slice(2) : undefined,
                  materialId: i.key.startsWith('m:') ? i.key.slice(2) : undefined,
                  qty: i.qty,
                  dyed: i.dyed,
                }))
              dispatch(actions.advanceCandles({ ids, date: toIso(date), params: { step: 'curing', decor } }))
              notify('Свечи украшены')
              onClose()
            }}
          >
            Сохранить
          </Button>
        </Flex>
      }
    >
      <Stack gap="4">
        <Field label="Дата">
          <DateInput kind="datetime-local" value={date} onChange={setDate} />
        </Field>
        <Field label="Декор на одну свечу">
          <Stack gap="2" w="100%">
            {items.map((it, i) => (
              <Stack key={i} gap="1" p="2" borderWidth="1px" borderColor="border" borderRadius="l2">
                <HStack>
                  <Select
                    value={it.key}
                    onChange={(v) => setItems(items.map((x, j) => (j === i ? { ...x, key: v } : x)))}
                    placeholder="выберите"
                    options={options}
                  />
                  <NumInput
                    width="110px"
                    value={it.qty}
                    onChange={(v) => setItems(items.map((x, j) => (j === i ? { ...x, qty: v ?? 0 } : x)))}
                    suffix="шт"
                  />
                  <IconButton variant="ghost" aria-label="убрать" onClick={() => setItems(items.filter((_, j) => j !== i))}>
                    <LuTrash2 />
                  </IconButton>
                </HStack>
                <Check checked={it.dyed} onChange={(v) => setItems(items.map((x, j) => (j === i ? { ...x, dyed: v } : x)))}>
                  окрашен
                </Check>
              </Stack>
            ))}
            <Button size="sm" variant="outline" onClick={() => setItems([...items, { key: '', qty: 1, dyed: false }])}>
              <LuPlus /> Декор
            </Button>
          </Stack>
        </Field>
      </Stack>
    </Modal>
  )
}
