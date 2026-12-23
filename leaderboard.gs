/**
 * The shared leaderboard and the shared progress of the study cards. It runs in the Google account of the person who sets it up, for free.
 * Set up: open a new Google Sheet > Extensions > Apps Script > replace everything with this file > Deploy > New deployment > type "Web app",
 * execute as "Me", access "Anyone" > Deploy, and allow it. Copy the web app link: it goes into the app.
 *
 * Friends: for each player a nickname, the points of the week, the day streak and the day last seen. Nothing else.
 * Progress: kept in the tabs of this sheet, for the owner alone. It only answers to the private code in the tab "Start here", never to an invite link.
 *
 * The next line asks Google for this one sheet, not for all sheets.
 * @OnlyCurrentDoc
 */
const PLAYERS = 40, ROWS = 400, FORGET_AFTER = 60 * 86400000;

function doGet(e) {
  const q = (e && e.parameter) || {}, group = String(q.g || ""), id = String(q.id || "");
  if (!/^[a-z0-9]{10}$/.test(group) || !/^[a-z0-9]{16}$/.test(id)) return reply({ error: "This link is not complete" });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return reply({ error: "Busy, try again" });
  try {
    const store = PropertiesService.getScriptProperties(), all = store.getProperties(), now = Date.now(), key = group + "." + id;
    for (const k of Object.keys(all)) if (now - (JSON.parse(all[k]).at || 0) > FORGET_AFTER) { store.deleteProperty(k); delete all[k]; }
    if (q.op === "leave") { store.deleteProperty(key); return reply({ left: true }); }
    const name = String(q.n || "").replace(/[<>&"'\s]+/g, " ").trim().slice(0, 16), week = String(q.w || "");
    if (!name || !/^\d{4}-\d\d-\d\d$/.test(week)) return reply({ error: "A name is missing" });
    const mine = Object.keys(all).filter(k => k.startsWith(group + "."));
    if (!all[key] && (mine.length >= PLAYERS || Object.keys(all).length >= ROWS)) return reply({ error: "This leaderboard is full" });
    all[key] = JSON.stringify({ n: name, w: week, p: whole(q.p, 100000), s: whole(q.s, 4000), at: now });
    store.setProperty(key, all[key]);
    // Ids stay secret: with someone's id, another player could write in their place
    return reply({ players: Object.keys(all).filter(k => k.startsWith(group + ".")).map(k => { const r = JSON.parse(all[k]); return { n: r.n, w: r.w, p: r.p, s: r.s, me: k === key }; }) });
  } finally { lock.releaseLock(); }
}

// The phone gives its copy of the progress and gets the copy of the online page. The two are merged there, not here
function doPost(e) {
  let q = {};
  try { q = JSON.parse(e.postData.contents); } catch (err) { }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return reply({ error: "Busy, try again" });
  try {
    const book = ready();
    if (!book) return reply({ error: "This script is not inside a Google Sheet" });
    const code = plain(book.getSheetByName("Start here").getRange("B3").getValue());
    if (code.length < 12 || plain(q.k) !== code) { Utilities.sleep(1000); return reply({ error: "The private code is not right" }); }
    const read = tab => book.getSheetByName(tab).getRange("A1:A80").getValues().map(r => String(r[0])).filter(Boolean), phone = q.first ? read("Phone") : [];
    if (Array.isArray(q.save) && q.save.length > 1 && q.save.length < 80 && q.save.every(x => typeof x === "string" && x.length <= 40002 && /^~[ -~]*~$/.test(x))) {
      const put = tab => book.getSheetByName(tab).getRange(1, 1, q.save.length, 1).setNumberFormat("@").setValues(q.save.map(x => [x]));
      if (!book.getSheetByName("Backup").getRange("A1").getValue()) put("Backup");   // the phone as it was before the first swap
      put("Phone");
    }
    return reply({ online: read("Online"), phone });
  } finally { lock.releaseLock(); }
}

// Runs when you open the sheet: makes the tabs and your private code
function onOpen() { ready(); }
function ready() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book) return null;
  for (const name of ["Start here", "Phone", "Online", "Backup"]) if (!book.getSheetByName(name)) book.insertSheet(name, book.getSheets().length);
  const first = book.getSheetByName("Start here");
  if (!first.getRange("B3").getValue()) {
    const id = Utilities.getUuid().replace(/-/g, "").slice(0, 12);
    first.getRange("A1:B8").setNumberFormat("@").setValues([["Study cards: your progress", ""], ["", ""], ["Private code", id.slice(0, 4) + "-" + id.slice(4, 8) + "-" + id.slice(8)], ["", ""],
      ["Type the code on your phone, under Full dashboard, Online page.", ""], ["Paste the link of this sheet on the online page, under Your phone.", ""],
      ["Keep this sheet private. Friends never need it.", ""], ["The app writes the other tabs. Please leave them as they are.", ""]]);
    first.setColumnWidth(1, 420); first.setColumnWidth(2, 180);
    first.getRange("A1").setFontSize(16).setFontWeight("bold"); first.getRange("B3").setFontSize(14).setFontWeight("bold");
  }
  return book;
}
const plain = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const whole = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
const reply = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
