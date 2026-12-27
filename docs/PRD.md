# PRD: Game Tracker (MVP)

Terms in **bold** are defined in [`CONTEXT.md`](../CONTEXT.md).

## Problem

The coach of a U8 (Mite) team tracks goals and assists in a notebook during games. They work out who goes out next in their head or on paper, and type everything into the season stats Google Sheet after the game. That's slow and error-prone, and it's hard to know who has had fair ice time.

## Goal

A phone app the coach keeps open on the bench for the whole **Game**. It records stats in as few taps as possible, shows who is on the ice and who goes out next, and sends each finished Game to the season sheet.

## Users

- **MVP:** one coach, on one iPhone.
- **Later:** other coaches, each using it for their own team.

## Game format (defaults, changeable in Settings)

- Two **Halves** of 24:00 each, on a countdown **Game Clock**.
- 4v4 on half ice. One **Goalie** plays the whole Game.
- **Shifts** last about 2 minutes. They end when the timekeeper sounds the buzzer by hand, and the coach taps "Change now". **The clock never changes a shift on its own.**
- 6–9 **Skaters** are expected for any Game.

## Functional requirements

### 1. Roster
- Add, edit and remove players (jersey #, unique name).
- **Load roster from sheet** (with Sheet sync set up), or paste rows copied from the sheet's Roster tab.
- Names must match the sheet's Roster tab exactly: Sheet sync matches kids by name. The copy-paste Attendance backup also relies on the same order.
- Players who fill in from other teams are added to the season roster, the same as in the sheet.

### 2. Create a Game
- **Game # is filled in automatically** as the next number, and can be edited.
- Fields: date, start time (defaults to now), Opponent (suggested from past games), Home/Away, Location (suggested from past games).

### 3. Game-day setup
1. **Dressed:** every roster player starts checked. Tap a player to mark them absent.
2. **Goalie:** tap to choose one Dressed player.
3. **Rotation:**
   - **Choices by number of Skaters:**
     - **Fixed Lines** is offered for 8 or 9 Skaters, and is the default.
     - **Rolling Order** is offered for 6–9 Skaters, and is the only choice for 6–7.
     - Fewer than 6 Skaters shows a warning, then uses Rolling Order.
   - **Fixed Lines:** fill slots A1–A4, B1–B4 and (with 9 Skaters) the **Floater** by tapping a slot, then a kid.
   - **Rolling Order:** tap kids in the order they'll go out, 1…n.
   - **Every Game starts blank.** Nothing carries over from the previous Game, and there's no Shuffle button.
   - **Fairness hints:**
     - Flag any kid who sat the final 3 Shifts (about 6 minutes) of the previous Game.
     - Predict which slot will sit the final 3 Shifts of a 24-Shift Game (with a Floater, that's A2).

### 4. Rotation rules
- **Global count:** Shifts are numbered 1, 2, 3… across the whole Game. The Rotation **does not reset** at the 2nd Half.
- **Fixed Lines:**
  - **Lines:** Line A takes odd Shifts, Line B even Shifts.
  - **Floater cycle (18 Shifts):** the Floater replaces A1, A2, A3 and A4 on Shifts 3, 5, 7 and 9, then B1, B2, B3 and B4 on Shifts 12, 14, 16 and 18, then repeats (A1 on 21, A2 on 23, …).
  - **8 Skaters:** two Lines and no Floater.
- **Rolling Order:** each Shift takes the next four kids in order, wrapping around. With 6 or more Skaters, nobody plays more than 2 Shifts in a row.
- **Mid-game changes:**
  - **Swap for one Shift:** swap any kid in the On Ice or Next Shift group with a kid on the bench. This affects that Shift only.
  - **Trade spots for the rest of the Game:** two kids swap Rotation spots (Line slots, the Floater, or Rolling Order positions), e.g. when lines change at puck drop. If one of them is On Ice, the current Shift is corrected too, so Goals and Shift counts credit the right kid. Earlier Shifts stay as recorded.
  - **Out of game:** a kid marked out (e.g. injured) is never put on the ice again. Their Rolling Order turn is skipped. An empty Fixed Lines slot goes to the bench kid with the fewest Shifts played.
  - **Undo:** undo the last Shift change.

### 5. Live game screen
- **Game Clock:**
  - Big countdown. Tap to start or stop it.
  - While stopped, tap Edit to type the exact time, so it matches the arena clock.
  - It stops at 0:00 and offers **Start 2nd Half**, which resets it to 24:00 and moves to the next Shift. After the 2nd Half, it offers **End Game**.
- **Shift panels:**
  - **On Ice** and **Next Shift** show four kids each, with each kid's Shifts-played count.
  - A small shift timer shows how long the current Shift has run (no alerts).
  - A big **Change now** button.
- **GOAL (US):**
  - The time is captured when you tap.
  - Pick the Scorer from the kids On Ice (2 taps in total). The Goal is saved at that point.
  - Then pick the Primary Assist (or None), then the Secondary Assist (or None).
  - **Grace period:** during the first 10 seconds of Game Clock in a Shift, the previous Shift's group is shown as well.
- **THEM:** one tap logs an opponent Goal with its time.
- **Saves:** − / + counters for our Goalie and the Opponent's goalie. "−" removes the most recent Save.
- **Screen on:** the phone is kept awake while the live screen is open.

### 6. Post-game summary
- **Contents:** final score; Goals with Half and time; each kid's goals, assists and Shifts; Saves.
- **Editing:** any Goal's scorer, assists or team can be changed, or the Goal deleted.
- **Game details** (Game #, date, opponent, Home/Away, location) can be edited after the Game. A new Game # counts as a first sync; rows synced under the old number stay in the sheet.
- **Delete game**, with a confirmation. Rows already synced stay in the sheet.
- **Sync to sheet**: see 7.
- **Copy for Sheets (backup)** buttons (tab-separated text, pasted at the first empty row):
  - **Games:** `Game # | Date | Opponent | Home/Away | Location | Saves | Opp Saves` (columns A–G).
  - **Goals:** `Game # | Period (1st/2nd) | Team (Us/Them) | Scorer | Assist 1 | Assist 2 | Time` (columns A–G).
  - **Attendance:** one value per roster player in roster order: `1` (Skater), `G` (Goalie) or blank.

### 7. Sheet sync
- **How:** an Apps Script in the season sheet (`apps-script/Code.gs`), deployed as a web app that runs as the coach. Set up once by pasting its setup code (URL plus secret) into Settings. Guide: `apps-script/SETUP.md`.
- **Sync to sheet** (Summary): writes the Games row (A–G), the Goals rows (A–G) and the game's Attendance column. Formula columns are never touched.
- **Safe to repeat:** each sync replaces that Game #'s rows. The first sync asks before replacing rows the sheet already has for that Game #.
- **The app is the master copy** of a synced game: fix it in the app and sync again.
- **Names:** kids are matched by name against the sheet's Roster tab. Any unknown name blocks the whole sync and is reported.
- **Load roster from sheet** (Roster): adds and updates kids, never removes any.
- **Security:** the script ignores requests without the secret.
- **Not yet:** an offline queue (sync needs signal). The Copy buttons remain as a backup.
- **Code layout:** all calls to Google live in `src/sheetClient.ts`, so moving to Google sign-in and the Sheets API later replaces that file and the script only.

### 8. Data
- **Storage:** everything is stored on the phone. The app works with no signal.
- **Recovery:** a Game in progress picks up exactly where it was after the app is reloaded or the phone is locked. The clock is calculated from timestamps.
- **Backup:** Settings can export all data as JSON, and import it back.

## Sheet changes (made 2026-12-08)
- **Goals tab:** **Time** inserted at column G (plain-text format), before Check (now H).
- **Games tab:** **Saves** and **Opp Saves** inserted at columns F–G. Goals For, Goals Against and Result are now H–J.

Every formula that referred to these tabs updated automatically. Pastes cover columns A–G only and never touch a formula column.

## Non-functional requirements
- **Device:** iPhone Safari, installed as a home-screen web app (PWA).
- **Offline:** works fully offline after the first load, except Sheet sync, which needs signal.
- **Tap targets:** at least 48px, high contrast, usable one-handed with gloves off.
- **Hosting:** GitHub Pages from a public repo. The code contains no player data.

## Out of scope (MVP)
Penalties, shots on goal (other than Saves), syncing between several phones, other teams or seasons, sounds or vibration.

## After the MVP (in priority order)
1. ~~Direct sync to the Google Sheet~~ (done, see 7).
2. **Sharing / product:** other coaches using the app for their own teams, possibly paid. Needs its own design session: Google sign-in with the `drive.file` scope (app-created sheets) instead of a pasted script, a sheet template the app creates, and maybe a server for accounts and payments.
3. **Ice-time analysis:** comparisons of the two Rotations across the season.
