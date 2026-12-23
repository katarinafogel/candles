import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { HolderControls, useDryingClock } from '../components/HolderControls'
import { MixRecipe } from '../components/MixRecipe'
import { InkwellField, InkwellButton } from '../components/inkwell/Controls'
import { InkwellConfirmDialog } from '../components/inkwell/InkwellConfirmDialog'
import { HolderDetailHistory } from '../components/inkwell/HolderDetailHistory'
import { HolderDetailReveal } from '../components/inkwell/HolderDetailReveal'
import { InkwellTextarea } from '../components/inkwell/InkwellTextarea'
import { InkwellProgress } from '../components/inkwell/ListCard'
import { holderDetailBack } from '../components/inkwell/holderDetail'
import { holderDryingTime, holderLayerLabel, holderSwatch } from '../components/inkwell/holderDisplay'
import backIcon from '../components/inkwell/assets/detail-back.svg'
import chevron from '../components/inkwell/assets/detail-chevron.svg'
import pen from '../components/inkwell/assets/detail-pen.svg'
import { Empty, notify } from '@shared/components/ui'
import { fmtDate, fmtDateTime } from '@workshop-core/lib/calc'
import { candleStageLabel, defectReasonLabel, holderStageLabel, moldPurposeLabel } from '@workshop-core/lib/labels'
import { useAppDispatch, useData } from '../store'
import { actions, canCancelCandle, coatingOf, dryingProgress, varnishTarget } from '@workshop-core/store/dataSlice'
import type { Holder, HolderStage } from '@workshop-core/types'
import './holder-detail.css'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>
}

function PlasterRecipe({ recipe }: { recipe: Parameters<typeof MixRecipe>[0]['mix'] }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="holder-detail__recipe">
      <button type="button" className="holder-detail__recipe-toggle" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(value => !value)}>
        Рецепт гипса <img src={chevron} alt="" />
      </button>
      <HolderDetailReveal id={id} open={open}>
        <div className="holder-detail__recipe-body"><MixRecipe mix={recipe} variant="inkwell" /></div>
      </HolderDetailReveal>
    </div>
  )
}

function Comment({ value, save }: { value?: string; save: (value: string) => void }) {
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const edit = useRef<HTMLButtonElement>(null)
  const stop = () => {
    setEditing(false)
    requestAnimationFrame(() => edit.current?.focus({ preventScroll: true }))
  }

  function start() {
    if (editing) return
    setDraft(value ?? '')
    setEditing(true)
    requestAnimationFrame(() => field.current?.focus({
      preventScroll: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    }))
  }

  return (
    <section className="holder-detail__panel holder-detail__comment-panel">
      <div className="holder-detail__panel-head">
        <h2>Комментарий</h2>
        <button type="button" ref={edit} className="holder-detail__icon" aria-label="Редактировать комментарий"
          aria-expanded={editing} aria-controls={id} disabled={editing} onClick={start}>
          <img src={pen} alt="" />
        </button>
      </div>
      <div>
        <HolderDetailReveal open={!editing}>
          <p className="holder-detail__comment">{value || 'Нет комментария'}</p>
        </HolderDetailReveal>
        <HolderDetailReveal id={id} open={editing} afterOpen={() => {
          if (document.activeElement === field.current) field.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
        }}>
          <form onSubmit={e => {
            e.preventDefault()
            if (!editing) return
            if (draft.trim() !== (value ?? '').trim()) save(draft.trim())
            stop()
          }}>
            <fieldset disabled={!editing}>
              <InkwellField label="Комментарий" labelHidden>
                <InkwellTextarea ref={field} value={draft} onChange={e => setDraft(e.currentTarget.value)} />
              </InkwellField>
              <div className="holder-detail__comment-actions">
                <InkwellButton tone="secondary" className="inkwell-button--compact" onClick={stop}>Отмена</InkwellButton>
                <InkwellButton tone="primary" className="inkwell-button--compact" type="submit">Сохранить</InkwellButton>
              </div>
            </fieldset>
          </form>
        </HolderDetailReveal>
      </div>
    </section>
  )
}

export default function HolderPage() {
  const { id = '' } = useParams()
  const d = useData()
  const h = d.holders[id]
  return h ? <HolderDetail key={id} h={h} /> : <Empty>Изделие {id} не найдено</Empty>
}

function HolderDetail({ h }: { h: Holder }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const { state } = useLocation()
  const now = useDryingClock()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const deleteTrigger = useRef<HTMLButtonElement>(null)
  const back = holderDetailBack(state)
  const id = h.id
  const mold = d.molds[h.moldId]
  const candle = h.candleId ? d.candles[h.candleId] : undefined
  const mat = (mid?: string) => mid ? d.materials[mid]?.name : undefined
  const mix = h.mixId ? d.mixes[h.mixId] : undefined
  const recipe = mix ?? h.mix
  const color = recipe?.dye.color
  const swatch = holderSwatch(color)
  const added = h.history[0]?.date
  const canDelete = candle ? candle.holderId === id && canCancelCandle(d, candle)
    : !h.candleId && !Object.values(d.candles).some(c => c.holderId === id)
  const coating = coatingOf(h.stage)
  const currentMaterial = coating ? mat(h[coating]?.materialId) : undefined
  const count = coating ? h.layersDone ?? h[coating]?.layers ?? 0 : 0
  const target = coating ? varnishTarget(d, coating) : 0
  const stage = holderStageLabel[h.stage]
  const drying = dryingProgress(h, d.settings, now)
  const time = drying && holderDryingTime(h.stage, drying.start, drying.end, now)
  const plural = new Intl.PluralRules('ru')
  const layerCount = (n: number) => `${n} ${plural.select(n) === 'one' ? 'слой' : plural.select(n) === 'few' ? 'слоя' : 'слоёв'}`
  const finish = (name: string, key: 'primer' | 'varnishIn' | 'varnishOut') => {
    const value = h[key]
    return value && [name, mat(value.materialId), coating === key ? holderLayerLabel(count, target) : layerCount(value.layers)].filter(Boolean).join(' · ')
  }
  const materials = [
    finish('Грунтовка', 'primer'),
    finish('Лак внутри', 'varnishIn'),
    h.painting?.done && ['Покраска', h.painting.description, h.painting.paintIds.map(mat).filter(Boolean).join(', ')].filter(Boolean).join(' · '),
    finish('Лак снаружи', 'varnishOut'),
    h.hardware && ['Фурнитура', mat(h.hardware.materialId), `${h.hardware.count} шт.`].filter(Boolean).join(' · '),
    h.dampers && ['Демпферы', mat(h.dampers.materialId), `${h.dampers.count} шт.`].filter(Boolean).join(' · '),
  ].filter((label): label is string => typeof label === 'string')

  const deleteWarning = `Материалы на склад не вернутся.${candle ? ` Вместе с изделием удалится свеча ${candle.id} и её отзывы.` : ''}`

  function remove() {
    setDeleteOpen(false)
    if (!canDelete) return
    dispatch(actions.deleteItem({ kind: 'holder', id, date: new Date().toISOString() }))
    notify('Изделие удалено')
    nav(back)
  }

  return (
    <HolderControls items={[h]} appearance="inkwell" renderDetail={({ headerActions, stageActions, layers }) => (
      <article className="holder-detail">
        <header className="holder-detail__header">
          <div className="holder-detail__heading">
            <Link className="holder-detail__back holder-detail__icon" to={back} aria-label="Назад к подсвечникам"><img src={backIcon} alt="" /></Link>
            <div>
              <h1>{mold?.name ?? id}</h1>
              <p>{moldPurposeLabel[h.purpose]} · {id}</p>
            </div>
          </div>
          <div className="holder-detail__header-actions">
            {h.stage !== 'defect' && (
              <InkwellButton tone="secondary" className="inkwell-button--compact" asChild>
                <Link to={`/holders/${id}/edit`} state={{ back, fromHolderDetail: true }}>Редактировать</Link>
              </InkwellButton>
            )}
            {headerActions}
            {canDelete && <InkwellButton ref={deleteTrigger} tone="danger" className="inkwell-button--compact"
              onClick={() => setDeleteOpen(true)}>Удалить</InkwellButton>}
          </div>
        </header>
        <div className="holder-detail__columns">
          <div className="holder-detail__main" role="region" aria-label="Данные подсвечника" tabIndex={0}>
            <section className="holder-detail__panel holder-detail__stage">
              <h2>Текущий этап</h2>
              <p className="holder-detail__stage-name">{stage}{coating && ` · ${holderLayerLabel(count, target)}`}</p>
              {(currentMaterial || layers) && (
                <div className="holder-detail__coating">
                  {currentMaterial && <p className="holder-detail__meta">{currentMaterial}</p>}
                  {layers}
                </div>
              )}
              {drying && time && <InkwellProgress label={stage} value={drying.progress} caption={time.caption} detail={time.detail} />}
              {stageActions && <div className="holder-detail__stage-actions">{stageActions}</div>}
            </section>
            <section className="holder-detail__panel">
              <h2>Изделие</h2>
              <dl className="holder-detail__facts">
                <Fact label="Форма">{mold ? <Link to={`/molds/${mold.id}`}>{mold.name}</Link> : '—'}</Fact>
                {h.mixId ? (
                  <Fact label="Замес">
                    {mix ? <><Link className="holder-detail__gold" to={`/mixes/${mix.id}`} state={{ back: `/holders/${id}` }}>{mix.id}</Link><span className="holder-detail__meta holder-detail__fact-date">{fmtDate(mix.date)}</span></> : h.mixId}
                  </Fact>
                ) : added && <Fact label="Дата добавления">{fmtDateTime(added)}</Fact>}
                {color && <Fact label="Цвет">
                  <span className="holder-detail__color">
                    {swatch && <span className="holder-detail__swatch" aria-hidden="true" style={{ '--swatch': swatch } as CSSProperties} />}
                    <span>{color}</span>
                  </span>
                </Fact>}
                {h.dryStart && (!h.premade || h.history.some(e => e.stage === 'drying')) && <Fact label="Распалубка">{fmtDate(h.dryStart)}</Fact>}
                {h.dryEnd && <Fact label="Конец сушки гипса">{fmtDate(h.dryEnd)}</Fact>}
                {h.usedAt && <Fact label="Дата использования">{fmtDateTime(h.usedAt)}</Fact>}
                {h.useKind === 'gift' && <Fact label="Подарок">{d.people[h.personId ?? '']?.name ?? h.personId ?? '—'}</Fact>}
              </dl>
              {recipe && <PlasterRecipe recipe={recipe} />}
            </section>
            {!!materials.length && <section className="holder-detail__panel">
              <h2>Материалы</h2>
              <ul className="holder-detail__materials">{materials.map(label => <li key={label}>{label}</li>)}</ul>
            </section>}
            {(h.comment || h.stage !== 'cast') && <Comment value={h.comment} save={comment => {
              dispatch(actions.editHolder({ id, details: { comment: comment || undefined } }))
              notify('Комментарий сохранён')
            }} />}
            {h.defect && <section className="holder-detail__panel">
              <h2>Причина брака</h2>
              <p>{defectReasonLabel[h.defect.reason]} · {holderStageLabel[h.defect.stage as HolderStage] ?? h.defect.stage}</p>
              {h.defect.comment && <p className="holder-detail__comment">{h.defect.comment}</p>}
            </section>}
            {candle && <section className="holder-detail__panel">
              <h2>Связанная свеча</h2>
              <p><Link className="holder-detail__gold" to={`/candles/${candle.id}`} state={{ back: `/holders/${id}` }}>{candle.id}</Link> · {candle.name} · {candleStageLabel[candle.stage]}</p>
            </section>}
          </div>
          <HolderDetailHistory holder={h} />
        </div>
        <InkwellConfirmDialog open={deleteOpen && canDelete} heading={`Удалить изделие ${id}?`}
          description={deleteWarning} confirmLabel="Удалить" onCancel={() => setDeleteOpen(false)}
          onConfirm={remove} finalFocusEl={() => deleteTrigger.current} />
      </article>
    )} />
  )
}
