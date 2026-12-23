// STUDY_APP v1: Bari's study day for Scriptable. Loaded by the "Study Cards" loader script.
// Widget: the next question, the day streak and Sel the cell. Tap: a round of 10 cards with 3 lives, a leaderboard of your best rounds, and the full study dashboard, saved on this phone.
const BASE = "https://gist.githubusercontent.com/bryfarhamni/398641246ca73a904856bc5a40d5c13e/raw/";
const REPO = "https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/";
const GOAL = 10, NEWMAX = 8;

// The look: an exam answer sheet. Plain paper, ink, and one print color for each subject
const PAPER = Color.dynamic(new Color("#FFFFFF"), new Color("#131519"));
const INK = Color.dynamic(new Color("#16181D"), new Color("#F2F3F5"));
const GRAY = Color.dynamic(new Color("#5B6170"), new Color("#A7ADBA"));
const HUES = { mcb: ["#6438D6", "#B5A0FF"], path: ["#C42847", "#FF8FA3"], rsch: ["#1D5FD6", "#86B2FF"], disa: ["#B04E00", "#FFAA5C"], eco: ["#0B7A55", "#5FD3A6"], sport: ["#0B7488", "#62CBDF"] };
// The six colors of the dashboard, each with its pair for light and dark mode. A subject that was recolored there keeps its color everywhere
const TONES = { "#8b5cf6": HUES.mcb, "#e03b5a": HUES.path, "#1d5fd6": HUES.rsch, "#e07b00": HUES.disa, "#0f9d6e": HUES.eco, "#0e9fb5": HUES.sport };
const recolor = D => { for (const x of (D.subjects && D.subjects.list) || []) if (TONES[x.color]) HUES[x.id] = TONES[x.color]; };
const NAMES = { mcb: "MCB", path: "Patho", rsch: "Research", disa: "Disaster", eco: "Ecology", sport: "Sports" };

const FIRE = Color.dynamic(new Color("#D9480F"), new Color("#FF9A4D"));
const LIVES = 3;

// Sel, the mascot: a small cell with a nucleus and three cilia. Drawn in a 100 x 100 box, as one list of shapes for the widget and the app
// d: M move, L line, C curve, E ellipse (center, radii), Z close. fill and line name a color: body, deep, ink or white
// moods: happy, cheer, sad, worry, sleep
const selShapes = mood => {
  const cheer = mood === "cheer", sleep = mood === "sleep", low = mood === "sad" || mood === "worry", out = [];
  const stroke = (line, w, ...d) => out.push({ d, line, w }), fill = (color, ...d) => out.push({ d, fill: color });
  stroke("body", 6, ["M", 37, 20], ["C", 35, 13, 32, 9, 28, 7]); stroke("body", 6, ["M", 50, 18], ["L", 50, 5]); stroke("body", 6, ["M", 63, 20], ["C", 65, 13, 68, 9, 72, 7]);
  fill("body", ["E", 28, 7, 4, 4]); fill("body", ["E", 50, 5, 4, 4]); fill("body", ["E", 72, 7, 4, 4]);
  const hand = cheer ? [6, 30] : low ? [9, 74] : [6, 62];
  for (const side of [x => x, x => 100 - x]) { stroke("body", 8, ["M", side(20), 54], ["L", side(hand[0]), hand[1]]); fill("body", ["E", side(hand[0]), hand[1], 5.5, 5.5]); }
  fill("body", ["M", 50, 15], ["C", 74, 15, 88, 32, 88, 55], ["C", 88, 78, 82, 96, 68, 96], ["C", 60, 96, 59, 90, 50, 90], ["C", 41, 90, 40, 96, 32, 96], ["C", 18, 96, 12, 78, 12, 55], ["C", 12, 32, 26, 15, 50, 15], ["Z"]);
  fill("deep", ["E", 68, 77, 9, 8]); fill("body", ["E", 65, 75, 2.6, 2.6]); fill("deep", ["E", 26, 72, 3, 3]); fill("deep", ["E", 33, 81, 2, 2]);
  for (const x of [36, 64]) {
    if (cheer) stroke("ink", 4, ["M", x - 7, 49], ["C", x - 4, 40, x + 4, 40, x + 7, 49]);
    else if (sleep) stroke("ink", 4, ["M", x - 7, 45], ["C", x - 4, 50, x + 4, 50, x + 7, 45]);
    else { fill("ink", ["E", x, 45, 6, mood === "worry" ? 7.5 : 6.5]); fill("white", ["E", x + 2, 42.5, 2.2, 2.2]); }
  }
  if (low) { stroke("ink", 3.5, ["M", 27, 35], ["L", 39, 31]); stroke("ink", 3.5, ["M", 73, 35], ["L", 61, 31]); }
  if (cheer) fill("ink", ["M", 40, 57], ["C", 43, 72, 57, 72, 60, 57], ["Z"]);
  else if (sleep) fill("ink", ["E", 50, 61, 4, 3.5]);
  else if (low) stroke("ink", 4, ["M", 42, 65], ["C", 45, 58, 55, 58, 58, 65]);
  else stroke("ink", 4, ["M", 41, 58], ["C", 44, 66, 56, 66, 59, 58]);
  return out;
};
const deeper = hex => "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.68).toString(16).padStart(2, "0")).join("");
function selImage(mood, hex, size) {
  const ctx = new DrawContext(), k = size / 100, P = (x, y) => new Point(x * k, y * k);
  ctx.size = new Size(size, size); ctx.opaque = false; ctx.respectScreenScale = true;
  const colors = { body: new Color(hex), deep: new Color(deeper(hex)), ink: new Color("#16181D"), white: new Color("#FFFFFF") };
  for (const shape of selShapes(mood)) {
    const path = new Path();
    for (const [c, ...v] of shape.d) {
      if (c === "M") path.move(P(v[0], v[1]));
      else if (c === "L") path.addLine(P(v[0], v[1]));
      else if (c === "C") path.addCurve(P(v[4], v[5]), P(v[0], v[1]), P(v[2], v[3]));
      else if (c === "E") path.addEllipse(new Rect((v[0] - v[2]) * k, (v[1] - v[3]) * k, v[2] * 2 * k, v[3] * 2 * k));
      else path.closeSubpath();
    }
    ctx.addPath(path);
    if (shape.fill) { ctx.setFillColor(colors[shape.fill]); ctx.fillPath(); }
    else { ctx.setStrokeColor(colors[shape.line]); ctx.setLineWidth(shape.w * k); ctx.strokePath(); }
  }
  return ctx.getImage();
}

const fm = FileManager.local();
const dir = fm.joinPath(fm.documentsDirectory(), "bari-study-cards");
if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
const F = name => fm.joinPath(dir, name);
const read = (name, fallback) => { try { return fm.fileExists(F(name)) ? fm.readString(F(name)) : fallback; } catch (e) { return fallback; } };
const write = (name, text) => fm.writeString(F(name), text);

async function fetchText(name, check, base = BASE) {
  try {
    const req = new Request(base + name + "?t=" + Date.now());
    req.timeoutInterval = 12;
    const text = await req.loadString();
    if (text && check(text)) { write(name, text); return text; }
  } catch (e) { } // offline: use the saved copy
  return read(name, null);
}
const loadDeck = async () => {
  const t = await fetchText("cards.json", s => { try { return Array.isArray(JSON.parse(s).cards); } catch (e) { return false; } }, REPO);   // the repo has the options and concepts
  try { return t ? JSON.parse(t) : null; } catch (e) { return null; }
};
const loadClasses = async () => {
  const t = await fetchText("timetable.json", s => { try { return Array.isArray(JSON.parse(s).classes); } catch (e) { return false; } }, REPO);
  try { return t ? JSON.parse(t).classes : []; } catch (e) { return []; }
};
const loadDashboard = () => fetchText("dashboard.html", s => s.includes("</html>") && s.includes("bari-study-v2"));
const loadState = () => { try { return JSON.parse(read("state.json", "{}")) || {}; } catch (e) { return {}; } };

// ----- dates, same format as the dashboard -----
const pad = n => String(n).padStart(2, "0");
const dstr = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); return dstr(new Date(y, m - 1, d + n)); };
const today = () => dstr(new Date());

// ----- questions from the classes of the day -----
// Cards of the classes that have ended on `date` ("2027-01-11") by `time` ("15:30"): by topic where cards have it, else by subject
const classCards = (cards, classes, date, time) => {
  const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
  const over = (classes ?? []).filter(c => c && c.date === date && /^\d\d:\d\d$/.test(c.end) && c.end <= time);
  const sets = over.map(k => {
    const all = cards.filter(c => c.sub === k.sub), exact = k.topic ? all.filter(c => same(c.topic, k.topic)) : [];
    return exact.length ? exact : all;
  });
  // One card from each class in turn: mixed practice sticks better than one block after the other
  return [...new Set(Array.from({ length: Math.max(0, ...sets.map(x => x.length)) }, (_, i) => sets.map(x => x[i])).flat().filter(Boolean))];
};
const clock = () => { const d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };

// ----- read progress saved by the dashboard -----
// Days studied in a row, `studied(i)`: i days ago. One missed day in 7 does not break it: a lost streak puts people off
const streakRun = studied => { let n = 0, skip = -7; for (let i = studied(0) ? 0 : 1; i < 3660; i++) { if (studied(i)) n++; else if (studied(i + 1) && i - skip >= 7) skip = i; else break; } return n; };
function summary(D, deck, classes) {
  const log = D.log || {}, days = log.days || {}, t = today();
  const s = streakRun(i => days[addDays(t, -i)]);
  const cards = [...(deck ? deck.cards : []), ...Object.keys(D).filter(k => k.startsWith("u_")).map(k => D[k])];
  const p = id => D["p_" + id];
  const due = cards.filter(c => p(c.id) && p(c.id).due <= t).sort((a, b) => (p(a.id).due < p(b.id).due ? -1 : 1));
  const newLeft = Math.max(0, NEWMAX + ((log.extra || {})[t] || 0) - ((log.newDays || {})[t] || 0));
  const fresh = cards.filter(c => !p(c.id)).slice(0, newLeft);
  const doneToday = days[t] || 0;
  const seen = D.cls && D.cls.day === t ? D.cls.ids : [];
  const lesson = classCards(cards, classes, t, clock()).filter(c => !seen.includes(c.id));
  return { streak: s, doneToday, xp: log.xp || 0, best: (D.game && D.game.best) || [], queue: [...new Set([...lesson, ...due, ...fresh])] };
}
const subName = (deck, c) => NAMES[c.sub] || (deck && deck.subjects && deck.subjects[c.sub] ? deck.subjects[c.sub].name : "Your card");
const subColor = c => { const [light, dark] = HUES[c.sub] || ["#16181D", "#F2F3F5"]; return Color.dynamic(new Color(light), new Color(dark)); };

// ----- friends: a shared leaderboard, points of the week -----
// The link of the web app (leaderboard.gs) and a group key, "https://script.google.com/macros/s/.../exec#key". Only who has it can see or join
const LINK = /^(https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+\/s|macros\/s)\/[\w-]+\/exec)(?:#([a-z0-9]{10}))?$/, CLEAN = /[<>&"'\s]+/g;
const invite = link => "Join my study cards game! It takes about 5 minutes on an iPhone.\n\nHow to: https://github.com/bryfarhamni/bari-study-day/blob/main/FRIENDS.md\n\nYour invite link for the leaderboard:\n" + link;
const weekStart = day => { const [y, m, d] = day.split("-").map(Number), n = (new Date(y, m - 1, d).getDay() + 6) % 7; return addDays(day, -n); };   // Monday
const pointsOf = (game, week) => (!game ? 0 : game.week ? (game.week.w === week ? game.week.p : 0) : (game.best || []).filter(b => b.d >= week).reduce((n, b) => n + b.s, 0));
const ranked = (players, week) => (players || []).map(r => ({ n: String(r.n), p: r.w === week ? +r.p || 0 : 0, s: +r.s || 0, me: !!r.me })).sort((a, b) => b.p - a.p || b.s - a.s || (a.n < b.n ? -1 : 1));
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
const savedFriends = () => { try { return JSON.parse(read("friends.json", "[]")) || []; } catch (e) { return []; } };
async function askBoard(f, more) {
  const req = new Request(f.url + "?" + Object.entries({ g: f.g, id: f.id, ...more }).map(([k, v]) => k + "=" + encodeURIComponent(v)).join("&"));
  req.timeoutInterval = 10;
  return JSON.parse(await req.loadString());
}
// Sends my points, and gets those of all
async function syncFriends(D) {
  const f = D.friends;
  if (!f || !f.url) return { players: [] };
  const w = weekStart(today()), days = (D.log && D.log.days) || {};
  try {
    const got = await askBoard(f, { n: f.n, w, p: pointsOf(D.game, w), s: streakRun(i => days[addDays(today(), -i)]) });
    if (!Array.isArray(got.players)) return { error: got.error || "The leaderboard did not answer", players: savedFriends() };
    write("friends.json", JSON.stringify(got.players));
    return { players: got.players };
  } catch (e) { return { error: "Can't reach the leaderboard. Check the link, or try again later", players: savedFriends() }; }
}

// SHARED PROGRESS. The phone and the online page each keep their own copy and swap it, so both work offline.
// A card, task or lesson: the newest change wins. Counts per day: each side counts its own cards, and the total is the sum, so nothing counts twice.
const shared = () => {
  const ok = k => /^(p|t|u|l)_/.test(k) || k === "routine" || k === "subjects" || k === "lessons";
  const obj = x => !!x && typeof x === "object" && !Array.isArray(x), own = (o, k) => (obj(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const mix = (a, b, f) => {   // two trees of numbers into one
    if (!obj(a) && !obj(b)) return f(Number(a) || 0, Number(b) || 0);
    const out = {};
    for (const k of new Set([...Object.keys(obj(a) ? a : {}), ...Object.keys(obj(b) ? b : {})])) if (k !== "__proto__") out[k] = mix(own(a, k), own(b, k), f);
    return out;
  };
  const sorted = x => (Array.isArray(x) ? x.map(sorted) : obj(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : x);
  const text = x => JSON.stringify(sorted(x)).replace(/[^ -~]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));   // same content, same text, plain letters only
  const day = t => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const LOG = { days: {}, ok: {}, newDays: {}, extra: {}, subs: {}, xpd: {}, xp: 0 }, PER_DAY = ["days", "ok", "newDays", "extra", "xpd"];
  const trim = (l, n) => { const cut = day(Date.now() - n * 864e5); for (const m of PER_DAY) for (const k of Object.keys(l[m] || {})) if (k < cut) delete l[m][k]; return l; };
  const start = (D, me) => { if (!obj(D.stamps)) D.stamps = {}; if (!obj(D.logs)) D.logs = { [me]: mix(D.log || {}, LOG, (a, b) => a + b) }; return D; };
  const total = D => trim(Object.values(D.logs).reduce((a, b) => mix(a, b, (x, y) => x + y), LOG), 90);
  const count = (D, me, now) => { D.logs[me] = trim(mix(D.logs[me] || {}, mix(now, D.log || {}, (n, o) => Math.max(0, n - o)), (x, y) => x + y), 120); };
  const stamp = (D, k, gone) => { D.stamps[k] = gone ? -Date.now() : Date.now(); };
  // A review from before the stamps: its day is the due day minus the interval
  const when = (k, v, s) => { if (s) return Math.abs(s); if (!v || k[0] !== "p" || k[1] !== "_" || !v.due) return 0; const [y, m, d] = String(v.due).split("-").map(Number); return new Date(y, m - 1, d - (Number(v.int) || 0)).getTime() || 0; };
  const pack = D => ({ v: 1, s: Object.fromEntries(Object.keys(D).filter(k => ok(k) && obj(D[k])).map(k => [k, D[k]])), t: D.stamps, logs: D.logs });
  const join = (D, snap) => {   // the other copy into this one. Answers the keys that changed
    if (!obj(snap) || snap.v !== 1 || !obj(snap.s) || !obj(snap.t) || !obj(snap.logs)) return [];
    const changed = [];
    for (const k of new Set([...Object.keys(snap.s), ...Object.keys(snap.t)])) {
      if (!ok(k)) continue;
      const a = own(D, k), b = own(snap.s, k), sa = Number(own(D.stamps, k)) || 0, sb = Number(own(snap.t, k)) || 0, ta = when(k, a, sa), tb = when(k, b, sb);
      if (k === "lessons") {
        const x = obj(a) && obj(a.done) ? a.done : {}, y = obj(b) && obj(b.done) ? b.done : {}, done = { ...x };
        for (const id of Object.keys(y)) if (obj(y[id]) && (!x[id] || String(y[id].date) > String(x[id].date) || (y[id].date === x[id].date && y[id].score > x[id].score))) done[id] = y[id];
        if (text(done) !== text(x)) { D.lessons = { ...(a || {}), done }; changed.push(k); }
      } else if (!obj(b)) {
        if (sb < 0 && tb > ta) { D.stamps[k] = sb; if (a !== undefined) { delete D[k]; changed.push(k); } }
      } else if (a === undefined ? !(sa < 0 && ta >= tb) : tb > ta || (tb === ta && text(a) !== text(b) && ((Number(b.reps) || 0) - (Number(a.reps) || 0) || (text(b) > text(a) ? 1 : -1)) > 0)) {
        if (sb) D.stamps[k] = sb; else delete D.stamps[k];
        if (a === undefined || text(a) !== text(b)) { const { svg, ...rest } = b; D[k] = rest; changed.push(k); }
      }
    }
    const logs = { ...D.logs };
    for (const who of Object.keys(snap.logs)) if (/^[a-z]{1,12}$/.test(who)) logs[who] = trim(mix(logs[who] || {}, mix(snap.logs[who], LOG, (x, y) => x + y), Math.max), 120);
    if (text(logs) !== text(D.logs)) { D.logs = logs; D.log = total(D); changed.push("log"); }
    return changed;
  };
  // The text goes into cells of a sheet: at most 40,000 letters each, between two marks so that no cell is read as a number or a formula
  const cells = (s, at) => { const parts = []; for (let i = 0; i < s.length; i += 40000) parts.push(s.slice(i, i + 40000)); return [JSON.stringify({ n: parts.length, len: s.length, at }), ...parts].map(x => "~" + x + "~"); };
  const uncells = list => {   // null for a copy that is empty, half written or edited by hand
    try { const [h, ...parts] = list.map(x => String(x).slice(1, -1)), { n, len } = JSON.parse(h), s = parts.slice(0, n).join(""); return s.length === len ? JSON.parse(s) : null; } catch (e) { return null; }
  };
  return { ok, start, count, stamp, pack, join, text, cells, uncells };
};
const study = shared(), ME = "phone";
// Gives my copy to the private sheet, and gets the copy of the online page. The code travels in the body, never in the address
async function swapProgress(D, save, first) {
  const req = new Request(D.progress.url);
  req.method = "POST"; req.timeoutInterval = 15;
  req.headers = { "Content-Type": "text/plain" };
  req.body = JSON.stringify({ op: "progress", k: D.progress.k, first: !!first, ...(save ? { save: study.cells(save, Date.now()) } : {}) });
  const got = JSON.parse(await req.loadString());
  if (got.error || !Array.isArray(got.online)) throw new Error(got.error || "The sheet did not answer");
  // At the start also the phone's own last copy: a new or emptied phone gets its progress back
  return [got.online, got.phone || []].map(study.uncells).filter(Boolean);
}
// The state as it was before the first swap, once
const backup = () => { if (!fm.fileExists(F("backup-before-sharing.json"))) write("backup-before-sharing.json", read("state.json", "{}")); };
// The widget swaps too, so its streak counts the cards of the online page
async function syncWidget() {
  const D = loadState();
  if (!D.progress || !D.progress.url) return;
  try {
    const snaps = await swapProgress(D, study.text(study.pack(study.start(D, ME))), true);
    if (!snaps.length) return;
    backup();
    const now = study.start(loadState(), ME);   // read again: the app may have saved a card meanwhile
    if (snaps.map(x => study.join(now, x).length).some(Boolean)) write("state.json", JSON.stringify(now));
  } catch (e) { }   // offline: the next time
}

// ----- widget -----
function addText(stack, text, font, color, lines = 1) {
  const t = stack.addText(String(text));
  t.font = font; t.textColor = color; t.lineLimit = lines; t.minimumScaleFactor = 0.7;
  return t;
}
function buildWidget(deck, D, family, classes, players = []) {
  recolor(D);
  const S = summary(D, deck, classes), w = new ListWidget();
  w.backgroundColor = PAPER;
  w.setPadding(16, 16, 16, 16);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);   // so a class that has ended shows within about half an hour
  const done = Math.min(S.doneToday, GOAL), finished = S.doneToday >= GOAL || !S.queue.length, streak = S.streak + " day streak", best = S.best.length ? S.best[0].s : 0;
  const table = ranked(players, weekStart(today())), place = table.findIndex(p => p.me) + 1, stand = place && table.length > 1 ? nth(place) + " of " + table.length + " this week" : best ? "Best round " + best : "";
  if (family && family.startsWith("accessory")) {
    const line = done + " of " + GOAL + " cards";
    if (family === "accessoryInline") { w.addText(line + " · " + streak); return w; }
    if (family === "accessoryCircular") {
      const n = addText(w, S.streak, Font.boldSystemFont(24), Color.white()); n.centerAlignText();
      const label = addText(w, S.streak === 1 ? "day" : "days", Font.systemFont(11), Color.white()); label.centerAlignText();
      return w;
    }
    addText(w, (finished ? "Done" : subName(deck, S.queue[0])) + " · " + S.streak + (S.streak === 1 ? " day" : " days"), Font.semiboldSystemFont(14), Color.white());
    addText(w, finished ? line : S.queue[0].short || S.queue[0].q, Font.systemFont(14), Color.white(), 2);
    return w;
  }
  const small = !family || family === "small", big = family === "large" || family === "extraLarge", c = finished ? null : S.queue[0], hue = c ? subColor(c) : INK;
  const top = w.addStack();
  top.centerAlignContent();
  addText(top, c ? subName(deck, c) : "Study cards", Font.semiboldSystemFont(13), hue);
  top.addSpacer();
  // The streak number, always in view. The flame is lit once a card is answered today
  const lit = S.doneToday > 0 ? FIRE : GRAY, flame = top.addImage(SFSymbol.named("flame.fill").image);
  flame.imageSize = new Size(13, 14); flame.tintColor = lit;
  top.addSpacer(3);
  addText(top, small ? S.streak : streak, Font.boldSystemFont(small ? 15 : 13), lit);
  w.addSpacer(4);
  if (c) addText(w, big ? c.q : c.short || c.q, Font.boldSystemFont(big ? 24 : small ? 17 : 20), INK, small ? 3 : big ? 5 : 2);
  else {
    addText(w, S.doneToday ? "Done for today" : "All caught up", Font.boldSystemFont(small ? 17 : 24), INK, 2);
    if (stand) { w.addSpacer(2); addText(w, stand, Font.systemFont(13), GRAY); }
  }
  w.addSpacer();
  if (big && (S.best.length || table.length > 1)) {
    const many = table.length > 1, seen = many && place > 3 ? [table[0], table[1], table[place - 1]] : table.slice(0, 3);   // my own place always shows
    const lines = many ? seen.map(p => [table.indexOf(p) + 1 + "   " + (p.me ? "You" : p.n), p.p + " points", p.me]) : S.best.slice(0, 3).map((b, i) => [i + 1 + "   " + b.s + " points", b.r + " of " + b.n + " right", !i]);
    addText(w, many ? "Friends this week" : "Your best rounds", Font.semiboldSystemFont(13), INK);
    lines.forEach(([left, right, mine]) => {
      w.addSpacer(6);
      const line = w.addStack();
      addText(line, left, Font.semiboldSystemFont(15), mine ? INK : GRAY);
      line.addSpacer();
      addText(line, right, Font.systemFont(15), GRAY);
    });
    w.addSpacer();
  }
  // The day's answer sheet: one bubble for each card, filled when answered. Sel stands beside it
  const row = w.addStack();
  row.bottomAlignContent();
  const sheet = row.addStack(), size = small ? 11 : 14, columns = small ? 5 : 10;
  sheet.layoutVertically();
  for (let k = 0; k < GOAL; k += columns) {
    if (k) sheet.addSpacer(5);
    const line = sheet.addStack();
    for (let i = k; i < k + columns; i++) {
      const dot = line.addImage(SFSymbol.named(i < done ? "circle.fill" : "circle").image);
      dot.imageSize = new Size(size, size); dot.tintColor = hue;
      if (i < k + columns - 1) line.addSpacer(small ? 4 : 6);
    }
  }
  if (!small) { sheet.addSpacer(6); addText(sheet, done + " of " + GOAL + " today" + (stand && !big && c ? " · " + stand[0].toLowerCase() + stand.slice(1) : ""), Font.systemFont(13), GRAY); }
  row.addSpacer();
  const hour = new Date().getHours(), mood = finished && S.doneToday ? "cheer" : S.doneToday ? "happy" : hour >= 22 || hour < 5 ? "sleep" : hour >= 18 && S.streak ? "worry" : "happy";
  const px = small ? 40 : big ? 72 : 52, sel = row.addImage(selImage(mood, c && HUES[c.sub] ? HUES[c.sub][1] : HUES.eco[1], px * 2));
  sel.imageSize = new Size(px, px);
  return w;
}

// ----- opens on a question, with the full dashboard one tap away -----
const LOOK = `<style>
:root{--bg:light-dark(#fff,#131519);--card:light-dark(#fff,#131519);--ink:light-dark(#16181d,#f2f3f5);--mute:light-dark(#5b6170,#a7adba);--line:light-dark(#dfe2e8,#343841);--blue:light-dark(#1d5fd6,#86b2ff);--deep:var(--blue);--soft:light-dark(#f3f4f6,#1e2127);--pink:var(--blue);--sun:var(--blue);--sun2:var(--blue);--ok:light-dark(#11734b,#4ccb93);--no:light-dark(#c22b3f,#ff8595);--on:light-dark(#fff,#131519);--hue:var(--ink)}
${Object.entries(HUES).map(([id, [light, dark]]) => "[data-sub=" + id + "]{--hue:light-dark(" + light + "," + dark + ")}").join("")}
body{font:16px/1.5 -apple-system,system-ui,sans-serif}
h2{font-size:20px;font-weight:700}
button,button.x,.lessons button,.chips button,.sw button,.tabs button,.opt{border-bottom-width:0;border-radius:10px;font-weight:600}
button:active:not(:disabled){transform:none;opacity:.6;border-bottom-width:0}
button.pri,button.hot,.go button.hot{background:var(--ink);color:var(--bg)}
button.ghost,.chips button,.chips button.sel{border:1px solid var(--line)}
.band{background:none;color:var(--ink);padding:20px 0 4px}
.band h1{font-size:32px;font-weight:700;margin:2px 0 16px}.band .date{font-weight:400;color:var(--mute);opacity:1}
.now{background:none;color:var(--ink);border-radius:0;padding:16px 0 0;border-top:1px solid var(--line)}
.now h3{font-size:24px;font-weight:700}.now .lbl,.now .meta{color:var(--mute)!important;font-weight:400}.go p{font-weight:600}
.bar{height:4px;background:var(--line)}.go{border-color:var(--line)}.go button{background:var(--soft);color:var(--ink)}
.st{font-size:22px;font-weight:700}.st small{font-weight:400;color:var(--mute);opacity:1}.st svg:has(path[fill="#ffd23f"]){display:none}
.st svg circle:first-of-type{stroke:var(--line)}.st svg circle:last-of-type{stroke:var(--ink)}
.box{border:0;border-top:1px solid var(--line);border-radius:0;padding:20px 0 0}
.flash{background:none;padding:0}
.plan .t,.tag,.tasks .when,summary,.node span,.sub th,.lessons .m,.days span{font-weight:500}
.lview h3,.big,.lessons b,.node b,.lessons .sc{font-weight:700}
.big{font-size:40px}.big small{font-weight:400}
.node .ball,.node .ball.make{border:1.5px solid var(--line);background:none;font-weight:600;width:56px;height:56px}
.node .ball.done{background:var(--ink);color:var(--bg);border-color:var(--ink)}.node .ball.ready{background:none;color:var(--blue);border-color:var(--blue)}
.g0,.g1,.g2,.g3{background:var(--soft);color:var(--ink)}
.toast{background:var(--ink);color:var(--bg);font-weight:600;border:0;border-radius:10px}
.dg text{font-family:-apple-system,system-ui,sans-serif}
/* the question page */
body.quiz>*:not(main):not(#quizBar),body.quiz main>*:not(#study),body.quiz #study>*:not(#paneCards),body.quiz #paneCards>*:not(#flash):not(#hud){display:none!important}body.quiz .toast{display:none}
body.quiz main{padding-top:20px;display:block;max-width:600px}
body.quiz #study{border:0;padding:0}
#quizBar{max-width:1240px;margin:0 auto;padding:12px 18px;display:flex;justify-content:space-between}
body.quiz #quizBar{max-width:600px}
#hud{display:flex;align-items:center;gap:12px;margin:0 0 18px}
#hud .face{flex:none;width:68px;height:68px}#hud .face svg,.end .face svg{display:block;width:100%;height:100%;overflow:visible}
#hud .pts{flex:1}#hud .pts b{display:block;font-size:24px;font-weight:700;line-height:1.15;font-variant-numeric:tabular-nums}#hud .pts span{font-size:15px;color:var(--mute)}#hud .pts .up{color:var(--ok);font-weight:600}#hud .pts .down{color:var(--no);font-weight:600}
#hud .side{display:grid;gap:6px;justify-items:end}
#hud .lives{display:flex;gap:4px;color:var(--no)}#hud .lives svg{width:20px;height:20px}
.fire{display:inline-flex;align-items:center;gap:4px;font-weight:700;color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}.fire.lit{color:light-dark(#d9480f,#ff9a4d)}.fire svg{width:16px;height:18px}
@media(prefers-reduced-motion:no-preference){.face.cheer svg{animation:hop .45s ease-out 2}.face.sad svg{animation:shake .4s ease-out}}
@keyframes hop{40%{transform:translateY(-8px)}}@keyframes shake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
.end{gap:0}.end .fire{vertical-align:bottom}.end .face{width:120px;height:120px;margin:4px 0 12px}
.end h3{font-size:20px;font-weight:600;color:var(--mute)}.end .total{font-size:44px;font-weight:700;line-height:1.1;margin:4px 0;font-variant-numeric:tabular-nums}.end p{margin:0;color:var(--mute);font-size:17px}
.end h4{margin:26px 0 6px;font-size:17px;font-weight:700}
.board{list-style:none;margin:0;padding:0;border-bottom:1px solid var(--line)}
.board li{display:grid;grid-template-columns:28px 1fr auto;gap:2px 8px;align-items:baseline;border-top:1px solid var(--line);padding:11px 0;font-size:17px;font-variant-numeric:tabular-nums}
.board li i{font-style:normal;color:var(--mute)}.board li b{font-weight:700}.board li span{font-size:15px;color:var(--mute)}
.board li span.name{color:inherit;font-size:17px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#online .join{max-width:420px}#online .join .why{margin:0;color:var(--no);font-size:15px}.join{display:grid;gap:10px;margin-top:10px}.join label{display:grid;gap:4px;font-size:15px;color:var(--mute)}.join input{color:var(--ink);background:none;border:1px solid var(--line);border-radius:10px}
.end .why{font-size:15px;margin-top:6px}.end .why.bad{color:var(--no)}
.end .small{background:none;color:var(--mute);padding:10px 0;font-weight:500}
.board li.me b,.board li.me .name,.board li.me i{color:var(--ok)}
.end .acts{position:sticky;bottom:0;display:flex;gap:8px;margin-top:20px;padding:12px 0 calc(12px + env(safe-area-inset-bottom));background:var(--bg)}
.end .acts button{min-height:50px}.end .acts .hot{flex:1}.end .acts .plain{background:none;padding:10px 12px}
#quizBar button{background:none;color:var(--mute);padding:10px 0;font-weight:500}
.sheet{gap:0}
.sheet .top{display:flex;align-items:baseline;gap:8px;margin:20px 0 6px;font-size:15px;color:var(--mute)}
.sheet .top b{color:var(--hue);font-weight:600}
.sheet .dots{display:flex;align-items:center;gap:7px;font-size:13px;color:var(--mute);font-variant-numeric:tabular-nums}
.sheet .dots i{width:13px;height:13px;border-radius:50%;border:1.5px solid var(--hue)}.sheet .dots i.d{background:var(--hue)}.sheet .dots span{margin-left:auto}
.sheet .q{font-size:26px;line-height:1.22;font-weight:700;letter-spacing:-.01em;margin-bottom:22px;text-wrap:pretty}
.sheet .wait{color:var(--mute);margin:0 0 14px}
.sheet .opts{display:block;border-bottom:1px solid var(--line)}
.sheet .opts button{display:flex;align-items:center;gap:14px;width:100%;min-height:58px;padding:10px 0;text-align:left;font-size:17px;font-weight:400;line-height:1.3;background:none;border-radius:0;border-top:1px solid var(--line);opacity:1}
.sheet .opts i{flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;border:1.5px solid var(--hue);color:var(--hue);font-style:normal;font-size:14px;font-weight:600}
.sheet .opts button:active:not(:disabled) i{background:var(--hue);color:var(--on)}
.sheet .opts .rest{color:var(--mute)}.sheet .opts .rest i{border-color:var(--line);color:var(--mute)}
.sheet .opts .yes,.sheet .opts .no{font-weight:600}
.sheet .opts .yes i{background:var(--ok);border-color:var(--ok);color:var(--on)}.sheet .opts .no i{background:var(--no);border-color:var(--no);color:var(--on)}
.sheet .opts small{margin-left:auto;font-size:13px;font-weight:500;color:var(--no);white-space:nowrap}.sheet .opts .yes small{color:var(--ok)}
.sheet .say{margin:22px 0 0;font-size:17px;line-height:1.5;max-width:34em}
.sheet h4{margin:22px 0 4px;font-size:17px;font-weight:700}.sheet h4+p{margin:0;font-size:17px;line-height:1.5;max-width:34em}
.sheet .acts{position:sticky;bottom:0;display:flex;gap:8px;margin-top:20px;padding:12px 0 calc(12px + env(safe-area-inset-bottom));background:var(--bg)}
.sheet .acts button{min-height:50px}.sheet .acts .hot{flex:1;background:var(--hue);color:var(--on)}.sheet .acts .plain{background:none;padding:10px 12px}
.burst,.party svg{display:none!important}.party{text-align:left;padding:12px 0}.party .big{font-size:32px;font-weight:700!important}.party+p{text-align:left!important}
</style>`;
// The rest of the dashboard, in the look of the cards: --hue is the color of Sel and of the subject at hand
const DASH = `<style>
:root{--blue:var(--hue);--pink:var(--hue);--fire:light-dark(#d9480f,#ff9a4d)}
[data-sub],.tag,.erow,.sub tr{--ring:var(--hue)}
h2{font-size:22px;letter-spacing:-.01em}.hd{margin-bottom:8px}
input,select,textarea{background:none;border:1px solid var(--line)}select{background:var(--bg)}
input::placeholder,textarea::placeholder{color:var(--mute);opacity:1}
button.ghost{border:1px solid var(--line);min-height:40px;padding:8px 14px;font-size:15px}
button.x{color:var(--mute);font-weight:500}.sheet .ghost{min-height:46px;font-size:16px}
main{gap:44px 48px}.box{padding-top:26px}section.wrap{padding-top:22px;padding-bottom:22px}
.dot{width:12px;height:12px;margin-right:9px}.note{font-size:15px}
/* top: Sel, the day, ten circles for today, the streak */
.band .wrap{display:grid;grid-template-columns:76px minmax(0,1fr);column-gap:14px;align-items:center}
.band .wrap>.stats,.band .wrap>.now{grid-column:1/-1}
#dashSel{grid-row:1/3;grid-column:1}#dashSel svg{display:block;width:76px;height:76px;overflow:visible}
.band .date{grid-column:2;align-self:end;font-size:15px}.band h1{grid-column:2;align-self:start;font-size:26px;letter-spacing:-.01em;margin:2px 0 0}
.stats{display:block;margin:22px 0 24px}
.dayline{display:flex;align-items:center;justify-content:space-between;gap:12px}
.dayline .cups{display:flex;gap:7px}.dayline .cups i{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--hue)}.dayline .cups i.d{background:var(--hue)}
.stats .fire{font-size:17px}.stats .fire svg,.big .fire svg{flex:none}
.stats p{margin:8px 0 0;font-size:15px;color:var(--mute);font-variant-numeric:tabular-nums}
.now{gap:18px 48px;padding-top:20px}.now .lbl{color:var(--hue)!important;font-weight:600;font-size:15px}
.now h3{font-size:26px;letter-spacing:-.01em;line-height:1.2;margin:4px 0 6px;text-wrap:pretty}.now .meta{font-size:16px}
.bar{height:6px;margin:14px 0 12px}
.go{border:0!important;padding:0!important}.go p{display:none}
.go button,.go button.hot{text-align:center;min-height:50px}.go button:not(.hot){background:none;color:var(--mute);font-weight:500;min-height:44px}
/* plan */
.plan li{grid-template-columns:13px 92px minmax(0,1fr)!important;gap:12px;padding:13px 0;font-size:17px;line-height:1.35;align-items:baseline}
.plan li::before{content:"";width:13px;height:13px;border-radius:50%;border:1.5px solid var(--hue);align-self:start;margin-top:5px}
.plan .t{font-size:15px;font-weight:400;white-space:nowrap;font-variant-numeric:tabular-nums}
.plan li.on{background:none;border-radius:0;padding:13px 0;border-color:var(--line);font-weight:700}.plan li.on::before{background:var(--hue)}.plan li.on .t{color:var(--hue);font-weight:600}
.plan li.past{opacity:1;color:var(--mute)}.plan li.past::before{border-color:var(--line);background:var(--line)}
.plan li:has(>.note){display:block;border:0}.plan li:has(>.note)::before,.plan li:has(>.note)>span:empty{display:none}
.plan.edit li{display:block}.plan.edit li::before{display:none}
.plan.edit .erow{display:grid;grid-template-columns:1fr 1fr 44px;gap:8px}.plan.edit .erow input,.plan.edit .erow select{width:100%}
.plan.edit .erow .ti,.plan.edit .erow select{grid-column:1/-1}.plan.edit .erow .ti{grid-row:2}.plan.edit .erow select{grid-row:3}.plan.edit .erow .x{grid-row:1;grid-column:3}
/* tasks */
form.add{gap:8px;margin-bottom:6px}form.add .tx{flex:1 1 100%}form.add select{flex:1 1 110px}form.add input[type=time]{flex:0 1 116px;width:auto}
.tasks li{gap:0;padding:7px 0}
.tasks input[type=checkbox]{appearance:none;-webkit-appearance:none;order:1;width:32px;height:32px;padding:0;margin:6px 12px 6px 0;border:1.5px solid var(--hue);border-radius:50%;display:grid;place-items:center}
.tasks input[type=checkbox]:checked{background:var(--hue)}.tasks input[type=checkbox]:checked::after{content:"✓";color:var(--on);font-size:15px;font-weight:700;line-height:1}
.tasks .tx{order:1;flex:1 1 calc(100% - 100px);font-size:17px;padding:6px 0}
.tasks .x{order:2;flex:none}.tasks li::after{content:"";order:3;flex:0 0 44px}
.tasks .when,.tasks .tag{order:4;margin:-8px 12px 8px 0;font-size:15px;font-weight:400}
.tag{color:var(--hue);font-size:15px;font-weight:600}.tasks .tag{font-weight:600}
/* tabs and subjects to pick */
.tabs{gap:24px;border-bottom:1px solid var(--line);margin-bottom:16px}
.tabs button,.tabs button.sel{background:none;border-radius:0;padding:8px 0;color:var(--mute);font-size:17px;font-weight:600;margin-bottom:-1px}
.tabs button.sel{color:var(--ink);font-weight:700;box-shadow:inset 0 -2.5px var(--ink)}
.chips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;gap:8px;margin:0 -18px 20px;padding:0 18px}.chips::-webkit-scrollbar{display:none}
.chips button,.chips button.sel{flex:none;border:1.5px solid var(--hue);color:var(--hue);background:none;border-radius:99px;min-height:40px;padding:6px 15px;font-size:15px}
.chips button.sel{background:var(--hue);color:var(--on)}
summary{font-size:17px;font-weight:600;list-style:none;display:flex;align-items:center;gap:10px;padding:14px 0}summary::-webkit-details-marker{display:none}
summary::before{content:"+";flex:none;width:26px;height:26px;border-radius:50%;border:1.5px solid var(--hue);color:var(--hue);display:grid;place-items:center;font-size:18px;font-weight:500;line-height:1}details[open] summary::before{content:"–"}
#study details{margin-top:24px}
.pips{gap:7px}.pips i{flex:none;width:13px;height:13px;border-radius:50%;background:none;border:1.5px solid var(--hue)}.pips i.d{background:var(--hue)}
.flash .q{font-weight:700}.flash:not(.sheet) .q{font-size:26px;line-height:1.22;letter-spacing:-.01em}.flash .a{border-top:1px solid var(--line)}.grades button{min-height:56px;font-size:16px}.grades small{font-size:14px;font-weight:400}
/* lesson path */
.path{padding:0;border-top:1px solid var(--line)}
.node{margin:0!important;grid-template-columns:44px minmax(0,1fr);gap:14px;padding:13px 0;border-bottom:1px solid var(--line);position:relative}
.node .ball,.node .ball.make,.node .ball.ready{width:44px;height:44px;border:1.5px solid var(--hue);color:var(--hue);font-size:17px;font-weight:600;background:none;opacity:1}
.node .ball.done{background:var(--hue);border-color:var(--hue);color:var(--on)}.node .ball.make{border-color:var(--line);color:var(--mute)}
.node .ball::after{content:"";position:absolute;inset:0}
.node b{font-size:17px;line-height:1.3}.node span{font-size:15px;font-weight:400}.node.next span{color:var(--hue);font-weight:600}
/* one lesson */
.lview h3{font-size:26px;letter-spacing:-.01em;line-height:1.2;margin:6px 0 16px;text-wrap:pretty}
figure{background:none;border-radius:0;border:solid var(--line);border-width:1px 0;padding:14px 0;margin-bottom:18px}@media(max-width:640px){figure{margin:0 -18px 18px;padding:14px 6px}figure:has(.flow){padding:14px 18px}}
.dg{--blue:light-dark(#1d5fd6,#86b2ff);--pink:light-dark(#c42847,#ff8fa3)}.dg :is(.fb,.fp)~.w{fill:var(--on)}.dg .now .fs,.dg .fs.now{stroke:var(--hue)}
.flow span{border:1.5px solid var(--line);background:none;font-weight:600;font-size:15px}.flow span.now{border-color:var(--hue);color:var(--hue)}
.sdots{gap:7px;margin-bottom:14px}.sdots i{width:13px;height:13px;border-radius:50%;background:none;border:1.5px solid var(--hue)}.sdots i.d{background:var(--hue)}
.steptx{font-weight:500;line-height:1.5;min-height:0}
.lview .row button{min-height:50px;font-size:16px}.lview .row .hot{order:-1;flex:1;background:var(--hue);color:var(--on)}.lview .row .ghost{padding-left:0;border:0;color:var(--mute);font-weight:500}.lview .row .ghost:disabled{display:none}
.lview>p[style]{counter-reset:opt;font-size:20px;line-height:1.3;font-weight:700!important;margin:26px 0 12px!important}
.lview .opt{counter-increment:opt;display:flex;align-items:center;gap:14px;min-height:58px;margin:0;padding:10px 0;border:0;border-top:1px solid var(--line);border-radius:0;background:none;font-size:17px;font-weight:400;line-height:1.3;opacity:1}
.lview .opt::before{content:counter(opt,upper-alpha);flex:none;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;border:1.5px solid var(--hue);color:var(--hue);font-size:14px;font-weight:600}
.lview .opt:disabled{color:var(--mute)}.lview .opt:disabled::before{border-color:var(--line);color:var(--mute)}
.lview .opt.right,.lview .opt.wrong{color:var(--ink);font-weight:600}
.lview .opt.right::before{content:"✓";background:var(--ok);border-color:var(--ok);color:var(--on)}.lview .opt.wrong::before{content:"✕";background:var(--no);border-color:var(--no);color:var(--on)}
.why{font-size:17px;line-height:1.5}.lview .why{border-top:1px solid var(--line);padding-top:14px}
/* progress */
.big{font-size:34px;letter-spacing:-.01em}.big .fire{gap:8px}.big .fire svg{width:28px;height:32px}.big small{font-size:17px;letter-spacing:0}
#pWeek{margin-top:10px}#pStreak{margin-top:16px}.days{gap:6px;margin-top:20px}.days i{border-radius:4px;background:color-mix(in srgb,var(--hue) 42%,transparent)}.days div.t i{background:var(--hue)}.days div i[style="height:0%"]{background:var(--line)}
.days span{font-size:12px;font-weight:400}.days div.t span{color:var(--hue);font-weight:700}
table.sub,.sub tbody{display:block}.sub thead{position:absolute;left:-9999px}
.sub tr{display:grid;grid-template-columns:1fr auto;gap:8px 14px;align-items:baseline;padding:13px 0;border-top:1px solid var(--line)}
.sub td{border:0;padding:0;font-size:15px;color:var(--mute);font-variant-numeric:tabular-nums}.sub td:first-child{font-size:17px;font-weight:600;color:var(--ink)}
.sub td:first-child,.sub td:nth-child(2){grid-column:1/-1}.sub td:nth-child(2) span{font-size:15px!important}
.sub td:nth-child(3)::after{content:" recalled"}.sub td:nth-child(4)::after{content:" lessons"}
.mini{height:6px}.mini i{background:var(--hue);border-radius:5px}
/* subjects */
.subs{gap:0;border-top:1px solid var(--line)}.subs .erow{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:0;padding:8px 0 14px;border-bottom:1px solid var(--line)}
.subs .erow input{border:0;border-radius:0;padding:6px 0;font-size:17px;font-weight:600}.subs .erow .x{grid-row:1;grid-column:2}
.sw{gap:12px;padding-left:3px}.sw button{width:28px;height:28px;min-height:28px;border:0!important;border-radius:50%;position:relative}.sw button::after{content:"";position:absolute;inset:-7px -6px}
.sw button.sel{outline:2px solid var(--ink);outline-offset:3px}
footer{padding-bottom:calc(30px + env(safe-area-inset-bottom))}
#quizBar{padding-top:14px}#quizBar #quizBtn{color:var(--ink);font-weight:600}body.quiz #quizBar #quizBtn{color:var(--mute);font-weight:500}
@media(min-width:641px){.now{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}}
@media(min-width:901px){.chips{flex-wrap:wrap;margin:0 0 20px;padding:0}}
</style>`;
const QUIZ_BAR = `<div id="quizBar"><button id="quizBtn"></button><button id="boardBtn">Leaderboard</button></div>
`;
const quizCode = () => `;(() => {
  // What changes here gets a time, and my own counts stay apart from those of the online page. The rules are in shared()
  const study = (${shared.toString()})(), ME = "phone", raw = put, rawDel = del;
  study.start(D, ME);
  put = (k, o) => { if (k === "log") study.count(D, ME, o); else if (study.ok(k)) study.stamp(D, k); raw(k, o); };
  del = k => { if (study.ok(k)) study.stamp(D, k, true); rawDel(k); };
  let pick = null, order = null;   // the option chosen, and the order of the options on screen
  // Cards of today's classes come first, each once a day. One that is not due yet keeps its schedule, unless it was forgotten
  const classCards = ${classCards.toString()}, topics = new Map((window.__CARDS || []).map(c => [c.id, c.topic]));
  const seen = () => (D.cls && D.cls.day === today() ? D.cls.ids : []), clock = () => new Date().toTimeString().slice(0, 5);
  const lesson = () => classCards(allCards().map(c => ({ ...c, topic: c.topic || topics.get(c.id) || c.lec })), window.__CLASSES, today(), clock()).map(c => c.id).filter(id => !seen().includes(id));
  const usual = queueIds, rate = grade;
  // A missed card waits for 3 others, so that it is recalled again and not just repeated
  const missed = new Map(); let turns = 0, picking = false;
  // A round needs cards: when too few are due, cards you know fill it. They keep their schedule, unless one was forgotten
  const practice = base => (picking ? allCards().map(c => c.id).filter(id => prog(id) && !base.includes(id) && !round.seen.includes(id)).sort((a, b) => (prog(a).due < prog(b).due ? -1 : prog(a).due > prog(b).due ? 1 : 0)) : []);
  queueIds = () => { const ids = [...new Set([...lesson(), ...usual()])], waits = id => missed.has(id) && turns - missed.get(id) < 3; return [...ids.filter(id => !waits(id)), ...practice(ids), ...ids.filter(waits)]; };

  // THE ROUND: 10 cards, 3 lives. A right answer gives 10 points times the run (50 at most), a life left at the end 10 more
  const LIVES = ${LIVES}, blank = () => ({ day: today(), n: 0, ok: 0, lives: LIVES, run: 0, score: 0, seen: [], undone: false, over: null });
  let round = D.round && D.round.day === today() && !D.round.over && D.round.n ? { ...blank(), ...D.round } : blank(), board = false;
  sess = round.n;
  const best = () => (D.game && Array.isArray(D.game.best) ? D.game.best : []);
  const finish = over => {
    if (over === "done") round.score += round.lives * 10;
    round.over = over; round.at = Date.now();
    const list = [...best(), { s: round.score, r: round.ok, n: round.n, d: today(), at: round.at }].filter(b => b.s > 0).sort((a, b) => b.s - a.s || b.at - a.at).slice(0, 10);
    const w = weekStart(today());
    put("game", { best: list, rounds: ((D.game && D.game.rounds) || 0) + 1, week: { w, p: pointsOf(D.game, w) + round.score } });
    put("round", round);
  };
  const restart = () => { round = blank(); board = false; sess = 0; cur = null; pick = null; order = null; shown = false; renderStudy(); scrollTo(0, 0); };
  const streakRun = ${streakRun.toString()};
  streak = () => streakRun(i => log().days[addDays(today(), -i)]);
  grade = g => {
    const id = cur, old = prog(id), stamped = D.stamps["p_" + id], early = old && old.due > today(), first = lesson().includes(id);
    if (first) put("cls", { day: today(), ids: [...seen(), id] });
    order = null; pick = null; turns++;
    if (g) missed.delete(id); else missed.set(id, turns);
    round.n++; round.seen.push(id);
    if (g) { round.ok++; round.run++; round.score += 10 * Math.min(round.run, 5); } else { round.run = 0; round.lives--; }
    if (!round.lives) finish("lost"); else if (round.n >= SESSION) finish("done"); else put("round", round);
    rate(g);
    if (document.body.classList.contains("quiz")) scrollTo(0, 0);
    if (early && g === 2) { if (stamped) D.stamps["p_" + id] = stamped; else delete D.stamps["p_" + id]; raw("p_" + id, old); }
  };

  // Sel, the points, the lives and the streak, over the card
  const SVG = (path, on) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '" fill="' + (on ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="' + (on ? 0 : 1.8) + '" stroke-linejoin="round"/></svg>';
  const HEART = "M12 20.5C5 15.5 2.5 12 2.5 8.6 2.5 5.8 4.7 3.8 7.2 3.8c2 0 3.7 1.1 4.8 3 1.1-1.9 2.8-3 4.8-3 2.5 0 4.7 2 4.7 4.8 0 3.4-2.5 6.9-9.5 11.9z", FLAMES = "M13 2c.5 4 6 6.5 6 12a7 7 0 0 1-14 0c0-2.8 1.5-4.8 2.8-6.2.4 1.7 1.1 2.5 2 3C9.5 7.5 10.5 4.5 13 2z";
  const selShapes = ${selShapes.toString()}, deeper = ${deeper.toString()}, HUES = ${JSON.stringify(HUES)};
  const sel = (mood, sub) => {
    const hex = (HUES[sub] || HUES.eco)[1], colors = { body: hex, deep: deeper(hex), ink: "#16181d", white: "#fff" };
    const path = d => d.map(([c, ...v]) => (c === "E" ? "M" + (v[0] - v[2]) + " " + v[1] + "a" + v[2] + " " + v[3] + " 0 1 0 " + v[2] * 2 + " 0a" + v[2] + " " + v[3] + " 0 1 0 " + -v[2] * 2 + " 0z" : c + v.join(" "))).join("");
    return '<div class="face ' + mood + '"><svg viewBox="0 0 100 100" role="img" aria-label="Sel the cell, ' + mood + '">' + selShapes(mood).map(s => '<path d="' + path(s.d) + '" ' + (s.fill ? 'fill="' + colors[s.fill] + '"' : 'fill="none" stroke="' + colors[s.line] + '" stroke-width="' + s.w + '"') + '/>').join("") + '</svg></div>';
  };
  const fire = () => { const n = streak(); return '<span class="fire' + (log().days[today()] ? " lit" : "") + '">' + SVG(FLAMES, true) + n + (n === 1 ? " day" : " days") + '</span>'; };
  const hud = document.createElement("div"); hud.id = "hud"; document.getElementById("flash").before(hud);
  const drawHud = (done, right) => {
    hud.hidden = !!(round.over || board); hud.style.display = hud.hidden ? "none" : "";
    if (hud.hidden) return;
    const gain = 10 * Math.min(round.run + 1, 5), lives = round.lives - (done && !right ? 1 : 0);
    const mood = done ? (right ? "cheer" : "sad") : round.lives === 1 ? "worry" : "happy";
    const line = done ? (right ? '<span class="up">+' + gain + (round.run ? ", " + (round.run + 1) + " in a row" : "") + '</span>' : '<span class="down">' + (lives ? "One life gone" : "That was the last life") + '</span>')
      : '<span>' + (round.run > 1 ? round.run + " in a row" : round.n ? "Points count up in a row" : best().length ? "Best round " + best()[0].s : "Your first round") + '</span>';
    hud.innerHTML = sel(mood, deck.get(cur)?.sub) + '<div class="pts" aria-live="polite"><b>' + (round.score + (done && right ? gain : 0)) + ' points</b>' + line + '</div><div class="side"><span class="lives" role="img" aria-label="' + lives + ' of ' + LIVES + ' lives left">'
      + Array.from({ length: LIVES }, (_, i) => SVG(HEART, i < lives)).join("") + '</span>' + fire() + '</div>';
  };
  const rows = () => {
    const list = best().slice(0, 5), day = s => { const [y, m, d] = s.split("-").map(Number); return s === today() ? "today" : new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short" }); };
    return list.length ? '<ol class="board">' + list.map((b, i) => '<li' + (round.over && b.at === round.at ? ' class="me"' : "") + '><i>' + (i + 1) + '</i><b>' + b.s + ' points</b><span>' + b.r + ' of ' + b.n + ' right, ' + day(b.d) + '</span></li>').join("") + '</ol>'
      : '<p>Finish a round and it goes up here.</p>';
  };
  // FRIENDS. The page only keeps the link and the nickname: the script around it sends the points and gets the table
  const weekStart = ${weekStart.toString()}, pointsOf = ${pointsOf.toString()}, ranked = ${ranked.toString()};
  let players = window.__FRIENDS || [], trouble = "", note = "", asked = false, sure = false;
  const LINK = ${LINK.toString()}, CLEAN = ${CLEAN.toString()};
  const code = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => "abcdefghijklmnopqrstuvwxyz0123456789"[v % 36]).join("");
  window.__setFriends = o => { players = o.players || []; trouble = o.error || ""; asked = true; if (round.over || board) { const a = document.activeElement; if (!a || a.tagName !== "INPUT") renderStudy(); } };
  window.__left = () => del("leaving");
  const friends = () => {
    const f = D.friends, w = weekStart(today());
    if (!f || !f.url) return '';
    const mine = pointsOf(D.game, w), list = ranked(players.length ? players.map(r => (r.me ? { ...r, w, p: mine } : r)) : [{ n: f.n, w, p: mine, s: streak(), me: true }], w);
    return '<h4>Friends this week</h4><ol class="board">' + list.map((r, i) => '<li' + (r.me ? ' class="me"' : "") + '><i>' + (i + 1) + '</i><span class="name">' + esc(r.n) + (r.me ? " (you)" : "") + '</span><b>' + r.p + '</b><i></i><span>' + r.s + " day streak" + '</span></li>').join("") + '</ol>'
      + '<p class="why' + (trouble ? " bad" : "") + '">' + esc(trouble || (asked || players.length ? "Points of all rounds since Monday." : "Connecting to the leaderboard.")) + '</p>';
  };
  const joinForm = () => '<h4>Play with friends</h4><p>Type a nickname and paste the invite link that a friend sent you, or the link of your own leaderboard.</p><form class="join"><label>Nickname<input name="n" maxlength="16" autocomplete="off" required></label><label>Link<input name="l" type="url" autocomplete="off" autocapitalize="off" required></label><p class="why bad" hidden></p><button class="hot">Join</button></form>'
    + '<p class="why">Your friends see your nickname, your points and your day streak.</p>';
  const drawEnd = () => {   // the end of a round, or the leaderboard alone
    const unseen = allCards().some(c => !prog(c.id)), top = best()[0], record = round.over && top && top.at === round.at;
    flash.classList.remove("sheet"); flash.classList.add("end");
    flash.innerHTML = round.over && !board
      ? sel(round.over === "done" ? "cheer" : "sad") + '<h3>' + (round.over === "done" ? "Round done" : "Out of lives") + '</h3><div class="total">' + round.score + ' points</div><p>' + round.ok + ' of ' + round.n + ' right' + (record ? ", your best round so far" : "") + '</p><p>' + fire() + ' in a row</p>'
        + friends() + '<h4>Your best rounds</h4>' + rows() + '<div class="acts"><button class="hot" data-again>Play again</button>' + (unseen && !queueIds().some(id => !prog(id)) ? '<button class="plain" data-new>5 new cards</button>' : "") + '</div>'
      : sel("happy") + '<h3>Leaderboard</h3><p>' + (D.game?.rounds || 0) + (D.game?.rounds === 1 ? ' round' : ' rounds') + ' played, ' + fire() + ' in a row</p>' + friends() + '<h4>Your best rounds</h4>' + rows() + (D.friends?.url ? '<p><button class="small" data-leave>' + (sure ? "Tap again to leave. Your name comes off the leaderboard" : "Leave the friends leaderboard") + '</button></p>' : joinForm())
        + '<div class="acts"><button class="hot" data-back>' + (round.over ? "Back" : round.n ? "Back to the round" : "Play") + '</button>' + (D.friends?.url ? '<button class="plain" data-invite>' + (note || "Copy invite") + '</button>' : "") + '</div>';
    note = "";
  };
  // Multiple choice: 4 options, then the concept behind the question. A card with no options keeps the old way
  const deck = new Map((window.__CARDS || []).map(c => [c.id, c])), usualStudy = renderStudy, flash = document.getElementById("flash");
  renderStudy = () => {
    picking = true; usualStudy(); picking = false; flash.classList.remove("sheet", "end");
    if (!round.over && !cur && round.n) finish("done");   // no card is left
    if (round.over || board) { drawHud(); return drawEnd(); }
    const c = deck.get(cur);
    drawHud(shown && pick?.id === cur, pick?.i === 0);
    if (!c || sess >= SESSION || !Array.isArray(c.options) || c.options.length < 2 || (shown && pick?.id !== cur)) return;
    if (order?.id !== cur) {
      const list = c.options.map((text, i) => ({ text, i }));
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      order = { id: cur, list, open: false }; pick = null;
      const mine = order; setTimeout(() => { if (order === mine && !mine.open) { mine.open = true; renderStudy(); } }, 3000);   // a moment to recall it first
    }
    const done = pick?.id === cur, right = done && pick.i === 0, fromClass = lesson().includes(cur);
    const names = ${JSON.stringify(NAMES)};
    picking = true; const total = Math.min(SESSION, sess + queueIds().length); picking = false;
    flash.dataset.sub = c.sub; flash.classList.add("sheet");
    const row = (o, n) => {
      const state = !done ? "" : o.i === 0 ? "yes" : o.i === pick.i ? "no" : "rest";
      return '<button data-o="' + o.i + '" class="' + state + '"' + (done ? " disabled" : "") + '><i>' + (state === "yes" ? "✓" : state === "no" ? "✕" : "ABCD"[n]) + '</i><span>' + esc(o.text) + '</span>'
        + (state === "no" ? "<small>Your answer</small>" : state === "yes" ? "<small>" + (right ? "Right" : "Correct answer") + "</small>" : "") + '</button>';
    };
    flash.innerHTML = '<div class="dots" role="img" aria-label="Card ' + (sess + 1) + ' of ' + total + '">' + Array.from({ length: total }, (_, i) => '<i class="' + (i < sess ? "d" : "") + '"></i>').join("") + '<span>' + (sess + 1) + ' of ' + total + '</span></div>'
      + '<div class="top"><b>' + esc(names[c.sub] || subj(c.sub)?.name || "") + '</b>' + (fromClass ? "From today's class" : !prog(cur) ? "New card" : prog(cur).due > today() ? "Practice" : "Review") + '</div><div class="q">' + esc(c.q) + '</div>'
      + (order.open ? '<div class="opts">' + order.list.map(row).join("") + '</div>' : '<p class="wait">Answer it in your head first.</p><div><button class="ghost" data-open>Show options</button></div>')
      + (done ? '<div aria-live="polite"><p class="say">' + esc(c.a) + '</p>' + (c.concept ? '<h4>The concept</h4><p>' + esc(c.concept) + '</p>' : "") + '</div>'
        + '<div class="acts"><button class="hot" data-g="' + (right ? 2 : 0) + '">Next question</button>' + (right ? '<button class="plain" data-g="1">I guessed</button>' : "") + '' + (round.undone ? "" : '<button class="plain" data-undo>Undo</button>') + '</div>' : "");
  };
  flash.addEventListener("submit", e => {
    e.preventDefault();
    const n = e.target.n.value.replace(CLEAN, " ").trim(), found = LINK.exec(e.target.l.value.trim()), bad = e.target.querySelector(".bad");
    if (!n || !found) { bad.hidden = false; bad.textContent = n ? "That isn't a leaderboard link. It starts with https://script.google.com and ends with /exec or a short code." : "Type a nickname first."; return; }
    players = []; trouble = ""; asked = false; document.activeElement?.blur();
    put("friends", { url: found[1], g: found[2] || code(10), id: code(16), n });
    renderStudy(); scrollTo(0, 0);
  });
  flash.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.o !== undefined && !b.disabled) { pick = { id: cur, i: +b.dataset.o }; shown = true; renderStudy(); }
    else if (b.dataset.open !== undefined) { order.open = true; renderStudy(); }
    else if (b.dataset.undo !== undefined) { round.undone = true; pick = null; shown = false; renderStudy(); }   // for a slip of the finger, once in a round
    else if (b.dataset.again !== undefined) restart();
    else if (b.dataset.new !== undefined) { const l = log(), t = today(); l.extra[t] = (l.extra[t] || 0) + 5; put("log", l); restart(); }
    else if (b.dataset.invite !== undefined) {
      const f = D.friends;
      window.__COPY = f.url + "#" + f.g;
      note = "Copied"; renderStudy();
    } else if (b.dataset.leave !== undefined) {
      if (!sure) { sure = true; renderStudy(); return; }
      sure = false;
      const { url, g, id } = D.friends; put("leaving", { url, g, id }); del("friends"); players = []; renderStudy();
    } else if (b.dataset.back !== undefined) { board = false; renderStudy(); }
  });
  // THE REST OF THE DASHBOARD in the look of the cards. Each part draws itself as before, then gets its colors and its circles.
  // The page is a separate file: if a part of it is ever missing, the cards and the game still work
  cur = null;
  try {
  const TONES = ${JSON.stringify(TONES)}, pairOf = c => TONES[String(c).toLowerCase()];
  const tone = c => { const t = pairOf(c); return t ? "light-dark(" + t[0] + "," + t[1] + ")" : c; };
  const toneOf = id => (subj(id) ? tone(subj(id).color) : "var(--ink)");
  const css = document.createElement("style"); document.head.append(css);
  const colors = () => {
    for (const x of subjects()) if (pairOf(x.color)) HUES[x.id] = pairOf(x.color);
    const text = subjects().map(x => ["sub", "f", "ps"].map(a => "[data-" + a + '="' + CSS.escape(x.id) + '"]').join() + "{--hue:" + tone(x.color) + "}").join("");
    if (css.textContent !== text) css.textContent = text;
  };
  const dots = el => el.querySelectorAll(".dot").forEach(x => { x.style.background = tone(hexOf(x.style.background)); });
  const hexOf = c => { const m = c.startsWith("rgb") && c.replace("rgb(", "").replace(")", "").split(",").map(Number); return m ? "#" + m.map(v => v.toString(16).padStart(2, "0")).join("") : c; };
  const after = (draw, more) => (...a) => { draw(...a); more(); };
  const tags = el => el.querySelectorAll(".tag .dot").forEach(x => { x.parentNode.style.setProperty("--hue", tone(hexOf(x.style.background))); x.remove(); });
  const face = document.createElement("div"); face.id = "dashSel"; document.getElementById("date").before(face);
  renderHead = after(renderHead, () => {
    colors();
    const l = log(), t = today(), n = Math.min(SESSION, l.days[t] || 0), ts = openTasks(), sub = (cardById(cur) || cardById(queueIds()[0]) || {}).sub;
    document.documentElement.dataset.sub = sub || "eco";
    face.innerHTML = sel(n >= SESSION ? "cheer" : !n && new Date().getHours() >= 18 ? "worry" : "happy", sub);
    document.getElementById("stats").innerHTML = '<div class="dayline"><span class="cups" role="img" aria-label="' + n + ' of ' + SESSION + ' cards today">' + Array.from({ length: SESSION }, (_, i) => '<i class="' + (i < n ? "d" : "") + '"></i>').join("") + '</span>' + fire() + '</div>'
      + '<p>' + n + ' of ' + SESSION + ' today, ' + (l.xp || 0) + ' XP' + (ts.length ? ", " + ts.filter(x => x.done).length + " of " + ts.length + " tasks" : "") + '</p>';
    document.querySelectorAll("#now .meta").forEach(x => x.style.removeProperty("color"));
  });
  renderPlan = after(renderPlan, () => dots(document.getElementById("plan")));
  renderTasks = after(renderTasks, () => document.querySelectorAll("#tasks li[data-id]").forEach(li => { li.style.setProperty("--hue", toneOf((D["t_" + li.dataset.id] || {}).sub)); tags(li); }));
  const area = document.getElementById("lessonArea");
  renderPath = after(renderPath, () => {
    area.dataset.sub = pathSub;
    const text = area.querySelector(".path") && area.querySelector(".note"), nodes = [...area.querySelectorAll(".node")];
    if (text) text.textContent = "One stop per lecture. Filled circles are done." + (area.querySelector(".make") ? " Gray ones have no lesson yet." : "");
    nodes.forEach((x, i) => { const b = x.querySelector(".ball"); if (b.textContent === "★") { b.textContent = i + 1; x.classList.add("next"); const s = x.querySelector("span"); s.textContent = "Up next, " + s.textContent; } });
  });
  renderLessons = after(renderLessons, () => { if (openL) area.dataset.sub = (allLessons().find(x => x.id === openL) || {}).sub || ""; tags(area); });
  renderStudy = after(renderStudy, () => tags(flash));
  renderProgress = after(renderProgress, () => {
    document.getElementById("pStreak").innerHTML = fire() + " <small>in a row</small>";
    document.querySelectorAll("#pSubs tr").forEach((x, i) => { if (subjects()[i]) x.style.setProperty("--hue", tone(subjects()[i].color)); });
    dots(document.getElementById("pSubs"));
  });
  renderSubs = after(renderSubs, () => { colors(); document.querySelectorAll(".sw button").forEach(b => { b.style.background = tone(b.dataset.c); }); });
  // THE ONLINE PAGE: link and private code, once. A friend's phone has no online page
  if (!window.__GUEST) {
    const part = document.createElement("section"); part.className = "wrap"; part.id = "online"; document.querySelector("footer").before(part);
    let state = "";
    const draw = () => {
      const p = D.progress;
      part.innerHTML = '<div class="box"><div class="hd"><h2>Online page</h2>' + (p ? '<button class="ghost" data-stop>Stop sharing</button>' : "") + '</div>'
        + (p ? '<p class="note" role="status">' + esc(state || "Connecting.") + '</p>'
          : '<p class="note">Share one streak and progress with your study page on the web. The link and the code come from your own Google Sheet.</p><form class="join"><label>Web app link<input name="l" type="url" autocomplete="off" autocapitalize="off" required value="' + esc(D.friends?.url || "") + '"></label><label>Private code<input name="k" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required></label><p class="why bad" hidden></p><button class="hot">Share progress</button></form>') + '</div>';
    };
    part.addEventListener("submit", e => {
      e.preventDefault();
      const found = LINK.exec(e.target.l.value.trim()), k = e.target.k.value.toLowerCase().split("").filter(c => (c >= "a" && c <= "z") || (c >= "0" && c <= "9")).join(""), bad = e.target.querySelector(".bad");
      if (!found || k.length !== 12) { bad.hidden = false; bad.textContent = found ? "The private code has 12 letters and numbers. It is in your sheet, under Start here." : "That isn't a web app link. It starts with https://script.google.com and ends with /exec."; return; }
      document.activeElement?.blur(); state = ""; raw("progress", { url: found[1], k }); draw();
    });
    part.addEventListener("click", e => { if (e.target.dataset.stop !== undefined) { rawDel("progress"); draw(); } });
    window.__shared = o => { state = o.error || "Shared with your online page. Last checked at " + new Date().toTimeString().slice(0, 5) + "."; const n = part.querySelector(".note"); if (D.progress && n) n.textContent = state; };
    // The copy of the online page comes in: the numbers change at once, the card on screen stays
    window.__merge = snap => {
      const changed = study.join(D, snap);
      if (!changed.length) return;
      saveLocal(); renderHead(); renderProgress();
      const typing = document.activeElement && document.activeElement.matches("input,textarea,select");
      if (!typing) { if (!editing) renderPlan(); renderTasks(); renderSubs(); renderFilter(); if (!openL) renderLessons(); }
    };
    draw();
  }
  renderAll();
  } catch (e) { console.log(e); renderStudy(); renderHead(); }
  const bar = document.getElementById("quizBar"), btn = document.getElementById("quizBtn");
  const set = on => {
    document.body.classList.toggle("quiz", on);
    btn.textContent = on ? "Full dashboard" : "Play a round";
    if (on) { document.getElementById("tabCards").click(); document.body.append(bar); } else document.body.prepend(bar);
    scrollTo(0, 0);
  };
  btn.onclick = () => set(!document.body.classList.contains("quiz"));
  document.getElementById("boardBtn").onclick = () => { board = !board; renderStudy(); set(true); };
  set(true);
})();
`;
// The dashboard keeps its code in one { } block, so the quiz goes in at the end of that block, where it can reach it
const withQuiz = page => {
  const open = page.lastIndexOf("<script>"), close = page.lastIndexOf("}", page.lastIndexOf("</script>"));
  return open < 0 || close < open ? page : page.slice(0, open) + QUIZ_BAR + page.slice(open, close) + quizCode() + page.slice(close);
};

// ----- full dashboard in the app -----
const sleep = ms => new Promise(r => Timer.schedule(ms, false, r));
async function openDashboard(deck, classes, guest) {
  let html = await loadDashboard();
  if (!html) {
    const a = new Alert();
    a.title = "Can't load your dashboard";
    a.message = "Connect to the internet once, then try again. After that it also works offline.";
    a.addCancelAction("OK");
    await a.presentAlert();
    return;
  }
  if (guest) html = html.split("+', Bari'").join("").replace(">Hi Bari<", ">Hi<").replace("Bari's study day", "Your study day");   // a friend's phone
  recolor(loadState());
  const safe = o => JSON.stringify(o).replace(/</g, "\\x3c");
  const inject = "<script>window.__SAVED=" + safe(loadState()) + ";window.__CLASSES=" + safe(classes) + ";window.__FRIENDS=" + safe(savedFriends()) + ";window.__GUEST=" + !!guest + ";window.__CARDS=" + safe(deck ? deck.cards : []) + ";</script>";
  const wv = new WebView();
  await wv.loadHTML(withQuiz(html).replace("<head>", () => "<head>" + inject).replace("</head>", () => LOOK + DASH + "</head>"), "https://bari-study.local/");
  const ask = code => Promise.race([wv.evaluateJavaScript(code), sleep(1500).then(() => null)]);
  const save = async () => {
    try {
      const s = await ask("JSON.stringify(window.__STATE||null)");
      if (s && s !== "null") write("state.json", s);
      const copy = await ask("(()=>{const c=window.__COPY||'';window.__COPY='';return c})()");
      if (copy) Pasteboard.copyString(invite(copy));
    } catch (e) { }
  };
  // Shared progress: at the start, some seconds after a change, and once a minute
  let given = "", givenAt = 0, taken = "";
  const swap = async last => {
    const D = loadState();
    if (!D.progress || !D.progress.url) { given = ""; givenAt = 0; return; }
    const mine = study.text(study.pack(study.start(D, ME))), key = D.progress.url + D.progress.k, wait = Date.now() - givenAt, news = mine + key !== given;
    if (last ? !news : wait < (news ? 5000 : 60000)) return;
    givenAt = Date.now();
    try {
      backup();
      const snaps = await swapProgress(D, news ? mine : null, !given);
      given = mine + key;
      const text = snaps.map(study.text).join();
      if (text && text !== taken) { taken = text; if (last) { const now = study.start(loadState(), ME); if (snaps.map(x => study.join(now, x).length).some(Boolean)) write("state.json", JSON.stringify(now)); } else { for (const x of snaps) await ask("window.__merge&&window.__merge(" + safe(x) + ");0"); await save(); } }
      await ask("window.__shared&&window.__shared({});0");
    } catch (e) { await ask("window.__shared&&window.__shared(" + safe({ error: /code is not|not inside/.test(e.message) ? e.message + "." : "Can't reach your sheet now. Your progress is safe on this phone, and it is shared the next time." }) + ");0"); }
  };
  // The leaderboard: at the start, when my points or my nickname change, and once a minute
  let sent = "", sentAt = 0;
  const share = async () => {
    const D = loadState();
    try {
      if (D.leaving && (await askBoard(D.leaving, { op: "leave" })).left) { write("friends.json", "[]"); await ask("window.__left&&window.__left();0"); }
      const now = JSON.stringify([D.friends || null, D.game || null, D.log && D.log.days]);
      if (!D.friends || (now === sent && Date.now() - sentAt < 60000)) return;
      sent = now; sentAt = Date.now();
      const got = await syncFriends(D);
      await ask("window.__setFriends&&window.__setFriends(" + safe(got) + ");0");
    } catch (e) { }
  };
  let open = true;
  const shown = wv.present(true).then(() => { open = false; });
  let net = null;   // the network never holds up the saving
  while (open) { await sleep(1000); await save(); if (!net) net = (async () => { await share(); await swap(); })().catch(() => { }).finally(() => { net = null; }); }
  await shown;
  await save();
  if (net) await net;
  await share();
  await swap(true);
}

module.exports.run = async (options = {}) => {
  const deck = await loadDeck(), classes = await loadClasses();
  if (config.runsInWidget) {
    const [{ players }] = await Promise.all([syncFriends(loadState()), syncWidget()]), D = loadState();
    Script.setWidget(buildWidget(deck, D, config.widgetFamily, classes, players));
  } else {
    await openDashboard(deck, classes, options.guest);
  }
  Script.complete();
};
