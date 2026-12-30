import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { logoutAccount, notifyAccountChanged } from '../api.js'
import { useImageSource } from '../components/use-image-source.js'
import { AccountIcon } from './AccountIcon.jsx'
import { AccountLoginDialog } from './AccountLoginDialog.jsx'
import { usePresenceSnapshot } from './use-presence.js'
import { useAccountLogin } from './use-account-login.js'
import css from '../styles/account.css'

function MoreIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <circle cx="5" cy="12" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="19" cy="12" r="1.7" />
    </svg>
  )
}

function SettingsIcon({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
    </svg>
  )
}

function LogoutIcon({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M10 5H5.5A1.5 1.5 0 0 0 4 6.5v11A1.5 1.5 0 0 0 5.5 19H10" />
      <path d="M15 8l4 4-4 4" />
      <path d="M19 12H9" />
    </svg>
  )
}

/**
 * Custom sidebar entry following DSH's own settings.launcher logic:
 * signed-out users get the ellipsis “More” menu with a sign-in entry, while
 * signed-in users get the avatar/name menu with account and sign-out actions.
 */
export function AccountLauncher({
  t,
  wide,
  settingsOpen = false,
  settingsShortcut,
  openSettings,
  branding,
  presence,
  locale,
}) {
  const snapshot = usePresenceSnapshot(presence)
  const signedIn = Boolean(snapshot?.ready && snapshot?.authorized)
  const account = signedIn ? snapshot?.account : null
  const brandName = typeof branding?.name === 'string' ? branding.name.trim() : ''
  const label = signedIn
    ? (account?.displayName?.trim() || brandName || t('account.nav'))
    : t('account.launcher.more')
  const avatarSrc = useImageSource(account?.avatarUrl || '')
  const [avatarFailed, setAvatarFailed] = useState('')
  const [open, setOpen] = useState(false)
  const [menuPos, setMenuPos] = useState(null)
  const [busy, setBusy] = useState(false)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const menuLabel = t('account.launcher.menu')
  const shortcut = settingsShortcut?.keys?.length ? settingsShortcut.keys.join('+') : ''
  const login = useAccountLogin({ locale })

  useEffect(() => {
    setOpen(false)
    setMenuPos(null)
  }, [signedIn])

  useEffect(() => {
    if (settingsOpen) {
      setOpen(false)
      setMenuPos(null)
    }
  }, [settingsOpen])

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false)
        setMenuPos(null)
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [open])

  useLayoutEffect(() => {
    if (!open) return undefined
    const place = () => {
      const trigger = triggerRef.current
      const menu = menuRef.current
      if (!trigger || !menu || typeof window === 'undefined') return
      const triggerRect = trigger.getBoundingClientRect()
      const menuRect = menu.getBoundingClientRect()
      const direction = window.getComputedStyle?.(trigger).direction || 'ltr'
      const rawLeft = direction === 'rtl' ? triggerRect.right - menuRect.width : triggerRect.left
      const left = Math.max(12, Math.min(rawLeft, window.innerWidth - menuRect.width - 12))
      const bottom = Math.max(12, window.innerHeight - triggerRect.top + 4)
      setMenuPos((current) => (
        current && Math.abs(current.left - left) < 0.5 && Math.abs(current.bottom - bottom) < 0.5
          ? current
          : { left, bottom }
      ))
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, signedIn])

  useEffect(() => {
    if (!open) return
    const first = menuRef.current?.querySelector('[role="menuitem"]:not(:disabled)')
    first?.focus?.()
  }, [open])

  function focusTrigger() {
    if (typeof window === 'undefined') return
    window.requestAnimationFrame(() => triggerRef.current?.focus())
  }

  function closeMenu(focus = false) {
    setOpen(false)
    setMenuPos(null)
    if (focus) focusTrigger()
  }

  function toggleMenu() {
    if (open) {
      closeMenu()
      return
    }
    const trigger = triggerRef.current
    if (trigger && typeof window !== 'undefined') {
      const triggerRect = trigger.getBoundingClientRect()
      const direction = window.getComputedStyle?.(trigger).direction || 'ltr'
      const initialWidth = 156
      const rawLeft = direction === 'rtl' ? triggerRect.right - initialWidth : triggerRect.left
      setMenuPos({
        left: Math.max(12, Math.min(rawLeft, window.innerWidth - initialWidth - 12)),
        bottom: Math.max(12, window.innerHeight - triggerRect.top + 4),
      })
    }
    setOpen(true)
  }

  async function signOut() {
    if (busy) return
    setBusy(true)
    try {
      await logoutAccount()
      notifyAccountChanged()
    } catch {
      openSettings?.('dsh-customizer-account')
    } finally {
      setBusy(false)
    }
  }

  function select(id) {
    closeMenu()
    if (id === 'settings') {
      focusTrigger()
      openSettings?.()
      return
    }
    if (id === 'login') {
      focusTrigger()
      void login.begin()
      return
    }
    if (id === 'account') {
      focusTrigger()
      openSettings?.('dsh-customizer-account')
      return
    }
    if (id === 'logout') {
      focusTrigger()
      void signOut()
    }
  }

  function onMenuKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeMenu(true)
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      closeMenu(true)
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const items = menuRef.current
      ? [...menuRef.current.querySelectorAll('[role="menuitem"]:not(:disabled)')]
      : []
    if (items.length === 0) return
    const index = items.indexOf(document.activeElement)
    let next = index
    if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    else if (event.key === 'ArrowDown') next = (index + 1) % items.length
    else next = (index - 1 + items.length) % items.length
    items[next]?.focus()
  }

  function onTriggerKeyDown(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    if (!open) toggleMenu()
  }

  const items = signedIn
    ? [
        { id: 'settings', label: t('account.launcher.settings'), icon: <SettingsIcon />, shortcut },
        { id: 'account', label: t('account.nav'), icon: <AccountIcon size={14} /> },
        {
          id: 'logout',
          label: t('account.action.logout'),
          icon: <LogoutIcon />,
          danger: true,
          disabled: busy,
        },
      ]
    : [
        { id: 'settings', label: t('account.launcher.settings'), icon: <SettingsIcon />, shortcut },
        { id: 'login', label: t('account.launcher.signIn'), icon: <AccountIcon size={14} /> },
      ]

  return (
    <>
      <style>{css}</style>
      <div
        ref={rootRef}
        className="dc-account-launcher-root"
        data-inset={signedIn && wide ? 'true' : 'false'}
      >
        <button
          ref={triggerRef}
          type="button"
          className="dc-account-launcher-trigger"
          data-collapsed={!wide}
          data-signed-out={!signedIn}
          aria-label={menuLabel}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={toggleMenu}
          onKeyDown={onTriggerKeyDown}
        >
          {signedIn ? (
            <span className="dc-account-launcher-avatar" aria-hidden="true">
              {avatarSrc && avatarFailed !== avatarSrc ? (
                <img src={avatarSrc} alt="" onError={() => setAvatarFailed(avatarSrc)} />
              ) : (
                <AccountIcon size={16} />
              )}
            </span>
          ) : (
            <MoreIcon size={14} />
          )}
          {wide && <span className="dc-account-launcher-label">{label}</span>}
        </button>
        {open && (
          <div
            ref={menuRef}
            className="dc-account-launcher-menu"
            role="menu"
            aria-label={menuLabel}
            data-signed-out={!signedIn}
            style={{
              left: menuPos?.left ?? 0,
              bottom: menuPos?.bottom ?? 0,
              visibility: menuPos ? 'visible' : 'hidden',
            }}
            onKeyDown={onMenuKeyDown}
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className="dc-account-launcher-item"
                data-danger={item.danger ? 'true' : undefined}
                disabled={Boolean(item.disabled)}
                onClick={() => select(item.id)}
              >
                <span className="dc-account-launcher-item-icon">{item.icon}</span>
                <span className="dc-account-launcher-item-label">{item.label}</span>
                {item.shortcut && (
                  <span className="dc-account-launcher-shortcut" aria-hidden="true">{item.shortcut}</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      <AccountLoginDialog
        t={t}
        locale={locale}
        open={login.open}
        phase={login.phase}
        authorizationUrl={login.authorizationUrl}
        error={login.error}
        onDismiss={login.dismiss}
        onRetry={login.retry}
      />
    </>
  )
}
