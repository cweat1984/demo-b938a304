import { useMemo, useState } from 'react'
import { Navigation, Search, Wind } from 'lucide-react'
import { searchWindSitesLite, windDirectionsUrl, type WindSiteLite } from '../data/windSitesLite'
import { useStore } from '../data/store'

export function WindSitesLookup({ field }: { field?: boolean }) {
  const [q, setQ] = useState('')
  const setUI = useStore(s => s.setUI)
  const role = useStore(s => s.session?.role)
  const hits = useMemo(() => searchWindSitesLite(q), [q])
  const openFarm = (s: WindSiteLite) => {
    if (role === 'field') return
    setUI({ windFarm: s.id })
    useStore.getState().go('windfarms')
  }
  return (
    <div className="flex flex-col gap-3" data-testid="wind-sites">
      {!field && <div><div className="font-semibold">Wind sites & directions</div><div className="text-sm text-muted">Search by farm, state, county, operator, or turbine model. Directions open Google Maps.</div></div>}
      <div className="relative">
        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input className="input pl-9 pr-12 h-12" placeholder="Farm, county, operator, model" value={q} onChange={e => setQ(e.target.value)} data-testid="wind-sites-search" aria-label="Search wind sites" />
        {q && <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="absolute right-1.5 top-1/2 -translate-y-1/2 size-11 grid place-items-center text-muted">×</button>}
      </div>
      <div className="flex flex-col gap-2">
        {hits.map(s => (
          <div key={s.id} className="rounded-2xl bg-surface border hairline p-3 flex items-center gap-3" data-testid="wind-site-row">
            <span className="grid size-11 place-items-center rounded-xl bg-surface-2 shrink-0"><Wind className="size-5 text-accent" /></span>
            <button type="button" className="flex-1 min-w-0 text-left min-h-[44px]" onClick={() => openFarm(s)}>
              <div className="font-semibold truncate">{s.name}</div>
              <div className="text-xs text-muted truncate">{s.county} Co., {s.st} · {s.operator}</div>
              <div className="text-[11px] text-muted truncate">{s.model}</div>
            </button>
            <a href={windDirectionsUrl(s.lat, s.lng)} target="_blank" rel="noopener noreferrer" data-testid="wind-site-dir" aria-label={`Directions to ${s.name}`} className="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-3 rounded-xl bg-info-solid text-white text-sm font-semibold">
              <Navigation className="size-4" /><span className="hidden min-[400px]:inline">Go</span>
            </a>
          </div>
        ))}
        {!hits.length && <div className="text-sm text-muted py-6 text-center flex flex-col items-center gap-3" data-testid="wind-sites-empty"><span>No wind sites match “{q}”.</span>{q && <button type="button" onClick={() => setQ('')} className="min-h-[44px] px-4 rounded-full bg-surface-2 text-ink font-semibold" data-testid="wind-sites-clear">Clear search</button>}</div>}
        {!q.trim() && hits.length > 0 && <div className="text-xs text-muted px-1">Showing key Southern and Midwest farms. Type a farm, state, county, operator, or model.</div>}
      </div>
    </div>
  )
}
