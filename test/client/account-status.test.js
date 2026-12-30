import test from 'node:test'
import assert from 'node:assert/strict'

import { accountSyncLabel } from '../../src/client/account/status.js'

const t = (key, params = {}) => `${key}${params.revision == null ? '' : `:${params.revision}`}`

test('account sync label treats idle with a revision as successfully synced', () => {
  assert.equal(accountSyncLabel(t, { status: 'idle', revision: null }), 'account.sync.idle')
  assert.equal(accountSyncLabel(t, { status: 'idle', revision: 3 }), 'account.sync.ok:3')
  assert.equal(accountSyncLabel(t, { status: 'ok', revision: 4 }), 'account.sync.ok:4')
  assert.equal(accountSyncLabel(t, { status: 'syncing', revision: 4 }), 'account.sync.syncing')
  assert.equal(accountSyncLabel(t, { status: 'error', revision: 4 }), 'account.sync.error')
})
