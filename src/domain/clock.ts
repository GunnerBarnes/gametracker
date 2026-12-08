import type { ClockMark, ClockState } from './types'

export function remainingMs(c: ClockState, now: number): number {
  if (c.runningSince === null) return c.remainingMs
  return Math.max(0, c.remainingMs - (now - c.runningSince))
}

export function markAt(c: ClockState, now: number): ClockMark {
  return { half: c.half, remainingMs: remainingMs(c, now) }
}

export function start(c: ClockState, now: number): ClockState {
  if (c.runningSince !== null || c.remainingMs <= 0) return c
  return { ...c, runningSince: now }
}

export function stop(c: ClockState, now: number): ClockState {
  if (c.runningSince === null) return c
  return { ...c, remainingMs: remainingMs(c, now), runningSince: null }
}

/** "13:42" style; rounds up so 0.4s left still shows 0:01, like an arena clock. */
export function fmt(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Parse "13:42", "1342" or "13" (minutes) into ms; null if invalid. */
export function parse(text: string, maxMs: number): number | null {
  const t = text.trim()
  let m: number, s: number
  if (/^\d{1,2}:\d{2}$/.test(t)) [m, s] = t.split(':').map(Number)
  else if (/^\d{3,4}$/.test(t)) [m, s] = [Number(t.slice(0, -2)), Number(t.slice(-2))]
  else if (/^\d{1,2}$/.test(t)) [m, s] = [Number(t), 0]
  else return null
  if (s >= 60) return null
  const ms = (m * 60 + s) * 1000
  return ms <= maxMs ? ms : null
}

export const halfLabel = (h: 1 | 2) => (h === 1 ? '1st' : '2nd')
