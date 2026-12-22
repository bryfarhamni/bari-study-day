// Study flashcards. The cards come from cards.json in the study repo, so an edit there reaches the widget.
const SOURCE = "https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/cards.json", TIMETABLE = SOURCE.replace("cards.json", "timetable.json");

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" }, WIDE = { maxWidth: "infinity" };
const P = (light, dark) => ({ light, dark });
// The look: an exam answer sheet. Plain paper, ink, and bubbles printed in the subject's color
const PAPER = P("#FFFFFF", "#131519"), INK = P("#16181D", "#F2F3F5"), GRAY = P("#5B6170", "#A7ADBA"), RULE = P("#DFE2E8", "#343841"), GOOD = P("#11734B", "#4CCB93"), BAD = P("#C22B3F", "#FF8595");
const LOOKS = {
  mcb: { name: "MCB", hue: P("#6438D6", "#B5A0FF") },
  path: { name: "Patho", hue: P("#C42847", "#FF8FA3") },
  rsch: { name: "Research", hue: P("#1D5FD6", "#86B2FF") },
  disa: { name: "Disaster", hue: P("#B04E00", "#FFAA5C") },
  eco: { name: "Ecology", hue: P("#0B7A55", "#5FD3A6") },
  sport: { name: "Sports", hue: P("#0B7488", "#62CBDF") },
};
const lookOf = sub => LOOKS[sub] ?? { ...LOOKS.mcb, name: String(sub ?? "Cards") };

const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });
const face = (label, color, o) => t(label, 15, "semibold", { color, height: 36, padding: { horizontal: 16 }, cornerRadius: 10, ...o });
const quiet = (label, action, o) => Button({ action }, face(label, INK, { padding: { horizontal: 10 }, ...o }));
const round = (icon, label, action, o = {}) => Button({ action, hidden: o.hidden }, Icon(icon, { label, font: 17, color: GRAY, width: 36, height: 36, ...o, hidden: undefined }));
const bubble = (letter, hue, size) => t(letter, 13, "semibold", { color: hue, width: size, height: size, border: { color: hue, width: 1.5 }, clip: "circle" });
const mark = (right, size) => Icon(right ? "check" : "x", { font: Math.round(size * 0.6), weight: "bold", style: "bold", color: PAPER, width: size, height: size, background: right ? GOOD : BAD, clip: "circle" });
const ROOT = hue => ({ containerBackground: { linear: [PAPER, PAPER] }, tint: hue, color: INK, lineGap: 3, padding: 4, ...FULL });

// Lines that a text takes
const wrap = (text, font, width) => {
  const room = Math.floor(width / (font * 0.55)), lines = [""];
  for (const word of String(text).split(" ")) {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length > room) lines.push(word); else lines[lines.length - 1] = last ? last + " " + word : word;
  }
  return lines;
};
// Text in parts of at most `max` lines. A part ends at a sentence or a comma where that costs no more than 1 part
const partsIn = (text, font, width, max) => {
  const fits = s => wrap(s, font, width).length <= max, cut = nice => {
    const parts = [[]];
    for (const word of String(text).split(" ")) {
      const last = parts[parts.length - 1];
      if (fits("1/9 " + [...last, word].join(" "))) { last.push(word); continue; }
      let at = last.length;
      if (nice) for (let i = last.length; i > last.length * 0.45; i--) if (/[.,:;?!)]$/.test(last[i - 1])) { at = i; break; }
      parts.push([...last.splice(at), word]);
    }
    return parts.map(p => p.join(" "));
  };
  if (fits(text)) return [text];
  const plain = cut(false), nice = cut(true), best = nice.length <= plain.length + 1 ? nice : plain;
  return best.map((p, i) => (i + 1) + "/" + best.length + "  " + p);
};
const SPLIT = { small: [122, 4], medium: [302, 3] };   // width and lines of an explanation that turns pages

// DATES, from the widget guide
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  const p = {};
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(when))) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
// Days studied in a row, `studied(i)`: i days ago. One missed day in 7 does not break it: a lost streak puts people off
const streakRun = studied => { let n = 0, skip = -7; for (let i = studied(0) ? 0 : 1; i < 3660; i++) { if (studied(i)) n++; else if (studied(i + 1) && i - skip >= 7) skip = i; else break; } return n; };
const sayIn = n => (n <= 1 ? "tomorrow" : "in " + n + " days");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);

// OPTIONS. The right one stands first in the file. The order changes each day, small shows 3. A card with none asks if it is known
const optionsOf = (card, today, most = 4) => {
  const all = (card.options ?? ["I know this", "Not sure yet"]).slice(0, most).map((text, i) => ({ text, i }));
  let h = 7; for (const ch of card.id + ":" + today) h = (h * 31 + ch.charCodeAt(0)) % 2147483647;
  for (let i = 0; i < 9; i++) h = (h * 16807) % 2147483647;
  for (let i = all.length - 1; i > 0; i--) { h = (h * 16807) % 2147483647; const j = Math.floor(h / 2147483647 * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all;
};

// THE SCHEDULE, as in the study dashboard. progress[id] = { gap (days), reps, ease, due (day), first (day), wait }
const NEW_A_DAY = 8, WAIT = 4;   // "Again" brings a card back after 4 others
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
const cardsOf = s => s.cards ?? [];
const progressOf = s => s.progress ?? {};
const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
const nextGap = p => (!p.reps ? 1 : p.reps === 1 ? 3 : Math.max(p.gap + 1, Math.round(p.gap * p.ease)));
const doneOn = (s, day) => (s.days ?? {})[day] ?? 0;
const streakOf = ctx => streakRun(i => doneOn(ctx.state, todayOf(ctx) - i) > 0);
// The cards of today's classes that are over and not answered today
const localOf = ctx => { const d = new Date(todayOf(ctx) * DAY).toISOString().slice(0, 10), p = {}; for (const { type, value } of formatOf("en-US", { timeZone: ctx.timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ctx.now))) p[type] = value; return [d, p.hour + ":" + p.minute]; };
const fromClass = (ctx, cards) => { const all = progressOf(ctx.state), today = todayOf(ctx); return classCards(cards, ctx.state.classes, ...localOf(ctx)).filter(c => all[c.id]?.day !== today || all[c.id].due <= today); };
// Today's cards in order: those of today's classes, due ones, new ones, extra ones, then those that wait after "Again"
const deckOf = (ctx, focus = ctx.state.focus) => {
  const s = ctx.state, today = todayOf(ctx), all = progressOf(s), done = doneOn(s, today);
  const cards = cardsOf(s).filter(c => !focus || c.sub === focus), seen = cards.filter(c => all[c.id]);
  const waits = c => all[c.id].day === today && all[c.id].wait > done;
  const due = seen.filter(c => all[c.id].due <= today).sort((a, b) => all[a.id].due - all[b.id].due || (all[a.id].wait ?? 0) - (all[b.id].wait ?? 0));
  const left = Math.max(0, NEW_A_DAY - Object.values(all).filter(p => p.first === today && !p.extra).length);
  const extra = s.extra?.day === today ? cards.filter(c => s.extra.ids.includes(c.id)) : [];
  const deck = [...new Set([...fromClass(ctx, cards).filter(c => !all[c.id] || !waits(c)), ...due.filter(c => !waits(c)), ...cards.filter(c => !all[c.id]).slice(0, left), ...extra, ...due])];
  const open = deck.find(c => c.id === s.open);
  return open ? [open, ...deck.filter(c => c !== open)] : deck;   // a card that is turned over stays
};
// The cards behind "more cards": new ones first, else the next that come due
const moreOf = ctx => {
  const all = progressOf(ctx.state), today = todayOf(ctx), cards = cardsOf(ctx.state).filter(c => !ctx.state.focus || c.sub === ctx.state.focus), fresh = cards.filter(c => !all[c.id]);
  return (fresh.length ? fresh : cards.filter(c => all[c.id].due > today).sort((a, b) => all[a.id].due - all[b.id].due)).slice(0, NEW_A_DAY);
};
// good: false (missed), true (known) or "guess" (right by luck: comes back tomorrow)
const answer = (ctx, good) => {
  const s = ctx.state, card = deckOf(ctx)[0]; if (!card) return;
  const today = todayOf(ctx), id = card.id, all = s.progress ??= {}, days = s.days ??= {}, old = all[id], isExtra = s.extra?.day === today && s.extra.ids.includes(id);
  const p = { ...(old ?? { gap: 0, reps: 0, ease: 2.5, first: today, ...(isExtra ? { extra: true } : {}) }) }, early = old && old.due > today;
  days[today] = (days[today] ?? 0) + 1;
  for (const day of Object.keys(days)) if (+day < today - 366) delete days[day];
  if (!good) Object.assign(p, { gap: 0, reps: 0, ease: Math.max(1.3, p.ease - 0.2), due: today, day: today, wait: days[today] + WAIT });
  else if (good === "guess") Object.assign(p, { gap: 1, reps: 1, ease: Math.max(1.3, p.ease - 0.1), due: today + 1, day: today, wait: 0 });
  else if (!early) { const gap = nextGap(p); Object.assign(p, { gap, reps: p.reps + 1, due: today + gap, day: today, wait: 0 }); }
  else Object.assign(p, { day: today, wait: 0 });   // practice before the day leaves the schedule as it is
  all[id] = p;
  if (isExtra) s.extra.ids = s.extra.ids.filter(x => x !== id);
  s.open = null; s.pick = null; s.part = 0;
};

widget = {
  layout: 2,
  initialState: { cards: null, got: [], part: 0, progress: null, days: null, extra: null, open: null, pick: null, focus: null, classes: null },
  refreshMinutes: 360,
  timeline(ctx) {   // the new day, and the end of each class of the next 3 days
    const ends = (ctx.state.classes ?? []).map(c => new Date(c.date + "T" + c.end + ":00").getTime() + 1000).filter(at => at > ctx.now && at < ctx.now + 3 * DAY);
    return [...midnights(ctx.now), ...[...new Set(ends)].slice(0, 12).map(at => ({ at, state: {} }))].sort((a, b) => a.at - b.at);
  },
  async load(ctx) {
    const [r, plan] = await Promise.all([fetch(SOURCE), fetch(TIMETABLE).then(x => (x.ok ? x.json() : null)).catch(() => null)]);
    if (!r.ok) throw new Error("HTTP " + r.status + " for the cards: " + (await r.text()).slice(0, 200));
    const data = await r.json();
    const cards = (data.cards ?? []).filter(c => c && c.id && c.q && c.a).map(c => ({ id: c.id, sub: c.sub, short: c.short ?? c.q, q: c.q, ...(Array.isArray(c.options) && c.options.length > 1 ? { options: c.options.slice(0, 4).map(String) } : {}), why: c.concept ?? c.a, ...(c.topic ? { topic: c.topic } : {}) }));
    if (!cards.length) throw new Error("No cards in the file");
    const s = ctx.state, today = todayOf(ctx), all = s.progress ??= {};
    s.cards = cards;
    if (Array.isArray(plan?.classes)) {   // the next 2 weeks: enough until the next load, also when offline
      const from = new Date((today - 1) * DAY).toISOString().slice(0, 10), to = new Date((today + 14) * DAY).toISOString().slice(0, 10);
      s.classes = plan.classes.filter(c => c && /^\d{4}-\d\d-\d\d$/.test(c.date) && /^\d\d:\d\d$/.test(c.end) && c.date >= from && c.date <= to).map(({ date, end, sub, topic }) => ({ date, end, sub, ...(topic ? { topic } : {}) }));
    }
    for (const id of s.got ?? []) all[id] ??= { gap: 1, reps: 1, ease: 2.5, first: today - 1, due: today + 1 };   // known in the first version
    s.got = [];
    if (s.focus && !cards.some(c => c.sub === s.focus)) s.focus = null;
  },
  actions: {
    options(ctx) { ctx.state.open = deckOf(ctx)[0]?.id ?? null; },   // small has the question and the options on 2 pages
    choose(ctx, args) { const s = ctx.state, card = deckOf(ctx)[0]; if (!card) return; s.pick = { id: card.id, i: args.i }; s.open = card.id; s.part = 0; },
    turnPart(ctx) { ctx.state.part += 1; },
    next(ctx) { const s = ctx.state; if (s.pick) answer(ctx, s.pick.i === 0); },
    guessed(ctx) { const s = ctx.state; if (s.pick) answer(ctx, s.pick.i === 0 && "guess"); },   // counted only here, so a wrong tap can be undone
    undo(ctx) { const s = ctx.state; s.pick = null; s.part = 0; },
    moreCards(ctx) { const s = ctx.state; s.extra = { day: todayOf(ctx), ids: moreOf(ctx).map(c => c.id) }; s.open = null; s.pick = null; },
    focus(ctx, args) { const s = ctx.state; s.focus = !args?.sub || s.focus === args.sub ? null : args.sub; s.open = null; s.pick = null; s.part = 0; },
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["refresh", "focus", "guessed"], medium: ["refresh", "focus", "options"], large: ["turnPart", "options", "focus"], extraLarge: ["turnPart", "options"] },

  render(ctx) {
    const s = ctx.state, f = ctx.family, small = f === "small", compact = small || f === "medium", wide = f === "extraWide";
    const deck = deckOf(ctx), card = deck[0], look = lookOf(card?.sub ?? s.focus ?? "eco"), hue = look.hue, root = ROOT(hue), flipped = !!card && s.pick?.id === card.id;
    const main = (label, action, o) => Button({ action }, face(label, PAPER, { background: hue, ...o }));
    const low = (...kids) => HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 }, ...WIDE }, kids);
    const col = { ...root, align: "leading", spacing: 0 }, gap = h => Spacer({ minLength: h, maxHeight: h }), rule = () => Rectangle({ fill: RULE, height: 1, ...WIDE });

    if (!s.cards) return VStack({ ...col, spacing: 4 }, t("Study cards", small ? 17 : compact ? 20 : 28, "bold", LEFT), second("Loads when online", small ? 13 : 15, LEFT), Spacer({ minLength: 0 }), low(main("Load cards", "refresh", WIDE)));

    // Each subject with one bubble for each card, filled when learned. A tap studies that subject alone, a second tap all
    const all = progressOf(s), subs = [...new Set(cardsOf(s).map(c => c.sub))].slice(0, 6);
    const tile = sub => {
      const ids = cardsOf(s).filter(c => c.sub === sub).map(c => c.id), done = ids.filter(id => all[id]?.reps > 0).length, on = s.focus === sub, its = lookOf(sub), tone = on ? PAPER : its.hue;
      return Button({ action: "focus", args: { sub }, ...WIDE }, VStack({ align: "leading", spacing: 4, height: 36, padding: { horizontal: on ? 8 : 0 }, ...LEFT, ...(on ? { background: its.hue, cornerRadius: 8 } : {}) },
        t(its.name, 13, "semibold", { color: on ? PAPER : INK, ...LEFT }),
        Dots({ data: ids.map((_, i) => (i < done ? 1 : 0)), columns: ids.length, color: tone, empty: { color: tone, opacity: 0.25 }, width: Math.min(ids.length * 11, 80), height: 9, label: done + " of " + ids.length + " learned in " + its.name + (on ? ", chosen" : "") })));
    };
    const grid = VStack({ spacing: 8, ...WIDE }, [0, 3].map(i => HStack({ spacing: 12, ...WIDE }, subs.slice(i, i + 3).map(tile))));

    const undo = round("arrow-bend-up-left", "Undo this answer", "undo", { frameAlign: small ? "trailing" : compact ? "center" : "leading" });
    const refresh = round("arrow-clockwise", "Reload cards from the repo", "refresh", { frameAlign: "trailing" });
    const days = streakOf(ctx), run = days > 1 ? " · " + days + " day streak" : "";

    if (!card) {
      const today = todayOf(ctx), dues = Object.entries(all).filter(([id, p]) => p.due > today && cardsOf(s).some(c => c.id === id && (!s.focus || c.sub === s.focus))).map(([, p]) => p.due), soon = Math.min(...dues);
      const back = dues.length ? count(dues.filter(d => d === soon).length, "card") + " " + sayIn(soon - today) : "New cards tomorrow";
      const body = [t(s.focus ? look.name + " done" : "Done for today", small ? 17 : 28, "bold", { accentable: true, ...LEFT }), second(back, small ? 13 : 15, LEFT), run ? second(days + " day streak", small ? 13 : 15, LEFT) : null];
      const more = s.focus && deckOf(ctx, null).length ? main(small ? "All" : "All subjects", "focus", { ...WIDE, padding: { horizontal: 6 } }) : main(small ? "More" : count(moreOf(ctx).length, "more card", "more cards"), "moreCards", { ...WIDE, padding: { horizontal: 6 } });
      const buttons = low(more);
      if (compact) return VStack({ ...col, spacing: small ? 5 : 6 }, body, Spacer({ minLength: 0 }), buttons);
      const top = HStack({ ...WIDE }, t("Study cards", 15, "semibold", LEFT), refresh);
      if (wide) return HStack({ ...root, spacing: 32 }, VStack({ align: "leading", spacing: 8, ...FULL }, top, body, Spacer(), buttons), VStack({ ...FULL }, grid));
      return VStack({ ...col, spacing: 8 }, top, body, Spacer(), rule(), gap(4), grid, Spacer(), buttons);
    }

    const swap = { id: card.id + flipped + s.part, transition: "opacity" }, right = flipped && s.pick.i === 0, asks = !card.options;
    const options = optionsOf(card, todayOf(ctx), small ? 3 : 4), option = (o, height, font = 13) => Button({ action: "choose", args: { i: o.i }, ...WIDE },
      HStack({ spacing: font > 13 ? 12 : 8, height, ...LEFT }, bubble("ABCD"[options.indexOf(o)], hue, font > 13 ? 28 : 24), t(o.text, font, font > 13 ? "medium" : "regular", { lineLimit: 2, lineGap: 0, minScale: 0.86, ...LEFT })));
    const verdict = asks ? (right ? "You knew it" : "See it again soon") : right ? "Right" : "Not quite", tone = right ? GOOD : BAD, said = asks ? "" : (right ? "" : "Answer: ") + card.options[0];
    const subject = (font, o) => t(look.name, font, "semibold", { color: hue, ...o });
    if (compact) {
      if (!flipped && small && s.open !== card.id) return VStack(col, subject(13, { padding: { bottom: 4 } }), t(card.short, wrap(card.short, 17, 122).length <= 2 ? 17 : 15, "bold", { lineLimit: 3, accentable: true, ...LEFT, ...swap }), Spacer({ minLength: 0 }),
        low(main("Options", "options", { ...WIDE, padding: { horizontal: 6 } })));
      if (!flipped && small) return VStack({ ...root, spacing: 8 }, VStack({ spacing: 8, margin: -4, ...FULL }, options.map(o => option(o, 38))));
      if (!flipped) return VStack(col, subject(13), t(card.short, 17, "bold", { minScale: 0.77, padding: { top: 2 }, accentable: true, ...LEFT, ...swap }), Spacer({ minLength: 4 }),
        VStack({ spacing: 8, margin: { bottom: -4 }, ...WIDE }, [0, 2].map(i => options[i] ? HStack({ spacing: 12, ...WIDE }, options.slice(i, i + 2).map(o => option(o, 34))) : null)));
      const [width, max] = SPLIT[f], parts = partsIn(card.why, 13, width, max), first = small ? 1 : 0, part = Math.min(s.part, parts.length - 1 + first), more = part < parts.length - 1 + first;
      const go = more ? main(small && !part ? "Why" : "More", "turnPart", { ...(small ? WIDE : {}) }) : main("Next", "next", { ...(small ? WIDE : {}) });
      if (small) return VStack({ ...col, spacing: 4 }, part ? t(parts[part - 1], 13, "regular", { lineLimit: max, ...LEFT, ...swap }) : [HStack({ spacing: 6 }, mark(right, 20), t(verdict, 15, "bold", { color: tone })), asks ? null : t(said, 13, "regular", { lineLimit: 3, ...LEFT })], Spacer({ minLength: 0 }), low(go, undo));
      return VStack(col, t(asks ? card.short : said, 15, "bold", { minScale: 0.88, padding: { bottom: 6 }, ...LEFT }), t(parts[part], 13, "regular", { lineLimit: max, ...LEFT, ...swap }), Spacer({ minLength: 0 }),
        low(HStack({ spacing: 6, padding: { leading: 4 } }, mark(right, 20), t(verdict, 15, "semibold", { color: tone })), Spacer({ minLength: 0 }), undo, right && !asks && !more ? quiet("Guessed", "guessed") : null, go));
    }

    const status = fromClass(ctx, [card]).length ? "From today's class · " + deck.length + " left" : deck.length + " left" + run;
    const head = HStack({ spacing: 8, height: 32, ...WIDE }, subject(15), second(status, 13, { minScale: 0.86, ...LEFT }), wide ? null : refresh);
    const long = wrap(card.q, 20, 302).length > 3;
    const page = flipped
      ? [HStack({ spacing: 8 }, mark(right, 24), t(verdict, 15, "semibold", { color: tone })), gap(8), asks ? null : t(said, 20, "bold", { lineLimit: 2, ...LEFT }), gap(8), t(card.why, 15, "regular", { lineLimit: 10, minScale: 0.87, ...LEFT, ...swap }), Spacer({ minLength: 8 }),
        low(undo, right && !asks ? quiet("I guessed", "guessed", { height: 40 }) : null, main(right && !asks ? "Next" : "Next question", "next", { ...WIDE, height: 40 }))]
      : [t(card.q, long ? 17 : 20, "bold", { lineLimit: 4, minScale: 0.86, accentable: true, ...LEFT, ...swap }), Spacer({ minLength: 8 }), VStack({ spacing: 0, margin: { bottom: f === "extraLarge" ? 0 : -4 }, ...WIDE }, options.map(o => [rule(), option(o, 44, 15)]))];
    if (f === "large") return VStack(col, head, gap(6), page);

    const names = deck.slice(1, wide ? 4 : 3);
    const next = VStack({ align: "leading", spacing: 8, ...LEFT }, t(names.length ? "Up next" : "Last card", 13, "semibold", LEFT), names.map(c => second(c.short, 15, { minScale: 0.86, ...LEFT })));
    if (wide) return HStack({ ...root, spacing: 32 }, VStack({ align: "leading", spacing: 0, ...FULL }, head, gap(6), page),
      VStack({ align: "leading", spacing: 0, ...FULL }, HStack({ height: 32, ...WIDE }, t("Learned by subject", 15, "semibold", LEFT), refresh), gap(8), grid, Spacer({ minLength: 16 }), next));
    return VStack(col, head, gap(6), VStack({ align: "leading", spacing: 0, height: 288, ...WIDE, frameAlign: "topLeading" }, page), Spacer({ minLength: 12 }), rule(), gap(12), grid, gap(12), next);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const left = deckOf(ctx, null).length, done = doneOn(ctx.state, todayOf(ctx)); return Gauge({ value: done, max: Math.max(done + left, 1), valueLabel: String(left), label: "Cards left", style: "circularCapacity" }); },
    rectangular: ctx => { const c = deckOf(ctx)[0]; return VStack({ align: "leading", spacing: 0, ...LEFT },
      Text(c ? lookOf(c.sub).name : "Study cards", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(c ? c.short : ctx.state.cards ? "Done for today" : "Loads when online", { font: 15, lineLimit: 2, ...LEFT })); },
    inline: ctx => { const left = deckOf(ctx, null).length; return Text(!ctx.state.cards ? "Study cards" : left ? count(left, "card") + " left today" : "Cards done for today"); },
  },
};
