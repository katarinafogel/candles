import { Dialog, Portal } from '@chakra-ui/react'
import { useRef } from 'react'
import { InkwellButton } from './Controls'
import './confirm-dialog.css'

export function InkwellConfirmDialog({ open, heading, description, confirmLabel, onCancel, onConfirm, finalFocusEl }: {
  open: boolean
  heading: string
  description: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
  finalFocusEl?: () => HTMLElement | null
}) {
  const cancel = useRef<HTMLButtonElement>(null)
  return (
    <Dialog.Root role="alertdialog" open={open} onOpenChange={event => { if (!event.open) onCancel() }}
      placement="center" initialFocusEl={() => cancel.current} finalFocusEl={finalFocusEl} scrollBehavior="inside">
      <Portal>
        <Dialog.Backdrop className="inkwell inkwell-confirm-scrim" />
        <Dialog.Positioner className="inkwell-confirm-positioner">
          <Dialog.Content className="inkwell inkwell-confirm">
            <Dialog.Title>{heading}</Dialog.Title>
            <Dialog.Description className="inkwell-confirm__description">{description}</Dialog.Description>
            <div className="inkwell-confirm__actions">
              <Dialog.CloseTrigger asChild>
                <InkwellButton ref={cancel} tone="secondary" className="inkwell-button--compact">Отмена</InkwellButton>
              </Dialog.CloseTrigger>
              <InkwellButton tone="danger" className="inkwell-button--compact" onClick={onConfirm}>
                {confirmLabel}
              </InkwellButton>
            </div>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
