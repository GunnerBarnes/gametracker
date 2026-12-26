import { useState } from 'react'
import type { Nav } from '../App'
import { newId, update, useAppState } from '../store'
import { LoadRosterButton } from './SheetSync'

/** Parse rows pasted from the sheet's Roster tab: "Jersey<TAB>Name[<TAB>Position]". */
function parsePaste(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.split('\t').map((c) => c.trim()))
    .filter((cells) => cells.length >= 2 && cells[1] && !/^name$/i.test(cells[1]))
    .map(([jersey, name]) => ({ jersey, name }))
}

export default function RosterScreen({ nav }: { nav: Nav }) {
  const { roster } = useAppState()
  const [paste, setPaste] = useState('')
  const [showPaste, setShowPaste] = useState(roster.length === 0)

  const move = (i: number, d: number) =>
    update((s) => {
      const j = i + d
      if (j < 0 || j >= s.roster.length) return
      ;[s.roster[i], s.roster[j]] = [s.roster[j], s.roster[i]]
    })

  return (
    <div>
      <div className="spread">
        <h1>Roster</h1>
        <button className="link" onClick={() => nav({ name: 'home' })}>Done</button>
      </div>
      <p className="small muted">Use exactly the same names as the sheet's Roster tab: Sheet sync matches kids by name. Copy-paste Attendance also relies on the same order.</p>

      <div className="list">
        {roster.map((p, i) => (
          <div key={p.id} className="card row">
            <input
              style={{ width: 64, textAlign: 'center' }}
              inputMode="numeric"
              value={p.jersey}
              onChange={(e) => update((s) => { s.roster[i].jersey = e.target.value })}
            />
            <input className="grow" value={p.name} onChange={(e) => update((s) => { s.roster[i].name = e.target.value })} />
            <button className="ghost" style={{ padding: '0 10px' }} onClick={() => move(i, -1)} aria-label="Move up">↑</button>
            <button className="ghost" style={{ padding: '0 10px' }} onClick={() => move(i, 1)} aria-label="Move down">↓</button>
            <button
              className="danger"
              style={{ padding: '0 10px' }}
              onClick={() => confirmDelete(p.name) && update((s) => { s.roster.splice(i, 1) })}
              aria-label="Remove"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        <button className="grow" onClick={() => update((s) => { s.roster.push({ id: newId(), jersey: '', name: '' }) })}>
          + Add player
        </button>
        <button className="grow ghost" onClick={() => setShowPaste(!showPaste)}>Paste from sheet</button>
      </div>

      <LoadRosterButton />

      {showPaste && (
        <div className="card stack" style={{ marginTop: 12 }}>
          <p className="small muted">In the sheet, select the Jersey # and Name cells on the Roster tab, copy, and paste here.</p>
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'41\tAlex M.\n7\tSam T.'} />
          <button
            className="primary block"
            disabled={parsePaste(paste).length === 0}
            onClick={() => {
              const rows = parsePaste(paste)
              update((s) => {
                for (const r of rows) {
                  const existing = s.roster.find((p) => p.name === r.name)
                  if (existing) existing.jersey = r.jersey
                  else s.roster.push({ id: newId(), ...r })
                }
              })
              setPaste('')
              setShowPaste(false)
            }}
          >
            Import {parsePaste(paste).length || ''} players
          </button>
        </div>
      )}
    </div>
  )
}

function confirmDelete(name: string) {
  return window.confirm(`Remove ${name || 'this player'} from the roster?`)
}
