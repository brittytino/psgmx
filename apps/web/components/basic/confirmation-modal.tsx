'use client'

import { Button, Modal } from '@/components/kit'

export interface ConfirmationOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'info' | 'success'
}

interface ConfirmationModalProps extends ConfirmationOptions {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
}

/** "Are you sure?", opened with `confirm()` from `useUI()`. */
export default function ConfirmationModal({ title, message, confirmLabel = 'Confirm', cancelLabel = 'Cancel', variant = 'info', onClose, onConfirm }: ConfirmationModalProps) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-[15px] leading-6 text-text-muted">{message}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>{cancelLabel}</Button>
        <Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  )
}
