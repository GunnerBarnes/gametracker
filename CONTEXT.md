# Game Tracker

Live, at-the-rink stat tracking for a U8 (Mite) youth hockey team, feeding the season stats spreadsheet.

## Language

**Game**:
One scheduled contest against an **Opponent**, identified by a sequential Game # within the season.
_Avoid_: Match, event

**Half**:
One of the two 24-minute playing segments of a Game.
_Avoid_: Period (the spreadsheet's "Period" column holds the Half)

**Goal**:
A score by either team. A Goal by "Us" has a Scorer and up to two Assists; a Goal by "Them" has no names.
_Avoid_: Point (points are goals + assists)

**Primary Assist** / **Secondary Assist**:
The last and second-to-last players of ours to touch the puck before the Scorer. Stored as Assist 1 and Assist 2.

**Save**:
A shot stopped by a goalie, counted per Game for our Goalie and for the Opponent's goalie.

**Roster**:
The season's list of players, each with a unique name and jersey number.

**Season Sheet**:
The Google Sheet holding the season's stats. Each finished Game is synced to it, identified by its Game #; syncing a Game again replaces that Game's rows.
_Avoid_: Spreadsheet, export

## Game day

**Dressed**:
A Roster player present for a Game, either as a Skater or as the Goalie.
_Avoid_: Active, attending

**Goalie**:
The one Dressed player who plays in net for the whole Game. Not part of the Rotation.

**Skater**:
A Dressed player who is not the Goalie.

**Game Clock**:
Counts down from 24:00 each Half; stopped and started manually (e.g. for injuries).

**Shift**:
One stint of four Skaters on the ice, nominally 2 minutes (about 12 per Half). It ends when the timekeeper sounds the buzzer and the coach records the change; the Game Clock does not end it.
_Avoid_: Change, rotation

**Rotation**:
The rule chosen at game setup that decides which four Skaters take each Shift. It runs continuously through both Halves; it does not reset at the 2nd Half. Two Skaters can trade spots in it partway through a Game; the trade holds for the rest of that Game.

**Fixed Lines**:
A Rotation where Skaters are split into Lines of four that alternate Shifts, with any extra Skaters as Floaters.

**Line**:
A fixed group of four Skaters under Fixed Lines.

**Floater**:
The ninth Skater under Fixed Lines, who substitutes into Line positions in turn (A1→A4, then B1→B4), sending that Line member to the bench for the Shift.

**Rolling Order**:
A Rotation where Skaters are numbered and sent out four at a time in order, wrapping around. Works for 6–9 Skaters; with 6 or 7 it is the only Rotation.
_Avoid_: Helmet numbers
