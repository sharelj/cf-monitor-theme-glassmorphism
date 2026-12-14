import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildProbeLines, historyToPingRecords, mapServer, parseTrafficLimit } from './adapter.ts'

test('traffic_limit 按 GB 解析，带单位文本保持兼容', () => {
  assert.equal(parseTrafficLimit('1024'), 1024 * 1024 ** 3)
  assert.equal(parseTrafficLimit(2048), 2048 * 1024 ** 3)
  assert.equal(parseTrafficLimit('1TB'), 1024 ** 4)
  assert.equal(parseTrafficLimit(''), 0)
})

test('CF 服务器映射流量进制，缺失时回退 1024', () => {
  const base = mapServer({ id: 'a', name: 'A', traffic_limit: '1024' }, 0, 1)
  assert.equal(base.traffic_base, 1024)
  assert.equal(base.traffic_limit, 1024 * 1024 ** 3)
  const decimal = mapServer({ id: 'b', name: 'B', traffic_limit: '1024', traffic_base: '1000' }, 0, 1)
  assert.equal(decimal.traffic_base, 1000)
})

test('ping 超时（0ms + 100% 丢包、null、负数）统一为断点，间隔取真实步长', () => {
  const rows = [
    { timestamp: 0, ping_ct: 20, loss_ct: 0, ping_cu: 30, loss_cu: 0 },
    { timestamp: 30_000, ping_ct: 0, loss_ct: 100, ping_cu: 40, loss_cu: 0 },
    { timestamp: 60_000, ping_ct: null, loss_ct: null, ping_cu: 50, loss_cu: 0 },
    { timestamp: 90_000, ping_ct: -1, loss_ct: null, ping_cu: 60, loss_cu: 0 },
  ]
  const client = mapServer({ id: 'x', name: 'X' }, 0, 1)
  const { records, tasks } = historyToPingRecords(rows, client, buildProbeLines({}))
  const ct = records.filter(record => record.task_id === 1)
  assert.deepEqual(ct.map(record => record.value), [20, -1, -1, -1])
  const ctTask = tasks.find(task => task.id === 1)
  assert.equal(ctTask?.interval, 30)
  assert.equal(ctTask?.latest, -1)
  assert.equal(ctTask?.timed_out, true)
  assert.equal(ctTask?.valid, 1)
})
