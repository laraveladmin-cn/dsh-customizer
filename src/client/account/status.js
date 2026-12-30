/** Pure account-status labels shared by the account page and Node tests. */

export function accountSyncLabel(t, sync = {}) {
  if (sync.status === 'syncing') return t('account.sync.syncing')
  if (sync.status === 'error') return t('account.sync.error')
  if ((sync.status === 'ok' || (sync.status === 'idle' && sync.revision != null))
    && sync.revision != null) {
    return t('account.sync.ok', { revision: sync.revision })
  }
  return t('account.sync.idle')
}
