import { forwardRef, type TextareaHTMLAttributes } from 'react'
import './inkwell-textarea.css'

/** The hidden CSS mirror sizes both the initial text and the live draft. */
export const InkwellTextarea = forwardRef<
  HTMLTextAreaElement,
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'rows' | 'wrap'> & { value: string }
>(function InkwellTextarea({ value, ...props }, ref) {
  return (
    <span className="inkwell-textarea" data-draft={value}>
      <textarea {...props} value={value} ref={ref} />
    </span>
  )
})
