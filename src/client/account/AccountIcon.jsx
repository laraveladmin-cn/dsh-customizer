import React from 'react'

/** Generic account glyph shared by the settings item and the custom sidebar entry. */
export function AccountIcon({ size = 16, active = false }) {
  const dimension = Number.isFinite(size) && size > 0 ? Math.round(size) : 16
  return (
    <svg
      width={dimension}
      height={dimension}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 1.8 : 1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 19c.8-3.2 3.5-5 7-5s6.2 1.8 7 5" />
    </svg>
  )
}
