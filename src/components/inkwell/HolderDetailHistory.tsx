import { useId, useState } from 'react'
import { fmt, fmtDateTime } from '@workshop-core/lib/calc'
import { unitLabel } from '@workshop-core/lib/labels'
import type { Holder } from '@workshop-core/types'
import { useData } from '../../store'
import { holderTimeline } from './holderDetail'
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
  const events = holderTimeline(holder.history, holder.stage, showSkipped)
  const hasSkipped = events.some(event => event.mark === 'skipped')
  return (
    <section className="holder-detail__panel holder-detail__history" aria-label="История этапов">
      <div className="holder-detail__panel-head">
        <h2>История этапов</h2>
        <button type="button" className="holder-detail__icon"
          aria-label="Показывать пропущенные этапы" aria-pressed={showSkipped} aria-controls={listId}
          title={showSkipped ? 'Скрыть пропущенные этапы' : 'Показать пропущенные этапы'}
          onClick={() => setShowSkipped(v => !v)}>
          <img src={showSkipped ? eye : eyeClosed} alt="" />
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
        {showSkipped && !hasSkipped && <p className="holder-detail__meta">Нет пропущенных этапов</p>}
      </div>
    </section>
  )
}
