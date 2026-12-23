import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { certAckKey, certWarningBanner, certWarnings } from '../data/fieldOps'
import { today } from '../lib/util'
import { useMe } from './FieldApp'

export function useCertAck() {
  const { db, me } = useMe()
  const warnings = certWarnings(db.certs, me.id)
  const key = certAckKey(me.id, today())
  const [acked, setAcked] = useState(() => { try { return sessionStorage.getItem(key) === '1' } catch { return false } })
  const acknowledge = (v: boolean) => { setAcked(v); try { sessionStorage.setItem(key, v ? '1' : '0') } catch { /* */ } }
  return { warnings, banner: certWarningBanner(warnings), acked, acknowledge, blocked: warnings.length > 0 && !acked }
}

export function CertTimeBanner({ onCerts }: { onCerts: () => void }) {
  const { warnings, banner, acked, acknowledge } = useCertAck()
  if (!banner) return null
  return (
    <div className="rounded-2xl border border-warn/40 bg-warn/10 px-3 py-2 flex flex-col gap-2" data-testid="cert-warn" role="status">
      <div className="flex items-center gap-2 min-h-[44px]">
        <AlertTriangle className="size-4 text-warn shrink-0" />
        <div className="flex-1 min-w-0 text-sm font-semibold truncate">{banner}</div>
        <button type="button" className="shrink-0 text-sm font-semibold text-accent min-h-[44px] px-2" data-testid="cert-warn-view" onClick={onCerts}>View certs</button>
      </div>
      <label className="flex items-center gap-2 min-h-[44px] text-sm font-semibold">
        <input type="checkbox" className="h-[44px] w-[44px] shrink-0" checked={acked} onChange={e => acknowledge(e.target.checked)} data-testid="cert-warn-ack" />
        Acknowledge before submitting time
      </label>
      {warnings.length > 1 && <div className="text-xs text-muted">{warnings.map(w => w.line).join(' · ')}</div>}
    </div>
  )
}
