import { useSyncExternalStore } from 'react'

const emptySubscribe = () => () => {}
const emptySnapshot = () => null

/** Subscribe to the Host-backed account presence store. */
export function usePresenceSnapshot(presence) {
  return useSyncExternalStore(
    presence?.subscribe || emptySubscribe,
    presence?.getSnapshot || emptySnapshot,
    presence?.getSnapshot || emptySnapshot,
  )
}
