import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chiClock, dayPart, greet, inPayWeek, startOfWeek } from './util.ts'

test('Chicago clock ignores the device time zone', () => {
  // 18:30 UTC in December is 12:30 CST. A UTC laptop must not call this evening.
  const noon = new Date('2026-12-11T18:30:00Z')
  assert.equal(chiClock(noon).hour, 12)
  assert.equal(dayPart(noon), 'afternoon')
  assert.equal(greet(noon), 'Good afternoon')
  // 05:30 UTC is 23:30 CST the evening before.
  const late = new Date('2026-12-11T05:30:00Z')
  assert.equal(chiClock(late).hour, 23)
  assert.equal(dayPart(late), 'evening')
  // 16:30 UTC is 10:30 CST.
  const morning = new Date('2026-12-11T16:30:00Z')
  assert.equal(dayPart(morning), 'morning')
  assert.equal(greet(morning), 'Good morning')
})

test('a pay week is Monday through today, not the previous week and not tomorrow', () => {
  assert.equal(startOfWeek('2026-12-11'), '2026-12-07')
  assert.equal(inPayWeek('2026-12-06', '2026-12-11'), false)
  assert.equal(inPayWeek('2026-12-07', '2026-12-11'), true)
  assert.equal(inPayWeek('2026-12-11', '2026-12-11'), true)
  assert.equal(inPayWeek('2026-12-12', '2026-12-11'), false)
})
