import { useState } from 'react'
import { useAppState } from './store'
import Home from './screens/Home'
import RosterScreen from './screens/Roster'
import SettingsScreen from './screens/Settings'
import Setup from './screens/Setup'
import Live from './screens/Live'
import Summary from './screens/Summary'

export type Route =
  | { name: 'home' }
  | { name: 'roster' }
  | { name: 'settings' }
  | { name: 'game'; id: string }

export type Nav = (r: Route) => void

export default function App() {
  const state = useAppState()
  // Resume a live game after a reload.
  const [route, setRoute] = useState<Route>(() => {
    const live = state.games.find((g) => g.status === 'live')
    return live ? { name: 'game', id: live.id } : { name: 'home' }
  })
  const nav: Nav = (r) => {
    setRoute(r)
    window.scrollTo(0, 0)
  }

  switch (route.name) {
    case 'home':
      return <Home nav={nav} />
    case 'roster':
      return <RosterScreen nav={nav} />
    case 'settings':
      return <SettingsScreen nav={nav} />
    case 'game': {
      const game = state.games.find((g) => g.id === route.id)
      if (!game) return <Home nav={nav} />
      if (game.status === 'setup') return <Setup nav={nav} game={game} />
      if (game.status === 'live') return <Live nav={nav} game={game} />
      return <Summary nav={nav} game={game} />
    }
  }
}
