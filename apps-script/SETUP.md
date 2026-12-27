# Sheet sync setup (one time, about 5 minutes)

This adds a small script to the season sheet that Game Tracker sends finished games to. Do it on a computer.

**Try it on a copy first.** In the season sheet, File → Make a copy, and do the steps below on the copy. When a test sync looks right, do them again on the real sheet and paste the real sheet's code into the app.

## 1. Add the script
1. Open the sheet, then **Extensions → Apps Script**.
2. Delete everything in `Code.gs`, paste in the contents of [`Code.gs`](https://raw.githubusercontent.com/GunnerBarnes/gametracker/main/apps-script/Code.gs), and click **Save** (the disk icon).

## 2. Deploy it as a web app
1. **Deploy → New deployment**. Click the gear next to "Select type" and choose **Web app**.
2. Execute as: **Me**. Who has access: **Anyone**. Click **Deploy**.
3. Google asks you to authorize. Pick your account. You'll see "Google hasn't verified this app": that's expected for a script you wrote yourself. Click **Advanced → Go to … (unsafe) → Allow**.

"Anyone" lets the app reach the script without a Google sign-in. The script still refuses anything that doesn't carry the secret code from the next step.

## 3. Get the setup code
1. In the editor's toolbar, pick **setupCode** in the function menu and click **Run**.
2. The Execution log shows a line starting `https://script.google.com/…#…`. Copy the whole line.
   - If it says to fill in `WEB_APP_URL`: copy the Web app URL from **Deploy → Manage deployments**, paste it between the quotes at the top of the file, save, and run setupCode again.

## 4. Connect the app
1. Get the code to your iPhone (Universal Clipboard, or a note you delete afterwards: the code works like a password to the sheet).
2. Open Game Tracker **from the home-screen icon** (it keeps its own data, separate from Safari), go to **Settings → Sheet sync**, paste the code, and tap **Connect**. It should say how many players are on the sheet's Roster tab.

## Moving from a test copy to the real sheet
1. Do steps 1–3 in the real sheet. It makes its own setup code; the copy's code won't work on it.
2. In the app: **Settings → Sheet sync → Disconnect**, paste the real sheet's code, and tap **Connect**.
3. The first sync of each game to the real sheet asks before replacing what's already there, even if that game was synced to the copy.
4. Trash the copy in Drive. That also shuts down its script.

## Using it
- **Summary → Sync to sheet** writes the Games row (A–G), the Goals rows (A–G) and the game's Attendance column. Formula columns are never touched.
- Syncing again replaces that game's rows, so fix mistakes in the app and sync again. Edits made directly in the sheet for a synced game get overwritten.
- The first time a game is synced, the app asks before replacing anything the sheet already has for that Game #.
- Wrong Game #? **Summary → Edit details** changes it. Rows synced under the old number stay in the sheet: clear them by hand (clear cells, don't delete rows: formulas count Goals rows 2–400, and Games keeps its pre-filled Game #s).
- If a name doesn't match the sheet's Roster tab, nothing is written and the app says which name. **Roster → Load roster from sheet** keeps names identical.

## If the script changes later
Paste the new `Code.gs`, save, then **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. The URL and the setup code stay the same.

## Starting over
Run setupCode again to see the code. To change the code (e.g. if it leaked): Project Settings → Script properties → delete `SECRET`, run setupCode, and paste the new code into the app.
