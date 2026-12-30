import React from 'react'

import { apiErrorText } from '../text.js'
import { Button, Notice } from './ui.jsx'
import { ConfigSummary } from './ConfigSummary.jsx'
import { Modal } from './Modal.jsx'

const MODIFY_ID = 'dc-apply-dialog-modify'

/** Confirm a verified bootstrap result before replacing the applied config. */
export function ApplyPreviewDialog({
  t,
  activeLocale,
  preview,
  previewNotice,
  error,
  applying,
  verifying,
  onApply,
  onClose,
}) {
  return (
    <Modal
      title={t('server.previewTitle')}
      titleId="dc-apply-dialog-title"
      closeLabel={t('support.close')}
      onClose={onClose}
      busy={applying}
      initialFocusId={MODIFY_ID}
      className="dc-apply-dialog"
    >
      <p className="dc-muted dc-apply-dialog-note">{t('server.previewNote')}</p>
      {previewNotice}
      {error && (
        <Notice tone="error" title={t('server.errorTitle')}>{apiErrorText(t, error)}</Notice>
      )}
      <ConfigSummary
        t={t}
        config={preview.config}
        login={{ complete: true, missingKeys: [] }}
        activeLocale={activeLocale}
        source="server"
      />
      <div className="dc-actions dc-apply-dialog-actions">
        <Button
          variant="primary"
          busy={applying}
          disabled={verifying}
          onClick={onApply}
        >
          {applying ? t('button.applying') : t('button.apply')}
        </Button>
        <Button
          id={MODIFY_ID}
          variant="secondary"
          disabled={applying}
          onClick={onClose}
        >
          {t('button.editAddress')}
        </Button>
      </div>
    </Modal>
  )
}
