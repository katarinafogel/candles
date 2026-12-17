import type { HolderStage } from '@workshop-core/types'

const plurals = new Intl.PluralRules('ru')

export function holderCount(count: number) {
  const form = plurals.select(count)
  return `${count} ${form === 'one' ? 'изделие' : form === 'few' ? 'изделия' : 'изделий'}`
}

const dateIndex = (value: string | Date) => {
  const date = typeof value === 'string' ? new Date(value.length === 10 ? value + 'T00:00:00' : value) : value
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
}

/** Day labels follow the local calendar, even when clocks change mid-drying. */
export function holderDays(start: string, end: string, now: Date) {
  const from = dateIndex(start)
  const until = dateIndex(end)
  const total = Math.max(1, until - from)
  const elapsed = now.getTime() >= Date.parse(end)
    ? total
    : Math.min(total - 1, Math.max(0, dateIndex(now) - from))
  return { elapsed, total, remaining: total - elapsed }
}

export function holderLayerLabel(done: number, target: number) {
  const form = plurals.select(target)
  return `${done}/${target} ${form === 'one' ? 'слой' : form === 'few' ? 'слоя' : 'слоёв'}`
}

export function holderDryingTime(stage: HolderStage, start: string, end: string, now: Date) {
  if (stage === 'drying') {
    const { elapsed, total, remaining } = holderDays(start, end, now)
    return {
      caption: `${elapsed}/${total} ${plurals.select(total) === 'one' ? 'день' : plurals.select(total) === 'few' ? 'дня' : 'дней'}`,
      detail: `До готовности: ${remaining} дн.`,
    }
  }

  const from = Date.parse(start)
  const deadline = Date.parse(end)
  const total = Math.max(1, Math.ceil((deadline - from) / 3_600_000))
  const remaining = Math.min(total, Math.max(0, Math.ceil((deadline - now.getTime()) / 3_600_000)))
  return { caption: `${total - remaining}/${total} ч`, detail: `До готовности: ${remaining} ч` }
}

/** Named swatches specified by the design; unconfigured shades get an outline, not a guessed colour. */
const swatches = new Map([
  ['индиго', '#5865a8'],
  ['молочный', '#f2e8d5'],
  ['шалфей', '#9fb5af'],
  ['песочный', '#c6a777'],
  ['красный', '#c56666'],
  ['жёлтый', '#d9b563'],
  ['желтый', '#d9b563'],
])

export function holderSwatch(color?: string) {
  if (!color) return undefined
  const value = color.trim().toLowerCase()
  return /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/.test(value) ? value : swatches.get(value)
}
