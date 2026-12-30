import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CALLBACK_LOCALES,
  callbackCopy,
  resolveCallbackLocale,
} from '../../src/shared/callback-copy.js'

test('callback locale resolution follows the DSH Accept-Language value', () => {
  assert.equal(resolveCallbackLocale('zh-CN,zh;q=0.9'), 'zh')
  assert.equal(resolveCallbackLocale('zh-Hant'), 'zh-Hant')
  assert.equal(resolveCallbackLocale('zh-TW'), 'zh-Hant')
  assert.equal(resolveCallbackLocale('en-US'), 'en')
  assert.equal(resolveCallbackLocale('pt-BR'), 'pt')
  assert.equal(resolveCallbackLocale('ar'), 'ar')
  assert.equal(resolveCallbackLocale(''), 'en')
  assert.equal(resolveCallbackLocale('unknown-XX'), 'en')
})

test('every supported locale has complete callback copy for both outcomes', () => {
  for (const locale of CALLBACK_LOCALES) {
    for (const ok of [true, false]) {
      const copy = callbackCopy(locale, ok, '星桥智能体')
      assert.equal(copy.locale, locale)
      assert.ok(copy.title.trim().length > 0)
      assert.ok(copy.description.trim().length > 0)
      assert.equal(copy.brand, '星桥智能体')
      assert.ok(copy.description.includes('星桥智能体'))
      assert.ok(copy.closingIn.includes('{seconds}'))
      assert.ok(copy.closingNow.trim().length > 0)
      assert.ok(copy.closeFallback.trim().length > 0)
      assert.equal(copy.description.includes('DeepSeek Harness'), false)
    }
  }
  const zh = callbackCopy('zh-CN', true)
  assert.equal(zh.htmlLang, 'zh-CN')
  assert.equal(zh.title, '授权已完成')
  assert.equal(zh.rtl, false)
  assert.equal(zh.brand, '应用')
  assert.equal(callbackCopy('ar', true).rtl, true)
  assert.equal(callbackCopy('zh-TW', false).title, '授權未完成')
})
