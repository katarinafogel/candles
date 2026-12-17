import { useState } from 'react'
import { LuSearch, LuX } from 'react-icons/lu'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { InkwellButton, InkwellInput } from '../components/inkwell/Controls'
import { InkwellProgress, InkwellTicket } from '../components/inkwell/ListCard'
import { InkwellCheck, InkwellMultiFilter } from '../components/inkwell/ListFilters'
import { WorkshopCardList } from '../components/inkwell/WorkshopCardList'
import { HolderControls, useDryingClock } from '../components/HolderControls'
import { holderFilters } from '../components/holderFilters'
import { confirmAction, notify } from '@shared/components/ui'
import { fmtDate } from '@workshop-core/lib/calc'
import { holderStageLabel, moldPurposeLabel, holderStageOrder, isPlaster } from '@workshop-core/lib/labels'
import { byId, sortMixes, sortMolds } from '@workshop-core/lib/selectors'
import { useAppDispatch, useData } from '../store'
import { actions, coatingOf, dryingProgress, varnishTarget } from '@workshop-core/store/dataSlice'
import { useFollowStage } from '@workshop-core/lib/followStage'
import { holderCount, holderDays, holderSwatch } from '../components/inkwell/holderDisplay'
import './holders-inkwell.css'

export default function Holders() {
  const d = useData()
  const dispatch = useAppDispatch()
  const now = useDryingClock()
  const [sp, setSp] = useSearchParams()
  const [sel, setSel] = useState<string[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const { matches, list, stages, molds, mixes, query, follow, canSelectAll } = holderFilters(byId(d.holders), sp)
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
    <section className="inkwell-holders" aria-labelledby="holders-title">
      <header className="inkwell-holders__header">
        <div>
          <h1 id="holders-title">Подсвечники</h1>
          <p>Найдено {holderCount(list.length)}</p>
        </div>
        <div className="inkwell-holders__create">
          <InkwellButton tone="secondary" className="inkwell-button--compact" asChild>
            <RouterLink to="/holders/new">Добавить готовый</RouterLink>
          </InkwellButton>
          <InkwellButton tone="primary" className="inkwell-button--compact" asChild>
            <RouterLink to="/mixes/new">Новый замес</RouterLink>
          </InkwellButton>
        </div>
      </header>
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
        {searchOpen || query ? (
          <InkwellInput className="inkwell-holders__search" type="search" autoFocus={searchOpen} aria-label="Поиск по ID"
            placeholder="Поиск по ID" value={query} onChange={(e) => setFilter('q', [e.currentTarget.value])}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !query) {
                e.preventDefault()
                setSearchOpen(false)
                requestAnimationFrame(() => document.getElementById('holders-search-toggle')?.focus())
              }
            }} />
        ) : (
          <InkwellButton id="holders-search-toggle" tone="outline" className="inkwell-button--compact inkwell-holders__search-button"
            aria-label="Поиск по ID" onClick={() => setSearchOpen(true)}><LuSearch aria-hidden="true" /></InkwellButton>
        )}
        <InkwellButton tone="outline" className="inkwell-button--compact inkwell-holders__reset"
          onClick={() => { setSp({}, { replace: true }); clear(); setSearchOpen(false) }}>Сбросить</InkwellButton>
        {canSelectAll && <div className="inkwell-holders__select-all">
          <InkwellCheck showLabel label="Выбрать все" checked={selected.length === list.length}
            mixed={selected.length > 0 && selected.length < list.length}
            onChange={(v) => setSel(v ? list.map((h) => h.id) : [])} />
        </div>}
      </div>
      <WorkshopCardList label="Список подсвечников" resetKey={listKey}>
        {!list.length && <p className="inkwell-holders__empty">
          {stages.length || molds.length || mixes.length || query ? 'Ничего не найдено' : 'Здесь пока пусто.'}
        </p>}
        <div className="inkwell-holders__grid">
          {list.map((h) => {
            const mold = d.molds[h.moldId]
            const on = sel.includes(h.id)
            const mix = h.mixId ? d.mixes[h.mixId] : undefined
            const date = mix?.date ?? h.history[0]?.date
            const color = (mix ?? h.mix)?.dye.color
            const drying = dryingProgress(h, d.settings, now)
            const days = drying && holderDays(drying.start, drying.end, now)
            const coating = coatingOf(h.stage)
            const layers = coating && (h.layersDone ?? h[coating]?.layers ?? 0)
            const badge = coating
              ? `${holderStageLabel[h.stage]} · ${layers}/${varnishTarget(d, coating)} слоёв`
              : h.stage === 'ready' ? 'Готово' : holderStageLabel[h.stage]
            const finishes = [
              h.primer && `Грунт ×${h.primer.layers}`,
              h.varnishIn && `Лак внутри ×${h.varnishIn.layers}`,
              h.painting?.done && (h.painting.description || 'Покраска'),
              h.varnishOut && `Лак снаружи ×${h.varnishOut.layers}`,
              h.hardware && `Фурнитура ×${h.hardware.count}`,
              h.dampers && `Демпферы ×${h.dampers.count}`,
            ].filter(Boolean)
            return (
              <InkwellTicket key={h.id} selected={on} danger={h.stage === 'defect'}
                title={<RouterLink to={`/holders/${h.id}`} state={{ back: `/holders${listKey ? `?${listKey}` : ''}` }}>
                  {mold?.name ?? h.id}
                </RouterLink>}
                meta={`${moldPurposeLabel[h.purpose]} · ${h.id}`} color={color} swatch={holderSwatch(color)} badge={badge}
                selection={<InkwellCheck label={`Выбрать ${h.id}`} checked={on}
                  onChange={(v) => setSel((prev) => v ? [...prev, h.id] : prev.filter((x) => x !== h.id))} />}
                footer={h.stage !== 'used' && <HolderControls items={[h]} card appearance="inkwell" />}>
                {!!finishes.length && <p>{finishes.join(' · ')}</p>}
                {drying && days && <InkwellProgress label={holderStageLabel[h.stage]} value={drying.progress}
                  caption={`${days.elapsed}/${days.total} дней`}
                  detail={days.remaining ? `До готовности: ${days.remaining} дн. · ${fmtDate(drying.end)}` : `До ${fmtDate(drying.end)}`} />}
                <small>{h.mixId ? `Замес ${h.mixId}` : 'Добавлен вручную'}{date && ` · ${fmtDate(date)}`}</small>
                {h.comment && <p className="inkwell-holders__comment">{h.comment}</p>}
                {h.candleId && <p>Свеча {h.candleId}</p>}
                {h.useKind === 'gift' && <p>Подарок · {d.people[h.personId ?? '']?.name || h.personId}</p>}
              </InkwellTicket>
            )
          })}
        </div>
        {!!selected.length && <div aria-hidden="true" className="workshop-card-list__spacer inkwell-holders__spacer" />}
      </WorkshopCardList>
      {!!selected.length && (
        <div className="workshop-card-actions inkwell-holders__actions" role="group" aria-label="Действия с выбранными подсвечниками">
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
