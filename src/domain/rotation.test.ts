import { describe, expect, it } from 'vitest'
import { allowedRotations, floaterSlot, nextLineup, plannedLineup, predictedEndSitters } from './rotation'
import type { FixedLinesRotation, Game } from './types'

const fixed: FixedLinesRotation = {
  kind: 'fixed',
  a: ['a1', 'a2', 'a3', 'a4'],
  b: ['b1', 'b2', 'b3', 'b4'],
  floater: 'f',
}

function game(partial: Partial<Game>): Game {
  return {
    id: 'g', number: 1, date: '', time: '', opponent: '', homeAway: 'Home', location: '',
    status: 'live', dressed: [], goalie: null, rotation: fixed, out: {}, nextSwaps: {}, shifts: [],
    clock: { half: 1, remainingMs: 0, runningSince: null }, goals: [], saves: [],
    ...partial,
  }
}

describe('Fixed Lines with a Floater', () => {
  it('Floater plays shifts 3,5,7,9 on A then 12,14,16,18 on B, then repeats', () => {
    const plays = []
    for (let s = 1; s <= 24; s++) if (floaterSlot(s)) plays.push(s)
    expect(plays).toEqual([3, 5, 7, 9, 12, 14, 16, 18, 21, 23])
  })

  it('substitutes into the right slot', () => {
    expect(plannedLineup(fixed, 1)).toEqual(['a1', 'a2', 'a3', 'a4'])
    expect(plannedLineup(fixed, 3)).toEqual(['f', 'a2', 'a3', 'a4'])
    expect(plannedLineup(fixed, 5)).toEqual(['a1', 'f', 'a3', 'a4'])
    expect(plannedLineup(fixed, 10)).toEqual(['b1', 'b2', 'b3', 'b4'])
    expect(plannedLineup(fixed, 12)).toEqual(['f', 'b2', 'b3', 'b4'])
    expect(plannedLineup(fixed, 23)).toEqual(['a1', 'f', 'a3', 'a4'])
  })

  it('predicts A2 sits the last 6 minutes of a 24-shift game', () => {
    expect(predictedEndSitters(fixed)).toEqual(['A2'])
  })

  it('without a Floater, lines just alternate', () => {
    const eight = { ...fixed, floater: null }
    expect(plannedLineup(eight, 3)).toEqual(['a1', 'a2', 'a3', 'a4'])
    expect(predictedEndSitters(eight)).toEqual([])
  })
})

describe('Rolling Order', () => {
  const nine = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
  const rolling = { kind: 'rolling' as const, order: nine }

  it('sends the next four in order, wrapping', () => {
    expect(plannedLineup(rolling, 1)).toEqual(['1', '2', '3', '4'])
    expect(plannedLineup(rolling, 2)).toEqual(['5', '6', '7', '8'])
    expect(plannedLineup(rolling, 3)).toEqual(['9', '1', '2', '3'])
  })

  it('never has a kid on more than 2 shifts in a row with 6 skaters', () => {
    const six = { kind: 'rolling' as const, order: nine.slice(0, 6) }
    for (const kid of six.order) {
      let run = 0
      for (let s = 1; s <= 24; s++) {
        run = plannedLineup(six, s).includes(kid) ? run + 1 : 0
        expect(run).toBeLessThanOrEqual(2)
      }
    }
  })

  it('skips a kid who is out from a given shift onward', () => {
    // '5' out from shift index 1 (= shift 2)
    expect(plannedLineup(rolling, 2, { '5': 1 })).toEqual(['6', '7', '8', '9'])
    expect(plannedLineup(rolling, 3, { '5': 1 })).toEqual(['1', '2', '3', '4'])
  })
})

describe('nextLineup', () => {
  const dressed = ['a1', 'a2', 'a3', 'a4', 'b1', 'b2', 'b3', 'b4', 'f', 'g']

  it('fills an out kid\'s slot with the bench kid with fewest shifts', () => {
    const g = game({
      dressed, goalie: 'g', out: { a3: 0 },
      shifts: [{ lineup: ['b1', 'b2', 'b3', 'b4'], start: { half: 1, remainingMs: 0 } }],
    })
    // Shift 2 is a B shift; make it an A shift by adding one more
    g.shifts.unshift({ lineup: ['a1', 'a2', 'a4', 'f'], start: { half: 1, remainingMs: 0 } })
    // shift 3: floater takes A1, A3 is out → bench = a1 (1 shift), b* (1 shift)... a1 played shift 1, b's shift 2
    const next = nextLineup(g)
    expect(next).toHaveLength(4)
    expect(next).not.toContain('a3')
    expect(next).toContain('f')
  })

  it('applies a queued swap', () => {
    const g = game({ dressed, goalie: 'g', nextSwaps: { a2: 'b3' } })
    expect(nextLineup(g)).toEqual(['a1', 'b3', 'a3', 'a4'])
  })
})

describe('allowedRotations', () => {
  it('only offers Fixed Lines at 8 or 9 skaters', () => {
    expect(allowedRotations(9)).toEqual(['fixed', 'rolling'])
    expect(allowedRotations(8)).toEqual(['fixed', 'rolling'])
    expect(allowedRotations(7)).toEqual(['rolling'])
    expect(allowedRotations(6)).toEqual(['rolling'])
  })
})
