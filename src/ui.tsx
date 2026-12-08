import { useEffect, useState, type ReactNode } from 'react'
import type { Player, PlayerId } from './domain/types'
import { update } from './store'
import type { Game } from './domain/types'

export function firstName(p: Player | undefined) {
  return p ? p.name.split(' ')[0] : '?'
}

export function playerMap(roster: Player[]) {
  return new Map<PlayerId, Player>(roster.map((p) => [p.id, p]))
}

export function updateGame(id: string, fn: (g: Game) => void) {
  update((s) => {
    const g = s.games.find((x) => x.id === id)
    if (g) fn(g)
  })
}

export function Chip(props: {
  player?: Player
  onClick?: () => void
  badge?: ReactNode
  slot?: string
  className?: string
  disabled?: boolean
}) {
  const { player, onClick, badge, slot, className = '', disabled } = props
  return (
    <button className={`chip ${player ? '' : 'empty'} ${className}`} onClick={onClick} disabled={disabled}>
      {slot && <span className="slot">{slot}</span>}
      {player ? (
        <>
          <span className="num">{player.jersey || '–'}</span>
          <span className="nm">{firstName(player)}</span>
        </>
      ) : (
        <span className="num">+</span>
      )}
      {badge !== undefined && <span className="badge">{badge}</span>}
    </button>
  )
}

export function Sheet(props: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="backdrop" onClick={props.onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="spread">
          <h3>{props.title}</h3>
          <button className="link" onClick={props.onClose}>Close</button>
        </div>
        {props.children}
      </div>
    </div>
  )
}

/** Re-render every `ms` while `active`; returns the current time. */
export function useNow(active: boolean, ms = 250) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [active, ms])
  return active ? now : Date.now()
}

/** Keep the screen awake while mounted (where supported). */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        if (document.visibilityState === 'visible' && 'wakeLock' in navigator) {
          lock = await navigator.wakeLock.request('screen')
          if (cancelled) lock.release()
        }
      } catch {
        /* not supported or denied */
      }
    }
    acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', acquire)
      lock?.release().catch(() => {})
    }
  }, [])
}

export function CopyButton(props: { label: string; text: string; hint?: string }) {
  const [done, setDone] = useState(false)
  return (
    <div className="card">
      <div className="spread">
        <div>
          <b>{props.label}</b>
          {props.hint && <div className="small muted">{props.hint}</div>}
        </div>
        <button
          className={done ? 'us' : 'primary'}
          onClick={async () => {
            await navigator.clipboard.writeText(props.text)
            setDone(true)
            setTimeout(() => setDone(false), 2000)
          }}
        >
          {done ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}
