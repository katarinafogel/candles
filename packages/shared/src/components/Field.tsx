import { Field as ChakraField, type FieldRootProps } from '@chakra-ui/react'
import { cloneElement, isValidElement, useId, type ReactNode } from 'react'
import './field.css'

export type FieldProps = FieldRootProps & {
  label?: ReactNode
  helper?: ReactNode
  error?: ReactNode
  controlId?: string
  labelId?: string
  errorId?: string
  labelHidden?: boolean
  labelAsText?: boolean
  labelClassName?: string
  appearance?: 'legacy' | 'inkwell'
}

/** Shared label, control and message layout. Custom controls can supply explicit IDs. */
export function Field({
  label, helper, error, children, controlId, labelId, errorId, labelHidden,
  labelAsText, labelClassName, appearance = 'legacy', invalid = Boolean(error),
  orientation = 'vertical', ids, className, ...props
}: FieldProps) {
  const uid = useId()
  const errorTextId = errorId ?? ids?.errorText ?? `${uid}-error`
  const captionId = labelId ?? ids?.label
  const showError = Boolean(invalid && error)
  const control = showError && isValidElement<{ 'aria-describedby'?: string }>(children)
    ? cloneElement(children, {
      'aria-describedby': [children.props['aria-describedby'], errorTextId].filter(Boolean).join(' '),
    })
    : children
  return (
    <ChakraField.Root {...props} id={controlId ?? props.id} invalid={invalid} orientation={orientation}
      ids={{ ...ids, label: captionId, errorText: errorTextId }}
      className={['app-form-field', className].filter(Boolean).join(' ')}
      data-field-appearance={appearance} data-field-orientation={orientation}>
      {label && <ChakraField.Label className={['app-form-field__label', labelHidden && 'app-form-field__label--hidden', labelClassName].filter(Boolean).join(' ')}
        as={labelAsText ? 'span' : 'label'} {...(labelAsText ? { htmlFor: undefined } : {})}>
        {label}
      </ChakraField.Label>}
      {control}
      {showError ? <ChakraField.ErrorText className="app-form-field__error">{error}</ChakraField.ErrorText>
        : helper && <ChakraField.HelperText>{helper}</ChakraField.HelperText>}
    </ChakraField.Root>
  )
}
