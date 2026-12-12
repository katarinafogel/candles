import { describe, expect, it } from 'vitest'
import { validateLogin, validateRegistration, type RegistrationField } from '../registrationValidation'

function registration(overrides: Partial<Record<RegistrationField, string>> = {}) {
  const data = new FormData()
  for (const [field, value] of Object.entries({
    firstName: 'Анна', lastName: '', email: 'anna@example.com',
    password: 'secret', confirmation: 'secret', ...overrides,
  })) data.set(field, value)
  return validateRegistration(data)
}

describe('workshop registration', () => {
  it('requires all fields except surname', () => {
    expect(registration()).toEqual({})
    expect(registration({ firstName: ' ', email: '', password: '', confirmation: '' })).toEqual({
      firstName: 'Введите имя', email: 'Введите электронную почту',
      password: 'Введите пароль', confirmation: 'Повторите пароль',
    })
  })

  it('validates both names at 30 characters', () => {
    expect(registration({ firstName: 'я'.repeat(30), lastName: 'я'.repeat(30) })).toEqual({})
    expect(registration({ firstName: 'я'.repeat(31), lastName: 'я'.repeat(31) })).toHaveProperty('lastName')
    expect(registration({ firstName: 'я'.repeat(31) })).toHaveProperty('firstName')
  })

  it('reports invalid addresses and mismatched passwords on their corresponding fields', () => {
    expect(registration({ email: 'anna@', confirmation: 'wrong' })).toEqual({
      email: 'Введите корректный адрес электронной почты', confirmation: 'Пароли не совпадают',
    })
    expect(registration({ email: 'a'.repeat(244) + '@example.com' })).toHaveProperty('email')
    expect(registration({ password: 'short', confirmation: 'short' })).toHaveProperty('password')
  })

  it('counts the upper password limit in UTF-8 bytes', () => {
    const password = 'я'.repeat(36)
    expect(registration({ password, confirmation: password })).toEqual({})
    expect(registration({ password: password + 'a', confirmation: password + 'a' })).toHaveProperty('password')
  })
})

describe('workshop sign-in', () => {
  it('shows missing and invalid credentials under the corresponding fields', () => {
    const data = new FormData()
    expect(validateLogin(data)).toEqual({
      email: 'Введите электронную почту', password: 'Введите пароль',
    })
    data.set('email', 'anna@')
    expect(validateLogin(data)).toHaveProperty('email', 'Введите корректный адрес электронной почты')
  })

  it('leaves verification of existing passwords to Supabase', () => {
    const data = new FormData()
    data.set('email', 'anna@example.com')
    data.set('password', 'short')
    expect(validateLogin(data)).toEqual({})
  })
})
