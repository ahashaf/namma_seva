import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeIndianMobile } from '../src/utils/phone.js'

test('accepts common Indian mobile formats and returns a 10-digit string', () => {
  for (const input of ['9876543210', '98765 43210', '+91 98765-43210', '919876543210', '09876543210', '0091 9876543210', ' (98765) 43210 ']) {
    assert.equal(normalizeIndianMobile(input), '9876543210', input)
  }
})

test('rejects invalid numbers', () => {
  for (const input of ['', '12345', '5876543210', '98765432101', '+1 9876543210', 'abcdefghij', '98765-4321x', '+919876543', null, undefined, 9876543210, {}, ['9876543210']]) {
    assert.equal(normalizeIndianMobile(input), null, String(input))
  }
})

test('always returns a string (never a number), keeping the value intact', () => {
  assert.equal(typeof normalizeIndianMobile('6000000001'), 'string')
})
