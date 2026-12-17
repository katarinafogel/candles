import { Box, Flex, Heading, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { authRedirect, supabase } from '@shared/lib/supabase'
import { InkwellButton, InkwellField, InkwellInput } from './inkwell/Controls'
import { WorkshopMark, WorkshopPhases } from './inkwell/WorkshopBrand'
import { validateLogin, validateRegistration, type RegistrationErrors, type RegistrationField } from './registrationValidation'
import './WorkshopAuth.css'

export function WorkshopAuth() {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState<'email' | 'google'>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState<RegistrationErrors>({})
  const [checked, setChecked] = useState<Partial<Record<RegistrationField, true>>>({})
  const [email, setEmail] = useState('')
  const validate = register ? validateRegistration : validateLogin

  async function submit(data: FormData) {
    const password = String(data.get('password') ?? '')
    setError('')
    setNotice('')
    const errors = validate(data)
    setFieldErrors(errors)
    setChecked(register
      ? { firstName: true, lastName: true, email: true, password: true, confirmation: true }
      : { email: true, password: true })
    if (Object.keys(errors).length) return
    setBusy('email')
    try {
      const address = String(data.get('email') ?? '').trim()
      const name = [data.get('firstName'), data.get('lastName')].map((value) => String(value ?? '').trim()).filter(Boolean).join(' ')
      const result = register
        ? await supabase.auth.signUp({
            email: address, password,
            options: { data: { full_name: name }, emailRedirectTo: authRedirect() },
          })
        : await supabase.auth.signInWithPassword({ email: address, password })
      if (result.error) {
        if (register && result.error.code === 'weak_password') {
          setFieldErrors({ password: 'Выберите более надёжный пароль.' })
        } else if (result.error.code === 'email_address_invalid') {
          setFieldErrors({ email: 'Введите корректный адрес электронной почты' })
        } else {
          setError(result.error.code === 'invalid_credentials' ? 'Проверьте почту и пароль.' : result.error.message)
        }
      } else if (register && !result.data.session) {
        setNotice('Проверьте почту и подтвердите регистрацию по ссылке из письма.')
      }
    } catch {
      setError('Не удалось связаться с сервером. Попробуйте ещё раз.')
    } finally {
      setBusy(undefined)
    }
  }

  async function google() {
    setError('')
    setBusy('google')
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authRedirect() } })
      if (!error) return
      setError(error.message)
    } catch {
      setError('Не удалось начать вход через Google.')
    }
    setBusy(undefined)
  }

  function updateField(form: HTMLFormElement, field: RegistrationField, blur = false) {
    if (!blur && !checked[field] && !(field === 'password' && checked.confirmation)) return
    if (blur) setChecked((current) => ({ ...current, [field]: true }))
    const errors = validate(new FormData(form))
    setFieldErrors((current) => ({
      ...current,
      ...(blur || checked[field] ? { [field]: errors[field] } : {}),
      ...(field === 'password' && checked.confirmation ? { confirmation: errors.confirmation } : {}),
    }))
  }

  const fieldProps = (name: RegistrationField, label: string) => ({
    label, error: fieldErrors[name],
  })

  return (
    <Box as="main" className="inkwell workshop-auth">
      <div className="workshop-auth__content">
        <header className="workshop-auth__brand">
          <WorkshopMark />
          <Text className="workshop-auth__name">Мастерская</Text>
          <WorkshopPhases />
        </header>
        <Box as="section" className="workshop-auth__card" data-mode={register ? 'register' : 'login'} aria-labelledby="workshop-auth-title">
          <Heading id="workshop-auth-title" as="h1" className="workshop-auth__title">
            {register ? 'Регистрация' : 'Вход'}
          </Heading>
          <form key={String(register)} noValidate onBlur={(event) => {
            const field = event.target instanceof HTMLInputElement ? event.target.name as RegistrationField : undefined
            if (field) updateField(event.currentTarget, field, true)
          }} onChange={(event) => {
            const field = event.target instanceof HTMLInputElement ? event.target.name as RegistrationField : undefined
            if (field) updateField(event.currentTarget, field)
          }} onSubmit={(event) => {
            event.preventDefault()
            if (!busy) void submit(new FormData(event.currentTarget))
          }}>
            <Stack gap="13px">
              {register && (
                <Flex gap="12px" className="workshop-auth__names">
                  <InkwellField {...fieldProps('firstName', 'Имя')}><InkwellInput name="firstName" autoComplete="given-name" required /></InkwellField>
                  <InkwellField {...fieldProps('lastName', 'Фамилия')}><InkwellInput name="lastName" autoComplete="family-name" /></InkwellField>
                </Flex>
              )}
              <InkwellField {...fieldProps('email', 'Электронная почта')}>
                <InkwellInput name="email" type="email" autoComplete="username" placeholder="name@example.com"
                  value={email} onChange={(e) => setEmail(e.target.value)} required />
              </InkwellField>
              <InkwellField {...fieldProps('password', 'Пароль')}>
                <InkwellInput name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'}
                  placeholder="Введите пароль" required />
              </InkwellField>
              {register && (
                <InkwellField {...fieldProps('confirmation', 'Повторите пароль')}>
                  <InkwellInput name="confirmation" type="password" autoComplete="new-password" placeholder="Повторите пароль" required />
                </InkwellField>
              )}
              <InkwellButton type="submit" tone="primary" className="workshop-auth__action" loading={busy === 'email'} disabled={busy === 'google'}>
                {register ? 'Зарегистрироваться' : 'Войти'}
              </InkwellButton>
            </Stack>
          </form>
          <Text className="workshop-auth__or">или</Text>
          <InkwellButton tone="secondary" className="workshop-auth__action" onClick={google} loading={busy === 'google'} disabled={busy === 'email'}>
            Продолжить с Google
          </InkwellButton>
          {error && <Text role="alert" className="workshop-auth__message workshop-auth__message--error">{error}</Text>}
          {notice && <Text role="status" className="workshop-auth__message">{notice}</Text>}
          <Text className="workshop-auth__switch">
            {register ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
            <InkwellButton tone="text" disabled={!!busy} onClick={() => { setRegister(!register); setError(''); setNotice(''); setFieldErrors({}); setChecked({}) }}>
              {register ? 'Войти' : 'Зарегистрироваться'}
            </InkwellButton>
          </Text>
        </Box>
      </div>
      <footer className="workshop-auth__footer"><a href="/privacy.html">Политика конфиденциальности</a></footer>
    </Box>
  )
}
