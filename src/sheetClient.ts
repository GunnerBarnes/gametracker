/**
 * The one place that talks to Google. Today: the season sheet's Apps Script web app.
 * Swapping to the Sheets API later means replacing this file only.
 */
import type { SyncGame } from './domain/sheetSync'
import type { Settings } from './domain/types'

export type SyncResult =
  | { ok: true }
  | { ok: false; conflict: { game: boolean; goals: number; attendance: number } }
  | { ok: false; error: string }

async function call(cfg: NonNullable<Settings['sheetSync']>, body: object): Promise<any> {
  let res: Response
  try {
    // text/plain keeps this a "simple" request, so the browser skips the CORS preflight Apps Script can't answer.
    res = await fetch(cfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...body, secret: cfg.secret }),
    })
  } catch {
    throw new Error("Couldn't reach the sheet. Check your signal and try again.")
  }
  if (!res.ok) throw new Error(`The sheet answered with an error (${res.status}). Check the script is deployed for "Anyone".`)
  try {
    return await res.json()
  } catch {
    throw new Error('The sheet sent back something unexpected. Check the script is deployed as a web app for "Anyone".')
  }
}

export async function syncGame(cfg: NonNullable<Settings['sheetSync']>, game: SyncGame, replace: boolean): Promise<SyncResult> {
  const r = await call(cfg, { action: 'sync', game, replace })
  if (r.ok) return { ok: true }
  if (r.conflict) return { ok: false, conflict: r.conflict }
  return { ok: false, error: String(r.error ?? 'Sync failed.') }
}

export async function fetchRoster(cfg: NonNullable<Settings['sheetSync']>): Promise<{ jersey: string; name: string }[]> {
  const r = await call(cfg, { action: 'roster' })
  if (!r.ok) throw new Error(String(r.error ?? 'Could not read the roster.'))
  return r.roster
}
