import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Undo2, Redo2, Keyboard } from 'lucide-react'
import { toast } from 'sonner'
import { installUndoKeys, redoRoster, subscribeUndo, undoRoster, undoState } from '../lib/undo'
import { useStore } from '../data/store'
import { Sheet, useIsMobile } from './ui'

export default function UndoBar() {
  const guest = useStore(s => s.session?.role === 'guest')
  const snap = useSyncExternalStore(subscribeUndo, undoState, undoState)
  const [help, setHelp] = useState(false)
  const [menu, setMenu] = useState(false)
  const narrow = useIsMobile()
  const lastClick = useRef(0)
  useEffect(() => installUndoKeys(), [])
  useEffect(() => {
    const on = (e: Event) => toast('Couldn’t undo that', { description: (e as CustomEvent<string>).detail })
    window.addEventListener('sc-undo-conflict', on)
    return () => window.removeEventListener('sc-undo-conflict', on)
  }, [])
  if (guest || !useStore.getState().session) return null
  const run = (which: 'undo' | 'redo') => {
    const n = Date.now(); if (n - lastClick.current < 400) return; lastClick.current = n
    const why = which === 'undo' ? undoRoster() : redoRoster()
    if (why) toast('Couldn’t undo that', { description: why })
  }
  const undoLabel = snap.canUndo ? `Undo ${snap.undoLabel}` : 'Undo'
  const redoLabel = snap.canRedo ? `Redo ${snap.redoLabel}` : 'Redo'
  return (
    <>
      <div className="flex items-center gap-1 shrink-0" data-testid="undo-bar">
        {narrow ? (
          <button type="button" data-testid="undo-menu" aria-label="Undo and keyboard shortcuts" aria-expanded={menu} title="Undo and keyboard shortcuts" onClick={() => setMenu(true)} className="relative size-[44px] grid place-items-center rounded-full hover:bg-surface-2">
            <Undo2 className="size-5" />
            {(snap.canUndo || snap.canRedo) && <span className="absolute top-2 right-2 size-2 rounded-full bg-accent" />}
          </button>
        ) : (
          <>
            <button type="button" data-testid="undo-btn" disabled={!snap.canUndo} aria-label={undoLabel} title={snap.canUndo ? `Undo: ${snap.undoLabel}` : 'Nothing to undo'} onClick={() => run('undo')} className="size-[44px] grid place-items-center rounded-full hover:bg-surface-2 disabled:opacity-40 disabled:pointer-events-none"><Undo2 className="size-5" /></button>
            <button type="button" data-testid="redo-btn" disabled={!snap.canRedo} aria-label={redoLabel} title={snap.canRedo ? `Redo: ${snap.redoLabel}` : 'Nothing to redo'} onClick={() => run('redo')} className="size-[44px] grid place-items-center rounded-full hover:bg-surface-2 disabled:opacity-40 disabled:pointer-events-none"><Redo2 className="size-5" /></button>
            <button type="button" data-testid="shortcut-help" aria-label="Keyboard shortcuts" title="Keyboard shortcuts" onClick={() => setHelp(true)} className="size-[44px] grid place-items-center rounded-full hover:bg-surface-2"><Keyboard className="size-5" /></button>
          </>
        )}
        <span className="sr-only" data-testid="undo-label">{snap.undoLabel}</span>
      </div>
      <Sheet open={menu} onClose={() => setMenu(false)} title="Undo">
        <div className="flex flex-col gap-1">
          <button type="button" data-testid="undo-btn" disabled={!snap.canUndo} aria-label={undoLabel} onClick={() => run('undo')} className="min-h-[44px] w-full flex items-center gap-3 rounded-2xl px-3 text-left font-semibold disabled:opacity-40"><Undo2 className="size-5" /><span className="flex-1">Undo</span>{snap.canUndo && <span className="text-sm font-normal text-muted">{snap.undoLabel}</span>}</button>
          <button type="button" data-testid="redo-btn" disabled={!snap.canRedo} aria-label={redoLabel} onClick={() => run('redo')} className="min-h-[44px] w-full flex items-center gap-3 rounded-2xl px-3 text-left font-semibold disabled:opacity-40"><Redo2 className="size-5" /><span className="flex-1">Redo</span>{snap.canRedo && <span className="text-sm font-normal text-muted">{snap.redoLabel}</span>}</button>
          <button type="button" data-testid="shortcut-help" aria-label="Keyboard shortcuts" onClick={() => { setMenu(false); setHelp(true) }} className="min-h-[44px] w-full flex items-center gap-3 rounded-2xl px-3 text-left font-semibold"><Keyboard className="size-5" />Keyboard shortcuts</button>
        </div>
      </Sheet>
      <Sheet open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts">
        <div className="text-sm flex flex-col gap-3" data-testid="shortcut-help-body">
          <p>Undo and Redo apply to roster edits in this sign-in only: assigning, moving, replacing, or taking someone off a job.</p>
          <ul className="flex flex-col gap-2">
            <li><b>Undo</b> — Ctrl+Z on Windows, ⌘Z on Mac</li>
            <li><b>Redo</b> — Ctrl+Y or Ctrl+Shift+Z on Windows, ⌘⇧Z on Mac</li>
          </ul>
          <p className="text-muted">Typing in a field keeps the browser’s own undo. These keys do nothing while a text box is focused. The last 30 roster edits are kept in memory and dropped when you change role, reset the demo, or another tab saves newer data.</p>
          <p className="text-muted">Not undone from here: payments, approved or released work, signed JSAs, accident holds, sent messages, and audit history. Those stay as they are.</p>
        </div>
      </Sheet>
    </>
  )
}
