import { beforeEach, describe, expect, it } from 'vitest'
import code from '../apps-script/Code.gs?raw'

/** Runs apps-script/Code.gs against an in-memory spreadsheet laid out like the season sheet. */

type Cell = string | number | Date
class FakeSheet {
  grid: Cell[][] = []
  get(r: number, c: number): Cell { return this.grid[r - 1]?.[c - 1] ?? '' }
  set(r: number, c: number, v: Cell) { (this.grid[r - 1] ??= [])[c - 1] = v }
  getRange(row: number, col: number, rows: number, cols: number) {
    return {
      getValues: () => Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => this.get(row + i, col + j))),
      setValues: (v: Cell[][]) => {
        if (v.length !== rows || v.some((r) => r.length !== cols)) throw new Error('size mismatch')
        v.forEach((r, i) => r.forEach((x, j) => this.set(row + i, col + j, x)))
      },
    }
  }
  col(c: number, from: number, to: number) { return Array.from({ length: to - from + 1 }, (_, i) => this.get(from + i, c)) }
}

const SECRET = 's3cret-s3cret-s3cret'
let sheets: Record<string, FakeSheet>
let script: { doPost: (e: object) => { body: string } }

function load() {
  const env = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n: string) => sheets[n] }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => SECRET, setProperty: () => {} }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (body: string) => ({ body, setMimeType() { return this } }) },
    ScriptApp: {}, Utilities: {}, Logger: {},
  }
  const fn = new Function(...Object.keys(env), `${code}\nreturn { doPost }`)
  return fn(...Object.values(env))
}

const rows = () => sheets.Goals.grid.slice(1)
const post = (body: object) => JSON.parse(script.doPost({ postData: { contents: JSON.stringify({ secret: SECRET, ...body }) } }).body)

const players = ['Ann A.', 'Ben B.', 'Cal C.', 'Dee D.']

beforeEach(() => {
  sheets = { Roster: new FakeSheet(), Games: new FakeSheet(), Goals: new FakeSheet(), Attendance: new FakeSheet() }
  players.forEach((n, i) => {
    sheets.Roster.set(i + 2, 1, String(i + 1))
    sheets.Roster.set(i + 2, 2, n)
    sheets.Attendance.set(i + 2, 2, n) // mirrors Roster by formula in the real sheet
  })
  for (let n = 1; n <= 30; n++) sheets.Games.set(n + 1, 1, n) // Game # pre-filled 1–30
  // Game 1 already entered by hand: a row, two goals, attendance.
  ;[1, new Date(2026, 8, 19), 'Opp One', 'Home', 'Rink', 3, 4].forEach((v, j) => sheets.Games.set(2, j + 1, v))
  sheets.Goals.grid = [['Game #', 'Period', 'Team', 'Scorer', 'Assist 1', 'Assist 2', 'Time'], [1, '1st', 'Us', 'Ann A.', '', '', '20:00'], [1, '2nd', 'Them', '', '', '', '5:00']]
  sheets.Attendance.set(2, 3, 1)
  // Game 3 also present, so a re-synced Game 2 must land between them.
  sheets.Goals.grid.push([3, '1st', 'Us', 'Cal C.', '', '', '9:00'])
  script = load()
})

const game2 = {
  number: 2, date: '2026-12-12', opponent: 'Opp Two', homeAway: 'Away', location: 'Away Rink', saves: 5, oppSaves: 6,
  goals: [
    { period: '1st', team: 'Us', scorer: 'Ben B.', assist1: 'Ann A.', assist2: '', time: '13:42' },
    { period: '2nd', team: 'Them', scorer: '', assist1: '', assist2: '', time: '10:00' },
  ],
  attendance: { 'Ann A.': 1, 'Ben B.': 1, 'Dee D.': 'G' },
}

describe('Apps Script sync', () => {
  it('rejects a wrong secret', () => {
    const r = JSON.parse(script.doPost({ postData: { contents: JSON.stringify({ secret: 'nope', action: 'roster' }) } }).body)
    expect(r.ok).toBe(false)
  })

  it('returns the roster', () => {
    expect(post({ action: 'roster' })).toEqual({ ok: true, roster: players.map((name, i) => ({ jersey: String(i + 1), name })) })
  })

  it('writes a new game into its row, goals between games 1 and 3, and its attendance column', () => {
    expect(post({ action: 'sync', game: game2 })).toEqual({ ok: true, goals: 2 })
    const row = sheets.Games.getRange(3, 1, 1, 7).getValues()[0]
    expect(row[0]).toBe(2)
    expect((row[1] as Date).toDateString()).toBe(new Date(2026, 11, 12).toDateString())
    expect(row.slice(2)).toEqual(['Opp Two', 'Away', 'Away Rink', 5, 6])
    expect(rows().map((r) => r[0])).toEqual([1, 1, 2, 2, 3])
    expect(rows()[2]).toEqual([2, '1st', 'Us', 'Ben B.', 'Ann A.', '', '13:42'])
    expect(sheets.Attendance.col(4, 2, 5)).toEqual([1, 1, '', 'G']) // column D = G2
  })

  it('asks before replacing a game already in the sheet, then replaces it cleanly', () => {
    const g1 = { ...game2, number: 1, goals: [game2.goals[0]] }
    expect(post({ action: 'sync', game: g1 })).toEqual({ ok: false, conflict: { game: true, goals: 2, attendance: 1 } })
    expect(rows()).toHaveLength(3) // nothing written
    expect(post({ action: 'sync', game: g1, replace: true }).ok).toBe(true)
    expect(rows().map((r) => r[0])).toEqual([1, 3, ''])
    expect(rows()[2]).toEqual(['', '', '', '', '', '', ''])
  })

  it('re-syncing the same game does not duplicate rows', () => {
    post({ action: 'sync', game: game2 })
    post({ action: 'sync', game: game2, replace: true })
    expect(rows().filter((r) => r[0] === 2)).toHaveLength(2)
  })

  it('writes nothing when a name is not on the sheet roster', () => {
    const bad = { ...game2, goals: [{ ...game2.goals[0], scorer: 'Benn B.' }] }
    const r = post({ action: 'sync', game: bad })
    expect(r.ok).toBe(false)
    expect(r.unknown).toEqual(['Benn B.'])
    expect(sheets.Games.get(3, 3)).toBe('')
    expect(rows()).toHaveLength(3)
  })

  it('refuses a game number the sheet has no room for', () => {
    expect(post({ action: 'sync', game: { ...game2, number: 31 } }).ok).toBe(false)
  })
})
