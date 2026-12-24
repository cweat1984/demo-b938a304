/** Field & dispatch helpers: incident alerts, cert warnings, repeat-yesterday, site chips. */
import type * as T from './types'
import { certBand } from './logic'
import { addDays, fmtDate, today, uid } from '../lib/util'

export const FIELD_ALERT_KINDS = ['Equipment breakdown', 'Safety incident', 'Rigging / gear issue', 'Weather hold'] as const
export type FieldAlertKind = (typeof FIELD_ALERT_KINDS)[number]

export const SITE_CLEARANCE: { label: string; cert: T.CertType }[] = [
  { label: 'Smith Driving', cert: 'Smith Driving' },
  { label: 'OSHA 10', cert: 'OSHA 10' },
  { label: 'OSHA 30', cert: 'OSHA 30' },
  { label: 'Tower Rescue', cert: 'Tower Rescue' },
  { label: 'Rigger', cert: 'NCCCO Rigger II' },
  { label: 'First Aid / CPR', cert: 'CPR / First Aid' },
]

export const SUPPORT_GEAR = ['Crawler Mats', 'Deadmen', 'Spreader Bar', 'Rigging Box', 'Light Plant'] as const
export type SupportGear = (typeof SUPPORT_GEAR)[number]

const GEAR_ALIASES: Record<string, SupportGear> = {
  'crane mats': 'Crawler Mats',
  'crawler mats': 'Crawler Mats',
  deadmen: 'Deadmen',
  'spreader bar': 'Spreader Bar',
  'rigging box': 'Rigging Box',
  'light towers': 'Light Plant',
  'light plant': 'Light Plant',
}

export function clearanceLabel(cert: T.CertType): string {
  return SITE_CLEARANCE.find(x => x.cert === cert)?.label ?? cert
}

export function selectedClearance(required: T.CertType[] | undefined): T.CertType[] {
  const set = new Set(required ?? [])
  return SITE_CLEARANCE.filter(x => set.has(x.cert)).map(x => x.cert)
}

export function toggleClearance(required: T.CertType[] | undefined, cert: T.CertType): T.CertType[] {
  const cur = [...(required ?? [])]
  return cur.includes(cert) ? cur.filter(c => c !== cert) : [...cur, cert]
}

export function normalizeGear(name: string): string {
  return GEAR_ALIASES[name.trim().toLowerCase()] ?? name
}

export function selectedGear(extra: string[] | undefined): string[] {
  const have = new Set((extra ?? []).map(normalizeGear))
  return SUPPORT_GEAR.filter(g => have.has(g))
}

export function toggleGear(extra: string[] | undefined, gear: string): string[] {
  const keep = (extra ?? []).filter(x => !SUPPORT_GEAR.includes(normalizeGear(x) as SupportGear) || normalizeGear(x) !== gear)
  const on = selectedGear(extra).includes(gear)
  return on ? keep.filter(x => normalizeGear(x) !== gear) : [...keep, gear]
}

export function persistJobSiteNeeds(job: Pick<T.Job, 'requiredCerts' | 'extraEquipment'>, clearance: T.CertType[], gear: string[]): Pick<T.Job, 'requiredCerts' | 'extraEquipment'> {
  const otherCerts = (job.requiredCerts ?? []).filter(c => !SITE_CLEARANCE.some(x => x.cert === c))
  const otherGear = (job.extraEquipment ?? []).filter(x => !SUPPORT_GEAR.includes(normalizeGear(x) as SupportGear))
  return {
    requiredCerts: [...otherCerts, ...SITE_CLEARANCE.filter(x => clearance.includes(x.cert)).map(x => x.cert)],
    extraEquipment: [...otherGear, ...SUPPORT_GEAR.filter(g => gear.includes(g))],
  }
}

export interface CertWarning {
  cert: T.Cert
  band: 'expired' | '30'
  days: number
  line: string
}

export function certWarnings(certs: T.Cert[], employeeId: string, ref = today()): CertWarning[] {
  return certs
    .filter(c => c.employeeId === employeeId && c.verified !== 'Rejected')
    .map(c => ({ cert: c, ...certBand(c, ref) }))
    .filter((x): x is { cert: T.Cert; band: 'expired' | '30'; days: number } => x.band === 'expired' || x.band === '30')
    .sort((a, b) => a.days - b.days)
    .map(x => ({
      ...x,
      line: x.band === 'expired'
        ? `${x.cert.type} expired ${fmtDate(x.cert.expires)}`
        : `${x.cert.type} expires ${fmtDate(x.cert.expires)} · ${x.days} day${x.days === 1 ? '' : 's'}`,
    }))
}

export function certWarningBanner(warnings: CertWarning[]): string | null {
  if (!warnings.length) return null
  const extra = warnings.length > 1 ? ` · +${warnings.length - 1} more` : ''
  return `${warnings[0].line}${extra}`
}

export function lastLoggedEntry(time: T.TimeEntry[], employeeId: string, day = today()): T.TimeEntry | undefined {
  return time
    .filter(t => t.employeeId === employeeId && t.date < day)
    .sort((a, b) => b.date.localeCompare(a.date) || b.start.localeCompare(a.start))[0]
}

export interface RepeatPrefill {
  date: string
  jobId?: string
  activity: T.Activity
  start: string
  end: string
  mealMin: number
  unitId?: string
  perDiems: T.PerDiem[]
}

export function repeatYesterdayPrefill(entry: T.TimeEntry, day = today(), fallbackUnitId?: string): RepeatPrefill {
  return {
    date: day,
    jobId: entry.jobId,
    activity: entry.activity,
    start: entry.start,
    end: entry.end,
    mealMin: Number.isFinite(entry.mealMin) ? entry.mealMin : 0,
    unitId: entry.unitId ?? fallbackUnitId,
    perDiems: [...(entry.perDiems ?? [])],
  }
}

export function chicagoStamp(isoTs: string): string {
  return new Date(isoTs).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' CT'
}

export function makeFieldAlert(input: {
  kind: FieldAlertKind
  jobId?: string
  unitId?: string
  note?: string
  reportedBy: string
  reportedById?: string
  at?: string
}): T.FieldAlert {
  return {
    id: uid('fa'),
    kind: input.kind,
    jobId: input.jobId,
    unitId: input.unitId,
    note: input.note?.trim() || undefined,
    reportedBy: input.reportedBy,
    reportedById: input.reportedById,
    reportedAt: input.at ?? new Date().toISOString(),
    status: 'Open',
  }
}

export function applyFieldAlert(db: T.DB, alert: T.FieldAlert, jobNo?: string, unitLabel?: string): T.DB {
  const next: T.DB = { ...db, fieldAlerts: [alert, ...(db.fieldAlerts ?? [])], notices: [...db.notices] }
  const where = [jobNo ? `Job #${jobNo}` : '', unitLabel ?? ''].filter(Boolean).join(' · ')
  const noticeId = uid('n')
  const stamped = { ...alert, noticeId }
  next.fieldAlerts = [stamped, ...(db.fieldAlerts ?? [])]
  next.notices.unshift({
    id: noticeId,
    at: alert.reportedAt,
    severity: alert.kind === 'Weather hold' ? 'Action Required' : 'Urgent',
    title: `${alert.kind}${where ? ` — ${where}` : ''}`,
    body: `${alert.reportedBy} · ${chicagoStamp(alert.reportedAt)}${alert.note ? ` · ${alert.note}` : ''}`,
    mandatory: true,
    roles: ['owner', 'dispatch', 'ops', 'shop', 'safety', 'branch'],
    ref: alert.jobId ? { type: 'job', id: alert.jobId } : alert.unitId ? { type: 'equipment', id: alert.unitId } : undefined,
    read: false,
  })
  return next
}

export function resolveFieldAlertOn(db: T.DB, id: string, by: string, at = new Date().toISOString()): T.DB {
  const cur = (db.fieldAlerts ?? []).find(a => a.id === id)
  return {
    ...db,
    fieldAlerts: (db.fieldAlerts ?? []).map(a => a.id === id ? { ...a, status: 'Resolved' as const, resolvedAt: at, resolvedBy: by } : a),
    notices: db.notices.map(n => (cur?.noticeId && n.id === cur.noticeId) || (cur && n.title.startsWith(cur.kind) && n.body.includes(chicagoStamp(cur.reportedAt))) ? { ...n, read: true } : n),
  }
}

export function openFieldAlerts(db: Pick<T.DB, 'fieldAlerts'>): T.FieldAlert[] {
  return (db.fieldAlerts ?? []).filter(a => a.status !== 'Resolved')
}

export function ensureFieldOps(db: T.DB): T.DB {
  if (!Array.isArray(db.fieldAlerts)) db.fieldAlerts = []
  return db
}

export function certAckKey(employeeId: string, day = today()) {
  return `sc-cert-ack:${employeeId}:${day}`
}

/** Used by tests: a cert 24 days out is expiring-soon; 40 days out is current. */
export function soonDate(days: number, ref = today()) {
  return addDays(ref, days)
}
