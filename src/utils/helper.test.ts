import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatBytes, formatBytesSplit, formatBytesWithConfig, normalizeTrafficBase } from './helper.ts'

test('traffic base 1000 is used for traffic while 1024 stays the default', () => {
  assert.equal(normalizeTrafficBase(1000), 1000)
  assert.equal(normalizeTrafficBase(undefined), 1024)
  assert.equal(normalizeTrafficBase(999), 1024)
  assert.equal(formatBytes(1_000_000, 0, 1000), '1 MB')
  assert.equal(formatBytes(1_000_000, 1, 1024), '976.6 KB')
  assert.deepEqual(formatBytesSplit(1_000_000, undefined, 1000), { value: '1.0', unit: 'MB' })
})

test('custom decimals survive the traffic base', () => {
  const config = { B: 0, KB: 0, MB: 2, GB: 1, TB: 2 }
  assert.equal(formatBytesWithConfig(1_000_000, config, 1000), '1.00 MB')
  assert.equal(formatBytesWithConfig(1_000_000, { ...config, KB: 2 }), '976.56 KB')
})
