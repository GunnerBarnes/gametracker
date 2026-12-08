import type { Nav } from '../App'
import { newGame, score } from '../domain/gameActions'
import { newId, update, useAppState } from '../store'

export default function Home({ nav }: { nav: Nav }) {
  const { games, roster, settings } = useAppState()
  const sorted = [...games].sort((a, b) => b.number - a.number)

  const create = () => {
    const id = newId()
    const number = Math.max(0, ...games.map((g) => g.number)) + 1
    update((s) => {
      const g = newGame(id, number, s.settings.halfMinutes * 60_000)
      g.dressed = s.roster.map((p) => p.id)
      s.games.push(g)
    })
    nav({ name: 'game', id })
  }

  return (
    <div>
      <div className="spread">
        <h1>{settings.teamName}</h1>
        <div className="row">
          <button className="link" onClick={() => nav({ name: 'roster' })}>Roster</button>
          <button className="link" onClick={() => nav({ name: 'settings' })}>Settings</button>
        </div>
      </div>

      {roster.length === 0 ? (
        <div className="card stack">
          <p>Start by adding your roster.</p>
          <button className="primary block" onClick={() => nav({ name: 'roster' })}>Set up roster</button>
        </div>
      ) : (
        <button className="primary big block" onClick={create}>New Game</button>
      )}

      {sorted.length > 0 && <h2>Games</h2>}
      <div className="list">
        {sorted.map((g) => {
          const s = score(g)
          return (
            <button key={g.id} className="card block" style={{ textAlign: 'left', height: 'auto', padding: 12 }} onClick={() => nav({ name: 'game', id: g.id })}>
              <div className="spread">
                <span>#{g.number} {g.opponent || 'New game'}</span>
                <span className="score" style={{ fontSize: 18 }}>
                  {g.status === 'setup' ? <span className="muted small">setup</span> : `${s.us}–${s.them}`}
                </span>
              </div>
              <div className="small muted" style={{ fontWeight: 400 }}>
                {g.date} · {g.homeAway} · {g.location}
                {g.status === 'live' && <span className="warn"> · LIVE</span>}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
