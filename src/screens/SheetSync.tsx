import { useState } from 'react'
import { mergeRoster, parseSetupCode, syncPayload } from '../domain/sheetSync'
import type { Game } from '../domain/types'
import { fetchRoster, syncGame } from '../sheetClient'
import { newId, update, useAppState } from '../store'
import { updateGame } from '../ui'

const SETUP_GUIDE = 'https://github.com/GunnerBarnes/gametracker/blob/main/apps-script/SETUP.md'

const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/** Settings → Sheet sync: paste the setup code once, test it, or disconnect. */
export function SheetSyncSettings() {
  const { settings } = useAppState()
  const cfg = settings.sheetSync
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const test = async (c = cfg) => {
    if (!c) return
    setBusy(true)
    setMsg(null)
    try {
      const roster = await fetchRoster(c)
      setMsg({ text: `Connected. The sheet's Roster tab has ${roster.length} players.` })
    } catch (e) {
      setMsg({ text: (e as Error).message, bad: true })
    } finally {
      setBusy(false)
    }
  }

  if (!cfg) {
    const parsed = parseSetupCode(code)
    return (
      <div className="stack">
        <p className="small muted">
          Sends each game straight to the season sheet. One-time setup on a computer: <a href={SETUP_GUIDE} target="_blank" rel="noreferrer">setup guide</a>.
        </p>
        <label className="field">
          <span>Setup code</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="https://script.google.com/…#…" autoCapitalize="off" autoCorrect="off" />
        </label>
        {code && !parsed && <p className="small" style={{ color: 'var(--them)' }}>That isn't a setup code. Copy the whole line that setupCode() logged.</p>}
        <button
          className="primary block"
          disabled={!parsed || busy}
          onClick={() => {
            update((s) => { s.settings.sheetSync = parsed! })
            setCode('')
            test(parsed!)
          }}
        >
          Connect
        </button>
        {msg && <p className="small" style={{ color: msg.bad ? 'var(--them)' : undefined }}>{msg.text}</p>}
      </div>
    )
  }

  return (
    <div className="stack">
      <p className="small muted">Connected to the season sheet's sync script.</p>
      <div className="row">
        <button className="grow" disabled={busy} onClick={() => test()}>{busy ? 'Testing…' : 'Test connection'}</button>
        <button
          className="grow ghost"
          onClick={() => window.confirm('Disconnect from the sheet? You can paste the setup code again any time.') && update((s) => { delete s.settings.sheetSync })}
        >
          Disconnect
        </button>
      </div>
      {msg && <p className="small" style={{ color: msg.bad ? 'var(--them)' : undefined }}>{msg.text}</p>}
    </div>
  )
}

type PanelState =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'conflict'; game: boolean; goals: number; attendance: number }
  | { kind: 'error'; text: string }

/** Summary → Sync to sheet. */
export function SyncPanel({ game }: { game: Game }) {
  const { roster, settings } = useAppState()
  const cfg = settings.sheetSync
  const [state, setState] = useState<PanelState>({ kind: 'idle' })

  if (!cfg) return <p className="small muted">To send games straight to the season sheet, set up Sheet sync in Settings.</p>

  const run = async (replace: boolean) => {
    setState({ kind: 'busy' })
    try {
      const r = await syncGame(cfg, syncPayload(game, roster), replace)
      if (r.ok) {
        updateGame(game.id, (g) => {
          g.syncedAt = Date.now()
          g.syncedTo = cfg.url
        })
        setState({ kind: 'idle' })
      } else if ('conflict' in r) setState({ kind: 'conflict', ...r.conflict })
      else setState({ kind: 'error', text: r.error })
    } catch (e) {
      setState({ kind: 'error', text: (e as Error).message })
    }
  }

  const syncedHere = !!game.syncedAt && game.syncedTo === cfg.url

  if (state.kind === 'conflict') {
    const parts = [
      state.game && 'its Games row',
      state.goals > 0 && `${state.goals} Goals row${state.goals === 1 ? '' : 's'}`,
      state.attendance > 0 && `attendance for ${state.attendance} kids`,
    ].filter(Boolean)
    return (
      <div className="card stack">
        <p>The sheet already has Game {game.number}: {parts.join(', ')}. Replace it with this game?</p>
        <div className="row">
          <button className="grow danger" onClick={() => run(true)}>Replace</button>
          <button className="grow ghost" onClick={() => setState({ kind: 'idle' })}>Cancel</button>
        </div>
        <p className="small muted">Cancel if the Game # is wrong, fix it in the app, then sync again.</p>
      </div>
    )
  }

  return (
    <div className="stack">
      <button className="primary big block" disabled={state.kind === 'busy'} onClick={() => run(syncedHere)}>
        {state.kind === 'busy' ? 'Syncing…' : syncedHere ? 'Sync again' : 'Sync to sheet'}
      </button>
      {state.kind === 'error' && <p className="small" style={{ color: 'var(--them)' }}>{state.text}</p>}
      <p className="small muted">
        {syncedHere ? `Synced ${when(game.syncedAt!)}. ` : game.syncedAt ? 'Not synced to this sheet yet. ' : 'Not synced yet. '}
        The app is the master copy: fix mistakes here and sync again; edits made in the sheet are overwritten.
      </p>
    </div>
  )
}

/** Roster → Load roster from sheet. Adds and updates kids; never removes anyone. */
export function LoadRosterButton() {
  const { settings } = useAppState()
  const cfg = settings.sheetSync
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  if (!cfg) return null
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <button
        className="block"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setMsg(null)
          try {
            const rows = await fetchRoster(cfg)
            let added = 0
            update((s) => {
              const before = s.roster.length
              s.roster = mergeRoster(s.roster, rows, newId)
              added = s.roster.length - before
            })
            setMsg({ text: `Loaded ${rows.length} players from the sheet${added ? ` (${added} new)` : ''}.` })
          } catch (e) {
            setMsg({ text: (e as Error).message, bad: true })
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? 'Loading…' : 'Load roster from sheet'}
      </button>
      {msg && <p className="small" style={{ color: msg.bad ? 'var(--them)' : undefined }}>{msg.text}</p>}
    </div>
  )
}
