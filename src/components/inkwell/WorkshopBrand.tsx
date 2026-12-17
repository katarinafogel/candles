import './tokens.css'

const assets = `${import.meta.env.BASE_URL}auth/`

export function WorkshopMark() {
  return <img src={assets + 'mark.svg'} width="38" height="38" alt="" />
}

export function WorkshopPhases({ shell = false }: { shell?: boolean }) {
  return (
    <div className="inkwell-phases" aria-hidden="true">
      <img src={assets + 'phases-left.svg'} width="74.7" height="16" alt="" />
      <img src={assets + (shell ? 'shell-sun.svg' : 'sun.svg')} alt="" />
      <img src={assets + 'phases-right.svg'} width="74.7" height="16" alt="" className="inkwell-phases__right" />
    </div>
  )
}
