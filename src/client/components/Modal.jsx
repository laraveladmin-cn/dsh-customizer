import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import modalCss from '../styles/modal.css'

/**
 * Small accessible modal shared by configuration confirmation flows.
 * Focus stays inside the dialog, Esc/overlay close it, and the previous focus
 * is restored when the dialog unmounts.
 */
export function Modal({
  title,
  titleId = 'dc-modal-title',
  closeLabel,
  onClose,
  busy = false,
  initialFocusId,
  className = '',
  children,
}) {
  const dialogRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const busyRef = useRef(busy)
  onCloseRef.current = onClose
  busyRef.current = busy

  useEffect(() => {
    const previous = typeof document !== 'undefined' ? document.activeElement : null
    const dialog = dialogRef.current
    const target = initialFocusId ? document.getElementById(initialFocusId) : dialog
    target?.focus?.()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (busyRef.current) return
        event.preventDefault()
        onCloseRef.current?.()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const root = dialogRef.current
      const focusable = [...root.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((element) => element.offsetParent !== null)
      if (focusable.length === 0) {
        event.preventDefault()
        root.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (previous && typeof previous.focus === 'function' && previous.isConnected !== false) {
        previous.focus()
      }
    }
  }, [initialFocusId])

  function close() {
    if (busyRef.current) return
    onCloseRef.current?.()
  }

  const dialog = (
    <div className="dc-modal-overlay" onClick={close}>
      <div
        ref={dialogRef}
        className={`dc-modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dc-modal-head">
          <h3 id={titleId}>{title}</h3>
          <button
            type="button"
            className="dc-modal-close"
            aria-label={closeLabel}
            title={closeLabel}
            disabled={busy}
            onClick={close}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
  const content = typeof document !== 'undefined' && document.body
    ? createPortal(dialog, document.body)
    : dialog
  return (
    <>
      <style>{modalCss}</style>
      {content}
    </>
  )
}
