import { useId, useState } from 'react'
import { fmt, fmtDateTime } from '@workshop-core/lib/calc'
import { holderStageLabel, unitLabel } from '@workshop-core/lib/labels'
import type { Holder } from '@workshop-core/types'
import { useData } from '../../store'
import { holderTimeline, holderUpcomingStages } from './holderDetail'
import eye from './assets/detail-eye.svg'
import eyeClosed from './assets/detail-eye-closed.svg'
import current from './assets/detail-current.svg'
import done from './assets/detail-done.svg'
import skipped from './assets/detail-skipped.svg'

const marks = { current, done, skipped }

export function HolderDetailHistory({ holder }: { holder: Holder }) {
  const d = useData()
  const [showAll, setShowAll] = useState(false)
  const listId = useId()
  const events = holderTimeline(holder.history, holder.stage, showAll)
  const upcoming = showAll ? holderUpcomingStages(holder, d.molds[holder.moldId]?.allowHardware) : []
  const hasSkipped = events.some(event => event.mark === 'skipped')
  return (
    <section className="holder-detail__panel holder-detail__history" aria-label="История этапов">
      <div className="holder-detail__panel-head">
        <h2>История этапов</h2>
        <button type="button" className="holder-detail__icon"
          aria-label="Показывать пропущенные и предстоящие этапы" aria-pressed={showAll} aria-controls={listId}
          title={showAll ? 'Скрыть пропущенные и предстоящие этапы' : 'Показать пропущенные и предстоящие этапы'}
          onClick={() => setShowAll(v => !v)}>
          <img src={showAll ? eye : eyeClosed} alt="" />
        </button>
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
            return <li key={index} data-mark={mark} aria-current={mark === 'current' ? 'step' : undefined}>
              <img className="holder-detail__mark" src={marks[mark]} alt="" />
              <p>{label}</p>
              <p className="holder-detail__meta">{entry.skipped ? 'Пропущен' : fmtDateTime(entry.date)}</p>
              {comment && <p className="holder-detail__meta">{comment}</p>}
              {usage && <p className="holder-detail__meta">{entry.skipped ? 'Списано и возвращено' : 'Списано'} · {usage}</p>}
            </li>
          })}
        </ol> : <p className="holder-detail__meta">Этапов пока нет</p>}
        {showAll && (upcoming.length ? (
          <div className="holder-detail__upcoming">
            <h3>Предстоящие этапы</h3>
            <ol className="holder-detail__timeline" aria-label="Предстоящие этапы">
              {upcoming.map(stage => <li key={stage} data-mark="upcoming">
                <span className="holder-detail__mark--upcoming" aria-hidden="true" />
                <p>{holderStageLabel[stage]}</p>
              </li>)}
            </ol>
          </div>
        ) : !hasSkipped && (
          <p className="holder-detail__meta">Нет пропущенных или предстоящих этапов</p>
        ))}
      </div>
    </section>
  )
}
