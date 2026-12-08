import { useSyncExternalStore } from 'react'
import type { AppState } from './domain/types'

const KEY = 'gametracker:v1'

const empty: AppState = {
  version: 1,
  roster: [],
  games: [],
  settings: { halfMinutes: 24, teamName: 'My Team' },
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...empty, ...JSON.parse(raw) }
  } catch {
    /* fall through */
  }
  return empty
}

let state: AppState = load()
const listeners = new Set<() => void>()

export function getState() {
  return state
}

/** Apply a mutation to a copy of the state, persist it and notify subscribers. */
export function update(mutate: (draft: AppState) => void) {
  const draft = structuredClone(state)
  mutate(draft)
  state = draft
  localStorage.setItem(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export function replaceState(next: AppState) {
  update((d) => Object.assign(d, next))
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export const newId = () => crypto.randomUUID()

// Ask Safari not to evict our storage.
navigator.storage?.persist?.().catch(() => {})
