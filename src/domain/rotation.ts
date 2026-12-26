import type { FixedLinesRotation, Game, PlayerId, Rotation } from './types'

/** Floater cycle, as offsets into an 18-Shift cycle starting at Shift 3 (1-based). */
const FLOATER_CYCLE = 18
const FLOATER_START = 3
const FLOATER_SLOTS: Record<number, { line: 'a' | 'b'; pos: number }> = {
  0: { line: 'a', pos: 0 },
  2: { line: 'a', pos: 1 },
  4: { line: 'a', pos: 2 },
  6: { line: 'a', pos: 3 },
  9: { line: 'b', pos: 0 },
  11: { line: 'b', pos: 1 },
  13: { line: 'b', pos: 2 },
  15: { line: 'b', pos: 3 },
}

/** Which Line slot (if any) the Floater takes on a 1-based Shift number. */
export function floaterSlot(shiftNo: number): { line: 'a' | 'b'; pos: number } | null {
  if (shiftNo < FLOATER_START) return null
  return FLOATER_SLOTS[(shiftNo - FLOATER_START) % FLOATER_CYCLE] ?? null
}

/** Planned lineup for Fixed Lines on a 1-based Shift number. May contain nulls for empty slots. */
export function fixedLinesPlan(r: FixedLinesRotation, shiftNo: number): (PlayerId | null)[] {
  const line = shiftNo % 2 === 1 ? 'a' : 'b'
  const lineup = [...r[line]]
  const f = floaterSlot(shiftNo)
  if (r.floater && f && f.line === line) lineup[f.pos] = r.floater
  return lineup
}

/**
 * Planned lineup for Rolling Order on a 1-based Shift number: the next four kids in order,
 * skipping anyone out of the game at the time of each Shift.
 */
export function rollingPlan(order: PlayerId[], shiftNo: number, out: Record<PlayerId, number> = {}): (PlayerId | null)[] {
  if (order.length === 0) return [null, null, null, null]
  let p = 0
  let lineup: (PlayerId | null)[] = []
  for (let s = 1; s <= shiftNo; s++) {
    const available = (id: PlayerId) => !(id in out) || out[id] > s - 1
    const eligible = order.filter(available).length
    lineup = []
    let scanned = 0
    while (lineup.length < Math.min(4, eligible) && scanned < order.length * 2) {
      const id = order[p % order.length]
      p++
      scanned++
      if (available(id) && !lineup.includes(id)) lineup.push(id)
    }
    while (lineup.length < 4) lineup.push(null)
  }
  return lineup
}

export function plannedLineup(rotation: Rotation, shiftNo: number, out: Record<PlayerId, number> = {}): (PlayerId | null)[] {
  if (rotation.kind === 'rolling') return rollingPlan(rotation.order, shiftNo, out)
  const shiftIndex = shiftNo - 1
  return fixedLinesPlan(rotation, shiftNo).map((id) => (id && id in out && out[id] <= shiftIndex ? null : id))
}

export function shiftCounts(game: Pick<Game, 'shifts'>): Record<PlayerId, number> {
  const counts: Record<PlayerId, number> = {}
  for (const s of game.shifts) for (const id of s.lineup) counts[id] = (counts[id] ?? 0) + 1
  return counts
}

export function skatersOf(game: Pick<Game, 'dressed' | 'goalie'>): PlayerId[] {
  return game.dressed.filter((id) => id !== game.goalie)
}

/**
 * The lineup for the next Shift: the plan, with empty slots filled by the bench kid
 * with the fewest Shifts (ties → longest since last Shift), then queued swaps applied.
 */
export function nextLineup(game: Game): PlayerId[] {
  const shiftNo = game.shifts.length + 1
  const shiftIndex = shiftNo - 1
  const plan = plannedLineup(game.rotation, shiftNo, game.out)
  const isIn = (id: PlayerId) => !(id in game.out) || game.out[id] > shiftIndex
  const counts = shiftCounts(game)
  const lastPlayed = (id: PlayerId) => {
    for (let i = game.shifts.length - 1; i >= 0; i--) if (game.shifts[i].lineup.includes(id)) return i
    return -1
  }
  const lineup = plan.filter((id): id is PlayerId => id !== null && isIn(id))
  const bench = skatersOf(game)
    .filter((id) => isIn(id) && !lineup.includes(id))
    .sort((x, y) => (counts[x] ?? 0) - (counts[y] ?? 0) || lastPlayed(x) - lastPlayed(y))
  while (lineup.length < 4 && bench.length) lineup.push(bench.shift()!)
  return lineup.map((id) => (game.nextSwaps[id] && isIn(game.nextSwaps[id]) ? game.nextSwaps[id] : id))
}

/** Which rotations are allowed for a number of Skaters. */
export function allowedRotations(skaterCount: number): Rotation['kind'][] {
  if (skaterCount === 8 || skaterCount === 9) return ['fixed', 'rolling']
  return ['rolling']
}

/** Labels of slots that sit the final `tail` Shifts of a `total`-Shift game. */
export function predictedEndSitters(rotation: Rotation, total = 24, tail = 3): string[] {
  const labels = rotation.kind === 'fixed'
    ? ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', ...(rotation.floater ? ['F'] : [])]
    : rotation.order.map((_, i) => String(i + 1))
  const labelled: Rotation = rotation.kind === 'fixed'
    ? { kind: 'fixed', a: ['A1', 'A2', 'A3', 'A4'], b: ['B1', 'B2', 'B3', 'B4'], floater: rotation.floater ? 'F' : null }
    : { kind: 'rolling', order: labels }
  const played = new Set<string>()
  for (let s = total - tail + 1; s <= total; s++) for (const id of plannedLineup(labelled, s)) if (id) played.add(id)
  return labels.filter((l) => !played.has(l))
}

/** Dressed Skaters who did not play any of the final `tail` Shifts of a finished game. */
export function actualEndSitters(game: Game, tail = 3): PlayerId[] {
  if (game.shifts.length < tail) return []
  const last = new Set(game.shifts.slice(-tail).flatMap((s) => s.lineup))
  return skatersOf(game).filter((id) => !(id in game.out) && !last.has(id))
}

/** A kid's Rotation spot as a short label: A1–B4 or F for Fixed Lines, 1…n for Rolling Order. */
export function spotLabel(rotation: Rotation, id: PlayerId): string | null {
  if (rotation.kind === 'rolling') {
    const i = rotation.order.indexOf(id)
    return i < 0 ? null : String(i + 1)
  }
  if (rotation.floater === id) return 'F'
  const a = rotation.a.indexOf(id)
  if (a >= 0) return `A${a + 1}`
  const b = rotation.b.indexOf(id)
  return b >= 0 ? `B${b + 1}` : null
}
