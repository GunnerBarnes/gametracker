import { describe, expect, it } from 'vitest'
import { swapSpots } from './gameActions'
import { nextLineup, spotLabel } from './rotation'
import type { Game, Rotation } from './types'

function game(rotation: Rotation, lineup: string[]): Game {
  return {
    id: 'g', number: 1, date: '', time: '', opponent: '', homeAway: 'Home', location: '',
    status: 'live', dressed: [], goalie: null, rotation, out: {}, nextSwaps: {},
    shifts: [{ lineup, start: { half: 1, remainingMs: 1_440_000 } }],
    clock: { half: 1, remainingMs: 1_440_000, runningSince: null }, goals: [], saves: [],
  }
}

const fixed = (): Rotation => ({ kind: 'fixed', a: ['a1', 'a2', 'a3', 'a4'], b: ['b1', 'b2', 'b3', 'b4'], floater: 'f' })

describe('swapSpots', () => {
  it('trades Line spots and fixes the Shift on the ice', () => {
    const g = game(fixed(), ['a1', 'a2', 'a3', 'a4'])
    swapSpots(g, 'a2', 'b3')
    expect(spotLabel(g.rotation, 'b3')).toBe('A2')
    expect(spotLabel(g.rotation, 'a2')).toBe('B3')
    expect(g.shifts[0].lineup).toEqual(['a1', 'b3', 'a3', 'a4'])
    expect(nextLineup(g)).toEqual(['b1', 'b2', 'a2', 'b4'])
  })

  it('works with the Floater', () => {
    const g = game(fixed(), ['a1', 'a2', 'a3', 'a4'])
    swapSpots(g, 'f', 'a1')
    expect(spotLabel(g.rotation, 'a1')).toBe('F')
    expect(g.shifts[0].lineup).toEqual(['f', 'a2', 'a3', 'a4'])
  })

  it('trades Rolling Order positions', () => {
    const g = game({ kind: 'rolling', order: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] }, ['p1', 'p2', 'p3', 'p4'])
    swapSpots(g, 'p2', 'p5')
    expect(g.rotation).toEqual({ kind: 'rolling', order: ['p1', 'p5', 'p3', 'p4', 'p2', 'p6'] })
    expect(g.shifts[0].lineup).toEqual(['p1', 'p5', 'p3', 'p4'])
  })

  it('drops one-Shift swaps involving either kid', () => {
    const g = game(fixed(), ['a1', 'a2', 'a3', 'a4'])
    g.nextSwaps = { b1: 'a2', b2: 'f' }
    swapSpots(g, 'a2', 'b3')
    expect(g.nextSwaps).toEqual({ b2: 'f' })
  })
})
