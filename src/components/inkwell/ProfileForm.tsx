import { useId, useRef } from 'react'
import { InkwellButton, InkwellField, InkwellInput } from './Controls'
import type { ProfileNameParts } from './profileName'
import './profile.css'

const signs = [
  ['🌙', 'Луна'], ['🕯️', 'Свеча'], ['🔮', 'Хрустальный шар'], ['🐈‍⬛', 'Чёрный кот'],
  ['🦉', 'Сова'], ['🐸', 'Лягушка'], ['🦇', 'Летучая мышь'], ['🐍', 'Змея'], ['🍄', 'Гриб'], ['🌿', 'Веточка'],
  ['🌸', 'Цветок'], ['🍂', 'Осенние листья'], ['⭐', 'Звезда'], ['🧿', 'Оберег'], ['🪄', 'Волшебная палочка'],
  ['🌕', 'Полнолуние'], ['🔥', 'Огонь'], ['💀', 'Череп'], ['🪶', 'Перо'], ['🫖', 'Чайник'],
] as const

export const avatarSigns = signs.map(([symbol]) => symbol)

interface Props {
  name: ProfileNameParts
  avatar: string
  email?: string
  busy: boolean
  error?: string
  onNameChange: (name: ProfileNameParts) => void
  onAvatarChange: (avatar: string) => void
  onCancel: () => void
  onSave: () => void
}

export function InkwellProfileForm({ name, avatar, email, onNameChange, onAvatarChange, onCancel, onSave, busy, error }: Props) {
  const helper = useId()
  const signGroup = useId()
  const firstSign = useRef<HTMLButtonElement>(null)
  return (
    <form className="inkwell-profile__form" aria-busy={busy} onSubmit={(event) => {
      event.preventDefault()
      if (name.first.trim() && !busy) onSave()
    }}>
      <div className="inkwell-profile__identity">
        <div className="inkwell-profile__preview" aria-hidden="true">
          <span data-emoji={!!avatar}>{avatar || name.first.trim().charAt(0).toUpperCase() || '✦'}</span>
        </div>
        <div className="inkwell-profile__person">
          <div className="inkwell-profile__name">
            <InkwellField label="Имя">
              <InkwellInput autoComplete="given-name" value={name.first} readOnly={busy} required
                aria-describedby={helper} onChange={(e) => onNameChange({ ...name, first: e.target.value })} />
            </InkwellField>
            <InkwellField label="Фамилия">
              <InkwellInput autoComplete="family-name" value={name.last} readOnly={busy}
                aria-describedby={helper} onChange={(e) => onNameChange({ ...name, last: e.target.value })} />
            </InkwellField>
          </div>
          <p id={helper} className="inkwell-profile__helper">Имя и фамилию видят и получатели свечей</p>
          {email && <div className="inkwell-profile__email"><span>Текущая почта</span><span>{email}</span></div>}
        </div>
      </div>

      <div className="inkwell-profile__signs-heading">
        <h3 id={signGroup}>Значок</h3>
        {avatar && (
          <InkwellButton className="inkwell-profile__reset" tone="text" disabled={busy} onClick={() => {
            firstSign.current?.focus()
            onAvatarChange('')
          }}>Сбросить значок</InkwellButton>
        )}
      </div>
      <div className="inkwell-profile__signs" role="group" aria-labelledby={signGroup}>
        {signs.map(([symbol, label], i) => (
          <button key={symbol} ref={i === 0 ? firstSign : undefined} type="button" aria-label={label}
            aria-pressed={symbol === avatar} disabled={busy} onClick={() => onAvatarChange(symbol)}>
            <span aria-hidden="true">{symbol}</span>
          </button>
        ))}
      </div>
      {error && <p className="inkwell-profile__error" role="alert">{error}</p>}
      <div className="inkwell-profile__actions">
        <InkwellButton tone="secondary" disabled={busy} onClick={onCancel}>Отмена</InkwellButton>
        <InkwellButton tone="primary" type="submit" loading={busy} disabled={busy || !name.first.trim()}>Готово</InkwellButton>
      </div>
    </form>
  )
}
