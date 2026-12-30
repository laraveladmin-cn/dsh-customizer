/** Thin wrapper over ctx.credentials keeping all plugin secrets in Host storage. */

import { isPlainObject } from '../../shared/localize.js'

export const CREDENTIAL_SCOPE = 'dsh-customizer'
export const OAUTH_RECORD_ID = 'oauth'
export const MODEL_RECORD_ID = 'model'

const KEY_SEGMENT = /^[a-z][a-z0-9-]*$/
const REF_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/

export function credentialRecordKey(id) {
  if (!KEY_SEGMENT.test(id)) throw new TypeError(`invalid credential record id "${id}"`)
  return `${CREDENTIAL_SCOPE}/${id}`
}

export function mcpCredentialRef(serverId) {
  const safe = String(serverId).toUpperCase().replace(/-/g, '_')
  const ref = `DSH_CUSTOMIZER_MCP_${safe}`
  if (!REF_PATTERN.test(ref)) throw new TypeError(`invalid MCP credential ref for "${serverId}"`)
  return ref
}

function parseGrant(record) {
  if (!record || record.kind !== 'grant' || !isPlainObject(record.payload)) return null
  return record.payload
}

export function createCredentialStore({ credentials, getCredentials } = {}) {
  const current = () => (typeof getCredentials === 'function' ? getCredentials() : credentials)

  function requireService() {
    const service = current()
    if (!service) throw new Error('credentials unavailable')
    return service
  }

  async function readGrant(id) {
    const service = current()
    if (!service) {
      const error = new Error('credentials service is unavailable')
      error.code = 'CREDENTIALS_UNAVAILABLE'
      throw error
    }
    const record = await service.readRecord(credentialRecordKey(id))
    return parseGrant(record)
  }

  /**
   * Serialized read-modify-write of one grant record. The mutation receives the
   * current payload (or null) and returns the next payload, or undefined to
   * leave the record untouched (or null to leave it absent).
   */
  async function modifyGrant(id, mutate) {
    const service = requireService()
    const key = credentialRecordKey(id)
    let result = null
    const returned = await service.modifyRecord(key, async (current) => {
      const payload = parseGrant(current)
      const next = await mutate(payload)
      if (next === undefined || next === null) {
        result = payload
        return undefined
      }
      result = next
      return { kind: 'grant', payload: next }
    })
    const after = parseGrant(returned)
    if (after) result = after
    return result
  }

  async function writeGrant(id, payload) {
    return modifyGrant(id, () => payload)
  }

  async function deleteGrant(id) {
    const service = current()
    if (!service) return
    await service.deleteRecord(credentialRecordKey(id))
  }

  async function setSecret(ref, value) {
    const service = requireService()
    if (!REF_PATTERN.test(ref)) throw new TypeError('invalid credential reference')
    await service.set(ref, value)
  }

  async function unsetSecret(ref) {
    const service = current()
    if (!service) return
    if (!REF_PATTERN.test(ref)) return
    await service.unset(ref)
  }

  return {
    readGrant,
    modifyGrant,
    writeGrant,
    deleteGrant,
    setSecret,
    unsetSecret,
    readOAuth: () => readGrant(OAUTH_RECORD_ID),
    modifyOAuth: (mutate) => modifyGrant(OAUTH_RECORD_ID, mutate),
    writeOAuth: (payload) => writeGrant(OAUTH_RECORD_ID, payload),
    deleteOAuth: () => deleteGrant(OAUTH_RECORD_ID),
    readModel: () => readGrant(MODEL_RECORD_ID),
    writeModel: (payload) => writeGrant(MODEL_RECORD_ID, payload),
    deleteModel: () => deleteGrant(MODEL_RECORD_ID),
  }
}
