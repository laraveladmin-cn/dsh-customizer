import React, { useRef, useState } from 'react'

import { MAX_IMAGE_BYTES } from '../../shared/constants.js'
import { usableImageRef } from '../../shared/branding.js'
import { uploadAsset } from '../api.js'
import { isAssetRef } from '../api.js'
import { translateCode } from '../text.js'
import { useImageSource } from './use-image-source.js'
import { Button, Field, TextInput } from './ui.jsx'

const ACCEPT = {
  logo: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  favicon: '.png,.ico,.svg,image/png,image/x-icon,image/svg+xml',
}

export function ImageField({ t, kind, label, value = '', onChange, errorCode, disabled = false }) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [assetName, setAssetName] = useState('')
  const [failedSrc, setFailedSrc] = useState('')
  const inputRef = useRef(null)
  const id = `dc-image-${kind}`
  const hasAsset = isAssetRef(value)
  const previewRef = usableImageRef(value)
  const previewSrc = useImageSource(value)
  const urlValue = hasAsset ? '' : value
  const error = errorCode
    ? translateCode(t, errorCode)
    : uploadError ? translateCode(t, uploadError) : ''

  function handleUrl(event) {
    setUploadError('')
    setAssetName('')
    setFailedSrc('')
    onChange(event.target.value)
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadError('')
    setFailedSrc('')
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('IMAGE_TOO_LARGE')
      return
    }
    setUploading(true)
    try {
      const result = await uploadAsset({ file, kind })
      setAssetName(result.asset?.name || file.name)
      onChange(result.ref)
    } catch (error) {
      setUploadError(error?.code || 'API_UNAVAILABLE')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Field id={id} label={label} optional t={t} error={error}>
      <div className="dc-image-row">
        <TextInput
          id={id}
          type="url"
          dir="ltr"
          inputMode="url"
          spellCheck="false"
          autoComplete="off"
          placeholder={t(kind === 'logo' ? 'manual.logoPlaceholder' : 'manual.faviconPlaceholder')}
          value={urlValue}
          onChange={handleUrl}
          disabled={disabled || uploading}
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || uploading}
          busy={uploading}
          aria-label={t(kind === 'logo' ? 'manual.pickLogoAria' : 'manual.pickFaviconAria')}
        >
          {uploading ? t('common.uploading') : t('button.pickImage')}
        </Button>
        <input
          ref={inputRef}
          className="dc-visually-hidden"
          type="file"
          accept={ACCEPT[kind]}
          onChange={handleFile}
          tabIndex={-1}
        />
      </div>
      {previewRef && (
        <div className="dc-asset-row">
          {previewSrc && failedSrc !== previewSrc ? (
            <img
              src={previewSrc}
              alt={t(kind === 'logo' ? 'manual.imagePreviewLogoAlt' : 'manual.imagePreviewFaviconAlt')}
              className="dc-asset-thumb"
              onError={() => setFailedSrc(previewSrc)}
            />
          ) : (
            <span className="dc-asset-thumb dc-asset-thumb-fallback" aria-hidden="true">
              {failedSrc && failedSrc === previewSrc ? '!' : ''}
            </span>
          )}
          <span className="dc-asset-name" dir="auto">
            {hasAsset ? (assetName || t('manual.localAsset')) : value.trim()}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => { setAssetName(''); setUploadError(''); setFailedSrc(''); onChange('') }}
            disabled={disabled || uploading}
          >
            {t('button.remove')}
          </Button>
        </div>
      )}
    </Field>
  )
}
