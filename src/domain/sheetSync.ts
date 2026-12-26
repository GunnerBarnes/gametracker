import { fmt, halfLabel } from './clock'
import type { Game, Player, PlayerId } from './types'

/** What the app sends to the season sheet's Apps Script (apps-script/Code.gs) for one Game. */
export interface SyncGame {
  number: number
  date: string // YYYY-MM-DD
  opponent: string
  homeAway: 'Home' | 'Away'
  location: string
  saves: number
  oppSaves: number
  goals: { period: string; team: 'Us' | 'Them'; scorer: string; assist1: string; assist2: string; time: string }[]
  /** Roster name → 1 (Skater) or 'G' (Goalie). Kids not Dressed are left out. */
  attendance: Record<string, 1 | 'G'>
}

export function syncPayload(game: Game, roster: Player[]): SyncGame {
  const name = (id: PlayerId | null) => (id ? roster.find((p) => p.id === id)?.name.trim() ?? '' : '')
  const us = game.saves.filter((s) => s.team === 'us').length
  const attendance: SyncGame['attendance'] = {}
  for (const p of roster) {
    if (p.id === game.goalie) attendance[p.name.trim()] = 'G'
    else if (game.dressed.includes(p.id)) attendance[p.name.trim()] = 1
  }
  return {
    number: game.number,
    date: game.date,
    opponent: game.opponent,
    homeAway: game.homeAway,
    location: game.location,
    saves: us,
    oppSaves: game.saves.length - us,
    goals: [...game.goals]
      .sort((x, y) => x.at.half - y.at.half || y.at.remainingMs - x.at.remainingMs)
      .map((g) => ({
        period: halfLabel(g.at.half),
        team: g.team === 'us' ? 'Us' : 'Them',
        scorer: name(g.scorer),
        assist1: name(g.assist1),
        assist2: name(g.assist2),
        time: fmt(g.at.remainingMs),
      })),
    attendance,
  }
}

/** "https://script.google.com/macros/s/…/exec#SECRET", as logged by setupCode() in the script. */
export function parseSetupCode(text: string): { url: string; secret: string } | null {
  const t = text.trim()
  const i = t.lastIndexOf('#')
  if (i < 0) return null
  const url = t.slice(0, i)
  const secret = t.slice(i + 1)
  if (!/^https:\/\/script\.google(usercontent)?\.com\/\S+$/.test(url) || secret.length < 16) return null
  return { url, secret }
}

/**
 * Bring the app roster in line with the sheet's Roster tab: match by name (then by jersey, which
 * catches a renamed kid), update, add new kids, and never remove anyone. Sheet order first.
 */
export function mergeRoster(roster: Player[], sheet: { jersey: string; name: string }[], newId: () => string): Player[] {
  const left = [...roster]
  const take = (pred: (p: Player) => boolean) => {
    const i = left.findIndex(pred)
    return i < 0 ? null : left.splice(i, 1)[0]
  }
  const sheetNames = new Set(sheet.map((r) => r.name.toLowerCase()))
  const merged = sheet.map((r) => {
    const match =
      take((p) => p.name.trim().toLowerCase() === r.name.toLowerCase()) ??
      take((p) => !!r.jersey && p.jersey === r.jersey && !sheetNames.has(p.name.trim().toLowerCase()))
    return match ? { ...match, name: r.name, jersey: r.jersey } : { id: newId(), name: r.name, jersey: r.jersey }
  })
  return [...merged, ...left]
}
