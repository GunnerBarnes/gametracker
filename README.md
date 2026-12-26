# Game Tracker

A phone web app for tracking youth hockey games live: game clock, shift rotation, goals and assists, and saves. Afterwards it produces rows to paste into the season stats sheet.

- Product requirements: [`docs/PRD.md`](docs/PRD.md)
- Glossary: [`CONTEXT.md`](CONTEXT.md)

## Develop

```sh
npm install
npm run dev     # http://localhost:5173/gametracker/ (also on your LAN for phone testing)
npm test
npm run build
```

Pushing to `main` deploys to GitHub Pages.

## Install on iPhone

Open the site in Safari, tap Share, then **Add to Home Screen**. Data is stored on the phone only. Use Settings → Export to back it up.

## Sheet sync

`apps-script/Code.gs` runs inside the season sheet and receives games from the app. Setup: [`apps-script/SETUP.md`](apps-script/SETUP.md).
