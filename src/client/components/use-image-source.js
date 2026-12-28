import { useEffect, useState } from 'react'

import { usableImageRef } from '../../shared/branding.js'
import { assetUrl, isAssetRef } from '../api.js'

/**
 * Resolve a configured image to something an <img> can load.
 * Managed assets are fetched as blobs (so Desktop file:// pages work too);
 * validated remote URLs are used directly.
 */
export function useImageSource(value) {
  const ref = usableImageRef(value)
  const direct = ref && !isAssetRef(ref) ? ref : ''
  const [resolved, setResolved] = useState({ ref: '', src: '' })

  useEffect(() => {
    if (!ref || !isAssetRef(ref)) return undefined
    setResolved({ ref, src: '' })
    const controller = new AbortController()
    let objectUrl = ''
    fetch(assetUrl(ref), { credentials: 'same-origin', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('asset')
        const blob = await response.blob()
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setResolved((current) => (current.ref === ref ? { ref, src: objectUrl } : current))
      })
      .catch(() => { /* Callers fall back to the brand initial. */ })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [ref])

  if (direct) return direct
  return resolved.ref === ref ? resolved.src : ''
}
