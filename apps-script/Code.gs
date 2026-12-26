/**
 * Game Tracker → season sheet sync.
 *
 * Paste this file into the season sheet (Extensions → Apps Script), deploy it as a web app,
 * then run setupCode() once. See SETUP.md next to this file.
 *
 * Writes only input cells: Games A–G, Goals A–G and one Attendance column. Never touches a formula column.
 */

/** Only needed if setupCode() asks for it: the Web app URL from Deploy → Manage deployments (ends in /exec). */
var WEB_APP_URL = ''

var GOAL_ROWS = 399 // Goals rows 2–400: the range the sheet's formulas count
var ROSTER_ROWS = 20 // Roster and Attendance rows 2–21
var MAX_GAMES = 30 // Games rows 2–31, Attendance columns C–AF

function doPost(e) {
  var out
  try {
    var req = JSON.parse(e.postData.contents)
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET')
    if (!secret || req.secret !== secret) {
      out = { ok: false, error: 'The sheet rejected the setup code. Run setupCode() in the script again and paste the new code into Settings.' }
    } else {
      var lock = LockService.getScriptLock()
      lock.waitLock(20000)
      try {
        out = handle(SpreadsheetApp.getActiveSpreadsheet(), req)
      } finally {
        lock.releaseLock()
      }
    }
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON)
}

/** Run once from the editor after deploying. Logs the code to paste into Game Tracker → Settings. */
function setupCode() {
  var props = PropertiesService.getScriptProperties()
  var secret = props.getProperty('SECRET')
  if (!secret) {
    secret = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '')
    props.setProperty('SECRET', secret)
  }
  var url = WEB_APP_URL || ScriptApp.getService().getUrl() || ''
  if (!/\/exec$/.test(url)) {
    throw new Error('Deploy the script as a web app first (Deploy → New deployment). If you already did, copy the Web app URL ' +
      '(Deploy → Manage deployments, ends in /exec) into WEB_APP_URL at the top of this file, save, and run setupCode again.')
  }
  Logger.log('Paste this into Game Tracker → Settings → Sheet sync:\n\n' + url + '#' + secret)
}

function handle(ss, req) {
  if (req.action === 'roster') return { ok: true, roster: readRoster(ss) }
  if (req.action === 'sync') return syncGame(ss, req.game, req.replace === true)
  return { ok: false, error: 'Unknown action: ' + req.action }
}

function readRoster(ss) {
  return ss.getSheetByName('Roster').getRange(2, 1, ROSTER_ROWS, 2).getValues()
    .filter(function (r) { return String(r[1]).trim() !== '' })
    .map(function (r) { return { jersey: String(r[0]).trim(), name: String(r[1]).trim() } })
}

function blank(v) { return v === '' || v === null || v === undefined }

/**
 * Writes one game. Replaces whatever the sheet holds for that Game #.
 * Unless `replace` is true, refuses (with a `conflict` summary) when the sheet already has data for it.
 */
function syncGame(ss, g, replace) {
  var n = Number(g.number)
  if (!(n >= 1 && n <= MAX_GAMES && Math.floor(n) === n)) return { ok: false, error: 'The sheet has room for Games 1–' + MAX_GAMES + '; this is Game ' + g.number + '.' }

  // Every name must already be on the sheet's Roster, or nothing is written.
  var known = {}
  readRoster(ss).forEach(function (p) { known[p.name] = true })
  var unknown = []
  var used = Object.keys(g.attendance)
  g.goals.forEach(function (r) { used.push(r.scorer, r.assist1, r.assist2) })
  used.forEach(function (name) { if (name && !known[name] && unknown.indexOf(name) < 0) unknown.push(name) })
  if (unknown.length) return { ok: false, unknown: unknown, error: 'Not on the sheet\'s Roster tab: ' + unknown.join(', ') + '. Fix the name in the app or the sheet, then sync again.' }

  var games = ss.getSheetByName('Games')
  var goals = ss.getSheetByName('Goals')
  var att = ss.getSheetByName('Attendance')

  // Games: the row whose Game # is n (pre-filled 1–30), else the first row with no Game #.
  var gameRows = games.getRange(2, 1, MAX_GAMES, 7).getValues()
  var gi = -1
  for (var i = 0; i < gameRows.length; i++) if (Number(gameRows[i][0]) === n && !blank(gameRows[i][0])) { gi = i; break }
  if (gi < 0) for (var j = 0; j < gameRows.length; j++) if (blank(gameRows[j][0])) { gi = j; break }
  if (gi < 0) return { ok: false, error: 'No free row on the Games tab.' }

  var goalRows = goals.getRange(2, 1, GOAL_ROWS, 7).getValues()
  var used0 = 0
  goalRows.forEach(function (r, k) { if (r.some(function (v) { return !blank(v) })) used0 = k + 1 })
  var kept = goalRows.slice(0, used0).filter(function (r) { return !(Number(r[0]) === n && !blank(r[0])) })
  var existingGoals = used0 - kept.length

  var col = 2 + n
  var attCol = att.getRange(2, col, ROSTER_ROWS, 1).getValues()
  var existingAtt = attCol.filter(function (r) { return !blank(r[0]) }).length
  var existingGame = gameRows[gi].slice(1).some(function (v) { return !blank(v) })

  if (!replace && (existingGame || existingGoals || existingAtt)) {
    return { ok: false, conflict: { game: existingGame, goals: existingGoals, attendance: existingAtt } }
  }

  // Goals: drop this game's old rows, insert the new ones after the last earlier game, keep everything else in order.
  var at = 0
  kept.forEach(function (r, k) { if (!blank(r[0]) && Number(r[0]) <= n) at = k + 1 })
  var fresh = g.goals.map(function (r) { return [n, r.period, r.team, r.scorer || '', r.assist1 || '', r.assist2 || '', r.time] })
  var merged = kept.slice(0, at).concat(fresh, kept.slice(at))
  if (merged.length > GOAL_ROWS) return { ok: false, error: 'The Goals tab is full (rows 2–400).' }
  var height = Math.max(used0, merged.length)
  while (merged.length < height) merged.push(['', '', '', '', '', '', ''])

  var d = String(g.date).split('-').map(Number)
  games.getRange(2 + gi, 1, 1, 7).setValues([[n, new Date(d[0], d[1] - 1, d[2]), g.opponent, g.homeAway, g.location, g.saves, g.oppSaves]])
  if (height > 0) goals.getRange(2, 1, height, 7).setValues(merged)
  var names = att.getRange(2, 2, ROSTER_ROWS, 1).getValues()
  att.getRange(2, col, ROSTER_ROWS, 1).setValues(names.map(function (r) {
    var v = g.attendance[String(r[0]).trim()]
    return [v === undefined || blank(r[0]) ? '' : v]
  }))
  return { ok: true, goals: fresh.length }
}
