import { test } from 'node:test'
import assert from 'node:assert/strict'
import type * as T from './types.ts'
import {
  applyFieldAlert, certWarningBanner, certWarnings, lastLoggedEntry, makeFieldAlert,
  persistJobSiteNeeds, repeatYesterdayPrefill, resolveFieldAlertOn, selectedClearance,
  selectedGear, toggleClearance, toggleGear,
} from './fieldOps.ts'
import { addDays } from '../lib/util.ts'

const cert = (over: Partial<T.Cert> & Pick<T.Cert, 'type' | 'expires'>): T.Cert => ({
  id: over.id ?? 'c1', employeeId: over.employeeId ?? 'e1', credentialNo: '1', provider: 'Demo',
  issued: '2024-01-01', verified: 'Verified', ...over,
})

test('cert warning names expired and 30-day certs, and stays quiet when current', () => {
  const ref = '2026-12-23'
  const expired = certWarnings([cert({ type: 'OSHA 10', expires: '2026-12-01' })], 'e1', ref)
  assert.equal(expired.length, 1)
  assert.match(certWarningBanner(expired)!, /OSHA 10 expired/)
  const soon = certWarnings([cert({ type: 'Smith Driving', expires: addDays(ref, 24) })], 'e1', ref)
  assert.equal(soon[0].band, '30')
  assert.match(certWarningBanner(soon)!, /Smith Driving expires/)
  const ok = certWarnings([cert({ type: 'OSHA 30', expires: addDays(ref, 40) })], 'e1', ref)
  assert.equal(ok.length, 0)
  assert.equal(certWarningBanner(ok), null)
})

test('repeat yesterday keeps today and copies job, hours, break, and equipment', () => {
  const entry: T.TimeEntry = {
    id: 'te1', employeeId: 'e1', jobId: 'j9', unitId: 'eq-12', date: '2026-12-22',
    activity: 'Lifting & Hoisting', start: '06:00', end: '16:30', mealMin: 30, hours: 10,
    perDiems: ['Hotel'], status: 'Submitted', submittedAt: '2026-12-22T22:00:00.000Z',
  }
  const older: T.TimeEntry = { ...entry, id: 'te0', date: '2026-12-20', start: '07:00' }
  const last = lastLoggedEntry([older, entry], 'e1', '2026-12-23')
  assert.equal(last?.id, 'te1')
  const pre = repeatYesterdayPrefill(last!, '2026-12-23')
  assert.deepEqual(pre, { date: '2026-12-23', jobId: 'j9', activity: 'Lifting & Hoisting', start: '06:00', end: '16:30', mealMin: 30, unitId: 'eq-12', perDiems: ['Hotel'] })
  const noUnit = repeatYesterdayPrefill({ ...entry, unitId: undefined }, '2026-12-23', 'eq-99')
  assert.equal(noUnit.unitId, 'eq-99')
  assert.equal(lastLoggedEntry([], 'e1', '2026-12-23'), undefined)
})

test('site clearance and support gear persist on the job record', () => {
  const job = { requiredCerts: ['H2S Awareness'] as T.CertType[], extraEquipment: ['Tag lines'] }
  let clearance = toggleClearance(job.requiredCerts, 'OSHA 10')
  clearance = toggleClearance(clearance, 'Smith Driving')
  let gear = toggleGear(job.extraEquipment, 'Crawler Mats')
  gear = toggleGear(gear, 'Light Plant')
  const saved = persistJobSiteNeeds(job, selectedClearance(clearance), selectedGear(gear))
  assert.deepEqual(saved.requiredCerts, ['H2S Awareness', 'Smith Driving', 'OSHA 10'])
  assert.deepEqual(saved.extraEquipment, ['Tag lines', 'Crawler Mats', 'Light Plant'])
  const again = persistJobSiteNeeds({ ...job, ...saved }, selectedClearance(toggleClearance(saved.requiredCerts, 'OSHA 10')), selectedGear(toggleGear(saved.extraEquipment, 'Crawler Mats')))
  assert.deepEqual(again.requiredCerts, ['H2S Awareness', 'Smith Driving'])
  assert.deepEqual(again.extraEquipment, ['Tag lines', 'Light Plant'])
})

test('field breakdown alert lands in state with Chicago stamp and can be resolved', () => {
  const db = { fieldAlerts: [], notices: [] } as unknown as T.DB
  const alert = makeFieldAlert({ kind: 'Equipment breakdown', jobId: 'j1', unitId: 'eq1', note: 'Hydraulic leak', reportedBy: 'John Smith', at: '2026-12-23T18:05:00.000Z' })
  const next = applyFieldAlert(db, alert, '10125', 'Crane 1200')
  assert.equal(next.fieldAlerts?.[0].kind, 'Equipment breakdown')
  assert.equal(next.fieldAlerts?.[0].status, 'Open')
  assert.match(next.notices[0].title, /Equipment breakdown/)
  assert.match(next.notices[0].body, /CT/)
  const done = resolveFieldAlertOn(next, alert.id, 'Lori Haynes', '2026-12-23T19:00:00.000Z')
  assert.equal(done.fieldAlerts?.[0].status, 'Resolved')
  assert.equal(done.fieldAlerts?.[0].resolvedBy, 'Lori Haynes')
  assert.equal(done.notices[0].read, true)
})
