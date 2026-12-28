import React, { useEffect, useState } from 'react'

import { assetUrl, isAssetRef } from '../api.js'

/** Resolve a managed asset through fetch so Desktop's file:// page can show it too. */
export function AssetImage({ value, alt = '', className = '' }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    setSrc('')
    if (!isAssetRef(value)) return undefined
    const controller = new AbortController()
    let objectUrl = ''
    fetch(assetUrl(value), { credentials: 'same-origin', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('asset')
        const blob = await response.blob()
        objectUrl = URL.createObjectURL(blob)
        setSrc(objectUrl)
      })
      .catch(() => { /* The caller shows a brand initial fallback. */ })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [value])
  if (!src) return null
  return <img className={className} src={src} alt={alt} />
}
