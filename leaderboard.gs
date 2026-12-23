// The shared leaderboard of the study cards. It runs in the Google account of the person who sets it up, for free.
// Set up: script.google.com > New project > replace everything with this file > Deploy > New deployment > type "Web app",
// execute as "Me", access "Anyone" > Deploy. Copy the web app link, and paste it in the app under Leaderboard.
// It keeps, for each player: a nickname, the points of the week, the day streak and the day last seen. Nothing else.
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
const whole = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
const reply = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
