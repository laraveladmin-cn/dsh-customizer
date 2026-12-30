import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { Button } from './ui.jsx'

const REPO_URL = 'https://github.com/laraveladmin-cn/dsh-customizer'
const NPM_URL = 'https://www.npmjs.com/package/@laraveladmin/dsh-customizer'
const QQ_GROUP = '391528810'
const CHANNELS = [
  {
    id: 'alipay',
    key: 'support.alipay',
    image: 'https://www.laraveladmin.cn/dist/img/alipay.jpg',
  },
  {
    id: 'wechat',
    key: 'support.wechat',
    image: 'https://www.laraveladmin.cn/dist/img/wxpay-2026.jpg',
  },
]

export function SupportPanel({ t, version }) {
  const [open, setOpen] = useState(false)
  const [zoom, setZoom] = useState(null)
  const closeRef = useRef(null)
  const dialogRef = useRef(null)
  const zoomRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (zoom) closeZoom()
        else closeSupport()
        return
      }
      if (event.key !== 'Tab') return
      const root = zoom ? zoomRef.current : dialogRef.current
      if (!root) return
      const focusable = [...root.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')]
      if (focusable.length === 0) {
        event.preventDefault()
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
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, zoom])

  useEffect(() => {
    if (!open) return
    window.requestAnimationFrame(() => closeRef.current?.focus())
  }, [open])

  function closeSupport() {
    setZoom(null)
    setOpen(false)
    window.requestAnimationFrame(() => document.getElementById('dc-support-trigger')?.focus())
  }

  function closeZoom() {
    const channelId = zoom?.id
    setZoom(null)
    if (channelId) {
      window.requestAnimationFrame(() => document.getElementById(`dc-support-channel-${channelId}`)?.focus())
    }
  }

  const portal = (node) => (
    typeof document !== 'undefined' && document.body ? createPortal(node, document.body) : node
  )

  return (
    <section className="dc-support" aria-label={t('support.entry')}>
      <div className="dc-support-bar">
        <Button
          id="dc-support-trigger"
          size="sm"
          variant="ghost"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          {t('support.entry')}
        </Button>
        {version && <span className="dc-support-version">{t('support.version')} {version}</span>}
      </div>
      {open && portal(
        <div className="dc-support-overlay" onClick={closeSupport}>
          <div
            ref={dialogRef}
            className="dc-support-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dc-support-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dc-support-head">
              <h3 id="dc-support-title">{t('support.title')}</h3>
              <button
                ref={closeRef}
                type="button"
                className="dc-support-close"
                aria-label={t('support.close')}
                title={t('support.close')}
                onClick={closeSupport}
              >
                ×
              </button>
            </div>
            <p className="dc-muted">{t('support.hint')}</p>
            <div className="dc-support-channels">
              {CHANNELS.map((channel) => {
                const label = t(channel.key)
                return (
                  <button
                    key={channel.id}
                    id={`dc-support-channel-${channel.id}`}
                    type="button"
                    className="dc-support-channel"
                    aria-label={t('support.qrAlt', { channel: label })}
                    title={t('support.qrAlt', { channel: label })}
                    onClick={() => setZoom(channel)}
                  >
                    <img
                      src={channel.image}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                    <span>{label}</span>
                  </button>
                )
              })}
            </div>
            <div className="dc-support-links">
              <span>{t('support.qqGroup', { group: QQ_GROUP })}</span>
              <a href={REPO_URL} target="_blank" rel="noreferrer noopener">{t('support.repo')}</a>
              <a href={NPM_URL} target="_blank" rel="noreferrer noopener">{t('support.npm')}</a>
            </div>
          </div>
        </div>,
      )}
      {zoom && portal(
        <div
          ref={zoomRef}
          className="dc-support-zoom"
          role="dialog"
          aria-modal="true"
          aria-label={t(zoom.key)}
          onClick={closeZoom}
        >
          <div className="dc-support-zoom-card" onClick={(event) => event.stopPropagation()}>
            <img src={zoom.image} alt={t('support.qrAlt', { channel: t(zoom.key) })} referrerPolicy="no-referrer" />
            <div className="dc-support-zoom-bar">
              <span>{t(zoom.key)}</span>
              <Button size="sm" variant="secondary" autoFocus onClick={closeZoom}>
                {t('support.close')}
              </Button>
            </div>
          </div>
        </div>,
      )}
    </section>
  )
}
