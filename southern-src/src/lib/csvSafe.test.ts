import { test } from 'node:test'
import assert from 'node:assert/strict'
import { csvSafe } from './util.ts'

test('CSV export neutralizes formula prefixes and keeps real numbers', () => {
  assert.equal(csvSafe('=CMD()'), "'=CMD()")
  assert.equal(csvSafe('+1+1'), "'+1+1")
  assert.equal(csvSafe('@SUM(A1)'), "'@SUM(A1)")
  assert.equal(csvSafe('-2+3'), "'-2+3")
  assert.equal(csvSafe('-2'), '-2')
  assert.equal(csvSafe(-151.4), '-151.4')
  assert.equal(csvSafe('Job 10125'), 'Job 10125')
})
