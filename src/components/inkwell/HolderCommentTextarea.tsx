import { forwardRef, type TextareaHTMLAttributes } from 'react'
import './holder-comment-textarea.css'

/** The hidden CSS mirror sizes both the initial text and the live draft. */
export const HolderCommentTextarea = forwardRef<
  HTMLTextAreaElement,
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'rows' | 'wrap'> & { value: string }
>(function HolderCommentTextarea({ value, ...props }, ref) {
  return (
    <div className="holder-detail__comment-grow" data-draft={value}>
      <textarea {...props} value={value} ref={ref} />
    </div>
  )
})
