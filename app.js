// STUDY_APP v1: Bari's study day for Scriptable. Loaded by the "Study Cards" loader script.
// Widget: streak, cards today, next card. Tap: the full study dashboard, saved on this phone.
const BASE = "https://gist.githubusercontent.com/bryfarhamni/398641246ca73a904856bc5a40d5c13e/raw/";
const REPO = "https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/";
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
  return { streak: s, doneToday, xp: log.xp || 0, queue: [...new Set([...lesson, ...due, ...fresh])] };
}
const subName = (deck, c) => (deck && deck.subjects && deck.subjects[c.sub] ? deck.subjects[c.sub].name : "Your card");
const subColor = (deck, c) => new Color(deck && deck.subjects && deck.subjects[c.sub] ? deck.subjects[c.sub].color : "#8B5CF6");

// ----- widget -----
function addText(stack, text, font, color, lines = 1) {
  const t = stack.addText(String(text));
  t.font = font; t.textColor = color; t.lineLimit = lines; t.minimumScaleFactor = 0.7;
  return t;
}
function buildWidget(deck, D, family, classes) {
  const S = summary(D, deck, classes), w = new ListWidget();
  w.backgroundColor = VIOLET;
  w.setPadding(14, 14, 14, 14);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);   // so a class that has ended shows within about half an hour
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
const QUIZ_BAR = `<style>
body.quiz>*:not(main):not(#toast):not(#quizBar),body.quiz main>*:not(#study),body.quiz #study>*:not(#paneCards),body.quiz #paneCards>*:not(#flash){display:none!important}
body.quiz main{padding-top:20px}
#quizBar{text-align:center;padding:16px}
#flash .opts{display:grid;gap:8px}
#flash .opts button{text-align:left;background:var(--card);line-height:1.3}
#flash .opts .yes{background:#d4f3e4;color:#0b5e40}#flash .opts .no{background:#ffdbe4;color:#8a1030}
#flash h4{margin:0 0 4px;font-size:15px}
</style>
<div id="quizBar"><button id="quizBtn"></button></div>
`;
const quizCode = () => `;(() => {
  let pick = null, order = null;   // the option chosen, and the order of the options on screen
  // Cards of today's classes come first, each once a day. One that is not due yet keeps its schedule, unless it was forgotten
  const classCards = ${classCards.toString()}, topics = new Map((window.__CARDS || []).map(c => [c.id, c.topic]));
  const seen = () => (D.cls && D.cls.day === today() ? D.cls.ids : []), clock = () => new Date().toTimeString().slice(0, 5);
  const lesson = () => classCards(allCards().map(c => ({ ...c, topic: c.topic || topics.get(c.id) || c.lec })), window.__CLASSES, today(), clock()).map(c => c.id).filter(id => !seen().includes(id));
  const usual = queueIds, rate = grade;
  // A missed card waits for 3 others, so that it is recalled again and not just repeated
  const missed = new Map(); let turns = 0;
  queueIds = () => { const ids = [...new Set([...lesson(), ...usual()])], waits = id => missed.has(id) && turns - missed.get(id) < 3; return [...ids.filter(id => !waits(id)), ...ids.filter(waits)]; };
  const streakRun = ${streakRun.toString()};
  streak = () => streakRun(i => log().days[addDays(today(), -i)]);
  grade = g => {
    const id = cur, old = prog(id), early = old && old.due > today(), first = lesson().includes(id);
    if (first) put("cls", { day: today(), ids: [...seen(), id] });
    order = null; pick = null; turns++;
    if (g) missed.delete(id); else missed.set(id, turns);
    rate(g);
    if (early && g === 2) put("p_" + id, old);
  };
  // Multiple choice: 4 options, then the concept behind the question. A card with no options keeps the old way
  const deck = new Map((window.__CARDS || []).map(c => [c.id, c])), usualStudy = renderStudy, flash = document.getElementById("flash");
  renderStudy = () => {
    usualStudy();
    const c = deck.get(cur);
    if (!c || sess >= SESSION || !Array.isArray(c.options) || c.options.length < 2 || (shown && pick?.id !== cur)) return;
    if (order?.id !== cur) {
      const list = c.options.map((text, i) => ({ text, i }));
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      order = { id: cur, list, open: false }; pick = null;
      const mine = order; setTimeout(() => { if (order === mine && !mine.open) { mine.open = true; renderStudy(); } }, 3000);   // a moment to recall it first
    }
    const done = pick?.id === cur, right = done && pick.i === 0, today = lesson().includes(cur);
    const pips = flash.querySelector(".pips")?.outerHTML || "";
    flash.innerHTML = pips + '<div class="row">' + tag(c.sub) + '<span class="note" style="margin:0">' + (today ? "From today's class" : prog(cur) ? "Review" : "New card") + '</span></div>'
      + '<div class="q">' + esc(c.q) + '</div>' + (!order.open ? '<p class="note" style="margin:0">Answer it in your head first.</p><div class="row"><button class="ghost" data-open>Show options</button></div>' : '<div class="opts">'
      + order.list.map(o => '<button data-o="' + o.i + '"' + (done ? ' disabled style="opacity:1" class="' + (o.i === 0 ? "yes" : o.i === pick.i ? "no" : "") + '"' : "") + '>' + (done && o.i === 0 ? "✓ " : done && o.i === pick.i ? "✗ " : "") + esc(o.text) + '</button>').join("") + '</div>')
      + (done ? '<div class="a" aria-live="polite"><h4>' + (right ? "Right" : "Not quite") + '</h4>' + esc(c.a) + '</div>' + (c.concept ? '<div class="a"><h4>The concept</h4>' + esc(c.concept) + '</div>' : "")
        + '<div class="row"><button class="hot" data-g="' + (right ? 2 : 0) + '">Next question</button>' + (right ? '<button class="ghost" data-g="1">I guessed</button>' : "") + '<button class="ghost" data-undo>Undo</button></div>' : "");
  };
  flash.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.o !== undefined && !b.disabled) { pick = { id: cur, i: +b.dataset.o }; shown = true; renderStudy(); }
    else if (b.dataset.open !== undefined) { order.open = true; renderStudy(); }
    else if (b.dataset.undo !== undefined) { pick = null; shown = false; renderStudy(); }
  });
  cur = null; renderStudy(); renderHead();
  const bar = document.getElementById("quizBar"), btn = document.getElementById("quizBtn");
  const set = on => {
    document.body.classList.toggle("quiz", on);
    btn.textContent = on ? "Full dashboard" : "Just the questions";
    if (on) { document.getElementById("tabCards").click(); document.body.append(bar); } else document.body.prepend(bar);
    scrollTo(0, 0);
  };
  btn.onclick = () => set(!document.body.classList.contains("quiz"));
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
async function openDashboard(deck, classes) {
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
  const inject = "<script>window.__SAVED=" + safe(loadState()) + ";window.__CLASSES=" + safe(classes) + ";window.__CARDS=" + safe(deck ? deck.cards : []) + ";</script>";
  const wv = new WebView();
  await wv.loadHTML(withQuiz(html).replace("<head>", () => "<head>" + inject), "https://bari-study.local/");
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
  const deck = await loadDeck(), classes = await loadClasses();
  if (config.runsInWidget) {
    Script.setWidget(buildWidget(deck, loadState(), config.widgetFamily, classes));
  } else {
    await openDashboard(deck, classes);
  }
  Script.complete();
};
