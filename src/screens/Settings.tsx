import type { Nav } from '../App'
import type { AppState } from '../domain/types'
import { getState, replaceState, update, useAppState } from '../store'
import { SheetSyncSettings } from './SheetSync'

export default function SettingsScreen({ nav }: { nav: Nav }) {
  const { settings } = useAppState()

  const exportJson = async () => {
    const text = JSON.stringify(getState(), null, 2)
    const file = new File([text], `gametracker-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {})
    } else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(file)
      a.download = file.name
      a.click()
    }
  }

  const importJson = async (file: File | undefined) => {
    if (!file) return
    try {
      const data = JSON.parse(await file.text()) as AppState
      if (data.version !== 1 || !Array.isArray(data.roster) || !Array.isArray(data.games)) throw new Error('bad file')
      if (window.confirm(`Replace all data with this backup (${data.roster.length} players, ${data.games.length} games)?`)) {
        replaceState(data)
      }
    } catch {
      window.alert('That file is not a Game Tracker backup.')
    }
  }

  return (
    <div>
      <div className="spread">
        <h1>Settings</h1>
        <button className="link" onClick={() => nav({ name: 'home' })}>Done</button>
      </div>
      <div className="stack">
        <label className="field">
          <span>Team name</span>
          <input value={settings.teamName} onChange={(e) => update((s) => { s.settings.teamName = e.target.value })} />
        </label>
        <label className="field">
          <span>Half length (minutes)</span>
          <input
            inputMode="numeric"
            value={settings.halfMinutes}
            onChange={(e) => update((s) => { s.settings.halfMinutes = Math.max(1, Number(e.target.value) || 24) })}
          />
        </label>
      </div>

      <h2>Sheet sync</h2>
      <SheetSyncSettings />

      <h2>Backup</h2>
      <p className="small muted">Your data lives only on this phone. Export a backup now and then.</p>
      <div className="stack">
        <button className="block" onClick={exportJson}>Export all data</button>
        <label className="block" style={{ display: 'block' }}>
          <input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={(e) => importJson(e.target.files?.[0])} />
          <span className="card" style={{ display: 'block', textAlign: 'center', fontWeight: 600 }}>Import backup…</span>
        </label>
      </div>
    </div>
  )
}
