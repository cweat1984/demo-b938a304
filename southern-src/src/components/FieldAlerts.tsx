import { Siren } from 'lucide-react'
import { useStore, actions } from '../data/store'
import { chicagoStamp, openFieldAlerts } from '../data/fieldOps'
import { byId, eqLabel } from '../data/logic'
import { Button } from './ui'

export function FieldAlertList({ compact }: { compact?: boolean }) {
  const db = useStore(s => s.db)
  const open = openFieldAlerts(db)
  if (!open.length) return null
  return (
    <div className="flex flex-col gap-2" data-testid="field-alerts">
      {!compact && <div className="font-semibold">Field alerts</div>}
      {open.map(a => {
        const job = a.jobId ? byId(db.jobs, a.jobId) : undefined
        const unit = a.unitId ? byId(db.equipment, a.unitId) : undefined
        return (
          <div key={a.id} className="rounded-2xl border border-bad/30 bg-bad/8 p-3 flex flex-wrap items-start gap-3" data-testid="field-alert">
            <Siren className="size-5 text-bad shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm">{a.kind}{job ? ` · Job #${job.jobNo}` : ''}{unit ? ` · ${eqLabel(unit)}` : ''}</div>
              <div className="text-xs text-muted mt-0.5 break-words">{a.reportedBy} · {chicagoStamp(a.reportedAt)}{a.note ? ` · ${a.note}` : ''}</div>
            </div>
            <Button size="sm" variant="secondary" className="min-h-[44px]" data-testid="field-alert-resolve" onClick={() => actions.resolveFieldAlert(a.id)}>Mark resolved</Button>
          </div>
        )
      })}
    </div>
  )
}
