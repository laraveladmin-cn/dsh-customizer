import React, { useEffect, useRef, useState } from 'react'

import { Button, Notice } from './ui.jsx'

export function ServerDocsPanel({ t, docs }) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)
  const fallbackRef = useRef(null)
  const timerRef = useRef(0)
  const url = docs?.url || ''

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  function selectAllText(event) {
    const range = document.createRange()
    range.selectNodeContents(event.currentTarget)
    const selection = window.getSelection()
    if (!selection) return
    selection.removeAllRanges()
    selection.addRange(range)
  }

  async function copyText(text) {
    setFailed(false)
    let ok = false
    try {
      await navigator.clipboard.writeText(text)
      ok = true
    } catch {
      const area = fallbackRef.current
      if (area) {
        area.value = text
        area.focus()
        area.select()
        try { ok = document.execCommand('copy') } catch { ok = false }
        area.value = ''
        area.blur()
      }
    }
    if (!ok) {
      setCopied(false)
      setFailed(true)
      return
    }
    setCopied(true)
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setCopied(false), 2500)
  }

  return (
    <section className="dc-docs" aria-labelledby="dc-docs-title">
      <h3 id="dc-docs-title">{t('server.docsTitle')}</h3>
      <p className="dc-muted">{t('server.docsIntro')}</p>
      {url && (
        <div className="dc-doc-url-row">
          <div
            className="dc-input dc-doc-url"
            dir="ltr"
            role="textbox"
            aria-readonly="true"
            tabIndex={0}
            aria-label={t('server.docsUrlLabel')}
            onFocus={selectAllText}
          >
            {url}
          </div>
          <Button size="sm" variant="secondary" onClick={() => copyText(url)}>
            {copied ? t('button.copied') : t('button.copyDocsUrl')}
          </Button>
          <a className="dc-doc-open" href={url} target="_blank" rel="noreferrer noopener">
            {t('button.openDocs')}
          </a>
        </div>
      )}
      {copied && <Notice tone="success">{t('server.docsCopySuccess')}</Notice>}
      {failed && <Notice tone="warn">{t('server.docsCopyFailure')}</Notice>}
      {!url && !docs?.loading && <Notice tone="warn">{t('server.docsUnavailable')}</Notice>}
      <textarea ref={fallbackRef} className="dc-visually-hidden" tabIndex={-1} aria-hidden="true" readOnly />
    </section>
  )
}
