import { useEffect, useState } from 'react'
import type { Nav } from '../App'
import * as clock from '../domain/clock'
import * as act from '../domain/gameActions'
import { nextLineup, shiftCounts, skatersOf, spotLabel } from '../domain/rotation'
import type { ClockMark, Game, PlayerId } from '../domain/types'
import { newId, useAppState } from '../store'
import { Chip, Sheet, firstName, playerMap, updateGame, useNow, useWakeLock } from '../ui'
import { GoalEditor } from './Summary'
import type { Goal } from '../domain/types'

type Swap = { which: 'now' | 'next'; id: PlayerId }

export default function Live({ nav, game }: { nav: Nav; game: Game }) {
  const { roster, settings } = useAppState()
  const players = playerMap(roster)
  const halfMs = settings.halfMinutes * 60_000
  const set = (fn: (g: Game) => void) => updateGame(game.id, fn)

  const running = game.clock.runningSince !== null
  const now = useNow(running)
  const remaining = clock.remainingMs(game.clock, now)
  useWakeLock()

  // Stop the clock at 0:00.
  useEffect(() => {
    if (running && remaining <= 0) set((g) => act.toggleClock(g, Date.now()))
  })

  const [swap, setSwap] = useState<Swap | null>(null)
  const [goalAt, setGoalAt] = useState<ClockMark | null>(null)
  const [editClock, setEditClock] = useState(false)
  const [editGoal, setEditGoal] = useState<Goal | null>(null)

  const s = act.score(game)
  const counts = shiftCounts(game)
  const current = game.shifts[game.shifts.length - 1]
  const next = nextLineup(game)
  const shiftElapsed = current && current.start.half === game.clock.half ? current.start.remainingMs - remaining : 0
  const atZero = remaining <= 0
  const outIds = Object.keys(game.out)
  const savesUs = game.saves.filter((x) => x.team === 'us').length
  const savesThem = game.saves.length - savesUs

  return (
    <div>
      <div className="scorebar">
        <button className="link" onClick={() => nav({ name: 'home' })}>‹ Home</button>
        <span className="score">
          <span style={{ color: 'var(--us)' }}>{s.us}</span>
          <span className="muted"> – </span>
          <span style={{ color: 'var(--them)' }}>{s.them}</span>
        </span>
        <span className="muted small">vs {game.opponent}</span>
      </div>

      <button
        className={`clock ${running ? 'running' : 'stopped'}`}
        onClick={() => !atZero && set((g) => act.toggleClock(g, Date.now()))}
      >
        {clock.fmt(remaining)}
      </button>
      <div className="clock-sub">
        <span>{clock.halfLabel(game.clock.half)} Half · {running ? 'tap to stop' : atZero ? 'end of half' : 'tap to start'}</span>
        {!running && !atZero && <button className="link" style={{ minHeight: 0 }} onClick={() => setEditClock(true)}>Edit time</button>}
      </div>

      {atZero && (
        <div style={{ marginTop: 10 }}>
          {game.clock.half === 1 ? (
            <button className="primary big block" onClick={() => set((g) => act.startSecondHalf(g, halfMs))}>Start 2nd Half</button>
          ) : (
            <button className="primary big block" onClick={() => set((g) => act.endGame(g, Date.now()))}>End Game</button>
          )}
        </div>
      )}

      <div className="panel-title">
        <b>On Ice · Shift {game.shifts.length}</b>
        <span>{clock.fmt(shiftElapsed)} in shift</span>
      </div>
      <div className="chips">
        {current?.lineup.map((id) => (
          <Chip key={id} player={players.get(id)} badge={counts[id] ?? 0} className="sel" onClick={() => setSwap({ which: 'now', id })} />
        ))}
      </div>

      <div className="panel-title">
        <b>Next Shift</b>
        <span>tap a kid to swap</span>
      </div>
      <div className="chips">
        {next.map((id) => (
          <Chip key={id} player={players.get(id)} badge={counts[id] ?? 0} onClick={() => setSwap({ which: 'next', id })} />
        ))}
      </div>

      <div className="row" style={{ marginTop: 10 }}>
        <button className="primary big grow" disabled={atZero} onClick={() => set((g) => act.changeShift(g, Date.now()))}>
          Change now
        </button>
        <button className="ghost" disabled={game.shifts.length < 2} onClick={() => set(act.undoShift)} style={{ minHeight: 72 }}>
          Undo
        </button>
      </div>

      <div className="goalbar">
        <button className="us big" onClick={() => setGoalAt(clock.markAt(game.clock, Date.now()))}>GOAL (US)</button>
        <button
          className="them big"
          onClick={() =>
            set((g) => act.addGoal(g, { id: newId(), team: 'them', at: clock.markAt(g.clock, Date.now()), scorer: null, assist1: null, assist2: null }))
          }
        >
          THEM
        </button>
      </div>

      <div className="saves">
        <div className="saver">
          <button className="ghost" onClick={() => set((g) => act.removeSave(g, 'us'))}>−</button>
          <div>
            <div className="n">{savesUs}</div>
            <div className="l">{firstName(players.get(game.goalie ?? ''))} saves</div>
          </div>
          <button onClick={() => set((g) => act.addSave(g, 'us'))}>+</button>
        </div>
        <div className="saver">
          <button className="ghost" onClick={() => set((g) => act.removeSave(g, 'them'))}>−</button>
          <div>
            <div className="n">{savesThem}</div>
            <div className="l">Their saves</div>
          </div>
          <button onClick={() => set((g) => act.addSave(g, 'them'))}>+</button>
        </div>
      </div>

      {game.goals.length > 0 && (
        <>
          <h2>Goals · tap to edit</h2>
          <div className="small">
            {[...game.goals].reverse().map((g) => (
              <div key={g.id} className="spread" style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }} onClick={() => setEditGoal(g)}>
                <span style={{ color: g.team === 'us' ? 'var(--us)' : 'var(--them)', fontWeight: 600 }}>
                  {g.team === 'us' ? players.get(g.scorer ?? '')?.name ?? '?' : game.opponent || 'Them'}
                  {g.assist1 && <span className="muted" style={{ fontWeight: 400 }}> ({[g.assist1, g.assist2].filter(Boolean).map((id) => firstName(players.get(id!))).join(', ')})</span>}
                </span>
                <span className="muted">{clock.halfLabel(g.at.half)} {clock.fmt(g.at.remainingMs)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {outIds.length > 0 && (
        <p className="small muted">
          Out of game: {outIds.map((id) => (
            <button key={id} className="link" onClick={() => set((g) => act.markBackIn(g, id))}>{firstName(players.get(id))} (return)</button>
          ))}
        </p>
      )}

      <div style={{ marginTop: 24 }}>
        <button className="danger block" onClick={() => window.confirm('End the game now?') && set((g) => act.endGame(g, Date.now()))}>
          End game early
        </button>
      </div>

      {swap && (
        <SwapSheet
          game={game}
          swap={swap}
          lineup={swap.which === 'now' ? current?.lineup ?? [] : next}
          players={players}
          counts={counts}
          onClose={() => setSwap(null)}
          onSwap={(on) => {
            set((g) => (swap.which === 'now' ? act.swapOnIce(g, swap.id, on) : act.swapNext(g, swap.id, on)))
            setSwap(null)
          }}
          onTrade={(other) => {
            set((g) => act.swapSpots(g, swap.id, other))
            setSwap(null)
          }}
          onOut={() => {
            set((g) => act.markOut(g, swap.id))
            setSwap(null)
          }}
        />
      )}

      {goalAt && <GoalSheet game={game} at={goalAt} players={players} onClose={() => setGoalAt(null)} />}

      {editGoal && <GoalEditor game={game} goal={editGoal} onClose={() => setEditGoal(null)} />}

      {editClock && (
        <ClockSheet
          initial={clock.fmt(remaining)}
          maxMs={halfMs}
          onClose={() => setEditClock(false)}
          onSet={(ms) => {
            set((g) => act.setClock(g, ms))
            setEditClock(false)
          }}
        />
      )}
    </div>
  )
}

function SwapSheet(props: {
  game: Game
  swap: Swap
  lineup: PlayerId[]
  players: ReturnType<typeof playerMap>
  counts: Record<PlayerId, number>
  onClose: () => void
  onSwap: (on: PlayerId) => void
  onTrade: (other: PlayerId) => void
  onOut: () => void
}) {
  const { game, swap, lineup, players, counts } = props
  const bench = skatersOf(game).filter((id) => !(id in game.out) && !lineup.includes(id))
  const name = players.get(swap.id)?.name ?? ''
  const others = skatersOf(game).filter((id) => id !== swap.id && !(id in game.out))
  const mySpot = spotLabel(game.rotation, swap.id)
  const spot = (id: PlayerId) => {
    const l = spotLabel(game.rotation, id)
    return l === 'F' ? 'FLOATER' : l ?? undefined
  }
  return (
    <Sheet title={`${name} · ${swap.which === 'now' ? 'on ice now' : 'next shift'}`} onClose={props.onClose}>
      <p className="small muted">Swap with (this shift only):</p>
      <div className="chips">
        {bench.map((id) => <Chip key={id} player={players.get(id)} badge={counts[id] ?? 0} onClick={() => props.onSwap(id)} />)}
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>
        Trade spots for the rest of the game{mySpot ? ` (${firstName(players.get(swap.id))} is ${mySpot === 'F' ? 'the Floater' : mySpot})` : ''}:
      </p>
      <div className="chips">
        {others.map((id) => (
          <Chip key={id} player={players.get(id)} slot={spot(id)} onClick={() => props.onTrade(id)} />
        ))}
      </div>
      <button className="danger block" style={{ marginTop: 16 }} onClick={props.onOut}>
        Mark {name.split(' ')[0]} out of the game
      </button>
    </Sheet>
  )
}

type Step = 'scorer' | 'assist1' | 'assist2'

function GoalSheet(props: { game: Game; at: ClockMark; players: ReturnType<typeof playerMap>; onClose: () => void }) {
  const { game, at, players } = props
  const [goalId] = useState(newId)
  const [step, setStep] = useState<Step>('scorer')
  const [picked, setPicked] = useState<PlayerId[]>([])
  // Candidates are fixed at the moment GOAL was tapped.
  const [cands] = useState(() => act.goalCandidates(game, Date.now()))

  const pick = (id: PlayerId | null) => {
    if (step === 'scorer' && id) {
      updateGame(game.id, (g) => act.addGoal(g, { id: goalId, team: 'us', at, scorer: id, assist1: null, assist2: null }))
      setPicked([id])
      setStep('assist1')
    } else if (step === 'assist1') {
      if (!id) return props.onClose()
      updateGame(game.id, (g) => act.updateGoal(g, goalId, { assist1: id }))
      setPicked([...picked, id])
      setStep('assist2')
    } else if (step === 'assist2') {
      if (id) updateGame(game.id, (g) => act.updateGoal(g, goalId, { assist2: id }))
      props.onClose()
    }
  }

  const title = { scorer: 'Who scored?', assist1: 'Primary assist?', assist2: 'Secondary assist?' }[step]
  const avail = (ids: PlayerId[]) => ids.filter((id) => !picked.includes(id))

  return (
    <Sheet title={`${title} · ${clock.halfLabel(at.half)} ${clock.fmt(at.remainingMs)}`} onClose={props.onClose}>
      <div className="chips">
        {avail(cands.onIce).map((id) => <Chip key={id} player={players.get(id)} onClick={() => pick(id)} />)}
      </div>
      {cands.previous.length > 0 && (
        <>
          <p className="small muted">Previous shift</p>
          <div className="chips">
            {avail(cands.previous).map((id) => <Chip key={id} player={players.get(id)} onClick={() => pick(id)} />)}
          </div>
        </>
      )}
      {step !== 'scorer' && (
        <button className="big block" style={{ marginTop: 12 }} onClick={() => pick(null)}>
          {step === 'assist1' ? 'Unassisted' : 'No secondary assist'}
        </button>
      )}
    </Sheet>
  )
}

function ClockSheet(props: { initial: string; maxMs: number; onClose: () => void; onSet: (ms: number) => void }) {
  const [text, setText] = useState(props.initial)
  const ms = clock.parse(text, props.maxMs)
  return (
    <Sheet title="Set game clock" onClose={props.onClose}>
      <p className="small muted">Match the arena clock. Type 13:42 or 1342.</p>
      <input
        autoFocus
        inputMode="numeric"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => e.target.select()}
        style={{ fontSize: 36, textAlign: 'center', minHeight: 72 }}
      />
      <button className="primary big block" style={{ marginTop: 12 }} disabled={ms === null} onClick={() => ms !== null && props.onSet(ms)}>
        Set
      </button>
    </Sheet>
  )
}
