import * as clock from './clock'
import { nextLineup } from './rotation'
import type { Game, Goal, PlayerId } from './types'

/** All actions mutate a draft Game (see store.update). `now` is wall-clock ms. */

export const GRACE_MS = 10_000

export function newGame(id: string, number: number, halfMs: number): Game {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    id,
    number,
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    opponent: '',
    homeAway: 'Home',
    location: '',
    status: 'setup',
    dressed: [],
    goalie: null,
    rotation: { kind: 'fixed', a: [null, null, null, null], b: [null, null, null, null], floater: null },
    out: {},
    nextSwaps: {},
    shifts: [],
    clock: { half: 1, remainingMs: halfMs, runningSince: null },
    goals: [],
    saves: [],
  }
}

export function goLive(g: Game, halfMs: number) {
  g.status = 'live'
  g.clock = { half: 1, remainingMs: halfMs, runningSince: null }
  g.shifts = []
  g.shifts.push({ lineup: nextLineup(g), start: clock.markAt(g.clock, Date.now()) })
}

export function toggleClock(g: Game, now: number) {
  g.clock = g.clock.runningSince === null ? clock.start(g.clock, now) : clock.stop(g.clock, now)
}

export function setClock(g: Game, ms: number) {
  g.clock = { ...g.clock, remainingMs: ms, runningSince: null }
}

export function changeShift(g: Game, now: number) {
  g.shifts.push({ lineup: nextLineup(g), start: clock.markAt(g.clock, now) })
  g.nextSwaps = {}
}

export function undoShift(g: Game) {
  if (g.shifts.length > 1) g.shifts.pop()
}

export function startSecondHalf(g: Game, halfMs: number) {
  g.clock = { half: 2, remainingMs: halfMs, runningSince: null }
  g.shifts.push({ lineup: nextLineup(g), start: clock.markAt(g.clock, 0) })
  g.nextSwaps = {}
}

export function endGame(g: Game, now: number) {
  g.clock = clock.stop(g.clock, now)
  g.status = 'final'
}

/** Swap a kid on the ice right now for a bench kid. */
export function swapOnIce(g: Game, off: PlayerId, on: PlayerId) {
  const cur = g.shifts[g.shifts.length - 1]
  if (cur) cur.lineup = cur.lineup.map((id) => (id === off ? on : id))
}

/** Queue a swap for the next Shift only. `off` is the kid planned for it. */
export function swapNext(g: Game, off: PlayerId, on: PlayerId) {
  // If `off` is itself a replacement, re-point the original swap.
  const original = Object.keys(g.nextSwaps).find((k) => g.nextSwaps[k] === off)
  if (original) {
    if (original === on) delete g.nextSwaps[original]
    else g.nextSwaps[original] = on
  } else {
    g.nextSwaps[off] = on
  }
}

/**
 * Two kids trade Rotation spots for the rest of the Game (e.g. the lines were changed at puck drop).
 * The current Shift is corrected too, so goals and Shift counts credit the right kid from now on.
 * Earlier Shifts stay as recorded.
 */
export function swapSpots(g: Game, x: PlayerId, y: PlayerId) {
  const trade = (id: PlayerId | null) => (id === x ? y : id === y ? x : id)
  const r = g.rotation
  if (r.kind === 'fixed') {
    r.a = r.a.map(trade)
    r.b = r.b.map(trade)
    r.floater = trade(r.floater)
  } else {
    r.order = r.order.map((id) => trade(id) as PlayerId)
  }
  const cur = g.shifts[g.shifts.length - 1]
  if (cur) cur.lineup = cur.lineup.map((id) => trade(id) as PlayerId)
  // A one-Shift swap queued for either kid no longer points at the right spot.
  for (const [k, v] of Object.entries(g.nextSwaps)) if ([x, y].includes(k) || [x, y].includes(v)) delete g.nextSwaps[k]
}

/** Mark a kid out of the game from the next Shift on. */
export function markOut(g: Game, id: PlayerId) {
  g.out[id] = g.shifts.length
  delete g.nextSwaps[id]
}

export function markBackIn(g: Game, id: PlayerId) {
  delete g.out[id]
}

/** Who can be credited with a goal at `now`: On Ice, plus the previous group during the grace period. */
export function goalCandidates(g: Game, now: number): { onIce: PlayerId[]; previous: PlayerId[] } {
  const cur = g.shifts[g.shifts.length - 1]
  const prev = g.shifts[g.shifts.length - 2]
  if (!cur) return { onIce: [], previous: [] }
  const mark = clock.markAt(g.clock, now)
  const inGrace = prev && cur.start.half === mark.half && cur.start.remainingMs - mark.remainingMs < GRACE_MS
  return {
    onIce: cur.lineup,
    previous: inGrace ? prev.lineup.filter((id) => !cur.lineup.includes(id)) : [],
  }
}

export function addGoal(g: Game, goal: Goal) {
  g.goals.push(goal)
}

export function updateGoal(g: Game, id: string, patch: Partial<Goal>) {
  const goal = g.goals.find((x) => x.id === id)
  if (goal) Object.assign(goal, patch)
}

export function deleteGoal(g: Game, id: string) {
  g.goals = g.goals.filter((x) => x.id !== id)
}

export function addSave(g: Game, team: 'us' | 'them') {
  g.saves.push({ team, half: g.clock.half })
}

export function removeSave(g: Game, team: 'us' | 'them') {
  for (let i = g.saves.length - 1; i >= 0; i--) {
    if (g.saves[i].team === team) {
      g.saves.splice(i, 1)
      return
    }
  }
}

export function score(g: Game) {
  const us = g.goals.filter((x) => x.team === 'us').length
  return { us, them: g.goals.length - us }
}
