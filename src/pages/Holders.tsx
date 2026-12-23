import { WorkshopCreateMenu } from '../components/inkwell/WorkshopCreateMenu'
import { useEffect, useRef, useState } from 'react'
import { LuSearch, LuX } from 'react-icons/lu'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { InkwellButton, InkwellInput } from '../components/inkwell/Controls'
import { InkwellProgress, InkwellTicket } from '../components/inkwell/ListCard'
import { InkwellCheck, InkwellMultiFilter } from '../components/inkwell/ListFilters'
import { HolderEmptyState } from '../components/inkwell/HolderEmptyState'
import { WorkshopCardList } from '../components/inkwell/WorkshopCardList'
import { HolderControls, useDryingClock } from '../components/HolderControls'
import { holderFilters } from '../components/holderFilters'
import { confirmAction, notify } from '@shared/components/ui'
import { fmtDate } from '@workshop-core/lib/calc'
import { defectReasonLabel, holderStageLabel, moldPurposeLabel, holderStageOrder, isPlaster } from '@workshop-core/lib/labels'
import { byId, sortMixes, sortMolds } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions, coatingOf, dryingProgress, varnishTarget } from '@workshop-core/store/dataSlice'
import { useFollowStage } from '@workshop-core/lib/followStage'
import { holderDryingTime, holderLayerLabel, holderSwatch } from '../components/inkwell/holderDisplay'
import './holders-inkwell.css'

export default function Holders() {
  const d = useData()
  const dispatch = useAppDispatch()
  const now = useDryingClock()
  const [sp, setSp] = useSearchParams()
  const [sel, setSel] = useState<string[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const bulkActions = useRef<HTMLDivElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const searchToggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (searchOpen) searchInput.current?.focus()
  }, [searchOpen])
  const { matches, list, stages, molds, mixes, query, follow, canSelectAll, emptyState } = holderFilters(byId(d.holders), sp)
  const selected = list.filter((h) => sel.includes(h.id))
  const clear = () => setSel([])
  const listKey = sp.toString()
  function setFilter(key: string, values: string[]) {
    const updated = new URLSearchParams(sp)
    updated.delete(key)
    for (const value of values) if (value) updated.append(key, value)
    setSp(updated, { replace: true })
    clear()
  }
  const toggle = (key: string, values: string[], value: string) =>
    setFilter(key, values.includes(value) ? values.filter((v) => v !== value) : [...values, value])
  useFollowStage(listKey, follow, matches, (s) => setFilter('stage', [s]))

  async function removeSelected() {
    if (!(await confirmAction(`Удалить изделия (${selected.length})? Материалы на склад не вернутся.`))) return
    const date = new Date().toISOString()
    for (const h of selected) dispatch(actions.deleteItem({ kind: 'holder', id: h.id, date }))
    clear()
    notify('Удалено')
  }

  return (
    <section className="inkwell-holders" aria-label="Подсвечники" data-empty-state={emptyState ?? undefined}>
      {emptyState !== 'no-items' && <header className="inkwell-holders__toolbar">
        <div className="inkwell-holders__filters" role="group" aria-label="Фильтры подсвечников">
          <InkwellMultiFilter label="Статусы" placeholder="Все статусы" values={stages}
            onToggle={(v) => toggle('stage', stages, v)} onClear={() => setFilter('stage', [])}
            options={holderStageOrder.map((id) => ({ id, label: holderStageLabel[id] }))} />
          <InkwellMultiFilter label="Замесы" placeholder="Все замесы" values={mixes}
            onToggle={(v) => toggle('mix', mixes, v)} onClear={() => setFilter('mix', [])}
            options={sortMixes(byId(d.mixes), 'new').map((m) => ({ id: m.id, label: `${m.id} · ${fmtDate(m.date)}` }))} />
          <InkwellMultiFilter label="Формы" placeholder="Все формы" values={molds}
            onToggle={(v) => toggle('mold', molds, v)} onClear={() => setFilter('mold', [])}
            options={sortMolds(d, Object.values(d.molds).filter((m) => isPlaster(m.purpose))).map((m) => ({ id: m.id, label: m.name }))} />
          <div className="inkwell-holders__search" data-open={searchOpen || undefined}>
            <InkwellButton ref={searchToggle} tone="outline" className="inkwell-button--compact inkwell-holders__search-button"
              aria-label={query ? `Поиск по ID: ${query}` : 'Поиск по ID'}
              aria-hidden={searchOpen || undefined} tabIndex={searchOpen ? -1 : 0}
              data-active={query ? true : undefined}
              onClick={() => setSearchOpen(true)}><LuSearch aria-hidden="true" /></InkwellButton>
            <InkwellInput ref={searchInput} className="inkwell-holders__search-input" type="search" aria-label="Поиск по ID"
              aria-hidden={!searchOpen || undefined} tabIndex={searchOpen ? 0 : -1}
              placeholder="Поиск по ID" value={query} onChange={(e) => setFilter('q', [e.currentTarget.value])}
              onBlur={() => setSearchOpen(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  setSearchOpen(false)
                  requestAnimationFrame(() => searchToggle.current?.focus())
                }
              }} />
          </div>
          <InkwellButton tone="outline" className="inkwell-button--compact inkwell-holders__reset"
            onMouseDown={(e) => { if (searchOpen && e.button === 0) e.preventDefault() }}
            onClick={() => { setSp({}, { replace: true }); clear(); setSearchOpen(false) }}>Сбросить</InkwellButton>
        </div>
        {(canSelectAll || emptyState === 'no-results') && <div className="inkwell-holders__select-all">
          <InkwellCheck showLabel label="Выбрать все" checked={canSelectAll && selected.length === list.length} disabled={!canSelectAll}
            mixed={selected.length > 0 && selected.length < list.length}
            onChange={(v) => setSel(v ? list.map((h) => h.id) : [])} />
        </div>}
      </header>}
      <WorkshopCardList label="Список подсвечников" resetKey={listKey}>
        {emptyState ? <HolderEmptyState kind={emptyState} /> : <div className="inkwell-holders__grid">
          {list.map((h) => {
            const mold = d.molds[h.moldId]
            const on = sel.includes(h.id)
            const mix = h.mixId ? d.mixes[h.mixId] : undefined
            const color = mix?.dye.color || h.mix?.dye.color
            const drying = dryingProgress(h, d.settings, now)
            const time = drying && holderDryingTime(h.stage, drying.start, drying.end, now)
            const coating = coatingOf(h.stage)
            const badge = coating
              ? `${holderStageLabel[h.stage]} · ${holderLayerLabel(h.layersDone ?? h[coating]?.layers ?? 0, varnishTarget(d, coating))}`
              : holderStageLabel[h.stage]
            const materialName = (id?: string) => id ? d.materials[id]?.name : undefined
            const finishes = [
              h.primer && coating !== 'primer' && (materialName(h.primer.materialId) || 'Грунтовка'),
              h.varnishIn && coating !== 'varnishIn' && (materialName(h.varnishIn.materialId) || 'Лак внутри'),
              h.painting?.done && (h.painting.description || h.painting.paintIds.map(materialName).filter(Boolean).join(' · ') || 'Покраска'),
              h.varnishOut && coating !== 'varnishOut' && (materialName(h.varnishOut.materialId) || 'Лак снаружи'),
              h.hardware && (materialName(h.hardware.materialId) || 'Фурнитура'),
              h.dampers && (materialName(h.dampers.materialId) || 'Демпферы'),
            ].filter(Boolean)
            const terminal = h.stage === 'used' || h.stage === 'defect'
            return (
              <InkwellTicket key={h.id} selected={on} ready={h.stage === 'ready'}
                title={<RouterLink to={`/holders/${h.id}`} state={{ back: `/holders${listKey ? `?${listKey}` : ''}` }}>
                  {mold?.name ?? h.id}
                </RouterLink>}
                meta={`${moldPurposeLabel[h.purpose]} · ${h.id}`} color={color} swatch={holderSwatch(color)} badge={badge}
                selection={<InkwellCheck label={`Выбрать ${h.id}`} checked={on}
                  onChange={(v) => setSel((prev) => v ? [...prev, h.id] : prev.filter((x) => x !== h.id))} />}
                footer={!terminal && <HolderControls items={[h]} card appearance="inkwell" />}
                progress={drying && time &&
                  <InkwellProgress label={holderStageLabel[h.stage]} value={drying.progress}
                    caption={time.caption} detail={time.detail} />}>
                {!terminal && !!finishes.length && <p className="inkwell-holders__stage-info">{finishes.join(' · ')}</p>}
                {!terminal && h.comment && <p className="inkwell-holders__comment">{h.comment}</p>}
                {h.stage === 'defect' && h.defect && <>
                  <p className="inkwell-holders__stage-info">Причина: {defectReasonLabel[h.defect.reason]}</p>
                  {h.defect.comment && <p className="inkwell-holders__comment">{h.defect.comment}</p>}
                </>}
                {h.stage === 'used' && h.candleId && <p>Свеча: <RouterLink to={`/candles/${h.candleId}`}>{h.candleId}</RouterLink></p>}
                {h.useKind === 'gift' && <p>Подарок · {d.people[h.personId ?? '']?.name || h.personId}</p>}
              </InkwellTicket>
            )
          })}
        </div>}
        {!!selected.length && <div aria-hidden="true" className="inkwell-holders__spacer" />}
      </WorkshopCardList>
      <WorkshopCreateMenu label="Добавить подсвечник" avoid={selected.length ? bulkActions : undefined} actions={[
        { id: 'ready', icon: 'ready', label: 'Добавить готовый', to: '/holders/new' },
        { id: 'mix', icon: 'batch', label: 'Новый замес', to: '/mixes/new' },
      ]} />
      {!!selected.length && (
        <div ref={bulkActions} className="inkwell-holders__actions" role="group" aria-label="Действия с выбранными подсвечниками">
          <span className="inkwell-holders__selected">Выбрано: {selected.length}
            <InkwellButton tone="text" aria-label="Снять выбор" onClick={clear}><LuX aria-hidden="true" /></InkwellButton>
          </span>
          <HolderControls items={selected} onFinish={clear} appearance="inkwell" />
          {selected.every((h) => h.stage === 'defect' && !h.candleId) && (
            <InkwellButton tone="danger" className="inkwell-button--compact" onClick={removeSelected}>Удалить</InkwellButton>
          )}
        </div>
      )}
    </section>
  )
}
