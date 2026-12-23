import { Button, Flex, Stack, Text, type ButtonProps } from '@chakra-ui/react'
import { useEffect, useState, type ReactNode } from 'react'
import { LeafMark, notify } from '@shared/components/ui'
import { fmtDate } from '@workshop-core/lib/calc'
import { holderStageLabel } from '@workshop-core/lib/labels'
import {
  actions, canMakeCandle, coatingOf, dryingProgress, holderOptions, varnishTarget,
} from '@workshop-core/store/dataSlice'
import type { Holder } from '@workshop-core/types'
import { useAppDispatch, useData } from '../store'
import { arcanaButton } from './ArcanaCard'
import { HolderStepDialog, holderStepNeedsInput, type HolderDialog } from './HolderStepDialog'
import { DefectDialog } from './StepDialogs'
import { InkwellButton } from './inkwell/Controls'

// The settlement check leaves Redux unchanged until a deadline. Refresh the
// displayed percentages on one clock per screen, independent of stock edits.
export function useDryingClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => { if (!document.hidden) setNow(new Date()) }
    const timer = window.setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return now
}

export function DryingProgress({ item, now }: { item: Holder; now: Date }) {
  const d = useData()
  const drying = dryingProgress(item, d.settings, now)
  if (!drying) return null
  return (
    <Stack gap="1">
      <progress value={drying.progress} max={1} aria-label={holderStageLabel[item.stage]} style={{ width: '100%' }} />
      <Text fontSize="xs">{Math.round(drying.progress * 100)}% · до {fmtDate(drying.end)}</Text>
    </Stack>
  )
}

function HolderLayerCounter({ items, inkwell }: { items: Holder[]; inkwell: boolean }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const coating = coatingOf(items[0].stage)
  if (!coating) return null
  const target = varnishTarget(d, coating)
  const counts = items.map((h) => h.layersDone ?? h[coating]?.layers ?? 0)
  const most = Math.max(...counts)
  const uniform = counts.every((n) => n === most)
  function mark(done: number) {
    const date = new Date().toISOString()
    for (const h of items) dispatch(actions.setVarnishLayers({ id: h.id, done, date }))
  }
  return (
    <Stack align="center" gap="1" w="100%" className={inkwell ? "inkwell-holder-layers" : undefined}>
      {!inkwell && <Text fontSize="xs">Слоёв · {most}/{target}</Text>}
      <Flex wrap="wrap" justify="center">
        {Array.from({ length: Math.max(most, target) }, (_, i) => (
          <button type="button" key={i} aria-label={`Слой ${i + 1}`} aria-pressed={i < most}
            onClick={() => mark(uniform && i + 1 === most ? i : i + 1)}>
            {inkwell ? <span className="inkwell-layer-diamond" aria-hidden="true" /> : <LeafMark on={i < most} size={items.length > 1 ? 26 : 22} />}
          </button>
        ))}
      </Flex>
    </Stack>
  )
}

interface HolderControlSlots {
  headerActions: ReactNode
  stageActions: ReactNode
  layers: ReactNode
}

interface Props {
  items: Holder[]
  card?: boolean
  onFinish?: () => void
  appearance?: 'legacy' | 'inkwell'
  renderDetail?: (slots: HolderControlSlots) => ReactNode
}

function HolderAction({ inkwell, tone, ...props }: ButtonProps & {
  inkwell: boolean
  tone: 'primary' | 'secondary' | 'danger'
}) {
  if (!inkwell) return <Button {...props} />
  const { children, onClick, disabled } = props
  return <InkwellButton tone={tone} className="inkwell-button--compact" onClick={onClick} disabled={disabled}>{children}</InkwellButton>
}

/** One set of transitions for a card, detail header and multi-selection. */
export function HolderControls({ items, card = false, onFinish, appearance = 'legacy', renderDetail }: Props) {
  const d = useData()
  const dispatch = useAppDispatch()
  const [dialog, setDialog] = useState<HolderDialog | 'defect'>()
  if (!items.length) return null
  const { stage } = items[0]
  if (items.some((h) => h.stage !== stage)) return <Text fontSize="sm">Выберите изделия на одном этапе.</Text>

  const ids = items.map((h) => h.id)
  const next = holderOptions(d, items)
  const skipOptions = holderOptions(d, items, true)
  const inkwell = appearance === 'inkwell'
  const working = stage !== 'ready' && stage !== 'used' && stage !== 'defect'
  const coating = coatingOf(stage)
  const showSkip = (inkwell && working) || !!coating || skipOptions.length > 0
  const button = { ...(card ? arcanaButton : { size: 'sm' as const }), inkwell }
  const defectAction = !card && stage !== 'used' && stage !== 'defect' && (
    <HolderAction inkwell={inkwell} tone="danger" size="sm" variant="outline" colorPalette="red" onClick={() => setDialog('defect')}>Брак</HolderAction>
  )
  const close = () => setDialog(undefined)
  const done = () => {
    close()
    onFinish?.()
  }
  function move(skip: boolean) {
    const options = skip ? skipOptions : next
    const step = options[0]
    if (!step) return
    if (options.length > 1 || holderStepNeedsInput(step)) return setDialog(skip ? 'skip' : 'next')
    dispatch(actions.advanceHolders({ ids, params: { step }, date: new Date().toISOString(), skip }))
    notify(`${holderStageLabel[step]} · ${ids.length} шт.`)
    done()
  }
  function restore() {
    const date = new Date().toISOString()
    for (const id of ids) dispatch(actions.undoDefect({ kind: 'holder', id, date }))
    notify('Брак отменён')
    done()
  }

  const layers = coating && !(inkwell && card) && <HolderLayerCounter items={items} inkwell={inkwell} />
  const stageActions = stage === 'ready' && next.includes('used') ? (
    <>
      <HolderAction {...button} tone="secondary" onClick={() => setDialog('gift')}>Подарить</HolderAction>
      {items.every((h) => canMakeCandle(d, h)) && (
        <HolderAction {...button} tone="primary" whiteSpace="normal" h="auto" minH="8" py="1" onClick={() => setDialog('candle')}>Сделать свечу</HolderAction>
      )}
    </>
  ) : showSkip || next.length ? (
    <>
      {showSkip && <HolderAction {...button} tone="secondary" variant="outline" disabled={!skipOptions.length} onClick={() => move(true)}>Пропустить</HolderAction>}
      {!!next.length && <HolderAction {...button} tone="primary" onClick={() => move(false)}>Дальше</HolderAction>}
    </>
  ) : null
  const undo = stage === 'defect' && <HolderAction {...button} tone="secondary" onClick={restore}>Отменить брак</HolderAction>

  return (
    <>
      {renderDetail
        ? renderDetail({ headerActions: defectAction || undo, stageActions, layers })
        : <>{layers}{inkwell && defectAction}{stageActions}{undo}{!inkwell && defectAction}</>}
      {dialog === 'defect' ? (
        <DefectDialog kind="holder" ids={ids} onClose={done} />
      ) : dialog && (
        <HolderStepDialog items={items} mode={dialog} options={dialog === 'skip' ? skipOptions : next}
          onClose={close} onDone={done} />
      )}
    </>
  )
}
