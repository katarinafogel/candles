export type RegistrationField = 'firstName' | 'lastName' | 'email' | 'password' | 'confirmation'
export type RegistrationErrors = Partial<Record<RegistrationField, string>>

const utf8 = new TextEncoder()

export function validateRegistration(data: FormData): RegistrationErrors {
  const read = (field: RegistrationField) => String(data.get(field) ?? '')
  const firstName = read('firstName').trim()
  const lastName = read('lastName').trim()
  const password = read('password')
  const confirmation = read('confirmation')
  const errors: RegistrationErrors = {}

  if (!firstName) errors.firstName = 'Введите имя'
  else if ([...firstName].length > 30) errors.firstName = 'Имя должно быть не длиннее 30 символов'
  if ([...lastName].length > 30) errors.lastName = 'Фамилия должна быть не длиннее 30 символов'

  Object.assign(errors, validateLogin(data))
  if (password && [...password].length < 6) errors.password = 'Пароль слишком короткий. Минимум 6 символов'
  else if (utf8.encode(password).length > 72) errors.password = 'Пароль слишком длинный. Максимум 72 байта'

  if (!confirmation) errors.confirmation = 'Повторите пароль'
  else if (confirmation !== password) errors.confirmation = 'Пароли не совпадают'
  return errors
}

export function validateLogin(data: FormData): RegistrationErrors {
  const email = String(data.get('email') ?? '').trim()
  const errors: RegistrationErrors = {}
  if (!email) errors.email = 'Введите электронную почту'
  else if (utf8.encode(email).length > 255) errors.email = 'Адрес слишком длинный. Максимум 255 байт'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Введите корректный адрес электронной почты'
  if (!data.get('password')) errors.password = 'Введите пароль'
  return errors
}
