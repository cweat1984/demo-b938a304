import { test } from 'node:test'
import assert from 'node:assert/strict'
import { jobCosting } from './logic.ts'

const job = {
  id: 'j1', jobNo: '10090', siteId: 's1', branchId: 'b1', customerId: 'c1',
  startDate: '2026-12-20', endDate: '2026-12-23', stage: 'In Progress', status: 'On Site',
  craneId: 'lead', craneIds: ['assist'], trailerIds: [], type: 'Industrial',
  dayRate: 9000, quote: { revenue: 39600, costBudget: 20000, mobDemob: 0 },
  outside: [{ id: 'oc1', vendorId: 'cv1', size: '220t', role: 'Work assist', from: '2026-12-23', to: '2026-12-23', rate: 4200, status: 'Confirmed' }],
}

const db = {
  jobs: [job],
  equipment: [
    { id: 'lead', unit: '41', category: 'Crane', costDay: 2000 },
    { id: 'assist', unit: '36', category: 'Crane', costDay: 1500 },
  ],
  employees: [],
  time: [],
  sites: [{ id: 's1', lat: 35, lng: -97 }],
  branches: [{ id: 'b1', lat: 35.4, lng: -97.5 }],
  configs: [],
  fuel: [],
  bills: [],
  vendors: [],
  costs: [],
  craneVendors: [{ id: 'cv1', name: 'Red Dirt Crane Rental' }],
  payRules: [],
} as never

test('job cost charges every company crane and a confirmed hired crane', () => {
  const c = jobCosting(db, job as never, '2026-12-23')
  const cranes = c.lines.filter(l => l.category === 'Crane')
  assert.equal(cranes.length, 2)
  assert.equal(cranes.find(l => l.description.startsWith('Crane 41'))?.amount, 8000)
  assert.equal(cranes.find(l => l.description.startsWith('Crane 36'))?.amount, 6000)
  const hired = c.lines.find(l => l.description.startsWith('Hired crane'))
  assert.equal(hired?.amount, 4200)
  assert.match(hired?.description ?? '', /Red Dirt Crane Rental/)
})

test('a requested hired crane is not costed yet', () => {
  const pending = { ...job, outside: [{ ...job.outside[0], status: 'Requested' as const }] }
  const c = jobCosting({ ...(db as object), jobs: [pending] } as never, pending as never, '2026-12-23')
  assert.equal(c.lines.some(l => l.description.startsWith('Hired crane')), false)
})

test('a vendor bill for that crane company replaces the hired-crane estimate', () => {
  const billed = {
    ...(db as object),
    vendors: [{ id: 'v1', name: 'Red Dirt Crane Rental' }],
    bills: [{ id: 'b1', vendorId: 'v1', status: 'Approved', date: '2026-12-23', lines: [{ jobId: 'j1', category: 'Equipment Rental', description: '220t crane', amount: 4000 }] }],
  }
  const c = jobCosting(billed as never, job as never, '2026-12-23')
  assert.equal(c.lines.some(l => l.description.startsWith('Hired crane')), false)
  assert.equal(c.lines.some(l => l.description.includes('220t crane') && l.amount === 4000), true)
})
