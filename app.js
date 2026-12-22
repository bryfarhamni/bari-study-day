// STUDY_APP v1: Bari's study day for Scriptable. Loaded by the "Study Cards" loader script.
// Widget: the next question and the cards of the day. Tap: the full study dashboard, saved on this phone.
const BASE = "https://gist.githubusercontent.com/bryfarhamni/398641246ca73a904856bc5a40d5c13e/raw/";
const REPO = "https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/";
const GOAL = 10, NEWMAX = 8;

// The look: an exam answer sheet. Plain paper, ink, and one print color for each subject
const PAPER = Color.dynamic(new Color("#FFFFFF"), new Color("#131519"));
const INK = Color.dynamic(new Color("#16181D"), new Color("#F2F3F5"));
const GRAY = Color.dynamic(new Color("#5B6170"), new Color("#A7ADBA"));
const HUES = { mcb: ["#6438D6", "#B5A0FF"], path: ["#C42847", "#FF8FA3"], rsch: ["#1D5FD6", "#86B2FF"], disa: ["#B04E00", "#FFAA5C"], eco: ["#0B7A55", "#5FD3A6"], sport: ["#0B7488", "#62CBDF"] };
const NAMES = { mcb: "MCB", path: "Patho", rsch: "Research", disa: "Disaster", eco: "Ecology", sport: "Sports" };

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
const subName = (deck, c) => NAMES[c.sub] || (deck && deck.subjects && deck.subjects[c.sub] ? deck.subjects[c.sub].name : "Your card");
const subColor = c => { const [light, dark] = HUES[c.sub] || ["#16181D", "#F2F3F5"]; return Color.dynamic(new Color(light), new Color(dark)); };

// ----- widget -----
function addText(stack, text, font, color, lines = 1) {
  const t = stack.addText(String(text));
  t.font = font; t.textColor = color; t.lineLimit = lines; t.minimumScaleFactor = 0.7;
  return t;
}
function buildWidget(deck, D, family, classes) {
  const S = summary(D, deck, classes), w = new ListWidget();
  w.backgroundColor = PAPER;
  w.setPadding(16, 16, 16, 16);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);   // so a class that has ended shows within about half an hour
  const done = Math.min(S.doneToday, GOAL), finished = S.doneToday >= GOAL || !S.queue.length, streak = S.streak > 1 ? S.streak + " day streak" : "";
  if (family && family.startsWith("accessory")) {
    const line = done + " of " + GOAL + " cards";
    if (family === "accessoryInline") { w.addText(line + (streak ? " · " + streak : "")); return w; }
    addText(w, finished ? "Done for today" : subName(deck, S.queue[0]), Font.semiboldSystemFont(14), Color.white());
    addText(w, finished ? line : S.queue[0].short || S.queue[0].q, Font.systemFont(14), Color.white(), 2);
    return w;
  }
  const small = family === "small", big = family === "large" || family === "extraLarge", c = finished ? null : S.queue[0], hue = c ? subColor(c) : INK;
  const top = w.addStack();
  addText(top, c ? subName(deck, c) : "Study cards", Font.semiboldSystemFont(13), hue);
  top.addSpacer();
  if (!small && streak) addText(top, streak, Font.systemFont(13), GRAY);
  w.addSpacer(4);
  if (c) addText(w, big ? c.q : c.short || c.q, Font.boldSystemFont(big ? 26 : small ? 17 : 20), INK, small ? 4 : big ? 7 : 3);
  else {
    addText(w, S.doneToday ? "Done for today" : "All caught up", Font.boldSystemFont(small ? 17 : 24), INK, 2);
    if (small && streak) addText(w, streak, Font.systemFont(13), GRAY);
  }
  w.addSpacer();
  // The day's answer sheet: one bubble for each card, filled when answered
  const row = w.addStack();
  row.centerAlignContent();
  const size = small ? 10 : 14;
  for (let i = 0; i < GOAL; i++) {
    const dot = row.addImage(SFSymbol.named(i < done ? "circle.fill" : "circle").image);
    dot.imageSize = new Size(size, size); dot.tintColor = hue;
    if (i < GOAL - 1) row.addSpacer(small ? 3 : 6);
  }
  row.addSpacer();
  if (!small) addText(row, done + " of " + GOAL, Font.systemFont(13), GRAY);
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
body.quiz>*:not(main):not(#quizBar),body.quiz main>*:not(#study),body.quiz #study>*:not(#paneCards),body.quiz #paneCards>*:not(#flash){display:none!important}
body.quiz main{padding-top:20px;display:block;max-width:600px}
body.quiz #study{border:0;padding:0}
#quizBar{max-width:1240px;margin:0 auto;padding:12px 18px}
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
const QUIZ_BAR = `<div id="quizBar"><button id="quizBtn"></button></div>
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
    if (document.body.classList.contains("quiz")) scrollTo(0, 0);
    if (early && g === 2) put("p_" + id, old);
  };
  // Multiple choice: 4 options, then the concept behind the question. A card with no options keeps the old way
  const deck = new Map((window.__CARDS || []).map(c => [c.id, c])), usualStudy = renderStudy, flash = document.getElementById("flash");
  renderStudy = () => {
    usualStudy(); flash.classList.remove("sheet");
    const c = deck.get(cur);
    if (!c || sess >= SESSION || !Array.isArray(c.options) || c.options.length < 2 || (shown && pick?.id !== cur)) return;
    if (order?.id !== cur) {
      const list = c.options.map((text, i) => ({ text, i }));
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      order = { id: cur, list, open: false }; pick = null;
      const mine = order; setTimeout(() => { if (order === mine && !mine.open) { mine.open = true; renderStudy(); } }, 3000);   // a moment to recall it first
    }
    const done = pick?.id === cur, right = done && pick.i === 0, today = lesson().includes(cur);
    const total = Math.min(SESSION, sess + queueIds().length), names = ${JSON.stringify(NAMES)};
    flash.dataset.sub = c.sub; flash.classList.add("sheet");
    const row = (o, n) => {
      const state = !done ? "" : o.i === 0 ? "yes" : o.i === pick.i ? "no" : "rest";
      return '<button data-o="' + o.i + '" class="' + state + '"' + (done ? " disabled" : "") + '><i>' + (state === "yes" ? "✓" : state === "no" ? "✕" : "ABCD"[n]) + '</i><span>' + esc(o.text) + '</span>'
        + (state === "no" ? "<small>Your answer</small>" : state === "yes" ? "<small>" + (right ? "Right" : "Correct answer") + "</small>" : "") + '</button>';
    };
    flash.innerHTML = '<div class="dots" role="img" aria-label="Card ' + (sess + 1) + ' of ' + total + '">' + Array.from({ length: total }, (_, i) => '<i class="' + (i < sess ? "d" : "") + '"></i>').join("") + '<span>' + (sess + 1) + ' of ' + total + '</span></div>'
      + '<div class="top"><b>' + esc(names[c.sub] || subj(c.sub)?.name || "") + '</b>' + (today ? "From today's class" : prog(cur) ? "Review" : "New card") + '</div><div class="q">' + esc(c.q) + '</div>'
      + (order.open ? '<div class="opts">' + order.list.map(row).join("") + '</div>' : '<p class="wait">Answer it in your head first.</p><div><button class="ghost" data-open>Show options</button></div>')
      + (done ? '<div aria-live="polite"><p class="say">' + esc(c.a) + '</p>' + (c.concept ? '<h4>The concept</h4><p>' + esc(c.concept) + '</p>' : "") + '</div>'
        + '<div class="acts"><button class="hot" data-g="' + (right ? 2 : 0) + '">Next question</button>' + (right ? '<button class="plain" data-g="1">I guessed</button>' : "") + '<button class="plain" data-undo>Undo</button></div>' : "");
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
  await wv.loadHTML(withQuiz(html).replace("<head>", () => "<head>" + inject).replace("</head>", () => LOOK + "</head>"), "https://bari-study.local/");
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
