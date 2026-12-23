import crow from './assets/holders-empty-crow.svg'
import search from './assets/holders-empty-search.svg'
import './holder-empty.css'

export function HolderEmptyState({ kind }: { kind: 'no-items' | 'no-results' }) {
  const noItems = kind === 'no-items'
  return (
    <div className="inkwell-holder-empty" role="status">
      <img src={noItems ? crow : search} alt="" width={64} height={64} />
      <h1>{noItems ? 'Здесь пока нет подсвечников' : 'Ничего не найдено'}</h1>
      <p>{noItems
        ? 'Добавьте готовый подсвечник или создайте первый замес.'
        : 'Попробуйте изменить условия поиска или сбросить фильтры.'}</p>
    </div>
  )
}
