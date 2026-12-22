// Study flashcards. The cards come from cards.json in the study repo, so an edit there reaches the widget.
const SOURCE = "https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/cards.json";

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
// Every size plays the same deck: all cards of the day, in the same order
const SPLIT = { small: [122, 4], medium: [302, 4] };   // width and lines of an answer that turns pages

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
const streak = (markOf, today) => { if (markOf(today) === false) return 0; let n = 0; for (let day = markOf(today) ? today : today - 1; markOf(day) && n < 3660; day--) n++; return n; };
const sayIn = n => (n <= 1 ? "tomorrow" : "in " + n + " days");
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);

// THE SCHEDULE, as in the study dashboard. progress[id] = { gap (days), reps, ease, due (day), first (day), wait }
const NEW_A_DAY = 8, WAIT = 4;   // "Again" brings a card back after 4 others
const cardsOf = s => s.cards ?? [];
const progressOf = s => s.progress ?? {};
const todayOf = ctx => dayOf(ctx.now, ctx.timeZone);
const nextGap = p => (!p.reps ? 1 : p.reps === 1 ? 3 : Math.max(p.gap + 1, Math.round(p.gap * p.ease)));
const doneOn = (s, day) => (s.days ?? {})[day] ?? 0;
const streakOf = ctx => streak(day => doneOn(ctx.state, day) > 0 || undefined, todayOf(ctx));
// Today's cards in order: due ones, new ones, extra ones, then those that wait after "Again"
const deckOf = (ctx, focus = ctx.state.focus) => {
  const s = ctx.state, today = todayOf(ctx), all = progressOf(s), done = doneOn(s, today);
  const cards = cardsOf(s).filter(c => !focus || c.sub === focus), seen = cards.filter(c => all[c.id]);
  const waits = c => all[c.id].day === today && all[c.id].wait > done;
  const due = seen.filter(c => all[c.id].due <= today).sort((a, b) => all[a.id].due - all[b.id].due || (all[a.id].wait ?? 0) - (all[b.id].wait ?? 0));
  const left = Math.max(0, NEW_A_DAY - Object.values(all).filter(p => p.first === today && !p.extra).length);
  const extra = s.extra?.day === today ? cards.filter(c => s.extra.ids.includes(c.id)) : [];
  const deck = [...new Set([...due.filter(c => !waits(c)), ...cards.filter(c => !all[c.id]).slice(0, left), ...extra, ...due])];
  const open = deck.find(c => c.id === s.open);
  return open ? [open, ...deck.filter(c => c !== open)] : deck;   // a card that is turned over stays
};
// The cards behind "more cards": new ones first, else the next that come due
const moreOf = ctx => {
  const all = progressOf(ctx.state), today = todayOf(ctx), cards = cardsOf(ctx.state).filter(c => !ctx.state.focus || c.sub === ctx.state.focus), fresh = cards.filter(c => !all[c.id]);
  return (fresh.length ? fresh : cards.filter(c => all[c.id].due > today).sort((a, b) => all[a.id].due - all[b.id].due)).slice(0, NEW_A_DAY);
};
const answer = (ctx, good) => {
  const s = ctx.state, card = deckOf(ctx)[0]; if (!card) return;
  const today = todayOf(ctx), id = card.id, all = s.progress ??= {}, days = s.days ??= {}, old = all[id], isExtra = s.extra?.day === today && s.extra.ids.includes(id);
  const p = { ...(old ?? { gap: 0, reps: 0, ease: 2.5, first: today, ...(isExtra ? { extra: true } : {}) }) }, early = old && old.due > today;
  s.undo = { id, old: old ?? null, day: today, extra: isExtra };
  days[today] = (days[today] ?? 0) + 1;
  for (const day of Object.keys(days)) if (+day < today - 366) delete days[day];
  if (!good) Object.assign(p, { gap: 0, reps: 0, ease: Math.max(1.3, p.ease - 0.2), due: today, day: today, wait: days[today] + WAIT });
  else if (!early) { const gap = nextGap(p); Object.assign(p, { gap, reps: p.reps + 1, due: today + gap, day: today, wait: 0 }); }   // practice before the day leaves the schedule as it is
  all[id] = p;
  if (isExtra) s.extra.ids = s.extra.ids.filter(x => x !== id);
  s.open = null; s.part = 0;
};

widget = {
  layout: 2,
  initialState: { cards: null, got: [], part: 0, progress: null, days: null, extra: null, open: null, undo: null, focus: null },
  refreshMinutes: 360,
  timeline(ctx) { return midnights(ctx.now); },
  async load(ctx) {
    const r = await fetch(SOURCE);
    if (!r.ok) throw new Error("HTTP " + r.status + " for the cards: " + (await r.text()).slice(0, 200));
    const data = await r.json();
    const cards = (data.cards ?? []).filter(c => c && c.id && c.q && c.a).map(c => ({ id: c.id, sub: c.sub, short: c.short ?? c.q, q: c.q, a: c.a }));
    if (!cards.length) throw new Error("No cards in the file");
    const s = ctx.state, today = todayOf(ctx), all = s.progress ??= {};
    s.cards = cards;
    for (const id of s.got ?? []) all[id] ??= { gap: 1, reps: 1, ease: 2.5, first: today - 1, due: today + 1 };   // known in the first version
    s.got = [];
    if (s.focus && !cards.some(c => c.sub === s.focus)) s.focus = null;
  },
  actions: {
    flip(ctx) { ctx.state.open = deckOf(ctx)[0]?.id ?? null; ctx.state.part = 0; },
    turnPart(ctx) { ctx.state.part += 1; },
    gotIt(ctx) { answer(ctx, true); },
    again(ctx) { answer(ctx, false); },
    undo(ctx) {
      const s = ctx.state, u = s.undo; if (!u) return;
      if (u.old) s.progress[u.id] = u.old; else delete s.progress[u.id];
      if (s.days?.[u.day] > 1) s.days[u.day] -= 1; else if (s.days) delete s.days[u.day];
      if (u.extra && s.extra) s.extra.ids = [u.id, ...s.extra.ids];
      s.open = u.id; s.part = 0; s.undo = null;   // back on the answer, to choose again
    },
    moreCards(ctx) { const s = ctx.state; s.extra = { day: todayOf(ctx), ids: moreOf(ctx).map(c => c.id) }; s.open = null; },
    focus(ctx, args) { const s = ctx.state; s.focus = !args?.sub || s.focus === args.sub ? null : args.sub; s.open = null; s.part = 0; },
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["refresh", "focus"], medium: ["refresh", "focus"], large: ["turnPart"], extraLarge: ["turnPart"] },

  render(ctx) {
    const s = ctx.state, f = ctx.family, small = f === "small", compact = small || f === "medium";
    const deck = deckOf(ctx), card = deck[0], look = lookOf(card?.sub ?? s.focus ?? "eco"), flipped = !!card && s.open === card.id;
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

    const undo = round("arrow-bend-up-left", "Undo last answer", "undo", { hidden: !s.undo });
    const refresh = round("arrow-clockwise", "Reload cards from the repo", "refresh", { color: gray, frameAlign: "trailing" });
    const days = streakOf(ctx), run = days > 1 ? " · " + days + " day streak" : "";

    if (!card) {
      const today = todayOf(ctx), dues = Object.entries(all).filter(([id, p]) => p.due > today && cardsOf(s).some(c => c.id === id && (!s.focus || c.sub === s.focus))).map(([, p]) => p.due), soon = Math.min(...dues);
      const back = dues.length ? count(dues.filter(d => d === soon).length, "card") + " " + sayIn(soon - today) : "New cards tomorrow";
      const body = [t(s.focus ? look.name + " done" : "Done for today", small ? 17 : 28, "bold", { accentable: true, ...LEFT }), second(back, small ? 13 : 15, LEFT), run ? second(days + " day streak", small ? 13 : 15, LEFT) : null];
      const more = s.focus && deckOf(ctx, null).length ? main(small ? "All" : "All subjects", "focus", { ...WIDE, padding: { horizontal: 6 } }) : main(small ? "More" : count(moreOf(ctx).length, "more card", "more cards"), "moreCards", { ...WIDE, padding: { horizontal: 6 } });
      const buttons = low(more, undo);
      if (compact) return VStack({ ...col, spacing: small ? 5 : 6 }, body, Spacer({ minLength: 0 }), buttons);
      const badge = HStack({ ...WIDE }, Icon("seal-check", { font: 48, style: "duotone", color: ink }), Spacer(), refresh);
      if (f === "extraWide") return HStack({ ...root, spacing: 32 }, VStack({ align: "leading", spacing: 8, ...FULL }, badge, body, Spacer(), buttons), VStack({ ...FULL }, grid));
      return VStack({ ...col, spacing: 8 }, badge, body, Spacer(), grid, Spacer(), buttons);
    }

    const swap = { id: card.id + flipped + s.part, transition: "opacity" };
    if (compact) {
      const [width, max] = SPLIT[f], parts = partsIn(card.a, 13, width, max), part = Math.min(s.part, parts.length - 1), more = part < parts.length - 1;
      const tight = small ? { ...WIDE, padding: { horizontal: 6 } } : { padding: { horizontal: 12 } }, pair = { ...tight, ...(small ? { font: 13 } : {}) };
      const where = small ? null : [Icon(look.icon, { font: 28, style: "duotone", color: ink, padding: { leading: 4, bottom: 4 } }), t(flipped ? look.name : look.name + " · " + deck.length + " left", 13, "semibold", { padding: { bottom: 4 } }), Spacer({ minLength: 0 })];
      if (flipped) return VStack(col, t(parts[part], 13, "regular", { lineLimit: max, ...LEFT, ...swap }), Spacer({ minLength: 0 }),
        low(where, more ? main("More", "turnPart", tight) : [quiet("Again", "again", pair), main("Got it", "gotIt", pair)]));
      const whole = !small && wrap(card.q, 20, width).length <= 3, text = whole ? card.q : card.short;
      const font = small ? (wrap(text, 17, width).length <= 2 ? 17 : 15) : whole ? 20 : wrap(text, 28, width).length <= 2 ? 28 : 20;
      return VStack(col, small ? second(look.name, 15, { padding: { bottom: 4 } }) : null, t(text, font, "bold", { lineLimit: 3, accentable: true, ...LEFT, ...swap }), Spacer({ minLength: 0 }),
        low(where, main("Answer", "flip", tight), undo));
    }

    const head = HStack({ spacing: 12, height: 44, ...WIDE }, Icon(look.icon, { font: 28, style: "duotone", color: ink }),
      VStack({ align: "leading", spacing: 7, ...LEFT }, t(flipped ? card.short : look.name, 15, "semibold", { minScale: 0.86, ...LEFT }), second(flipped ? look.name : deck.length + " left today" + run, 15, { minScale: 0.86, ...LEFT })), f === "extraWide" ? null : refresh);
    const text = flipped ? t(card.a, 17, "regular", { lineLimit: 7, minScale: 0.76, ...LEFT, ...swap }) : t(card.q, 20, "bold", { lineLimit: 5, accentable: true, ...LEFT, ...swap });
    const buttons = flipped ? low(quiet("Again", "again", { ...WIDE, height: 40 }), main("Got it", "gotIt", { ...WIDE, height: 40 })) : low(main("Show answer", "flip", { ...WIDE, height: 40 }), undo);
    const face = height => VStack({ align: "leading", height, ...WIDE, frameAlign: "topLeading" }, text, Spacer({ minLength: 0 }));
    if (f === "large") return VStack(col, head, gap(10), face(128), Spacer({ minLength: 8 }), grid, gap(12), buttons);

    const names = deck.slice(1, 4);
    const next = VStack({ align: "leading", spacing: 10, ...LEFT }, t(names.length ? "Up next" : "Last card", 15, "semibold", LEFT),
      names.map(c => HStack({ spacing: 10, ...WIDE }, Icon(lookOf(c.sub).icon, { font: 17, color: gray }), second(c.short, 15, { minScale: 0.86, ...LEFT }))));
    if (f === "extraWide") return HStack({ ...root, spacing: 32 }, VStack({ align: "leading", spacing: 0, ...FULL }, head, gap(16), face(180), Spacer({ minLength: 8 }), buttons),
      VStack({ align: "leading", spacing: 0, ...FULL }, HStack({ height: 44, ...WIDE }, t("Learned by subject", 15, "semibold", LEFT), refresh), gap(8), grid, Spacer({ minLength: 16 }), next));
    return VStack(col, head, gap(14), face(164), Spacer({ minLength: 8 }), buttons, Spacer({ minLength: 20 }), grid, Spacer({ minLength: 20 }), next);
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
