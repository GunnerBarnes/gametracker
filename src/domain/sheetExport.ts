import { fmt, halfLabel } from './clock'
import type { Game, Player, PlayerId } from './types'

/** Rows to paste into the season sheet. Tab-separated so Google Sheets splits them into cells. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function sheetDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${MONTHS[m - 1]} ${d}, ${y}`
}

const tsv = (rows: (string | number)[][]) => rows.map((r) => r.join('\t')).join('\n')

/** Games tab A–G: Game # | Date | Opponent | Home/Away | Location | Saves | Opp Saves. */
export function gamesRow(game: Game): string {
  const us = game.saves.filter((s) => s.team === 'us').length
  return tsv([[game.number, sheetDate(game.date), game.opponent, game.homeAway, game.location, us, game.saves.length - us]])
}

export function goalsRows(game: Game, roster: Player[]): string {
  const name = (id: PlayerId | null) => (id ? roster.find((p) => p.id === id)?.name ?? '' : '')
  const sorted = [...game.goals].sort((x, y) => x.at.half - y.at.half || y.at.remainingMs - x.at.remainingMs)
  return tsv(
    sorted.map((g) => [
      game.number,
      halfLabel(g.at.half),
      g.team === 'us' ? 'Us' : 'Them',
      name(g.scorer),
      name(g.assist1),
      name(g.assist2),
      fmt(g.at.remainingMs),
    ]),
  )
}

/** One cell per roster player, in roster order: 1 = Skater, G = Goalie, blank = not Dressed. */
export function attendanceColumn(game: Game, roster: Player[]): string {
  return roster
    .map((p) => (p.id === game.goalie ? 'G' : game.dressed.includes(p.id) ? '1' : ''))
    .join('\n')
}
