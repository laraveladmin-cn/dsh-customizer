/** Dynamic, public-slot registration of the configured brand occupants. */

import { createBrandingComponents } from './BrandingSlots.jsx'
import { registerBrandSlots } from './occupant.js'

export function registerBrandingSlots(ctx, runtime) {
  return registerBrandSlots(ctx, runtime, createBrandingComponents(runtime))
}
