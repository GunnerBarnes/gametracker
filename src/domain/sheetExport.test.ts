import { describe, expect, it } from 'vitest'
import { attendanceColumn, gamesRow, goalsRows, savesRow, sheetDate } from './sheetExport'
import type { Game, Player } from './types'

const roster: Player[] = [
  { id: 'p1', name: 'Alex M.', jersey: '12' },
  { id: 'p2', name: 'Sam T.', jersey: '7' },
  { id: 'p3', name: 'Jo K.', jersey: '3' },
]

const game: Game = {
  id: 'g', number: 13, date: '2026-12-12', time: '09:00', opponent: 'Methuen Mite 1', homeAway: 'Away',
  location: 'Methuen', status: 'final', dressed: ['p1', 'p3'], goalie: 'p3',
  rotation: { kind: 'rolling', order: [] }, out: {}, nextSwaps: {}, shifts: [],
  clock: { half: 2, remainingMs: 0, runningSince: null },
  goals: [
    { id: '2', team: 'them', at: { half: 2, remainingMs: 600_000 }, scorer: null, assist1: null, assist2: null },
    { id: '1', team: 'us', at: { half: 1, remainingMs: 822_000 }, scorer: 'p1', assist1: 'p2', assist2: null },
  ],
  saves: [{ team: 'us', half: 1 }, { team: 'us', half: 2 }, { team: 'them', half: 2 }],
}

describe('sheet export', () => {
  it('formats dates like the sheet', () => expect(sheetDate('2026-12-05')).toBe('Dec 5, 2026'))
  it('games row', () => expect(gamesRow(game)).toBe('13\tDec 12, 2026\tMethuen Mite 1\tAway\tMethuen'))
  it('saves row', () => expect(savesRow(game)).toBe('2\t1'))
  it('goals rows in game order', () =>
    expect(goalsRows(game, roster)).toBe('13\t1st\tUs\tAlex M.\tSam T.\t\t13:42\n13\t2nd\tThem\t\t\t\t10:00'))
  it('attendance column in roster order', () => expect(attendanceColumn(game, roster)).toBe('1\n\nG'))
})
