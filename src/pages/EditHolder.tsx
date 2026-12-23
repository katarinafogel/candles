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
import { InkwellSearchSelect } from '../components/inkwell/ListFilters'
import { InkwellDatePicker } from '../components/inkwell/InkwellDatePicker'
import { InkwellTextarea } from '../components/inkwell/InkwellTextarea'
import { HolderDetailReveal } from '../components/inkwell/HolderDetailReveal'
import { holderDetailBack } from '../components/inkwell/holderDetail'
import { holderEditChanges, holderEditStages, holderStageConsumptionFields } from '../components/inkwell/holderEdit'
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

function EditMaterial({ category, value, onChange, label = 'Материал' }: {
  category: MaterialCategory; value?: string; onChange: (value: string) => void; label?: string
}) {
  const d = useData()
  const field = useFieldContext()
  const options = materialsOf(d, category).map(m => ({ id: m.id, label: m.maker ? `${m.name} · ${m.maker}` : m.name }))
  if (value && !options.some(m => m.id === value)) options.unshift({ id: value, label: d.materials[value]?.name ?? value })
  return <InkwellSearchSelect label={label} inputId={field?.ids.control} floating single placeholder="Выберите материал"
    clearLabel="Не выбрано" options={options} values={value ? [value] : []} onToggle={onChange} onClear={() => onChange('')} />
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
            <span className="holder-edit__step-summary" data-visible={!open || undefined} aria-hidden={open || undefined}>
              <span><span className="holder-edit__summary">{skipped ? 'Пропущен' : details || 'Не заполнено'}</span></span>
            </span>
          </span>
          <img src={open ? chevronUp : chevronDown} alt="" />
        </button>
      </h2>
      <HolderDetailReveal id={id} open={open}>
        <fieldset className="holder-edit__step-fields" aria-label={label}>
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
        <h1>Редактирование подсвечника</h1>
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
                <InkwellField label="Краски" controlId={`holder-edit-paints-${h.id}`}>
                  <InkwellSearchSelect label="Краски" inputId={`holder-edit-paints-${h.id}`} floating
                    placeholder="Выберите краски"
                    options={paints.map(m => ({ id: m.id, label: m.maker ? `${m.name} · ${m.maker}` : m.name }))}
                    values={draft.paintIds} onToggle={id => set({
                      paintIds: draft.paintIds.includes(id) ? draft.paintIds.filter(paintId => paintId !== id) : [...draft.paintIds, id],
                    })} />
                </InkwellField>
              </StagePanel>
            }
            const config = materialKeys[stage]
            const material = draft[config.key]
            const count = draft[config.count]
            const recordedUsage = holderStageConsumptionFields(h, stage, d.materials)
            const usage = recordedUsage.map(({ qty, unit }) => unit ? `${fmt(qty)} ${unitLabel[unit]}` : fmt(qty)).join(' · ')
            const fields = recordedUsage.length ? recordedUsage : [{ qty: undefined, unit: undefined }]
            const summary = [material && (d.materials[material]?.name ?? material), count || undefined, usage].filter(Boolean).join(' · ')
            return <StagePanel key={stage} label={name} skipped={skipped} details={summary}>
              <InkwellField label="Материал"><EditMaterial category={config.category} value={material}
                onChange={v => set({ [config.key]: v || undefined })} /></InkwellField>
              <div className="holder-edit__pair">
                <InkwellField label={config.layers ? 'Слои' : 'Количество'}>
                  <EditQuantity value={count} min={stage === 'hardware' ? 1 : 0}
                    onChange={v => set({ [config.count]: config.layers ? v ?? 0 : v })} />
                </InkwellField>
                {fields.map(({ qty, unit }, index) => (
                  <InkwellField key={index} label={unit ? `Фактический расход, ${unitLabel[unit]}` : 'Фактический расход'}>
                    <InkwellInput type="number" step="any" readOnly value={qty ?? ''} placeholder="—"
                      title="Расход из истории; правки формы не меняют склад" />
                  </InkwellField>
                ))}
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
                {h.dryStart && (!h.premade || h.history.some(e => e.stage === 'drying')) &&
                  <InkwellDatePicker label="Дата распалубки" value={dryStart} onChange={setDryStart} />}
                {h.dryEnd && <InkwellDatePicker label="Конец сушки гипса" value={dryEnd} onChange={setDryEnd} />}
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
                {category && <InkwellField label={label}><EditMaterial label={label} category={category} value={draft.mat[key]} onChange={v =>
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
