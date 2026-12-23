import { useId, useState } from 'react'
import { fmt, fmtDateTime } from '@workshop-core/lib/calc'
import { unitLabel } from '@workshop-core/lib/labels'
import type { Holder } from '@workshop-core/types'
import { useData } from '../../store'
import { holderTimeline } from './holderDetail'
import { HolderDetailReveal } from './HolderDetailReveal'
import eye from './assets/detail-eye.svg'
import eyeClosed from './assets/detail-eye-closed.svg'
import current from './assets/detail-current.svg'
import done from './assets/detail-done.svg'
import skipped from './assets/detail-skipped.svg'

const marks = { current, done, skipped }

export function HolderDetailHistory({ holder }: { holder: Holder }) {
  const d = useData()
  const [showSkipped, setShowSkipped] = useState(false)
  const listId = useId()
  const hasSkipped = holder.history.some(entry => entry.skipped)
  const events = holderTimeline(holder.history, holder.stage, true)
  const visible = events.filter(({ entry }) => showSkipped || !entry.skipped)
  const lastVisibleIndex = visible[visible.length - 1]?.index
  return (
    <section className="holder-detail__panel holder-detail__history" aria-label="История этапов">
      <div className="holder-detail__panel-head">
        <h2>История этапов</h2>
        {hasSkipped && <button type="button" className="holder-detail__icon"
          aria-label="Показывать пропущенные этапы" aria-pressed={showSkipped} aria-controls={listId}
          title={showSkipped ? 'Скрыть пропущенные этапы' : 'Показать пропущенные этапы'}
          onClick={() => setShowSkipped(v => !v)}>
          <img src={showSkipped ? eye : eyeClosed} alt="" />
        </button>}
      </div>
      <div className="holder-detail__timeline-scroll" id={listId} role="region" tabIndex={0} aria-label="Список этапов">
        {events.length ? <ol className="holder-detail__timeline">
          {events.map(({ entry, index, mark, label, comment }) => {
            const usage = entry.consumption.map(c => {
              if (c.decorId) return `${c.decorId} × ${fmt(c.qty)}`
              const m = c.materialId ? d.materials[c.materialId] : undefined
              return m ? `${m.name} ${fmt(c.qty)} ${unitLabel[m.unit]}`
                : c.materialId ? `${c.materialId} × ${fmt(c.qty)}` : ''
            }).filter(Boolean).join(', ')
            const open = showSkipped || !entry.skipped
            return <li key={index} data-mark={mark} aria-current={mark === 'current' ? 'step' : undefined}
              aria-hidden={open ? undefined : true} data-last={index === lastVisibleIndex || undefined}>
              <HolderDetailReveal open={open}>
                <div className="holder-detail__timeline-row">
                  <img className="holder-detail__mark" src={marks[mark]} alt="" />
                  <p>{label}</p>
                  <p className="holder-detail__meta">{entry.skipped ? 'Пропущен' : fmtDateTime(entry.date)}</p>
                  {comment && <p className="holder-detail__meta">{comment}</p>}
                  {usage && <p className="holder-detail__meta">{entry.skipped ? 'Списано и возвращено' : 'Списано'} · {usage}</p>}
                </div>
              </HolderDetailReveal>
            </li>
          })}
        </ol> : null}
        {!visible.length && <p className="holder-detail__meta">Этапов пока нет</p>}
      </div>
    </section>
  )
}
