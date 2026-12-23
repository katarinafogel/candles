import type { ReactNode } from 'react'
import stars from './inkwell/assets/workshop-auth-stars.webp'
import './WorkshopAuth.css'

export function WorkshopAuthLayout({ mode, title, children }: {
  mode: 'login' | 'register'
  title: string
  children: ReactNode
}) {
  return (
    <main className="inkwell workshop-auth" data-mode={mode}>
      <header className="workshop-auth__brand">
        <img src={stars} alt="" width={1024} height={1536} />
        <p className="workshop-auth__name">Мастерская</p>
      </header>
      <div className="workshop-auth__content">
        <section className="workshop-auth__card" aria-labelledby="workshop-auth-title">
          <h1 id="workshop-auth-title" className="workshop-auth__title">{title}</h1>
          {children}
        </section>
        <footer className="workshop-auth__footer"><a href="/privacy.html">Политика конфиденциальности</a></footer>
      </div>
    </main>
  )
}
