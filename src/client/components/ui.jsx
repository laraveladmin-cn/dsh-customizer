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
  return (
    <svg
      className="dc-spinner"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      strokeWidth="1"
      aria-hidden="true"
      data-icon="loading-outline"
    >
      <path
        vectorEffect="non-scaling-stroke"
        d="M12.596 12.596C11.687 13.5049 10.5288 14.1239 9.26798 14.3747C8.00716 14.6255 6.70028 14.4968 5.51261 14.0048C4.32494 13.5129 3.30981 12.6798 2.59557 11.611C1.88134 10.5421 1.50008 9.2855 1.5 7.99998C1.50008 6.71446 1.88134 5.45783 2.59557 4.38898C3.30981 3.32013 4.32494 2.48707 5.51261 1.99513C6.70028 1.50319 8.00716 1.37447 9.26798 1.62524C10.5288 1.87602 11.687 2.49502 12.596 3.40398"
        stroke="currentColor"
      />
    </svg>
  )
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
