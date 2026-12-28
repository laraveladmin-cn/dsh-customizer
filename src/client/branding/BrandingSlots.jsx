import React, { useState, useSyncExternalStore } from 'react'

import { useImageSource } from '../components/use-image-source.js'

const selectColorScheme = (theme) => (theme?.active?.colorScheme === 'dark' ? 'dark' : 'light')
const noTheme = () => 'light'

function useBranding(runtime) {
  return useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getSnapshot)
}

function fallbackStyle(size) {
  return {
    width: size,
    height: size,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Math.max(4, Math.round(size * 0.28)),
    background: 'var(--dsw-alias-brand-primary)',
    color: 'var(--dsw-alias-label-on-color)',
    fontSize: Math.max(11, Math.round(size * 0.5)),
    fontWeight: 700,
    lineHeight: 1,
    letterSpacing: 0,
    fontFamily: 'inherit',
    userSelect: 'none',
  }
}

function Mark({ runtime, surface, size, useTheme = noTheme }) {
  const snapshot = useBranding(runtime)
  const scheme = useTheme(selectColorScheme)
  const value = snapshot.configured
    ? (scheme === 'dark'
        ? snapshot.logo.dark || snapshot.logo.light
        : snapshot.logo.light || snapshot.logo.dark)
    : ''
  const src = useImageSource(value)
  const [failedSrc, setFailedSrc] = useState('')
  const px = Number.isFinite(size) && size > 0 ? Math.round(size) : 24

  if (!snapshot.configured) return null
  return (
    <span
      data-dsh-customizer-brand={surface}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 'none',
        width: px,
        height: px,
        minWidth: px,
      }}
    >
      {src && failedSrc !== src ? (
        <img
          src={src}
          width={px}
          height={px}
          alt=""
          draggable={false}
          decoding="async"
          onError={() => setFailedSrc(src)}
          style={{
            display: 'block',
            width: px,
            height: px,
            objectFit: 'contain',
            borderRadius: Math.max(2, Math.round(px * 0.18)),
          }}
        />
      ) : (
        <span aria-hidden="true" style={fallbackStyle(px)}>{snapshot.initial || '·'}</span>
      )}
    </span>
  )
}

function Name({ runtime }) {
  const snapshot = useBranding(runtime)
  if (!snapshot.configured) return null
  return (
    <span
      data-dsh-customizer-brand="sidebar-name"
      title={snapshot.name}
      style={{
        display: 'block',
        maxWidth: '100%',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        fontSize: 17,
        fontWeight: 600,
        lineHeight: '24px',
        letterSpacing: '0.01em',
        color: 'var(--dsw-alias-label-primary)',
      }}
    >
      {snapshot.name}
    </span>
  )
}

function Headline({ runtime, children }) {
  const snapshot = useBranding(runtime)
  if (!snapshot.configured || !snapshot.heroHeadline) return children ?? null
  return (
    <span data-dsh-customizer-brand="hero-headline">{snapshot.heroHeadline}</span>
  )
}

/** Create the brand occupant components bound to one runtime instance. */
export function createBrandingComponents(runtime) {
  return {
    SidebarBrandMark: (props) => <Mark runtime={runtime} surface="sidebar-mark" {...props} />,
    SidebarBrandName: () => <Name runtime={runtime} />,
    HeroBrandMark: (props) => <Mark runtime={runtime} surface="hero-mark" {...props} />,
    HeroHeadline: (props) => <Headline runtime={runtime} {...props} />,
  }
}
