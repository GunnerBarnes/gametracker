import { useState } from 'react'
import type { Nav } from '../App'
import * as clock from '../domain/clock'
import * as act from '../domain/gameActions'
import { shiftCounts, skatersOf } from '../domain/rotation'
import { attendanceColumn, gamesRow, goalsRows } from '../domain/sheetExport'
import type { Game, Goal, PlayerId } from '../domain/types'
import { update, useAppState } from '../store'
import { CopyButton, Sheet, playerMap, updateGame } from '../ui'
import { SyncPanel } from './SheetSync'

export default function Summary({ nav, game }: { nav: Nav; game: Game }) {
  const { roster } = useAppState()
  const players = playerMap(roster)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [editDetails, setEditDetails] = useState(false)
  const s = act.score(game)
  const counts = shiftCounts(game)
  const ours = game.goals.filter((g) => g.team === 'us')
  const goalsBy = (id: PlayerId) => ours.filter((g) => g.scorer === id).length
  const assistsBy = (id: PlayerId) => ours.filter((g) => g.assist1 === id || g.assist2 === id).length
  const name = (id: PlayerId | null) => (id ? players.get(id)?.name ?? '?' : '')
  const sorted = [...game.goals].sort((x, y) => x.at.half - y.at.half || y.at.remainingMs - x.at.remainingMs)
  const savesUs = game.saves.filter((x) => x.team === 'us').length

  return (
    <div>
      <div className="spread">
        <h1>#{game.number} vs {game.opponent}</h1>
        <button className="link" onClick={() => nav({ name: 'home' })}>Home</button>
      </div>
      <div className="card" style={{ textAlign: 'center' }}>
        <div className="score" style={{ fontSize: 44 }}>
          <span style={{ color: 'var(--us)' }}>{s.us}</span> – <span style={{ color: 'var(--them)' }}>{s.them}</span>
        </div>
        <div className="small muted">{game.date} · {game.homeAway} · {game.location}</div>
        <button className="link" onClick={() => setEditDetails(true)}>Edit details</button>
      </div>

      <h2>Goals · tap to edit</h2>
      <div className="small">
        {sorted.map((g) => (
          <button
            key={g.id}
            className="block ghost spread"
            style={{ border: 'none', borderTop: '1px solid var(--line)', borderRadius: 0, fontWeight: 400, textAlign: 'left' }}
            onClick={() => setEditing(g)}
          >
            <span style={{ color: g.team === 'us' ? 'var(--us)' : 'var(--them)' }}>
              {g.team === 'us' ? name(g.scorer) || '?' : 'Them'}
              {g.assist1 && <span className="muted"> ({[g.assist1, g.assist2].filter(Boolean).map((id) => name(id!)).join(', ')})</span>}
            </span>
            <span className="muted">{clock.halfLabel(g.at.half)} {clock.fmt(g.at.remainingMs)}</span>
          </button>
        ))}
      </div>

      <h2>Players</h2>
      <table className="stats">
        <thead>
          <tr><th>Player</th><th>G</th><th>A</th><th>P</th><th>Shifts</th></tr>
        </thead>
        <tbody>
          {skatersOf(game).map((id) => (
            <tr key={id}>
              <td>{players.get(id)?.jersey} {name(id)}{id in game.out ? ' (out)' : ''}</td>
              <td>{goalsBy(id)}</td>
              <td>{assistsBy(id)}</td>
              <td>{goalsBy(id) + assistsBy(id)}</td>
              <td>{counts[id] ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted">
        Goalie {name(game.goalie)}: {savesUs} saves, {s.them} goals against · Their goalie: {game.saves.length - savesUs} saves
      </p>

      <h2>Season sheet</h2>
      <SyncPanel game={game} />

      <h2>Copy for Sheets (backup)</h2>
      <p className="small muted">Click the first empty cell in column A of each tab, then paste.</p>
      <div className="list">
        <CopyButton label="Games tab" hint="Game # → Opp Saves" text={gamesRow(game)} />
        <CopyButton label="Goals tab" hint={`${game.goals.length} rows, Game # → Time`} text={goalsRows(game, roster)} />
        <CopyButton label="Attendance tab" hint={`Paste in the G${game.number} column, row 2`} text={attendanceColumn(game, roster)} />
      </div>

      <div style={{ marginTop: 24 }}>
        <button className="block ghost" onClick={() => updateGame(game.id, (g) => { g.status = 'live' })}>
          Reopen game
        </button>
        <button
          className="block danger"
          style={{ marginTop: 12 }}
          onClick={() => {
            if (!window.confirm(`Delete Game #${game.number} vs ${game.opponent} from this phone? This can't be undone. Rows already synced to the sheet stay there.`)) return
            update((s) => { s.games = s.games.filter((g) => g.id !== game.id) })
            nav({ name: 'home' })
          }}
        >
          Delete game
        </button>
      </div>

      {editing && <GoalEditor game={game} goal={editing} onClose={() => setEditing(null)} />}
      {editDetails && <DetailsEditor game={game} onClose={() => setEditDetails(false)} />}
    </div>
  )
}

export function GoalEditor({ game, goal, onClose }: { game: Game; goal: Goal; onClose: () => void }) {
  const { roster } = useAppState()
  const [draft, setDraft] = useState(goal)
  const [time, setTime] = useState(clock.fmt(goal.at.remainingMs))
  const options = roster.filter((p) => game.dressed.includes(p.id))
  const ms = clock.parse(time, 60 * 60_000)

  const pick = (key: 'scorer' | 'assist1' | 'assist2') => (
    <label className="field">
      <span>{{ scorer: 'Scorer', assist1: 'Primary assist', assist2: 'Secondary assist' }[key]}</span>
      <select value={draft[key] ?? ''} onChange={(e) => setDraft({ ...draft, [key]: e.target.value || null })}>
        <option value="">—</option>
        {options.map((p) => <option key={p.id} value={p.id}>{p.jersey} {p.name}</option>)}
      </select>
    </label>
  )

  return (
    <Sheet title="Edit goal" onClose={onClose}>
      <div className="stack">
        <div className="seg">
          {(['us', 'them'] as const).map((t) => (
            <button key={t} className={draft.team === t ? 'on' : ''} onClick={() => setDraft({ ...draft, team: t })}>{t === 'us' ? 'Us' : 'Them'}</button>
          ))}
        </div>
        <div className="seg">
          {([1, 2] as const).map((h) => (
            <button key={h} className={draft.at.half === h ? 'on' : ''} onClick={() => setDraft({ ...draft, at: { ...draft.at, half: h } })}>{clock.halfLabel(h)} Half</button>
          ))}
        </div>
        <label className="field">
          <span>Time on clock</span>
          <input inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        {draft.team === 'us' && (
          <>
            {pick('scorer')}
            {pick('assist1')}
            {pick('assist2')}
          </>
        )}
        <button
          className="primary block"
          disabled={ms === null}
          onClick={() => {
            const patch: Goal = draft.team === 'us'
              ? { ...draft, at: { ...draft.at, remainingMs: ms! } }
              : { ...draft, at: { ...draft.at, remainingMs: ms! }, scorer: null, assist1: null, assist2: null }
            updateGame(game.id, (g) => act.updateGoal(g, goal.id, patch))
            onClose()
          }}
        >
          Save
        </button>
        <button className="danger block" onClick={() => { updateGame(game.id, (g) => act.deleteGoal(g, goal.id)); onClose() }}>
          Delete goal
        </button>
      </div>
    </Sheet>
  )
}

/** Fix a finished Game's details, e.g. a Game # pushed up by a test game. */
function DetailsEditor({ game, onClose }: { game: Game; onClose: () => void }) {
  const { games } = useAppState()
  const [d, setD] = useState({ number: String(game.number), date: game.date, opponent: game.opponent, homeAway: game.homeAway, location: game.location })
  const number = Number(d.number)
  const valid = Number.isInteger(number) && number >= 1 && d.opponent.trim() !== '' && d.date !== ''
  const clash = games.find((g) => g.id !== game.id && g.number === number)
  const renumbered = number !== game.number

  return (
    <Sheet title="Edit game details" onClose={onClose}>
      <div className="stack">
        <label className="field">
          <span>Game #</span>
          <input inputMode="numeric" value={d.number} onChange={(e) => setD({ ...d, number: e.target.value })} />
        </label>
        {clash && <p className="small" style={{ color: 'var(--them)' }}>Game #{number} is already used by the game vs {clash.opponent || '?'} on this phone.</p>}
        {renumbered && game.syncedAt && (
          <p className="small muted">
            This game was synced as Game #{game.number}. The sheet keeps those rows: clear them there by hand. Syncing as #{number} will ask before replacing anything.
          </p>
        )}
        <label className="field">
          <span>Date</span>
          <input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        </label>
        <label className="field">
          <span>Opponent</span>
          <input value={d.opponent} onChange={(e) => setD({ ...d, opponent: e.target.value })} />
        </label>
        <div className="seg">
          {(['Home', 'Away'] as const).map((h) => (
            <button key={h} className={d.homeAway === h ? 'on' : ''} onClick={() => setD({ ...d, homeAway: h })}>{h}</button>
          ))}
        </div>
        <label className="field">
          <span>Location</span>
          <input value={d.location} onChange={(e) => setD({ ...d, location: e.target.value })} />
        </label>
        <button
          className="primary block"
          disabled={!valid}
          onClick={() => {
            updateGame(game.id, (g) => {
              if (renumbered) {
                // A different Game # is a different set of rows in the sheet: treat the next sync as a first sync.
                delete g.syncedAt
                delete g.syncedTo
              }
              g.number = number
              g.date = d.date
              g.opponent = d.opponent.trim()
              g.homeAway = d.homeAway
              g.location = d.location.trim()
            })
            onClose()
          }}
        >
          Save
        </button>
      </div>
    </Sheet>
  )
}
