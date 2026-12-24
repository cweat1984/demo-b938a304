import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { certAckKey, certWarningBanner, certWarnings } from '../data/fieldOps'
import { today } from '../lib/util'
import { useMe } from './FieldApp'

const readAck = (key: string) => { try { return sessionStorage.getItem(key) === '1' } catch { return false } }

export function useCertAck() {
  const { db, me } = useMe()
  const warnings = certWarnings(db.certs, me.id)
  const key = certAckKey(me.id, today())
  const [acked, setAcked] = useState(() => readAck(key))
  useEffect(() => {
    const sync = () => setAcked(readAck(key))
    window.addEventListener('sc-cert-ack', sync)
    return () => window.removeEventListener('sc-cert-ack', sync)
  }, [key])
  const acknowledge = (v: boolean) => {
    setAcked(v)
    try { sessionStorage.setItem(key, v ? '1' : '0') } catch { /* */ }
    window.dispatchEvent(new Event('sc-cert-ack'))
  }
  return { warnings, banner: certWarningBanner(warnings), acked, acknowledge, blocked: warnings.length > 0 && !acked }
}

export function CertTimeBanner({ onCerts }: { onCerts: () => void }) {
  const { warnings, banner, acked, acknowledge } = useCertAck()
  if (!banner) return null
  return (
    <div className="rounded-xl border border-warn/40 bg-warn/10 px-2.5 py-1 flex items-center gap-2 min-h-[44px] max-h-[88px] overflow-hidden" data-testid="cert-warn" role="status">
      <AlertTriangle className="size-4 text-warn shrink-0" />
      <div className="flex-1 min-w-0 text-sm font-semibold leading-snug line-clamp-2" title={warnings.map(w => w.line).join(' · ')}>{banner}</div>
      <button type="button" className="shrink-0 text-sm font-semibold text-accent min-h-[44px] px-2" data-testid="cert-warn-view" onClick={onCerts}>View certs</button>
      <label className="shrink-0 inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold">
        <input type="checkbox" className="h-[44px] w-[44px] shrink-0 accent-[var(--accent)]" checked={acked} onChange={e => acknowledge(e.target.checked)} data-testid="cert-warn-ack" aria-label="Got it — I saw this certification warning" />
        <span className="hidden min-[380px]:inline">Got it</span>
      </label>
    </div>
  )
}
