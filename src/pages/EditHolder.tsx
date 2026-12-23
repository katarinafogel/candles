import { useFieldContext } from '@chakra-ui/react'
import { useId, useState, type CSSProperties, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Empty, notify } from '@shared/components/ui'
import { toLocal } from '@shared/lib/dates'
import { fmt, fmtDate } from '@workshop-core/lib/calc'
import { holderToForm, type HolderForm } from '@workshop-core/lib/itemForms'
import { holderStageLabel, unitLabel } from '@workshop-core/lib/labels'
import { dyeColorOf, materialsOf } from '@workshop-core/lib/selectors'
import { actions } from '@workshop-core/store/dataSlice'
import type { Holder, MaterialCategory } from '@workshop-core/types'
import { useAppDispatch, useData } from '../store'
import { InkwellButton, InkwellField, InkwellInput } from '../components/inkwell/Controls'
import { InkwellTextarea } from '../components/inkwell/InkwellTextarea'
import { HolderDetailReveal } from '../components/inkwell/HolderDetailReveal'
import { holderDetailBack } from '../components/inkwell/holderDetail'
import { holderEditChanges, holderEditStages, holderStageConsumption } from '../components/inkwell/holderEdit'
import { holderSwatch } from '../components/inkwell/holderDisplay'
import chevronDown from '../components/inkwell/assets/edit-stage-down.svg'
import chevronUp from '../components/inkwell/assets/edit-stage-up.svg'
import './holder-edit.css'

const materialKeys = {
  priming: { key: 'primerMat', count: 'primerLayers', category: 'primer', layers: true },
  varnishingIn: { key: 'varnishInMat', count: 'varnishInLayers', category: 'varnishIn', layers: true },
  varnishingOut: { key: 'varnishOutMat', count: 'varnishOutLayers', category: 'varnishOut', layers: true },
  hardware: { key: 'hardwareMat', count: 'hardwareCount', category: 'decor', layers: false },
  dampers: { key: 'dampersMat', count: 'dampersCount', category: 'cork', layers: false },
} as const
const dateValue = (date?: string) => date ? toLocal(date).slice(0, 10) : ''

function EditSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const field = useFieldContext()
  return (
    <span className="holder-edit__select">
      <select {...field?.getSelectProps()} {...props} className="inkwell-input" />
      <img src={chevronDown} alt="" />
    </span>
  )
}

function EditMaterial({ category, value, onChange }: {
  category: MaterialCategory; value?: string; onChange: (value: string) => void
}) {
  const d = useData()
  const options = materialsOf(d, category)
  const includeOriginal = value && !options.some(m => m.id === value)
  return (
    <EditSelect value={value ?? ''} onChange={e => onChange(e.currentTarget.value)}>
      <option value="">—</option>
      {includeOriginal && <option value={value}>{d.materials[value]?.name ?? value}</option>}
      {options.map(m => <option key={m.id} value={m.id}>{m.name}{m.maker && ` · ${m.maker}`}</option>)}
    </EditSelect>
  )
}

function EditQuantity({ value, onChange, min = 0, fractions = false }: {
  value?: number; onChange: (value: number | undefined) => void; min?: number; fractions?: boolean
}) {
  return <InkwellInput type="number" inputMode={fractions ? 'decimal' : 'numeric'} min={min} step={fractions ? 'any' : 1}
    value={value ?? ''} onChange={e => {
      const n = e.currentTarget.valueAsNumber
      onChange(Number.isFinite(n) ? Math.max(min, fractions ? n : Math.round(n)) : undefined)
    }} />
}

function StagePanel({ label, details, skipped, children }: {
  label: string; details: string; skipped: boolean; children: ReactNode
}) {
  const [open, setOpen] = useState(!skipped)
  const id = useId()
  return (
    <section className="holder-edit__panel holder-edit__step">
      <h2>
        <button type="button" className="holder-edit__step-toggle" aria-expanded={open} aria-controls={id}
          onClick={() => setOpen(prev => !prev)}>
          <span>
            <span className="holder-edit__step-name">{label}</span>
            {!open && <span className="holder-edit__summary">{skipped ? 'Пропущен' : details || 'Не заполнено'}</span>}
          </span>
          <img src={open ? chevronUp : chevronDown} alt="" />
        </button>
      </h2>
      <HolderDetailReveal id={id} open={open}>
        <fieldset className="holder-edit__step-fields" disabled={!open} aria-label={label}>
          {skipped && <p className="holder-edit__summary">Пропущен</p>}
          {children}
        </fieldset>
      </HolderDetailReveal>
    </section>
  )
}

export default function EditHolder() {
  const { id = '' } = useParams()
  const h = useData().holders[id]
  return h ? <EditHolderForm key={id} holder={h} /> : <Empty>Изделие {id} не найдено</Empty>
}

function EditHolderForm({ holder: h }: { holder: Holder }) {
  const d = useData()
  const dispatch = useAppDispatch()
  const nav = useNavigate()
  const { state } = useLocation()
  const [initial] = useState(() => holderToForm(h))
  const [draft, setDraft] = useState(initial)
  const [dryStart, setDryStart] = useState(() => dateValue(h.dryStart))
  const [dryEnd, setDryEnd] = useState(() => dateValue(h.dryEnd))
  const set = (patch: Partial<HolderForm>) => setDraft(prev => ({ ...prev, ...patch }))
  const mold = d.molds[h.moldId]
  const mix = h.mixId ? d.mixes[h.mixId] : undefined
  const color = h.mixId ? (mix ?? h.mix)?.dye.color : draft.dyeColor
  const swatch = holderSwatch(color)
  const stages = holderEditStages(h, mold?.allowHardware)
  const paints = [...materialsOf(d, 'paint')]
  for (const id of draft.paintIds) {
    if (!paints.some(m => m.id === id) && d.materials[id]) paints.push(d.materials[id])
  }
  function leave() {
    if (state?.fromHolderDetail === true) nav(-1)
    else nav(`/holders/${h.id}`, { replace: true, state: { back: holderDetailBack(state) } })
  }
  function save() {
    const details = holderEditChanges(h, initial, draft, d.settings.plasterDensity, { dryStart, dryEnd })
    if (Object.keys(details).length) {
      dispatch(actions.editHolder({ id: h.id, details }))
      notify('Сохранено')
    }
    leave()
  }
  return (
    <form className="holder-edit" onSubmit={e => { e.preventDefault(); save() }}>
      <header className="holder-edit__header">
        <div>
          <button type="button" className="holder-edit__back" onClick={leave} aria-label="Назад к подсвечнику">
            ‹  {mold?.name ?? 'Подсвечник'} · {h.id}
          </button>
          <h1>Редактирование подсвечника</h1>
        </div>
        <div className="holder-edit__actions">
          <InkwellButton tone="secondary" className="inkwell-button--compact" onClick={leave}>Отмена</InkwellButton>
          <InkwellButton tone="primary" className="inkwell-button--compact" type="submit">Сохранить</InkwellButton>
        </div>
      </header>
      <div className="holder-edit__columns">
        <div className="holder-edit__column" role="region" tabIndex={0} aria-label="Этапы подсвечника">
          {stages.map(({ stage, skipped }) => {
            const name = holderStageLabel[stage]
            if (stage === 'painted') {
              const summary = [draft.description, ...draft.paintIds.map(x => d.materials[x]?.name ?? x)].filter(Boolean).join(' · ')
              return <StagePanel key={stage} label={name} skipped={skipped} details={summary}>
                <InkwellField label="Описание покраски"><InkwellTextarea value={draft.description}
                  onChange={e => set({ description: e.currentTarget.value })} /></InkwellField>
                {!!paints.length && <InkwellField label="Краски" labelAsText labelId={`holder-edit-paints-${h.id}`}>
                  <div className="holder-edit__paints" role="group" aria-labelledby={`holder-edit-paints-${h.id}`}>
                    {paints.map(m => <InkwellButton key={m.id} tone={draft.paintIds.includes(m.id) ? 'primary' : 'outline'}
                      className="inkwell-button--compact" aria-pressed={draft.paintIds.includes(m.id)}
                      onClick={() => set({ paintIds: draft.paintIds.includes(m.id) ? draft.paintIds.filter(id => id !== m.id) : [...draft.paintIds, m.id] })}>
                      {m.name}
                    </InkwellButton>)}
                  </div>
                </InkwellField>}
              </StagePanel>
            }
            const config = materialKeys[stage]
            const material = draft[config.key]
            const count = draft[config.count]
            const usage = holderStageConsumption(h, stage).map(c => {
              const m = c.materialId ? d.materials[c.materialId] : undefined
              return [fmt(c.qty), m ? unitLabel[m.unit] : c.decorId ? unitLabel.pcs : undefined].filter(Boolean).join(' ')
            }).join(' · ')
            const summary = [material && (d.materials[material]?.name ?? material), count || undefined, usage].filter(Boolean).join(' · ')
            return <StagePanel key={stage} label={name} skipped={skipped} details={summary}>
              <InkwellField label="Материал"><EditMaterial category={config.category} value={material}
                onChange={v => set({ [config.key]: v || undefined })} /></InkwellField>
              <div className="holder-edit__pair">
                <InkwellField label={config.layers ? 'Слои' : 'Количество'}>
                  <EditQuantity value={count} min={stage === 'hardware' ? 1 : 0}
                    onChange={v => set({ [config.count]: config.layers ? v ?? 0 : v })} />
                </InkwellField>
                <InkwellField label="Фактический расход">
                  <InkwellInput readOnly value={usage || '—'} title="Расход из истории; правки формы не меняют склад" />
                </InkwellField>
              </div>
            </StagePanel>
          })}
        </div>
        <div className="holder-edit__column" role="region" tabIndex={0} aria-label="Изделие и комментарий">
          <section className="holder-edit__panel">
            <h2>Изделие</h2>
            <dl className="holder-edit__facts">
              <div><dt>Форма</dt><dd>{mold?.name ?? '—'}</dd></div>
              {h.mixId && <div>
                <dt>Замес</dt>
                <dd>{mix ? <Link className="holder-edit__mix-link" to={`/mixes/${mix.id}`} target="_blank" rel="noopener">
                  {mix.id} · {fmtDate(mix.date)}
                </Link> : h.mixId}</dd>
                <dd className="holder-edit__summary">Рецепт гипса редактируется в замесе</dd>
              </div>}
              {color && <div><dt>Цвет</dt><dd className="holder-edit__color">
                {swatch && <span aria-hidden="true" style={{ '--swatch': swatch } as CSSProperties} />}{color}
              </dd></div>}
            </dl>
            {((h.dryStart && (!h.premade || h.history.some(e => e.stage === 'drying'))) || h.dryEnd) && (
              <div className="holder-edit__pair">
                {h.dryStart && (!h.premade || h.history.some(e => e.stage === 'drying')) && <InkwellField label="Дата распалубки">
                  <InkwellInput type="date" value={dryStart} onChange={e => setDryStart(e.currentTarget.value)} />
                </InkwellField>}
                {h.dryEnd && <InkwellField label="Конец сушки гипса">
                  <InkwellInput type="date" value={dryEnd} onChange={e => setDryEnd(e.currentTarget.value)} />
                </InkwellField>}
              </div>
            )}
          </section>
          <section className="holder-edit__panel">
            <InkwellField label="Комментарий" className="holder-edit__comment-field">
              <InkwellTextarea value={draft.comment} onChange={e => set({ comment: e.currentTarget.value })} />
            </InkwellField>
          </section>
          {!h.mixId && <section className="holder-edit__panel">
            <h2>Рецепт гипса</h2>
            {([
              ['water', 'Вода', undefined], ['plaster', 'Гипс', 'plaster'],
              ['plasticizer', 'Пластификатор', 'plasticizer'], ['defoamer', 'Пеногаситель', 'defoamer'],
              ['dye', 'Краситель', 'plasterDye'],
            ] as const).map(([key, label, category]) => (
              <div className="holder-edit__pair" key={key}>
                {category && <InkwellField label={label}><EditMaterial category={category} value={draft.mat[key]} onChange={v =>
                  set({ mat: { ...draft.mat, [key]: v || undefined }, ...(key === 'dye' && !draft.dyeColor ? { dyeColor: dyeColorOf(d, v) } : {}) })} />
                </InkwellField>}
                <InkwellField label={`${label}, г`}><EditQuantity fractions value={draft.grams[key]}
                  onChange={v => set({ grams: { ...draft.grams, [key]: v } })} /></InkwellField>
              </div>
            ))}
            <div className="holder-edit__pair">
              <InkwellField label="Цвет красителя"><InkwellInput value={draft.dyeColor} onChange={e => set({ dyeColor: e.currentTarget.value })} /></InkwellField>
              <InkwellField label="Вид красителя">
                <EditSelect value={draft.dyeForm ?? ''} onChange={e => {
                  const value = e.currentTarget.value
                  set({ dyeForm: value === 'liquid' || value === 'solid' ? value : undefined })
                }}>
                  <option value="">—</option><option value="liquid">Жидкий</option><option value="solid">Твёрдый</option>
                </EditSelect>
              </InkwellField>
            </div>
          </section>}
        </div>
      </div>
    </form>
  )
}
