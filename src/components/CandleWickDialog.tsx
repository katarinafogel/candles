import { Button, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { Chips, DateInput, Field, Modal, notify, NumInput, Select } from '@shared/components/ui'
import { nowLocal, toIso } from '@shared/lib/dates'
import { wickSchemeLabel } from '@workshop-core/lib/labels'
import { materialOptions, moldOfCandle } from '@workshop-core/lib/selectors'
import { actions } from '@workshop-core/store/dataSlice'
import type { WickScheme } from '@workshop-core/types'
import { useAppDispatch, useData } from '../store'

export function CandleWickDialog({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const defaults = ids.map((id) => d.candles[id] && moldOfCandle(d, d.candles[id])?.defaultWick)
  const first = defaults[0]
  const mixed = defaults.some((w) => w?.scheme !== first?.scheme || w?.lengthCm !== first?.lengthCm)
  const options = materialOptions(d, 'wick')
  const [scheme, setScheme] = useState<WickScheme>(first?.scheme ?? 'double05')
  const [length, setLength] = useState(mixed ? undefined : first?.lengthCm)
  const [materialId, setMaterialId] = useState(options.length === 1 ? options[0].value : '')
  const [date, setDate] = useState(nowLocal())
  const valid = ids.length && ids.every((id) => d.candles[id]?.stage === 'pending') && options.some((m) => m.value === materialId)
  return (
    <Modal
      open
      onClose={onClose}
      title="Приклеить фитиль"
      footer={
        <Button
          disabled={!valid || !length || length <= 0 || !date}
          onClick={() => {
            dispatch(actions.advanceCandles({ ids, date: toIso(date), params: { step: 'wicked', wick: { scheme, lengthCm: length! }, materialId } }))
            notify('Фитиль приклеен')
            onClose()
          }}
        >
          Приклеить фитиль
        </Button>
      }
    >
      <Stack gap="4">
        {mixed && <Text>Настройки форм различаются. Выбранная схема и длина применятся ко всем свечам.</Text>}
        <Field label="Схема фитиля">
          <Chips value={scheme} onChange={(v) => v && setScheme(v as WickScheme)} options={Object.entries(wickSchemeLabel).map(([value, label]) => ({ value, label }))} />
        </Field>
        <Field label="Длина фитиля">
          <NumInput value={length} onChange={setLength} suffix="см" />
        </Field>
        <Field label="Фитиль со склада">
          <Select value={materialId} onChange={setMaterialId} placeholder="Выберите фитиль" options={options} />
        </Field>
        {!options.length && <Text>Добавьте фитиль на склад.</Text>}
        <Field label="Дата и время">
          <DateInput kind="datetime-local" value={date} onChange={setDate} />
        </Field>
      </Stack>
    </Modal>
  )
}
