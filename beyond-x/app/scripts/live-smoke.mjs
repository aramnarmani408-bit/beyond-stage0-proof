#!/usr/bin/env node
/**
 * Safe live smoke check. READ-ONLY by default and by design: it only
 * sends GET /health requests. It creates no guest session, consumes no
 * generation cap, writes no project/message, and needs no secret.
 *
 * Optional environment overrides:
 *   BEYOND_GATEWAY_ORIGIN=https://...
 *   BEYOND_BACKEND_BASE=https://...
 *   BEYOND_SMOKE_TIMEOUT_MS=8000
 */
const gateway = (process.env.BEYOND_GATEWAY_ORIGIN || 'https://beyond-build-gateway.aramnarmani408.workers.dev').replace(/\/$/, '')
const backend = (process.env.BEYOND_BACKEND_BASE || 'https://beyondx-backend.aramnarmani408.workers.dev').replace(/\/$/, '')
const timeoutMs = Math.max(1000, Number(process.env.BEYOND_SMOKE_TIMEOUT_MS) || 8000)

async function check(name, url) {
  const started = Date.now()
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await response.text()
    let body = null
    try { body = JSON.parse(text) } catch { /* reported below */ }
    const ok = response.ok && body !== null && typeof body === 'object'
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} GET /health -> ${response.status} (${Date.now() - started} ms)`)
    return ok
  } catch (error) {
    console.log(`FAIL ${name} GET /health -> ${error instanceof Error ? error.message : String(error)}`)
    return false
  }
}

const results = [
  await check('gateway', `${gateway}/health`),
  await check('backend', `${backend}/health`),
]
console.log(`Live smoke (read-only): ${results.filter(Boolean).length}/${results.length} passed`)
process.exit(results.every(Boolean) ? 0 : 1)
