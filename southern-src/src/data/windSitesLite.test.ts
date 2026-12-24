import { test } from 'node:test'
import assert from 'node:assert/strict'
import { searchWindSitesLite, windDirectionsUrl, WIND_SITES_LITE } from './windSitesLite.ts'

test('wind site search matches state, county, operator, and model, and stays empty on no match', () => {
  assert.ok(searchWindSitesLite('').length > 0)
  assert.ok(searchWindSitesLite('OK').some(s => s.st === 'OK'))
  assert.ok(searchWindSitesLite('Woodward').some(s => /Woodward/i.test(s.county)))
  assert.ok(searchWindSitesLite('NextEra').some(s => /NextEra/i.test(s.operator)))
  assert.ok(searchWindSitesLite('Vestas').some(s => /Vestas/i.test(s.model)))
  assert.equal(searchWindSitesLite('zzzz-no-such-farm').length, 0)
})

test('directions URL uses Google Maps driving format and real coordinates', () => {
  const s = WIND_SITES_LITE.find(x => x.name === 'Canadian Hills')!
  assert.equal(windDirectionsUrl(s.lat, s.lng), `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`)
  assert.ok(Number.isFinite(s.lat) && Number.isFinite(s.lng))
})
