import test from 'node:test'
import assert from 'node:assert/strict'

import {
  localeDisplayName,
  localeDisplayNameParts,
  localeLocalizedName,
} from '../../src/shared/locale-names.js'
import { SUPPORTED_LOCALES } from '../../src/shared/constants.js'

test('language tags resolve to native-language display names', () => {
  assert.equal(localeDisplayName('zh-CN'), '简体中文')
  assert.equal(localeDisplayName('zh-Hans'), '简体中文')
  assert.equal(localeDisplayName('zh-Hant'), '繁體中文')
  assert.equal(localeDisplayName('zh-TW'), '繁體中文')
  assert.equal(localeDisplayName('en'), 'English')
  assert.equal(localeDisplayName('en-US'), 'English')
  assert.equal(localeDisplayName('ar'), 'العربية')
  assert.equal(localeDisplayName('pt-BR'), 'Português')
  assert.equal(localeDisplayName('xx-YY'), 'xx-YY')
  assert.equal(localeDisplayName(''), '')
  assert.equal(localeDisplayName(null), '')
  for (const locale of SUPPORTED_LOCALES) {
    assert.notEqual(localeDisplayName(locale), 'xx-YY')
    assert.ok(localeDisplayName(locale).trim().length > 0)
  }
})

test('language chips add the translated language name in the active UI locale', () => {
  assert.equal(localeLocalizedName('en', 'zh'), '英语')
  assert.deepEqual(localeDisplayNameParts('en', 'zh'), { native: 'English', localized: '英语' })
  assert.deepEqual(localeDisplayNameParts('ja', 'en'), { native: '日本語', localized: 'Japanese' })
  assert.deepEqual(localeDisplayNameParts('zh-CN', 'zh'), { native: '简体中文', localized: '' })
  assert.deepEqual(localeDisplayNameParts('zh-Hant', 'zh'), { native: '繁體中文', localized: '' })
  assert.deepEqual(localeDisplayNameParts('en', 'en'), { native: 'English', localized: '' })
  assert.deepEqual(localeDisplayNameParts('ar', 'zh'), { native: 'العربية', localized: '阿拉伯语' })
})
