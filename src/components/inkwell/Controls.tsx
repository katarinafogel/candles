import { Button, Field, Input, type ButtonProps, type InputProps } from '@chakra-ui/react'
import { cloneElement, forwardRef, useId, type ReactElement, type ReactNode } from 'react'
import './controls.css'

type Tone = 'primary' | 'secondary' | 'text' | 'outline' | 'danger'

export const InkwellButton = forwardRef<HTMLButtonElement, ButtonProps & { tone: Tone }>(
  function InkwellButton({ tone, type = 'button', className, ...props }, ref) {
    return (
      <Button ref={ref} variant="plain" {...props} type={type}
        className={['inkwell-button', className].filter(Boolean).join(' ')} data-inkwell-tone={tone} />
    )
  },
)

export const InkwellInput = forwardRef<HTMLInputElement, InputProps>(
  function InkwellInput({ className, ...props }, ref) {
    return <Input ref={ref} {...props} className={['inkwell-input', className].filter(Boolean).join(' ')} />
  },
)

export function InkwellField({ label, error, children }: { label: ReactNode; error?: string; children: ReactElement<InputProps> }) {
  const errorId = useId()
  const describedBy = [children.props['aria-describedby'], error && errorId].filter(Boolean).join(' ') || undefined
  return (
    <Field.Root className="inkwell-field" invalid={!!error} ids={{ errorText: errorId }}>
      <Field.Label className="inkwell-field__label">{label}</Field.Label>
      {cloneElement(children, { 'aria-describedby': describedBy })}
      {error && <Field.ErrorText className="inkwell-field__error">{error}</Field.ErrorText>}
    </Field.Root>
  )
}
