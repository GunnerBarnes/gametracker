import type { Nav } from '../App'
import { goLive } from '../domain/gameActions'
import { actualEndSitters, allowedRotations, predictedEndSitters, skatersOf } from '../domain/rotation'
import type { Game, PlayerId } from '../domain/types'
import { update, useAppState } from '../store'
import { Chip, playerMap, updateGame } from '../ui'

const SLOT_LABELS = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4']

/** Remove kids who are no longer Skaters from the Rotation, and fix up the Rotation kind. */
function normalize(g: Game) {
  const skaters = skatersOf(g)
  const keep = (id: PlayerId | null) => (id && skaters.includes(id) ? id : null)
  const r = g.rotation
  if (r.kind === 'fixed') {
    r.a = r.a.map(keep)
    r.b = r.b.map(keep)
    r.floater = skaters.length === 9 ? keep(r.floater) : null
  } else {
    r.order = r.order.filter((id) => skaters.includes(id))
  }
  if (!allowedRotations(skaters.length).includes(r.kind)) g.rotation = { kind: 'rolling', order: [] }
}

export default function Setup({ nav, game }: { nav: Nav; game: Game }) {
  const { roster, games, settings } = useAppState()
  const players = playerMap(roster)
  const set = (fn: (g: Game) => void) => updateGame(game.id, fn)

  const skaters = skatersOf(game)
  const allowed = allowedRotations(skaters.length)
  const r = game.rotation
  const opponents = [...new Set(games.map((g) => g.opponent).filter(Boolean))]
  const locations = [...new Set(games.map((g) => g.location).filter(Boolean))]

  // Fairness hints
  const lastGame = games
    .filter((g) => g.status === 'final' && g.number < game.number)
    .sort((a, b) => b.number - a.number)[0]
  const satEndLast = new Set(lastGame ? actualEndSitters(lastGame) : [])
  const predicted = predictedEndSitters(r)

  // Rotation builder state
  const slotIds: (PlayerId | null)[] = r.kind === 'fixed' ? [...r.a, ...r.b, ...(skaters.length === 9 ? [r.floater] : [])] : []
  const assigned = new Set<PlayerId>(r.kind === 'fixed' ? (slotIds.filter(Boolean) as PlayerId[]) : r.order)
  const pool = skaters.filter((id) => !assigned.has(id))

  const assign = (id: PlayerId) =>
    set((g) => {
      const rot = g.rotation
      if (rot.kind === 'rolling') {
        rot.order.push(id)
        return
      }
      const i = rot.a.indexOf(null)
      if (i >= 0) return void (rot.a[i] = id)
      const j = rot.b.indexOf(null)
      if (j >= 0) return void (rot.b[j] = id)
      if (skatersOf(g).length === 9 && !rot.floater) rot.floater = id
    })

  const clearSlot = (index: number) =>
    set((g) => {
      const rot = g.rotation
      if (rot.kind !== 'fixed') return
      if (index < 4) rot.a[index] = null
      else if (index < 8) rot.b[index - 4] = null
      else rot.floater = null
    })

  const complete = r.kind === 'fixed' ? slotIds.every(Boolean) : r.order.length === skaters.length
  const ready = game.goalie !== null && skaters.length > 0 && complete && game.opponent.trim() !== ''

  const hint = (id: PlayerId) => (satEndLast.has(id) ? 'flag' : '')

  return (
    <div>
      <div className="spread">
        <h1>Game #{game.number}</h1>
        <button className="link" onClick={() => nav({ name: 'home' })}>Home</button>
      </div>

      <h2>Details</h2>
      <div className="stack">
        <label className="field">
          <span>Opponent</span>
          <input list="opponents" value={game.opponent} onChange={(e) => set((g) => { g.opponent = e.target.value })} />
          <datalist id="opponents">{opponents.map((o) => <option key={o} value={o} />)}</datalist>
        </label>
        <div className="seg">
          {(['Home', 'Away'] as const).map((h) => (
            <button key={h} className={game.homeAway === h ? 'on' : ''} onClick={() => set((g) => { g.homeAway = h })}>{h}</button>
          ))}
        </div>
        <label className="field">
          <span>Location</span>
          <input list="locations" value={game.location} onChange={(e) => set((g) => { g.location = e.target.value })} />
          <datalist id="locations">{locations.map((o) => <option key={o} value={o} />)}</datalist>
        </label>
        <div className="row">
          <label className="field grow">
            <span>Date</span>
            <input type="date" value={game.date} onChange={(e) => set((g) => { g.date = e.target.value })} />
          </label>
          <label className="field grow">
            <span>Time</span>
            <input type="time" value={game.time} onChange={(e) => set((g) => { g.time = e.target.value })} />
          </label>
          <label className="field" style={{ width: 80 }}>
            <span>Game #</span>
            <input inputMode="numeric" value={game.number} onChange={(e) => set((g) => { g.number = Number(e.target.value) || g.number })} />
          </label>
        </div>
      </div>

      <h2>Dressed · tap to mark absent</h2>
      <div className="chips">
        {roster.map((p) => {
          const on = game.dressed.includes(p.id)
          return (
            <Chip
              key={p.id}
              player={p}
              className={on ? '' : 'off'}
              onClick={() =>
                set((g) => {
                  g.dressed = on ? g.dressed.filter((x) => x !== p.id) : roster.map((q) => q.id).filter((id) => id === p.id || g.dressed.includes(id))
                  if (!g.dressed.includes(g.goalie ?? '')) g.goalie = null
                  normalize(g)
                })
              }
            />
          )
        })}
      </div>

      <h2>Goalie</h2>
      <div className="chips">
        {game.dressed.map((id) => (
          <Chip
            key={id}
            player={players.get(id)}
            className={game.goalie === id ? 'sel goalie' : 'off'}
            onClick={() => set((g) => { g.goalie = g.goalie === id ? null : id; normalize(g) })}
          />
        ))}
      </div>

      <h2>Rotation · {skaters.length} skaters</h2>
      {skaters.length < 6 && <p className="warn small">Fewer than 6 skaters: some kids will play more than 2 shifts in a row.</p>}
      {allowed.length > 1 && (
        <div className="seg" style={{ marginBottom: 10 }}>
          <button className={r.kind === 'fixed' ? 'on' : ''} onClick={() => set((g) => { g.rotation = { kind: 'fixed', a: [null, null, null, null], b: [null, null, null, null], floater: null } })}>
            Fixed Lines
          </button>
          <button className={r.kind === 'rolling' ? 'on' : ''} onClick={() => set((g) => { g.rotation = { kind: 'rolling', order: [] } })}>
            Rolling Order
          </button>
        </div>
      )}

      {r.kind === 'fixed' ? (
        <>
          <p className="small muted">Tap kids below to fill A1 → B4{skaters.length === 9 ? ' → Floater' : ''}. Tap a slot to clear it.</p>
          <div className="chips">
            {slotIds.map((id, i) => {
              const label = i < 8 ? SLOT_LABELS[i] : 'F'
              return (
                <Chip
                  key={label}
                  slot={label === 'F' ? 'FLOATER' : label}
                  player={id ? players.get(id) : undefined}
                  className={`${predicted.includes(label) ? 'flag' : ''}`}
                  onClick={() => id && clearSlot(i)}
                />
              )
            })}
          </div>
        </>
      ) : (
        <>
          <p className="small muted">Tap kids below in the order they go out. Tap a number to remove it.</p>
          <div className="chips">
            {r.order.map((id, i) => (
              <Chip
                key={id}
                slot={String(i + 1)}
                player={players.get(id)}
                className={predicted.includes(String(i + 1)) ? 'flag' : ''}
                onClick={() => set((g) => { if (g.rotation.kind === 'rolling') g.rotation.order.splice(i, 1) })}
              />
            ))}
          </div>
        </>
      )}

      {predicted.length > 0 && complete && (
        <p className="small warn">Orange slot{predicted.length > 1 ? 's' : ''} ({predicted.join(', ')}) will likely sit the final 6 minutes.</p>
      )}

      {r.kind === 'fixed' &&
        predicted.map((label) => {
          const i = label === 'F' ? 8 : SLOT_LABELS.indexOf(label)
          const id = slotIds[i]
          return id && satEndLast.has(id) ? (
            <p key={label} className="small warn">⚠ {players.get(id)?.name} sat the end last game and is in {label} again.</p>
          ) : null
        })}

      {pool.length > 0 && (
        <>
          <h2>Unassigned</h2>
          <div className="chips">
            {pool.map((id) => <Chip key={id} player={players.get(id)} className={hint(id)} onClick={() => assign(id)} />)}
          </div>
        </>
      )}
      {satEndLast.size > 0 && (
        <p className="small warn">
          Orange outline = sat the final 6 min last game:{' '}
          {[...satEndLast].map((id) => players.get(id)?.name).filter(Boolean).join(', ')}
        </p>
      )}

      <div className="stack" style={{ marginTop: 20 }}>
        <button className="primary big block" disabled={!ready} onClick={() => set((g) => goLive(g, settings.halfMinutes * 60_000))}>
          Start Game
        </button>
        {!ready && (
          <p className="small muted" style={{ textAlign: 'center' }}>
            {!game.opponent.trim() ? 'Add the opponent. ' : ''}
            {game.goalie === null ? 'Pick a goalie. ' : ''}
            {!complete ? 'Fill the rotation.' : ''}
          </p>
        )}
        <button
          className="danger block"
          onClick={() => {
            if (window.confirm('Delete this game?')) {
              update((s) => { s.games = s.games.filter((g) => g.id !== game.id) })
              nav({ name: 'home' })
            }
          }}
        >
          Delete game
        </button>
      </div>
    </div>
  )
}
