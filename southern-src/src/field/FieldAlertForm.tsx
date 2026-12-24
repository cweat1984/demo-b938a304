import { useState } from 'react'
import { toast } from 'sonner'
import { Siren } from 'lucide-react'
import type * as T from '../data/types'
import { actions } from '../data/store'
import { byId, eqLabel } from '../data/logic'
import { FIELD_ALERT_KINDS, type FieldAlertKind } from '../data/fieldOps'
import { cn } from '../lib/util'
import { Button, Field } from '../components/ui'
import { useMe } from './FieldApp'

export function FieldAlertForm({ onDone }: { onDone: () => void }) {
  const { db, me, current } = useMe()
  const jobs = db.jobs.filter(j => j.status !== 'Complete' && j.stage !== 'Paid' && j.stage !== 'Quote')
  const [kind, setKind] = useState<FieldAlertKind>('Equipment breakdown')
  const [jobId, setJobId] = useState(current?.id ?? '')
  const job = byId(db.jobs, jobId)
  const defaultUnit = job?.craneId ?? me.homeCraneId ?? me.homeTruckId ?? me.pickupId ?? ''
  const [unitId, setUnitId] = useState(defaultUnit)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const units = [...db.equipment].sort((a, b) => a.unit.localeCompare(b.unit, undefined, { numeric: true }))
  const submit = () => {
    if (busy) return
    setBusy(true)
    const r = actions.reportFieldAlert({ kind, jobId: jobId || undefined, unitId: unitId || undefined, note })
    setBusy(false)
    if (!r.ok) { toast.error('Could not send'); return }
    toast.success('Dispatch and shop notified')
    onDone()
  }
  return (
    <div className="flex flex-col gap-4 pb-8" data-testid="field-alert-form">
      <a href="tel:911" className="flex items-center gap-3 rounded-2xl bg-bad-solid text-white px-4 min-h-[48px] font-semibold">Anyone hurt? Call 911 first</a>
      <div>
        <div className="text-xs font-semibold text-muted mb-2">What happened?</div>
        <div className="grid grid-cols-1 gap-2">
          {FIELD_ALERT_KINDS.map(k => (
            <button key={k} type="button" data-testid={`fa-kind-${k.replace(/\s|\//g, '')}`} onClick={() => setKind(k)} className={cn('min-h-[48px] rounded-2xl border px-4 text-left font-semibold', kind === k ? 'border-bad bg-bad/10 text-bad' : 'border-line')}>{k}</button>
          ))}
        </div>
      </div>
      <Field label="Job">
        <select className="input h-12" data-testid="fa-job" value={jobId} onChange={e => { const id = e.target.value; setJobId(id); const j = byId(db.jobs, id); if (j?.craneId) setUnitId(j.craneId) }}>
          <option value="">No job / yard</option>
          {jobs.map(j => <option key={j.id} value={j.id}>#{j.jobNo} · {j.name}</option>)}
        </select>
      </Field>
      <Field label="Crane / unit">
        <select className="input h-12" data-testid="fa-unit" value={unitId} onChange={e => setUnitId(e.target.value)}>
          <option value="">No unit</option>
          {units.map((e: T.Equipment) => <option key={e.id} value={e.id}>{eqLabel(e)} · {e.make} {e.model}</option>)}
        </select>
      </Field>
      <Field label="Short note (optional)"><input className="input h-12" data-testid="fa-note" value={note} onChange={e => setNote(e.target.value.slice(0, 280))} placeholder="What should dispatch know?" /></Field>
      <Button size="xl" variant="danger" disabled={busy} onClick={submit} icon={<Siren className="size-5" />} data-testid="fa-submit">Send to Dispatch & Shop</Button>
    </div>
  )
}
