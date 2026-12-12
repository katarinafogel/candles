import { useEffect } from 'react'
import { syncActions } from '../../grimoire/workshop'
import { store, useAppSelector, useIsMaster, useIsWitch } from '../../store'
import { grimoireActions as A } from '@grimoire-core/store/grimoireSlice'

/** Keeps the grimoire's workshop steps in step with the items: ticks, reopens, lets go. */
export function useWorkshopSync() {
  const witch = useIsWitch()
  const master = useIsMaster()
  const data = useAppSelector((s) => s.data)
  const tasks = useAppSelector((s) => s.grimoire.tasks)
  useEffect(() => {
    // Both apps are needed: without the workshop its items look gone and the steps would be let go.
    if (!witch || !master) return
    for (const a of syncActions(data, tasks)) {
      const t = store.getState().grimoire.tasks[a.id]
      if (!t?.workshop) continue
      if (a.to === 'done') store.dispatch(A.completeTask({ id: a.id }))
      else if (a.to === 'open') {
        store.dispatch(A.reopenTask({ id: a.id }))
        if (t.workshop.lost) store.dispatch(A.updateTask({ id: a.id, workshop: { ...t.workshop, lost: undefined } }))
      } else {
        store.dispatch(A.cancelTask(a.id))
        store.dispatch(A.updateTask({ id: a.id, workshop: { ...t.workshop, lost: true } }))
      }
    }
  }, [witch, master, data, tasks])
}
