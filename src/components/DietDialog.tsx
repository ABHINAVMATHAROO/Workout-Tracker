import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

type DietDialogProps = {
  title: string
  onClose: () => void
  children: ReactNode
}

/** Portalled to the body because animated cards would otherwise trap the fixed backdrop. */
export default function DietDialog({ title, onClose, children }: DietDialogProps) {
  return createPortal(
    <div className="dialog-backdrop diet-dialog" role="presentation" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <h3>{title}</h3>
        {children}
      </div>
    </div>,
    document.body
  )
}
