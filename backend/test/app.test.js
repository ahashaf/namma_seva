import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/app.js'

/**
 * App-level tests. These intentionally run without MongoDB: they cover the
 * health check, request validation (which fails before any database access)
 * and the CORS allowlist.
 */

let server
let base

test.before(async () => {
  server = createApp().listen(0)
  await once(server, 'listening')
  base = `http://127.0.0.1:${server.address().port}`
})

test.after(() => new Promise((resolve) => server.close(resolve)))

test('GET /api/health reports a degraded state when the database is not connected', async () => {
  const response = await fetch(`${base}/api/health`)
  const body = await response.json()

  assert.equal(response.status, 503)
  assert.equal(body.success, false)
  assert.equal(body.data.status, 'degraded')
  assert.ok('database' in body.data)
})

test('POST /api/citizens rejects invalid details before touching the database', async () => {
  const response = await fetch(`${base}/api/citizens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', phone: '12345', age: 500, consent: {} }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.success, false)
  assert.ok(Array.isArray(body.errors))
  const fields = body.errors.map((error) => error.field)
  assert.ok(fields.includes('phone'))
  assert.ok(fields.includes('age'))
})

test('POST /api/grievances rejects an unknown category', async () => {
  const response = await fetch(`${base}/api/grievances`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      citizenId: 'citizen-demo',
      category: 'pothole',
      description: 'There is a large pothole outside the school gate.',
      location: { address: 'School gate', ward: 'Ward 4', city: 'Chennai', district: 'Chennai' },
    }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.ok(body.errors.some((error) => error.field === 'category'))
})

test('GET /api/nothing returns a JSON 404 envelope', async () => {
  const response = await fetch(`${base}/api/nothing`)
  const body = await response.json()

  assert.equal(response.status, 404)
  assert.equal(body.success, false)
})

test('CORS blocks origins that are not on the allowlist', async () => {
  const response = await fetch(`${base}/api/health`, {
    headers: { Origin: 'https://evil.example' },
  })

  assert.equal(response.status, 403)
})

test('CORS allows a configured origin', async () => {
  const response = await fetch(`${base}/api/health`, {
    headers: { Origin: 'http://localhost:5173' },
  })

  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173')
})
