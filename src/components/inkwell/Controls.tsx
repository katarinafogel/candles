import { Button, Input, type ButtonProps, type InputProps } from '@chakra-ui/react'
import { forwardRef } from 'react'
import { Field, type FieldProps } from '@shared/components/Field'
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

export function InkwellField(props: Omit<FieldProps, 'appearance'>) {
  return <Field {...props} appearance="inkwell" />
}
