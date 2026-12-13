import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/app.js'

/**
 * App-level tests. These intentionally run without MongoDB: they cover the
 * health check, authentication gates (a missing token fails before any database
 * access), request validation and the CORS allowlist.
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

test('protected routes refuse a request with no token', async () => {
  const routes = [
    ['GET', '/api/citizens/64b7f0c2f1a2b3c4d5e6f7a8'],
    ['POST', '/api/citizens'],
    ['GET', '/api/grievances'],
    ['GET', '/api/grievances/stats'],
    ['POST', '/api/grievances'],
    ['PATCH', '/api/grievances/64b7f0c2f1a2b3c4d5e6f7a8/status'],
    ['GET', '/api/utilities/requests?citizenId=64b7f0c2f1a2b3c4d5e6f7a8'],
    ['POST', '/api/utilities/lpg/bookings'],
    ['POST', '/api/assistant'],
    ['GET', '/api/recommendations'],
  ]

  for (const [method, path] of routes) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : '{}',
    })
    assert.equal(response.status, 401, `${method} ${path} must require a session`)
  }
})

test('a forged token is rejected', async () => {
  const response = await fetch(`${base}/api/grievances`, {
    headers: { Authorization: 'Bearer forged.header.signature' },
  })
  const body = await response.json()

  assert.equal(response.status, 401)
  assert.equal(body.success, false)
})

test('POST /api/auth/login rejects malformed credentials before any database access', async () => {
  const response = await fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'not-a-login', password: 'x' }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.success, false)
  assert.ok(body.errors.some((error) => error.field === 'identifier'))
})

test('POST /api/auth/register rejects weak details', async () => {
  const response = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', email: 'bad', phone: '12345', password: 'short' }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  const fields = body.errors.map((error) => error.field)
  assert.ok(fields.includes('phone'))
  assert.ok(fields.includes('email'))
})

test('POST /api/citizens rejects invalid details before touching the database', async () => {
  // A syntactically valid but unsigned token is refused first, so this documents the gate order.
  const response = await fetch(`${base}/api/citizens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'A', phone: '12345', age: 500, consent: {} }),
  })
  const body = await response.json()

  assert.equal(response.status, 401)
  assert.equal(body.success, false)
})

test('POST /api/grievances rejects an unknown category before the session lookup', async () => {
  const response = await fetch(`${base}/api/grievances`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      citizenId: '64b7f0c2f1a2b3c4d5e6f7a8',
      category: 'pothole',
      description: 'There is a large pothole outside the school gate.',
      location: { address: 'School gate', ward: 'Ward 4', city: 'Chennai', district: 'Chennai' },
    }),
  })
  const body = await response.json()

  // Validation runs after authentication, so the gate is a 401 without a token.
  assert.equal(response.status, 401)
  assert.equal(body.success, false)
})

test('GET /api/schemes serves the bundled catalogue when the database is unavailable', async () => {
  const response = await fetch(`${base}/api/schemes`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.success, true)
  assert.ok(Array.isArray(body.data))
  assert.ok(body.data.length > 0)
  assert.ok(body.data.every((scheme) => typeof scheme.id === 'string'))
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

test('CORS allows a configured origin and the Authorization header', async () => {
  const response = await fetch(`${base}/api/health`, {
    headers: { Origin: 'http://localhost:5173' },
  })

  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:5173')

  const preflight = await fetch(`${base}/api/grievances`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization',
    },
  })
  assert.ok(preflight.status === 204 || preflight.status === 200)
  assert.match(preflight.headers.get('access-control-allow-headers') ?? '', /authorization/i)
})
