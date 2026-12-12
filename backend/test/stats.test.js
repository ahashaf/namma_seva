import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildStats } from '../src/services/stats.js'

const NOW = new Date('2026-12-12T06:00:00.000Z')
const daysAgo = (n) => new Date(NOW.getTime() - n * 86_400_000).toISOString()

const items = [
  { category: 'garbage', status: 'submitted', priority: 'high', createdAt: daysAgo(0), updatedAt: daysAgo(0), timeline: [] },
  { category: 'road', status: 'resolved', priority: 'high', createdAt: daysAgo(4), updatedAt: daysAgo(2), timeline: [{ status: 'submitted', at: daysAgo(4) }, { status: 'resolved', at: daysAgo(2) }] },
  { category: 'road', status: 'in-progress', priority: 'low', createdAt: daysAgo(2), updatedAt: daysAgo(1), timeline: [] },
]

test('totals, open/resolved and high priority ignore resolved items', () => {
  const stats = buildStats(items, NOW)
  assert.equal(stats.total, 3)
  assert.equal(stats.open, 2)
  assert.equal(stats.resolved, 1)
  assert.equal(stats.highPriority, 1)
})

test('breakdowns include every category and status, even with zero', () => {
  const stats = buildStats(items, NOW)
  assert.deepEqual(stats.byCategory.map((x) => x.category), ['garbage', 'road', 'streetlight', 'water'])
  assert.equal(stats.byCategory.find((x) => x.category === 'road').count, 2)
  assert.equal(stats.byCategory.find((x) => x.category === 'water').count, 0)
  assert.equal(stats.byStatus.length, 5)
})

test('7-day trend counts real submissions and resolutions', () => {
  const { resolutionTrend } = buildStats(items, NOW)
  assert.equal(resolutionTrend.length, 7)
  assert.equal(resolutionTrend.reduce((sum, d) => sum + d.submitted, 0), 3)
  assert.equal(resolutionTrend.reduce((sum, d) => sum + d.resolved, 0), 1)
})

test('average resolution time uses the resolved timeline entry', () => {
  assert.equal(buildStats(items, NOW).avgResolutionDays, 2)
})

test('empty database gives zeros, not NaN', () => {
  const stats = buildStats([], NOW)
  assert.equal(stats.total, 0)
  assert.equal(stats.avgResolutionDays, 0)
})
