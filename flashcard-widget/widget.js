// Study flashcards. The cards come from cards.json in the study repo, so an edit there reaches the widget.
const SOURCE = "https://raw.githubusercontent.com/bryfarhamni/bari-study-day/main/cards.json";
const AGAIN_AFTER = 8;   // a card marked "Again" comes back after this many others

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
  return { ink, gray, t,
    second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, o) => Button({ action }, pill(label, ground, { height: 36, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, o) => Button({ action }, pill(label, ink, { height: 36, padding: { horizontal: 14 }, border: { color: { color: ink, opacity: 0.35 }, width: 1 }, ...o })),
    round: (icon, label, action, o = {}) => Button({ action, hidden: o.hidden }, Icon(icon, { label, font: 17, color: ink, width: 36, height: 36, ...o, hidden: undefined })),
    root: { containerBackground: { linear: [ground, ground] }, tint: ink, color: ink, lineGap: 3, padding: 4, ...FULL } };
};

// Lines that a text takes, and the text cut into even parts of at most `max` lines
const wrap = (text, font, width) => {
  const room = Math.floor(width / (font * 0.55)), lines = [""];
  for (const word of String(text).split(" ")) {
    const last = lines[lines.length - 1];
    if (last && last.length + 1 + word.length > room) lines.push(word); else lines[lines.length - 1] = last ? last + " " + word : word;
  }
  return lines;
};
const partsIn = (text, font, width, max) => {
  const lines = wrap(text, font, width), n = Math.ceil(lines.length / max), per = Math.ceil(lines.length / n);
  return Array.from({ length: n }, (_, i) => (n > 1 ? (i + 1) + "/" + n + "  " : "") + lines.slice(i * per, (i + 1) * per).join(" "));
};

const cardsOf = s => s.cards ?? [];
const current = s => cardsOf(s).find(c => c.id === s.queue[0]);
const total = s => cardsOf(s).length;
// Every family plays the same queue of all cards; a long answer turns its parts with "More"
const SPLIT = { small: [122, 4], medium: [302, 4] };   // width and lines of an answer that turns pages

widget = {
  layout: 2,
  initialState: { cards: null, queue: [], got: [], flipped: false, part: 0, last: null },
  refreshMinutes: 360,
  async load(ctx) {
    const r = await fetch(SOURCE);
    if (!r.ok) throw new Error("HTTP " + r.status + " for the cards: " + (await r.text()).slice(0, 200));
    const data = await r.json();
    const cards = (data.cards ?? []).filter(c => c && c.id && c.q && c.a).map(c => ({ id: c.id, sub: c.sub, short: c.short ?? c.q, q: c.q, a: c.a }));
    if (!cards.length) throw new Error("No cards in the file");
    const s = ctx.state, ids = new Set(cards.map(c => c.id)), front = s.queue[0];
    s.cards = cards;
    s.got = s.got.filter(id => ids.has(id));
    s.queue = s.queue.filter(id => ids.has(id));
    for (const c of cards) if (!s.got.includes(c.id) && !s.queue.includes(c.id)) s.queue.push(c.id);
    if (s.last && !ids.has(s.last)) s.last = null;
    if (s.queue[0] !== front) { s.flipped = false; s.part = 0; }
  },
  actions: {
    flip(ctx) { ctx.state.flipped = true; ctx.state.part = 0; },
    more(ctx) { ctx.state.part += 1; },
    gotIt(ctx) { const s = ctx.state, id = s.queue.shift(); if (id) { s.got.push(id); s.last = id; } s.flipped = false; s.part = 0; },
    again(ctx) { const s = ctx.state, id = s.queue.shift(); if (id) { s.queue.splice(AGAIN_AFTER, 0, id); s.last = null; } s.flipped = false; s.part = 0; },   // it comes back by itself: nothing to undo
    undo(ctx) {
      const s = ctx.state; if (!s.last) return;
      s.got = s.got.filter(id => id !== s.last); s.queue = [s.last, ...s.queue.filter(id => id !== s.last)];
      s.last = null; s.flipped = false; s.part = 0;
    },
    restart(ctx) { const s = ctx.state; s.queue = cardsOf(s).map(c => c.id); s.got = []; s.last = null; s.flipped = false; s.part = 0; },
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["refresh"], medium: ["refresh"], large: ["more"], extraLarge: ["more"] },

  render(ctx) {
    const s = ctx.state, f = ctx.family, small = f === "small", medium = f === "medium", compact = small || medium;
    const card = current(s), look = lookOf(card?.sub ?? "eco"), flipped = !!card && s.flipped;
    const k = flipped ? kit(look.a, look.ink) : kit(look.q, "#FFFFFF"), { t, second, main, quiet, round, ink, gray, root } = k;
    const low = (...kids) => HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 }, ...WIDE }, kids);
    const col = { ...root, align: "leading", spacing: 0 };

    if (!s.cards) return VStack({ ...col, spacing: compact ? 4 : 12 }, Icon("book-open", { font: compact ? 24 : 48, style: "duotone", color: ink }),
      t("Study cards", small ? 17 : compact ? 20 : 28, "bold", LEFT), second("Loads when online", small ? 13 : 15, LEFT), Spacer({ minLength: 0 }), low(main("Load cards", "refresh", WIDE)));

    // One dot for each card, by subject
    const subs = [...new Set(cardsOf(s).map(c => c.sub))].slice(0, 6);
    const cell = sub => {
      const ids = cardsOf(s).filter(c => c.sub === sub).map(c => c.id), done = ids.filter(id => s.got.includes(id)).length, on = card && sub === card.sub;
      return VStack({ align: "leading", spacing: 4, ...LEFT }, t(lookOf(sub).name, 13, on ? "bold" : "regular", { color: on ? ink : gray, ...LEFT }),
        Dots({ data: ids.map((_, i) => (i < done ? 1 : 0)), columns: ids.length, color: ink, empty: { color: ink, opacity: 0.25 }, width: Math.min(ids.length * 13, 94), height: 10, label: done + " of " + ids.length + " known in " + lookOf(sub).name }));
    };
    const grid = VStack({ spacing: 12, ...WIDE }, [0, 3].map(i => HStack({ spacing: 8, ...WIDE }, subs.slice(i, i + 3).map(cell))));

    const undo = round("arrow-bend-up-left", "Undo last answer", "undo", { hidden: !s.last });
    const refresh = round("arrow-clockwise", "Reload cards", "refresh", { color: gray, frameAlign: "trailing" });

    if (!card) {
      const body = [t("All " + total(s) + " known", small ? 20 : 28, "bold", { lineLimit: 2, accentable: true, ...LEFT }), second(small ? "Deck finished" : "You finished the deck", 15, LEFT)];
      const buttons = low(main("Start again", "restart", { ...WIDE, padding: { horizontal: 6 } }), undo);
      if (compact) return VStack({ ...col, spacing: 4 }, body, Spacer({ minLength: 0 }), buttons);
      const badge = HStack({ ...WIDE }, Icon("seal-check", { font: 48, style: "duotone", color: ink }), Spacer(), refresh);
      if (f === "extraWide") return HStack({ ...root, spacing: 32 }, VStack({ align: "leading", spacing: 8, ...FULL }, badge, body, Spacer(), buttons), VStack({ ...FULL }, grid));
      return VStack({ ...col, spacing: 8 }, badge, body, Spacer(), grid, Spacer(), buttons);
    }

    const swap = { id: card.id + flipped + s.part, transition: "opacity" };
    if (compact) {
      const [width, max] = SPLIT[f], parts = partsIn(card.a, 13, width, max), part = Math.min(s.part, parts.length - 1), more = part < parts.length - 1;
      const tight = small ? { ...WIDE, padding: { horizontal: 6 } } : { padding: { horizontal: 12 } };
      const where = small ? null : [Icon(look.icon, { font: 28, style: "duotone", color: ink, padding: { leading: 4, bottom: 4 } }), t(flipped ? look.name : look.name + " · " + s.queue.length + " left", 13, "semibold", { padding: { bottom: 4 } }), Spacer({ minLength: 0 })];
      if (flipped) return VStack(col, t(parts[part], 13, "regular", { lineLimit: max, ...LEFT, ...swap }), Spacer({ minLength: 0 }),
        low(where, more ? main("More", "more", tight) : [quiet("Again", "again", { ...tight, ...(small ? { font: 13 } : {}) }), main("Got it", "gotIt", { ...tight, ...(small ? { font: 13 } : {}) })]));
      const text = small || wrap(card.q, 20, width).length > 3 ? card.short : card.q, font = small ? 15 : 20;
      return VStack(col, small ? second(look.name, 15, { padding: { bottom: 4 } }) : null, t(text, font, "bold", { lineLimit: 3, accentable: true, ...LEFT, ...swap }), Spacer({ minLength: 0 }),
        low(where, main("Answer", "flip", tight), undo));
    }

    const head = HStack({ spacing: 12, height: 44, ...WIDE }, Icon(look.icon, { font: 28, style: "duotone", color: ink }),
      VStack({ align: "leading", spacing: 7, ...LEFT }, t(flipped ? card.short : look.name, 15, "semibold", { minScale: 0.86, ...LEFT }), second(flipped ? look.name : s.queue.length + " to go", 15, LEFT)), f === "extraWide" ? null : refresh);
    const text = flipped ? t(card.a, 17, "regular", { lineLimit: 7, minScale: 0.88, ...LEFT, ...swap }) : t(card.q, 20, "bold", { lineLimit: 5, accentable: true, ...LEFT, ...swap });
    const buttons = flipped ? low(quiet("Again", "again", { ...WIDE, height: 40 }), main("Got it", "gotIt", { ...WIDE, height: 40 })) : low(main("Show answer", "flip", { ...WIDE, height: 40 }), undo);
    const face = height => VStack({ align: "leading", height, ...WIDE, frameAlign: "topLeading" }, text, Spacer({ minLength: 0 }));
    if (f === "large") return VStack(col, head, Spacer({ minLength: 10, maxHeight: 10 }), face(134), Spacer({ minLength: 8 }), grid, Spacer({ minLength: 12, maxHeight: 12 }), buttons);

    const names = s.queue.slice(1, 4).map(id => cardsOf(s).find(c => c.id === id)).filter(Boolean);
    const next = VStack({ align: "leading", spacing: 10, ...LEFT }, t(names.length ? "Up next" : "Last card", 15, "semibold", LEFT),
      names.map(c => HStack({ spacing: 10, ...WIDE }, Icon(lookOf(c.sub).icon, { font: 17, color: gray }), second(c.short, 15, { minScale: 0.86, ...LEFT }))));
    if (f === "extraWide") return HStack({ ...root, spacing: 32 }, VStack({ align: "leading", spacing: 0, ...FULL }, head, Spacer({ minLength: 16, maxHeight: 16 }), face(180), Spacer({ minLength: 8 }), buttons),
      VStack({ align: "leading", spacing: 0, ...FULL }, HStack({ height: 44, ...WIDE }, t("Known by subject", 15, "semibold", LEFT), refresh), Spacer({ minLength: 8, maxHeight: 8 }), grid, Spacer({ minLength: 16 }), next));
    return VStack(col, head, Spacer({ minLength: 14, maxHeight: 14 }), face(172), Spacer({ minLength: 8 }), buttons, Spacer({ minLength: 20 }), grid, Spacer({ minLength: 20 }), next);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: ctx.state.got.length, max: Math.max(total(ctx.state), 1), valueLabel: String(ctx.state.got.length), label: "Cards known", style: "circularCapacity" }),
    rectangular: ctx => { const c = current(ctx.state); return VStack({ align: "leading", spacing: 0, ...LEFT },
      Text(c ? lookOf(c.sub).name : "Study cards", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(c ? c.short : ctx.state.cards ? "All " + total(ctx.state) + " known" : "Loads when online", { font: 15, lineLimit: 2, ...LEFT })); },
    inline: ctx => Text(ctx.state.cards ? ctx.state.got.length + " of " + total(ctx.state) + " cards known" : "Study cards"),
  },
};
