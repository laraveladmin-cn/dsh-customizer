import React from 'react'

import { useImageSource } from './use-image-source.js'

/** Resolve a managed asset through fetch so Desktop's file:// page can show it too. */
export function AssetImage({ value, alt = '', className = '' }) {
  const src = useImageSource(value)
  if (!src) return null
  return <img className={className} src={src} alt={alt} />
}
