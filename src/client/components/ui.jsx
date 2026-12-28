import React, { createContext, useContext } from 'react'

const FieldContext = createContext(null)

export function Button({ variant = 'secondary', size = 'md', busy = false, disabled = false, children, className = '', ...props }) {
  const classes = ['dc-button', `dc-button-${variant}`, size === 'sm' ? 'dc-button-sm' : '', className].filter(Boolean).join(' ')
  return (
    <button {...props} type={props.type || 'button'} className={classes} aria-busy={busy || undefined} disabled={disabled || busy}>
      {children}
    </button>
  )
}

export function Notice({ tone = 'info', title, children, action }) {
  return (
    <div className={`dc-notice dc-notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <div className="dc-notice-body">
        {title && <strong>{title}</strong>}
        {children && <div>{children}</div>}
      </div>
      {action && <div className="dc-notice-action">{action}</div>}
    </div>
  )
}

export function Spinner() {
  return <span className="dc-spinner" aria-hidden="true" />
}

export function Tag({ tone = 'neutral', children }) {
  return <span className={`dc-tag dc-tag-${tone}`}>{children}</span>
}

export function Field({ id, label, required = false, optional = false, wide = false, hint, error, t, children }) {
  const hintId = hint && id ? `${id}-hint` : undefined
  const errorId = error && id ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div className={wide ? 'dc-field dc-field-wide' : 'dc-field'}>
      <label className="dc-label" htmlFor={id}>
        <span>{label}</span>
        {required && <span className="dc-label-required">{t('common.required')}</span>}
        {optional && <span className="dc-label-optional">{t('common.optional')}</span>}
      </label>
      <FieldContext.Provider value={{ describedBy, invalid: Boolean(error) }}>
        {children}
      </FieldContext.Provider>
      {hint && <p id={hintId} className="dc-hint">{hint}</p>}
      {error && <p id={errorId} className="dc-error" role="alert">{error}</p>}
    </div>
  )
}

export function TextInput({ className = '', ...props }) {
  const field = useContext(FieldContext)
  return (
    <input
      {...props}
      className={`dc-input ${className}`}
      aria-invalid={props['aria-invalid'] ?? (field?.invalid || undefined)}
      aria-describedby={props['aria-describedby'] ?? field?.describedBy}
    />
  )
}

export function SelectInput({ className = '', children, ...props }) {
  const field = useContext(FieldContext)
  return (
    <select
      {...props}
      className={`dc-select ${className}`}
      aria-invalid={props['aria-invalid'] ?? (field?.invalid || undefined)}
      aria-describedby={props['aria-describedby'] ?? field?.describedBy}
    >
      {children}
    </select>
  )
}

export function TextArea({ className = '', ...props }) {
  const field = useContext(FieldContext)
  return (
    <textarea
      {...props}
      className={`dc-textarea ${className}`}
      aria-invalid={props['aria-invalid'] ?? (field?.invalid || undefined)}
      aria-describedby={props['aria-describedby'] ?? field?.describedBy}
    />
  )
}
