// Study flashcards. The cards come from cards.json in the study repo, so an edit there reaches the widget.
const SOURCE = "https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/cards.json", TIMETABLE = SOURCE.replace("cards.json", "timetable.json");

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" }, WIDE = { maxWidth: "infinity" };
const P = (light, dark) => ({ light, dark });
// q: the question side, a: the answer side, ink: the ink of the answer side
const LOOKS = {
  mcb: { name: "MCB", icon: "dna", q: P("#6438D6", "#3B2191"), a: P("#E9E1FF", "#1C1433"), ink: P("#2A1266", "#E4DBFF") },
  path: { name: "Patho", icon: "heartbeat", q: P("#C42847", "#7A1530"), a: P("#FFE1E7", "#2E1018"), ink: P("#5C0A1E", "#FFDCE3") },
  rsch: { name: "Research", icon: "magnifying-glass", q: P("#1D5FD6", "#123C8A"), a: P("#DDE9FF", "#0F1B33"), ink: P("#0C2C66", "#D9E6FF") },
  disa: { name: "Disaster", icon: "first-aid", q: P("#B85300", "#733400"), a: P("#FFE7CC", "#2B1806"), ink: P("#5A2800", "#FFE4C7") },
  eco: { name: "Ecology", icon: "leaf", q: P("#0B7A55", "#074A34"), a: P("#D6F4E7", "#0A231A"), ink: P("#053D2A", "#D2F2E4") },
  sport: { name: "Sports", icon: "person-simple-run", q: P("#0B7488", "#07485A"), a: P("#D5F2F7", "#0A2229"), ink: P("#053A45", "#D0F0F6") },
};
const lookOf = sub => LOOKS[sub] ?? { ...LOOKS.mcb, name: String(sub ?? "Cards"), icon: "book-open" };

const kit = (ground, ink) => {
  const gray = { color: ink, opacity: 0.8 };
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  const pill = (label, color, o) => t(label, 15, "semibold", { color, clip: "capsule", ...o });
  return { ink, gray, ground, t,
    second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, o) => Button({ action }, pill(label, ground, { height: 36, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, o) => Button({ action }, pill(label, ink, { height: 36, padding: { horizontal: 14 }, border: { color: { color: ink, opacity: 0.35 }, width: 1 }, ...o })),
    round: (icon, label, action, o = {}) => Button({ action, hidden: o.hidden }, Icon(icon, { label, font: 17, color: ink, width: 36, height: 36, ...o, hidden: undefined })),
    root: { containerBackground: { linear: [ground, ground] }, tint: ink, color: ink, lineGap: 3, padding: 4, ...FULL } };
};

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
    const s = ctx.state, f = ctx.family, small = f === "small", compact = small || f === "medium";
    const deck = deckOf(ctx), card = deck[0], look = lookOf(card?.sub ?? s.focus ?? "eco"), flipped = !!card && s.pick?.id === card.id;
    const k = flipped ? kit(look.a, look.ink) : kit(look.q, "#FFFFFF"), { t, second, main, quiet, round, ink, gray, ground, root } = k;
    const low = (...kids) => HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 }, ...WIDE }, kids);
    const col = { ...root, align: "leading", spacing: 0 }, gap = h => Spacer({ minLength: h, maxHeight: h });

    if (!s.cards) return VStack({ ...col, spacing: compact ? 4 : 12 }, Icon("book-open", { font: compact ? 24 : 48, style: "duotone", color: ink }),
      t("Study cards", small ? 17 : compact ? 20 : 28, "bold", LEFT), second("Loads when online", small ? 13 : 15, LEFT), Spacer({ minLength: 0 }), low(main("Load cards", "refresh", WIDE)));

    // A tile for each subject: one dot for each card, filled when learned. A tap studies that subject alone, a second tap all
    const all = progressOf(s), subs = [...new Set(cardsOf(s).map(c => c.sub))].slice(0, 6);
    const tile = sub => {
      const ids = cardsOf(s).filter(c => c.sub === sub).map(c => c.id), done = ids.filter(id => all[id]?.reps > 0).length, on = s.focus === sub, tone = on ? ground : ink, name = lookOf(sub).name;
      return Button({ action: "focus", args: { sub }, ...WIDE }, VStack({ align: "leading", spacing: 3, height: 36, padding: { horizontal: 8 }, ...LEFT, background: on ? ink : flipped ? { color: ink, opacity: 0.12 } : { color: "#000000", opacity: 0.22 }, cornerRadius: 10 },
        t(name, 13, "semibold", { color: tone, ...LEFT }),
        Dots({ data: ids.map((_, i) => (i < done ? 1 : 0)), columns: ids.length, color: tone, empty: { color: tone, opacity: 0.28 }, width: Math.min(ids.length * 11, 80), height: 9, label: done + " of " + ids.length + " learned in " + name + (on ? ", chosen" : "") })));
    };
    const grid = VStack({ spacing: 8, margin: { horizontal: -4 }, ...WIDE }, [0, 3].map(i => HStack({ spacing: 8, ...WIDE }, subs.slice(i, i + 3).map(tile))));

    const undo = round("arrow-bend-up-left", "Undo this answer", "undo", { frameAlign: small ? "trailing" : compact ? "center" : "leading" });
    const refresh = round("arrow-clockwise", "Reload cards from the repo", "refresh", { color: gray, frameAlign: "trailing" });
    const days = streakOf(ctx), run = days > 1 ? " · " + days + " day streak" : "";

    if (!card) {
      const today = todayOf(ctx), dues = Object.entries(all).filter(([id, p]) => p.due > today && cardsOf(s).some(c => c.id === id && (!s.focus || c.sub === s.focus))).map(([, p]) => p.due), soon = Math.min(...dues);
      const back = dues.length ? count(dues.filter(d => d === soon).length, "card") + " " + sayIn(soon - today) : "New cards tomorrow";
      const body = [t(s.focus ? look.name + " done" : "Done for today", small ? 17 : 28, "bold", { accentable: true, ...LEFT }), second(back, small ? 13 : 15, LEFT), run ? second(days + " day streak", small ? 13 : 15, LEFT) : null];
      const more = s.focus && deckOf(ctx, null).length ? main(small ? "All" : "All subjects", "focus", { ...WIDE, padding: { horizontal: 6 } }) : main(small ? "More" : count(moreOf(ctx).length, "more card", "more cards"), "moreCards", { ...WIDE, padding: { horizontal: 6 } });
      const buttons = low(more);
      if (compact) return VStack({ ...col, spacing: small ? 5 : 6 }, body, Spacer({ minLength: 0 }), buttons);
      const badge = HStack({ ...WIDE }, Icon("seal-check", { font: 48, style: "duotone", color: ink }), Spacer(), refresh);
      if (f === "extraWide") return HStack({ ...root, spacing: 32 }, VStack({ align: "leading", spacing: 8, ...FULL }, badge, body, Spacer(), buttons), VStack({ ...FULL }, grid));
      return VStack({ ...col, spacing: 8 }, badge, body, Spacer(), grid, Spacer(), buttons);
    }

    const swap = { id: card.id + flipped + s.part, transition: "opacity" }, right = flipped && s.pick.i === 0, asks = !card.options;
    const options = optionsOf(card, todayOf(ctx), small ? 3 : 4), option = (o, height) => Button({ action: "choose", args: { i: o.i }, ...WIDE },
      t(o.text, 13, "semibold", { lineLimit: 2, lineGap: 0, height, padding: { horizontal: small ? 8 : 10 }, ...LEFT, background: { color: "#000000", opacity: 0.24 }, cornerRadius: 12 }));
    const pairs = height => VStack({ spacing: 8, margin: { horizontal: -4 }, ...WIDE }, [0, 2].map(i => options[i] ? HStack({ spacing: 8, ...WIDE }, options.slice(i, i + 2).map(o => option(o, height))) : null));
    const verdict = asks ? (right ? "You knew it" : "See it again soon") : right ? "Right" : "Not quite";
    const sign = size => Icon(right ? "check-circle" : "x-circle", { font: size, style: "fill", color: ink });
    if (compact) {
      if (!flipped && small && s.open !== card.id) return VStack(col, second(look.name, 15, { padding: { bottom: 4 } }), t(card.short, wrap(card.short, 17, 122).length <= 2 ? 17 : 15, "bold", { lineLimit: 3, accentable: true, ...LEFT, ...swap }), Spacer({ minLength: 0 }),
        low(main("Options", "options", { ...WIDE, padding: { horizontal: 6 } })));
      if (!flipped && small) return VStack({ ...root, spacing: 8 }, VStack({ spacing: 8, margin: -4, ...FULL }, options.map(o => option(o, 38))));
      if (!flipped) return VStack(col, HStack({ spacing: 8, ...WIDE }, Icon(look.icon, { font: 28, style: "duotone", color: ink }), t(card.short, 17, "bold", { minScale: 0.77, accentable: true, ...LEFT, ...swap })), Spacer({ minLength: 8 }), VStack({ margin: { bottom: -4 }, ...WIDE }, pairs(38)));
      const [width, max] = SPLIT[f], parts = partsIn(card.why, 13, width, max), first = small ? 1 : 0, part = Math.min(s.part, parts.length - 1 + first), more = part < parts.length - 1 + first;
      const go = more ? main(small && !part ? "Why" : "More", "turnPart", { ...(small ? WIDE : {}) }) : main("Next", "next", { ...(small ? WIDE : {}) });
      if (small) return VStack({ ...col, spacing: 4 }, part ? t(parts[part - 1], 13, "regular", { lineLimit: max, ...LEFT, ...swap }) : [HStack({ spacing: 6 }, t(verdict, 15, "bold"), sign(17)), asks ? null : t(card.options[0], 13, "regular", { lineLimit: 3, ...LEFT })], Spacer({ minLength: 0 }), low(go, undo));
      return VStack(col, t(asks ? card.short : card.options[0], 15, "bold", { minScale: 0.88, padding: { bottom: 6 }, ...LEFT }), t(parts[part], 13, "regular", { lineLimit: max, ...LEFT, ...swap }), Spacer({ minLength: 0 }),
        low(HStack({ spacing: 6, padding: { leading: 4 } }, sign(20), t(verdict, 15, "semibold")), Spacer({ minLength: 0 }), undo, right && !asks && !more ? quiet("Guessed", "guessed", { padding: { horizontal: 10 } }) : null, go));
    }

    const head = HStack({ spacing: 12, height: 44, ...WIDE }, Icon(look.icon, { font: 28, style: "duotone", color: ink }),
      VStack({ align: "leading", spacing: 7, ...LEFT }, t(look.name, 15, "semibold", LEFT), second(fromClass(ctx, [card]).length ? deck.length + " left · from today's class" : deck.length + " left today" + run, 15, { minScale: 0.86, ...LEFT })), f === "extraWide" ? null : refresh);
    const face = (font, lines) => flipped
      ? [VStack({ align: "leading", spacing: 8, ...LEFT }, HStack({ spacing: 6 }, t(verdict, 15, "semibold"), sign(17)), asks ? null : t(card.options[0], 20, "bold", { lineLimit: 2, ...LEFT }), t(card.why, 15, "regular", { lineLimit: 10, minScale: 0.87, ...LEFT, padding: { top: 4 }, ...swap })), Spacer({ minLength: 8 }), low(undo, right && !asks ? quiet("I guessed", "guessed", { height: 40 }) : null, main(right && !asks ? "Next" : "Next question", "next", { ...WIDE, height: 40 }))]
      : [t(card.q, font, "bold", { lineLimit: lines, minScale: 0.86, accentable: true, ...LEFT, ...swap }), Spacer({ minLength: 8 }), VStack({ spacing: 8, margin: { horizontal: -4, bottom: f === "extraLarge" ? 0 : -4 }, ...WIDE }, options.map(o => option(o, 38)))];
    if (f === "large") return VStack(col, head, gap(10), face(wrap(card.q, 20, 302).length > 3 ? 17 : 20, 4));

    const names = deck.slice(1, f === "extraWide" ? 4 : 3);
    const next = VStack({ align: "leading", spacing: 10, ...LEFT }, t(names.length ? "Up next" : "Last card", 15, "semibold", LEFT),
      names.map(c => HStack({ spacing: 10, ...WIDE }, Icon(lookOf(c.sub).icon, { font: 17, color: gray }), second(c.short, 15, { minScale: 0.86, ...LEFT }))));
    if (f === "extraWide") return HStack({ ...root, spacing: 32 }, VStack({ align: "leading", spacing: 0, ...FULL }, head, gap(10), face(wrap(card.q, 20, 302).length > 3 ? 17 : 20, 4)),
      VStack({ align: "leading", spacing: 0, ...FULL }, HStack({ height: 44, ...WIDE }, t("Learned by subject", 15, "semibold", LEFT), refresh), gap(8), grid, Spacer({ minLength: 16 }), next));
    return VStack(col, head, gap(12), VStack({ align: "leading", spacing: 0, height: 270, ...WIDE, frameAlign: "topLeading" }, face(wrap(card.q, 20, 302).length > 3 ? 17 : 20, 4)), Spacer({ minLength: 14 }), grid, gap(12), next);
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
