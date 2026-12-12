import { Box, Button, Flex, Heading, Input, Stack, Text } from '@chakra-ui/react'
import { useState } from 'react'
import { authRedirect, supabase } from '@shared/lib/supabase'
import { Field } from '@shared/components/ui'
import { validateLogin, validateRegistration, type RegistrationErrors, type RegistrationField } from './registrationValidation'
import './WorkshopAuth.css'

const assets = `${import.meta.env.BASE_URL}auth/`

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
    label, invalid: !!fieldErrors[name], error: fieldErrors[name],
  })

  return (
    <Box as="main" className="workshop-auth">
      <header className="workshop-auth__brand">
        <img src={assets + 'mark.svg'} width="38" height="38" alt="" />
        <Text className="workshop-auth__name">Мастерская</Text>
        <div className="workshop-auth__phases" aria-hidden="true">
          <img src={assets + 'phases-left.svg'} alt="" />
          <img src={assets + 'sun.svg'} width="24" height="24" alt="" />
          <img src={assets + 'phases-right.svg'} alt="" />
        </div>
      </header>
      <Box as="section" className="workshop-auth__card" aria-labelledby="workshop-auth-title">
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
              <Flex gap="12px">
                <Field {...fieldProps('firstName', 'Имя')}><Input name="firstName" autoComplete="given-name" required /></Field>
                <Field {...fieldProps('lastName', 'Фамилия')}><Input name="lastName" autoComplete="family-name" /></Field>
              </Flex>
            )}
            <Field {...fieldProps('email', 'Электронная почта')}>
              <Input name="email" type="email" autoComplete="username" placeholder="name@example.com"
                value={email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field {...fieldProps('password', 'Пароль')}>
              <Input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'}
                placeholder="Введите пароль" required />
            </Field>
            {register && (
              <Field {...fieldProps('confirmation', 'Повторите пароль')}>
                <Input name="confirmation" type="password" autoComplete="new-password" placeholder="Повторите пароль" required />
              </Field>
            )}
            <Button type="submit" className="workshop-auth__primary" loading={busy === 'email'} disabled={busy === 'google'}>
              {register ? 'Зарегистрироваться' : 'Войти'}
            </Button>
          </Stack>
        </form>
        <Text className="workshop-auth__or">или</Text>
        <Button type="button" className="workshop-auth__google" onClick={google} loading={busy === 'google'} disabled={busy === 'email'}>
          Продолжить с Google
        </Button>
        <Text className="workshop-auth__switch">
          {register ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
          <button type="button" disabled={!!busy} onClick={() => { setRegister(!register); setError(''); setNotice(''); setFieldErrors({}); setChecked({}) }}>
            {register ? 'Войти' : 'Зарегистрироваться'}
          </button>
        </Text>
        {error && <Text role="alert" className="workshop-auth__message workshop-auth__message--error">{error}</Text>}
        {notice && <Text role="status" className="workshop-auth__message">{notice}</Text>}
      </Box>
      <footer className="workshop-auth__footer"><a href="/privacy.html">Политика конфиденциальности</a></footer>
    </Box>
  )
}
