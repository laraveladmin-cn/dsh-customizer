import React, { useRef, useState } from 'react'

import { MAX_IMAGE_BYTES } from '../../shared/constants.js'
import { uploadAsset } from '../api.js'
import { isAssetRef } from '../api.js'
import { translateCode } from '../text.js'
import { AssetImage } from './AssetImage.jsx'
import { Button, Field, TextInput } from './ui.jsx'

const ACCEPT = {
  logo: '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp',
  favicon: '.png,.ico,.svg,image/png,image/x-icon,image/svg+xml',
}

export function ImageField({ t, kind, label, value = '', onChange, errorCode, disabled = false }) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [assetName, setAssetName] = useState('')
  const inputRef = useRef(null)
  const id = `dc-image-${kind}`
  const hasAsset = isAssetRef(value)
  const urlValue = hasAsset ? '' : value
  const error = errorCode
    ? translateCode(t, errorCode)
    : uploadError ? translateCode(t, uploadError) : ''

  function handleUrl(event) {
    setUploadError('')
    setAssetName('')
    onChange(event.target.value)
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadError('')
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
      {hasAsset && (
        <div className="dc-asset-row">
          <AssetImage
            value={value}
            alt={t(kind === 'logo' ? 'manual.imagePreviewLogoAlt' : 'manual.imagePreviewFaviconAlt')}
            className="dc-asset-thumb"
          />
          <span className="dc-asset-name">{assetName || t('manual.localAsset')}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => { setAssetName(''); setUploadError(''); onChange('') }}
            disabled={disabled || uploading}
          >
            {t('button.remove')}
          </Button>
        </div>
      )}
    </Field>
  )
}
