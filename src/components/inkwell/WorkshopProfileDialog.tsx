import { Dialog, Portal } from '@chakra-ui/react'
import { useRef, useState } from 'react'
import { LuX } from 'react-icons/lu'
import { supabase } from '@shared/lib/supabase'
import { actions } from '@workshop-core/store/dataSlice'
import { useAppDispatch, useAppSelector } from '../../store'
import { localActions } from '../../store/localSlice'
import { InkwellProfileForm } from './ProfileForm'
import { profileDisplayName, profileNameParts } from './profileName'

export function WorkshopProfileDialog({ onClose, finalFocusEl }: {
  onClose: () => void
  finalFocusEl: () => HTMLElement | null
}) {
  const dispatch = useAppDispatch()
  const profile = useAppSelector((s) => s.local.profile)
  const email = useAppSelector((s) => s.local.email)
  const currentAvatar = useAppSelector((s) => s.data.settings.avatar ?? '')
  const [name, setName] = useState(() => profileNameParts(profile?.name ?? ''))
  const [avatar, setAvatar] = useState(currentAvatar)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const pending = useRef(false)
  const closeButton = useRef<HTMLButtonElement>(null)

  const close = () => {
    onClose()
    requestAnimationFrame(() => finalFocusEl()?.focus())
  }

  async function save() {
    const display = profileDisplayName(profile?.name ?? '', name)
    if (!display || pending.current) return
    if (!profile) {
      setError('Не удалось загрузить профиль. Откройте окно заново.')
      return
    }
    pending.current = true
    setBusy(true)
    setError(undefined)
    try {
      if (display !== profile.name) {
        const result = await supabase.from('profiles').update({ name: display }).eq('slug', profile.slug)
        if (result.error) throw result.error
        dispatch(localActions.setProfile({ ...profile, name: display }))
      }
      if (avatar !== currentAvatar) dispatch(actions.updateSettings({ avatar }))
      close()
    } catch {
      setError('Не удалось сохранить профиль. Попробуйте ещё раз.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog.Root open onOpenChange={(event) => { if (!event.open && !pending.current) close() }}
      closeOnEscape={!busy} closeOnInteractOutside={!busy} initialFocusEl={() => closeButton.current}
      finalFocusEl={finalFocusEl} placement="center" scrollBehavior="inside" motionPreset="none">
      <Portal>
        <Dialog.Backdrop className="inkwell inkwell-profile-scrim" />
        <Dialog.Positioner className="inkwell-profile-positioner">
          <Dialog.Content className="inkwell inkwell-profile">
            <div className="inkwell-profile__header">
              <Dialog.Title>Профиль</Dialog.Title>
              <Dialog.CloseTrigger asChild>
                <button ref={closeButton} type="button" aria-label="Закрыть профиль" disabled={busy}><LuX aria-hidden="true" /></button>
              </Dialog.CloseTrigger>
            </div>
            <InkwellProfileForm name={name} email={email} avatar={avatar} busy={busy} error={error}
              onNameChange={setName} onAvatarChange={setAvatar} onCancel={close} onSave={() => void save()} />
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
