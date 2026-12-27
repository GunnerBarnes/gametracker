export type PlayerId = string

export interface Player {
  id: PlayerId
  name: string
  jersey: string
}

export type Half = 1 | 2

/** A point on the Game Clock: which Half, and milliseconds remaining. */
export interface ClockMark {
  half: Half
  remainingMs: number
}

export interface FixedLinesRotation {
  kind: 'fixed'
  /** Slots A1–A4; null = unfilled. */
  a: (PlayerId | null)[]
  b: (PlayerId | null)[]
  floater: PlayerId | null
}

export interface RollingOrderRotation {
  kind: 'rolling'
  order: PlayerId[]
}

export type Rotation = FixedLinesRotation | RollingOrderRotation

export interface Shift {
  /** The four Skaters actually on the ice (after any swaps). */
  lineup: PlayerId[]
  start: ClockMark
}

export interface Goal {
  id: string
  team: 'us' | 'them'
  at: ClockMark
  scorer: PlayerId | null
  assist1: PlayerId | null
  assist2: PlayerId | null
}

export interface Save {
  team: 'us' | 'them'
  half: Half
}

export interface ClockState {
  half: Half
  /** Remaining at the moment the clock was last stopped/started. */
  remainingMs: number
  /** Wall-clock ms when it was started; null when stopped. */
  runningSince: number | null
}

export type GameStatus = 'setup' | 'live' | 'final'

export interface Game {
  id: string
  number: number
  date: string // YYYY-MM-DD
  time: string // HH:MM
  opponent: string
  homeAway: 'Home' | 'Away'
  location: string
  status: GameStatus
  dressed: PlayerId[]
  goalie: PlayerId | null
  rotation: Rotation
  /** Player → index of first Shift they are out for. */
  out: Record<PlayerId, number>
  /** Swaps queued for the next Shift: benched kid → replacement. */
  nextSwaps: Record<PlayerId, PlayerId>
  shifts: Shift[]
  clock: ClockState
  goals: Goal[]
  saves: Save[]
  /** Wall-clock ms of the last successful sync to the season sheet. */
  syncedAt?: number
  /** Which sheet (its sync URL) that was. A sync to a different sheet counts as a first sync. */
  syncedTo?: string
}

export interface Settings {
  halfMinutes: number
  teamName: string
  /** Apps Script web app that writes to the season sheet. */
  sheetSync?: { url: string; secret: string }
}

export interface AppState {
  version: 1
  roster: Player[]
  games: Game[]
  settings: Settings
}
