import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type * as T from '../data/types'
import { SITE_CLEARANCE, SUPPORT_GEAR, clearanceLabel, persistJobSiteNeeds, selectedClearance, selectedGear, toggleClearance, toggleGear } from '../data/fieldOps'
import { cn } from '../lib/util'

export function SiteNeedChips({
  requiredCerts, extraEquipment, editable, onChange, compact,
}: {
  requiredCerts: T.CertType[]
  extraEquipment: string[]
  editable?: boolean
  onChange?: (next: { requiredCerts: T.CertType[]; extraEquipment: string[] }) => void
  compact?: boolean
}) {
  const [open, setOpen] = useState(!compact)
  const clearance = selectedClearance(requiredCerts)
  const gear = selectedGear(extraEquipment)
  const shown = [...clearance.map(clearanceLabel), ...gear]
  const chip = (on: boolean) => cn('rounded-full px-3 min-h-[44px] text-sm font-semibold border transition', on ? 'bg-accent text-accent-ink border-transparent' : 'border-line bg-surface-2')
  const set = (nextClear: T.CertType[], nextGear: string[]) => onChange?.(persistJobSiteNeeds({ requiredCerts, extraEquipment }, nextClear, nextGear))
  return (
    <div className="flex flex-col gap-2" data-testid="site-needs">
      <button type="button" onClick={() => setOpen(v => !v)} className="flex items-center gap-2 min-h-[44px] text-left" data-testid="site-needs-toggle">
        <span className="font-semibold text-sm">Site clearance & support gear</span>
        <span className="text-xs text-muted truncate flex-1">{shown.length ? shown.join(' · ') : 'None selected'}</span>
        <ChevronDown className={cn('size-4 text-muted transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="flex flex-col gap-3">
          <div>
            <div className="text-xs font-semibold text-muted mb-2">Site clearance certs</div>
            <div className="flex flex-wrap gap-2" data-testid="site-clearance">
              {SITE_CLEARANCE.map(x => {
                const on = clearance.includes(x.cert)
                return editable
                  ? <button key={x.cert} type="button" data-testid={`clear-${x.label.replace(/\s|\//g, '')}`} aria-pressed={on} className={chip(on)} onClick={() => set(toggleClearance(clearance, x.cert), gear)}>{x.label}</button>
                  : on ? <span key={x.cert} className={chip(true)}>{x.label}</span> : null
              })}
              {!editable && !clearance.length && <span className="text-sm text-muted">No extra site certs</span>}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-muted mb-2">Support gear</div>
            <div className="flex flex-wrap gap-2" data-testid="support-gear">
              {SUPPORT_GEAR.map(g => {
                const on = gear.includes(g)
                return editable
                  ? <button key={g} type="button" data-testid={`gear-${g.replace(/\s/g, '')}`} aria-pressed={on} className={chip(on)} onClick={() => set(clearance, toggleGear(gear, g))}>{g}</button>
                  : on ? <span key={g} className={chip(true)}>{g}</span> : null
              })}
              {!editable && !gear.length && <span className="text-sm text-muted">No support gear listed</span>}
            </div>
          </div>
        </div>
      )}
      {!open && shown.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="site-needs-summary">
          {shown.map(s => <span key={s} className="rounded-full bg-surface-2 px-2.5 h-8 inline-flex items-center text-xs font-semibold">{s}</span>)}
        </div>
      )}
    </div>
  )
}
