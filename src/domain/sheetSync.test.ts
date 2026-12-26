import { describe, expect, it } from 'vitest'
import { mergeRoster, parseSetupCode, syncPayload } from './sheetSync'
import type { Game, Player } from './types'

const roster: Player[] = [
  { id: 'p1', name: 'Alex M.', jersey: '12' },
  { id: 'p2', name: 'Sam T. ', jersey: '7' },
  { id: 'p3', name: 'Jo K.', jersey: '3' },
]

const game: Game = {
  id: 'g', number: 13, date: '2026-12-12', time: '09:00', opponent: 'Methuen Mite 1', homeAway: 'Away',
  location: 'Methuen', status: 'final', dressed: ['p1', 'p2', 'p3'], goalie: 'p3',
  rotation: { kind: 'rolling', order: [] }, out: {}, nextSwaps: {}, shifts: [],
  clock: { half: 2, remainingMs: 0, runningSince: null },
  goals: [
    { id: '2', team: 'them', at: { half: 2, remainingMs: 600_000 }, scorer: null, assist1: null, assist2: null },
    { id: '1', team: 'us', at: { half: 1, remainingMs: 822_000 }, scorer: 'p1', assist1: 'p2', assist2: null },
  ],
  saves: [{ team: 'us', half: 1 }, { team: 'them', half: 2 }, { team: 'them', half: 2 }],
}

describe('syncPayload', () => {
  it('builds the game in sheet terms, names trimmed, goals in game order', () => {
    expect(syncPayload(game, roster)).toEqual({
      number: 13, date: '2026-12-12', opponent: 'Methuen Mite 1', homeAway: 'Away', location: 'Methuen',
      saves: 1, oppSaves: 2,
      goals: [
        { period: '1st', team: 'Us', scorer: 'Alex M.', assist1: 'Sam T.', assist2: '', time: '13:42' },
        { period: '2nd', team: 'Them', scorer: '', assist1: '', assist2: '', time: '10:00' },
      ],
      attendance: { 'Alex M.': 1, 'Sam T.': 1, 'Jo K.': 'G' },
    })
  })
})

describe('parseSetupCode', () => {
  const url = 'https://script.google.com/macros/s/AKfy123/exec'
  it('splits url and secret', () => expect(parseSetupCode(` ${url}#abcdef0123456789abcd \n`)).toEqual({ url, secret: 'abcdef0123456789abcd' }))
  it('rejects other urls and short secrets', () => {
    expect(parseSetupCode('https://evil.example.com/x#abcdef0123456789abcd')).toBeNull()
    expect(parseSetupCode(`${url}#short`)).toBeNull()
    expect(parseSetupCode(url)).toBeNull()
  })
})

describe('mergeRoster', () => {
  let n = 0
  const id = () => `new${++n}`
  it('updates by name, catches renames by jersey, adds new kids, keeps app-only kids, sheet order first', () => {
    const app: Player[] = [
      { id: 'a', name: 'Alex M', jersey: '12' }, // renamed on the sheet to "Alex M."
      { id: 'b', name: 'Sam T.', jersey: '7' },
      { id: 'c', name: 'Guest K.', jersey: '99' }, // not on the sheet
    ]
    const sheet = [{ jersey: '8', name: 'Sam T.' }, { jersey: '12', name: 'Alex M.' }, { jersey: '5', name: 'New Kid' }]
    expect(mergeRoster(app, sheet, id)).toEqual([
      { id: 'b', name: 'Sam T.', jersey: '8' },
      { id: 'a', name: 'Alex M.', jersey: '12' },
      { id: 'new1', name: 'New Kid', jersey: '5' },
      { id: 'c', name: 'Guest K.', jersey: '99' },
    ])
  })
})
