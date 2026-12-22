// STUDY_APP v1: Bari's study day for Scriptable. Loaded by the "Study Cards" loader script.
// Widget: streak, cards today, next card. Tap: the full study dashboard, saved on this phone.
const BASE = "https://gist.githubusercontent.com/bryfarhamni/398641246ca73a904856bc5a40d5c13e/raw/";
const GOAL = 10, NEWMAX = 8;

const VIOLET = Color.dynamic(new Color("#5B2EDB"), new Color("#1B1036"));
const YELLOW = new Color("#FFD23F");
const WHITE = Color.white();
const SOFT = new Color("#FFFFFF", 0.75);
const CARD_BG = Color.dynamic(Color.white(), new Color("#2E1E5C"));
const CARD_INK = Color.dynamic(new Color("#1B1036"), new Color("#F1ECFF"));

const fm = FileManager.local();
const dir = fm.joinPath(fm.documentsDirectory(), "bari-study-cards");
if (!fm.fileExists(dir)) fm.createDirectory(dir, true);
const F = name => fm.joinPath(dir, name);
const read = (name, fallback) => { try { return fm.fileExists(F(name)) ? fm.readString(F(name)) : fallback; } catch (e) { return fallback; } };
const write = (name, text) => fm.writeString(F(name), text);

async function fetchText(name, check) {
  try {
    const req = new Request(BASE + name + "?t=" + Date.now());
    req.timeoutInterval = 12;
    const text = await req.loadString();
    if (text && check(text)) { write(name, text); return text; }
  } catch (e) { } // offline: use the saved copy
  return read(name, null);
}
const loadDeck = async () => {
  const t = await fetchText("cards.json", s => { try { return Array.isArray(JSON.parse(s).cards); } catch (e) { return false; } });
  try { return t ? JSON.parse(t) : null; } catch (e) { return null; }
};
const loadDashboard = () => fetchText("dashboard.html", s => s.includes("</html>") && s.includes("bari-study-v2"));
const loadState = () => { try { return JSON.parse(read("state.json", "{}")) || {}; } catch (e) { return {}; } };

// ----- dates, same format as the dashboard -----
const pad = n => String(n).padStart(2, "0");
const dstr = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); return dstr(new Date(y, m - 1, d + n)); };
const today = () => dstr(new Date());

// ----- read progress saved by the dashboard -----
function summary(D, deck) {
  const log = D.log || {}, days = log.days || {}, t = today();
  let s = 0, d = days[t] ? t : addDays(t, -1);
  while (days[d]) { s++; d = addDays(d, -1); }
  const cards = [...(deck ? deck.cards : []), ...Object.keys(D).filter(k => k.startsWith("u_")).map(k => D[k])];
  const p = id => D["p_" + id];
  const due = cards.filter(c => p(c.id) && p(c.id).due <= t).sort((a, b) => (p(a.id).due < p(b.id).due ? -1 : 1));
  const newLeft = Math.max(0, NEWMAX + ((log.extra || {})[t] || 0) - ((log.newDays || {})[t] || 0));
  const fresh = cards.filter(c => !p(c.id)).slice(0, newLeft);
  const doneToday = days[t] || 0;
  return { streak: s, doneToday, xp: log.xp || 0, queue: [...due, ...fresh] };
}
const subName = (deck, c) => (deck && deck.subjects && deck.subjects[c.sub] ? deck.subjects[c.sub].name : "Your card");
const subColor = (deck, c) => new Color(deck && deck.subjects && deck.subjects[c.sub] ? deck.subjects[c.sub].color : "#8B5CF6");

// ----- widget -----
function addText(stack, text, font, color, lines = 1) {
  const t = stack.addText(String(text));
  t.font = font; t.textColor = color; t.lineLimit = lines; t.minimumScaleFactor = 0.7;
  return t;
}
function buildWidget(deck, D, family) {
  const S = summary(D, deck), w = new ListWidget();
  w.backgroundColor = VIOLET;
  w.setPadding(14, 14, 14, 14);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
  const done = Math.min(S.doneToday, GOAL), finished = S.doneToday >= GOAL || !S.queue.length;
  if (family && family.startsWith("accessory")) {
    if (family === "accessoryInline") { w.addText("📚 " + done + "/" + GOAL + " · 🔥" + S.streak); return w; }
    addText(w, "📚 Study day", Font.boldSystemFont(13), WHITE);
    addText(w, done + " of " + GOAL + " cards today", Font.systemFont(13), WHITE);
    addText(w, "🔥 " + S.streak + " day streak", Font.systemFont(13), WHITE);
    return w;
  }
  const small = family === "small";
  const top = w.addStack();
  top.centerAlignContent();
  const fl = top.addImage(SFSymbol.named("flame.fill").image);
  fl.imageSize = new Size(16, 16); fl.tintColor = YELLOW;
  top.addSpacer(3);
  addText(top, S.streak, Font.boldRoundedSystemFont(16), YELLOW);
  top.addSpacer();
  addText(top, done + "/" + GOAL + " today", Font.semiboldRoundedSystemFont(12), SOFT);
  if (!small) { top.addSpacer(10); addText(top, S.xp + " XP", Font.boldRoundedSystemFont(13), WHITE); }
  w.addSpacer(8);
  if (finished) {
    addText(w, finished && S.doneToday ? "Done for today 🎉" : "All caught up", Font.boldRoundedSystemFont(small ? 18 : 22), WHITE, 2);
    addText(w, "Tap to open your study day", Font.systemFont(13), SOFT, 2);
    w.addSpacer();
  } else {
    const c = S.queue[0];
    const card = w.addStack();
    card.backgroundColor = CARD_BG;
    card.cornerRadius = 14;
    const margin = card.addStack();
    margin.backgroundColor = subColor(deck, c);
    margin.size = new Size(5, 0);
    const body = card.addStack();
    body.layoutVertically();
    body.setPadding(8, 10, 8, 8);
    addText(body, subName(deck, c), Font.mediumSystemFont(11), subColor(deck, c));
    body.addSpacer(2);
    const front = family === "large" || family === "extraLarge" ? c.q : (c.short || c.q);
    addText(body, front, Font.boldRoundedSystemFont(small ? 14 : 17), CARD_INK, small ? 4 : (family === "medium" ? 2 : 5));
    body.addSpacer();
    card.addSpacer();
    w.addSpacer(8);
  }
  const row = w.addStack();
  const width = small ? 120 : 290, gap = 3, each = (width - gap * (GOAL - 1)) / GOAL;
  for (let i = 0; i < GOAL; i++) {
    const pip = row.addStack();
    pip.size = new Size(each, 6); pip.cornerRadius = 3;
    pip.backgroundColor = i < done ? YELLOW : new Color("#FFFFFF", 0.25);
    if (i < GOAL - 1) row.addSpacer(gap);
  }
  return w;
}

// ----- opens on a question, with the full dashboard one tap away -----
const QUIZ = `<style>
body.quiz>*:not(main):not(#toast):not(#quizBar),body.quiz main>*:not(#study),body.quiz #study>*:not(#paneCards),body.quiz #paneCards>*:not(#flash){display:none!important}
body.quiz main{padding-top:20px}
#quizBar{text-align:center;padding:16px}
</style>
<div id="quizBar"><button id="quizBtn"></button></div>
<script>(() => {
  const bar = document.getElementById("quizBar"), btn = document.getElementById("quizBtn");
  const set = on => {
    document.body.classList.toggle("quiz", on);
    btn.textContent = on ? "Full dashboard" : "Just the questions";
    if (on) { document.getElementById("tabCards").click(); document.body.append(bar); } else document.body.prepend(bar);
    scrollTo(0, 0);
  };
  btn.onclick = () => set(!document.body.classList.contains("quiz"));
  set(true);
})()</script>`;

// ----- full dashboard in the app -----
const sleep = ms => new Promise(r => Timer.schedule(ms, false, r));
async function openDashboard(deck) {
  const html = await loadDashboard();
  if (!html) {
    const a = new Alert();
    a.title = "Can't load your dashboard";
    a.message = "Connect to the internet once, then try again. After that it also works offline.";
    a.addCancelAction("OK");
    await a.presentAlert();
    return;
  }
  const safe = o => JSON.stringify(o).replace(/</g, "\\x3c");
  const inject = "<script>window.__SAVED=" + safe(loadState()) + ";window.__CARDS=" + safe(deck ? deck.cards : []) + ";</script>";
  const wv = new WebView();
  const page = html.replace("<head>", "<head>" + inject);
  const end = page.lastIndexOf("</body>");
  await wv.loadHTML(end < 0 ? page : page.slice(0, end) + QUIZ + page.slice(end), "https://bari-study.local/");
  const save = async () => {
    try {
      const s = await Promise.race([wv.evaluateJavaScript("JSON.stringify(window.__STATE||null)"), sleep(1500).then(() => null)]);
      if (s && s !== "null") write("state.json", s);
    } catch (e) { }
  };
  let open = true;
  const shown = wv.present(true).then(() => { open = false; });
  while (open) { await sleep(2000); await save(); }
  await shown;
  await save();
}

module.exports.run = async () => {
  const deck = await loadDeck();
  if (config.runsInWidget) {
    Script.setWidget(buildWidget(deck, loadState(), config.widgetFamily));
  } else {
    await openDashboard(deck);
  }
  Script.complete();
};
