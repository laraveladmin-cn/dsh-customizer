import test from 'node:test'
import assert from 'node:assert/strict'

import {
  inspectCallbackUrl,
  registerCallbackListener,
} from '../../src/host/auth/callback.js'
import { createFakeWebRequests, makeRequest, makeResponse } from '../helpers/account-fakes.js'

const ORIGIN = 'http://127.0.0.1:51040'
const PATH = '/dsh-customizer/oauth/callback'
const STATE = 's'.repeat(43)

async function invoke(listener, req) {
  const res = makeResponse()
  let nextCalled = false
  await listener(req, res, async () => { nextCalled = true })
  return { res, nextCalled }
}

test('inspectCallbackUrl accepts only one state and one code/error', () => {
  const base = new URL(`${ORIGIN}${PATH}`)
  base.searchParams.set('state', STATE)
  base.searchParams.set('code', 'auth-code')
  assert.deepEqual(inspectCallbackUrl(base, { state: STATE }), { ok: true, kind: 'code', code: 'auth-code' })

  const denied = new URL(`${ORIGIN}${PATH}`)
  denied.searchParams.set('state', STATE)
  denied.searchParams.set('error', 'access_denied')
  denied.searchParams.set('error_description', 'user said no')
  assert.equal(inspectCallbackUrl(denied, { state: STATE }).ok, true)

  const duplicateCode = new URL(`${ORIGIN}${PATH}`)
  duplicateCode.searchParams.append('state', STATE)
  duplicateCode.searchParams.append('code', 'a')
  duplicateCode.searchParams.append('code', 'b')
  assert.equal(inspectCallbackUrl(duplicateCode, { state: STATE }).status, 400)

  const duplicateState = new URL(`${ORIGIN}${PATH}`)
  duplicateState.searchParams.append('state', STATE)
  duplicateState.searchParams.append('state', STATE)
  duplicateState.searchParams.set('code', 'a')
  assert.equal(inspectCallbackUrl(duplicateState, { state: STATE }).status, 400)

  const both = new URL(`${ORIGIN}${PATH}`)
  both.searchParams.set('state', STATE)
  both.searchParams.set('code', 'a')
  both.searchParams.set('error', 'access_denied')
  assert.equal(inspectCallbackUrl(both, { state: STATE }).status, 400)

  const wrongState = new URL(`${ORIGIN}${PATH}`)
  wrongState.searchParams.set('state', 'x'.repeat(43))
  wrongState.searchParams.set('code', 'a')
  assert.equal(inspectCallbackUrl(wrongState, { state: STATE }).status, 400)

  const extra = new URL(`${ORIGIN}${PATH}`)
  extra.searchParams.set('state', STATE)
  extra.searchParams.set('code', 'a')
  extra.searchParams.set('access_token', 'leak')
  assert.equal(inspectCallbackUrl(extra, { state: STATE }).status, 400)

  const missing = new URL(`${ORIGIN}${PATH}`)
  missing.searchParams.set('state', STATE)
  assert.equal(inspectCallbackUrl(missing, { state: STATE }).status, 400)
})

test('callback listener matches exact host/path, validates GET/state and removes itself when complete', async () => {
  const fake = createFakeWebRequests()
  const abort = new AbortController()
  let current = true
  let results = []
  const listenerRef = { fn: null, disposed: false }
  const listener = registerCallbackListener({
    onWebRequest: (fn) => {
      const dispose = fake.onWebRequest(fn)
      listenerRef.fn = fn
      return () => {
        listenerRef.disposed = true
        dispose()
      }
    },
    callbackOrigin: ORIGIN,
    callbackPath: PATH,
    state: STATE,
    signal: abort.signal,
    isCurrent: () => current,
    onResult: async (result) => {
      results.push(result)
      return { ok: true }
    },
  })

  const foreignHost = await invoke(listenerRef.fn, makeRequest({
    url: `${PATH}?state=${STATE}&code=a`,
    headers: { host: '127.0.0.1:9999' },
  }))
  assert.equal(foreignHost.nextCalled, true)
  assert.equal(foreignHost.res.status, null)

  const otherPath = await invoke(listenerRef.fn, makeRequest({ url: '/other' }))
  assert.equal(otherPath.nextCalled, true)

  const wrongMethod = await invoke(listenerRef.fn, makeRequest({
    url: `${PATH}?state=${STATE}&code=a`,
    method: 'POST',
  }))
  assert.equal(wrongMethod.res.status, 400)

  const wrongState = await invoke(listenerRef.fn, makeRequest({
    url: `${PATH}?state=${'x'.repeat(43)}&code=a`,
  }))
  assert.equal(wrongState.res.status, 400)
  assert.equal(fake.listeners.size, 1)

  const okReq = makeRequest({ url: `${PATH}?state=${STATE}&code=secret-code-123` })
  const ok = await invoke(listenerRef.fn, okReq)
  assert.equal(ok.res.status, 200)
  assert.equal(ok.nextCalled, false)
  assert.deepEqual(results, [{ code: 'secret-code-123' }])
  assert.equal(listenerRef.disposed, true)
  assert.equal(fake.listeners.size, 0)
  assert.equal(ok.res.headers['cache-control'], 'no-store')
  assert.match(ok.res.headers['content-security-policy'], /frame-ancestors 'none'/)
  assert.equal(ok.res.body.includes('secret-code-123'), false)
  assert.equal(ok.res.body.includes(STATE), false)

  // A held listener invoked after completion must reject as no longer active.
  const late = await invoke(listenerRef.fn, makeRequest({ url: `${PATH}?state=${STATE}&code=late` }))
  assert.equal(late.res.status, 410)
  assert.deepEqual(results, [{ code: 'secret-code-123' }])

  // Cancelled attempt rejects even if a stale reference still runs.
  const secondAbort = new AbortController()
  const secondRef = { fn: null }
  const second = registerCallbackListener({
    onWebRequest: (fn) => {
      secondRef.fn = fn
      return () => {}
    },
    callbackOrigin: ORIGIN,
    callbackPath: PATH,
    state: STATE,
    signal: secondAbort.signal,
    isCurrent: () => !secondAbort.signal.aborted,
    onResult: async () => ({ ok: true }),
  })
  secondAbort.abort()
  const cancelled = await invoke(secondRef.fn, makeRequest({ url: `${PATH}?state=${STATE}&code=x` }))
  assert.equal(cancelled.res.status, 410)
  second.dispose()
  listener.dispose()
})

test('error callbacks are forwarded without echoing query values into the page', async () => {
  const fake = createFakeWebRequests()
  const seen = []
  let held = null
  const reg = registerCallbackListener({
    onWebRequest: (fn) => {
      held = fn
      return fake.onWebRequest(fn)
    },
    callbackOrigin: ORIGIN,
    callbackPath: PATH,
    state: STATE,
    signal: new AbortController().signal,
    isCurrent: () => true,
    onResult: async (result) => {
      seen.push(result)
      return { ok: false }
    },
  })
  const response = await invoke(held, makeRequest({
    url: `${PATH}?state=${STATE}&error=access_denied&error_description=private-detail`,
  }))
  assert.equal(response.res.status, 200)
  assert.equal(seen.length, 1)
  assert.equal(seen[0].error, 'access_denied')
  assert.equal(response.res.body.includes('private-detail'), false)
  assert.equal(response.res.body.includes(STATE), false)
  reg.dispose()
})

test('callback success and failure pages follow the DSH locale and expose themed status markup', async () => {
  async function runPage({ acceptLanguage, ok, brandName = '星桥智能体' }) {
    const fake = createFakeWebRequests()
    let held = null
    const reg = registerCallbackListener({
      onWebRequest: (fn) => {
        held = fn
        return fake.onWebRequest(fn)
      },
      callbackOrigin: ORIGIN,
      callbackPath: PATH,
      state: STATE,
      acceptLanguage,
      brandName,
      signal: new AbortController().signal,
      isCurrent: () => true,
      onResult: async () => ({ ok }),
    })
    const response = await invoke(held, makeRequest({
      url: `${PATH}?state=${STATE}&code=a`,
    }))
    reg.dispose()
    return response.res
  }

  const zh = await runPage({ acceptLanguage: 'zh-CN', ok: true })
  assert.equal(zh.status, 200)
  assert.match(zh.body, /<html lang="zh-CN" dir="ltr">/)
  assert.match(zh.body, /授权已完成/)
  assert.match(zh.body, /<p class="brand">星桥智能体<\/p>/)
  assert.match(zh.body, /返回\s*星桥智能体/)
  assert.match(zh.body, /10 秒后自动关闭此窗口/)
  assert.match(zh.body, /正在关闭此窗口/)
  assert.match(zh.body, /未能自动关闭，请手动关闭此标签页。/)
  assert.match(zh.body, /Date\.now\(\)\+10000/)
  assert.match(zh.body, /<script nonce="[^"]+">/)
  assert.match(zh.body, /window\.close\(\)/)
  assert.equal(zh.body.includes("textContent='';"), false)
  assert.match(zh.body, /class="mark"/)
  assert.match(zh.body, /class="card"/)
  assert.equal(zh.body.includes('Authorization complete'), false)
  assert.equal(zh.body.includes('DeepSeek Harness'), false)

  const ja = await runPage({ acceptLanguage: 'ja', ok: false })
  assert.match(ja.body, /認証が完了しませんでした/)
  assert.equal(ja.body.includes('dc-countdown'), false)
  assert.match(ja.body, /class="is-failure"/)
  assert.equal(ja.body.includes('授权未完成'), false)

  const ar = await runPage({ acceptLanguage: 'ar', ok: true })
  assert.match(ar.body, /<html lang="ar" dir="rtl">/)
  assert.match(ar.body, /اكتمل التفويض/)
})
