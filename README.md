# Game Tracker

A phone web app for tracking youth hockey games live: game clock, shift rotation, goals and assists, and saves. After the game it syncs the game straight to the season stats Google Sheet (with copy-and-paste rows as a backup).

- Product requirements: [`docs/PRD.md`](docs/PRD.md)
- Glossary: [`CONTEXT.md`](CONTEXT.md)
- Sheet sync setup: [`apps-script/SETUP.md`](apps-script/SETUP.md)

## Develop

```sh
npm install
npm run dev     # http://localhost:5173/gametracker/ (also on your LAN for phone testing)
npm test
npm run build
```

Pushing to `main` deploys to GitHub Pages.

## Install on iPhone

Open https://gunnerbarnes.github.io/gametracker/ in Safari, tap Share, then **Add to Home Screen**, and always use that icon: it keeps its own data, separate from Safari tabs (handy for testing in a tab without touching real games). Data is stored on the phone only. Use Settings → Export to back it up.

Updates install automatically; close the app from the app switcher and reopen it to pick one up.

## Sheet sync

`apps-script/Code.gs` runs inside the season sheet as a web app and receives games from the app (Summary → Sync to sheet). One-time setup: [`apps-script/SETUP.md`](apps-script/SETUP.md). After changing the script, redeploy it as a new version (see the setup guide).

## Code layout

- `src/domain/`: pure logic with tests: clock, rotation, game actions, sheet export and sync payload.
- `src/screens/`: one file per screen; `SheetSync.tsx` holds the sync UI.
- `src/sheetClient.ts`: the only code that talks to Google.
- `src/appsScript.test.ts`: runs `apps-script/Code.gs` against an in-memory sheet laid out like the season sheet.
