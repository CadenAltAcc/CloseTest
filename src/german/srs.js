export const INTERVALS = [1, 1, 3, 7, 14, 30, 60];
export const MASTERED = 4;

const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

export function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const hash = text => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

const recentMiss = (a, b) => (b.lastWrong || '').localeCompare(a.lastWrong || '');
const weakest = (a, b) => a.box - b.box || b.wrong - a.wrong || recentMiss(a, b);

export const blankProgress = () => ({ box: 0, due: null, seen: 0, right: 0, wrong: 0, lastWrong: null });

export function parseCards(text, subject = '') {
  const cards = [];
  let cur = null;

  const flush = () => {
    if (!cur) return;
    const q = cur.q.join('\n').trim();
    if (q && cur.a.length === 1 && cur.w.length === 2) {
      cards.push({ id: hash(`${cur.subject}|${q}`), subject: cur.subject, q, a: cur.a[0], w: cur.w, name: cur.name, note: cur.note });
    }
    cur = null;
  };

  String(text).split(/\r?\n/).forEach(raw => {
    const line = raw.trim();
    if (!line) return flush();
    if (line.startsWith('#')) {
      flush();
      subject = line.slice(1).trim();
      return;
    }
    const mark = line[0];
    if (cur && '+*->='.includes(mark)) {
      const value = line.slice(1).trim();
      if (mark === '=') cur.name = value;
      else if (mark === '>') cur.note.push(value);
      else (mark === '-' ? cur.w : cur.a).push(value);
      return;
    }
    if (cur && (cur.a.length || cur.w.length)) flush();
    if (!cur) cur = { subject, q: [], a: [], w: [], name: '', note: [] };
    cur.q.push(line);
  });
  flush();
  return cards;
}

export function buildQueue(cards, progress, { sessionSize = 15, newPerSession = 8 } = {}, today = dayKey()) {
  const withP = cards.map(c => ({ ...c, ...(progress[c.id] ?? blankProgress()) }));
  const due = withP
    .filter(c => c.seen && c.due <= today)
    .sort((a, b) => recentMiss(a, b) || a.due.localeCompare(b.due));
  const pick = due.slice(0, sessionSize);
  const room = Math.min(newPerSession, sessionSize - pick.length);
  if (room > 0) pick.push(...withP.filter(c => !c.seen).slice(0, room));
  if (pick.length) return { ids: shuffle(pick.map(c => c.id)), graded: true };
  const extra = withP.filter(c => c.seen).sort(weakest).slice(0, Math.min(5, sessionSize));
  return { ids: shuffle(extra.map(c => c.id)), graded: false };
}

export function grade(p, correct, graded, today = dayKey()) {
  const card = { ...p, seen: p.seen + 1 };
  if (correct) {
    card.right++;
    if (!graded) return card;
    card.box = Math.min(card.box + 1, INTERVALS.length - 1);
    card.due = addDays(today, INTERVALS[card.box]);
    return card;
  }
  card.wrong++;
  card.box = 0;
  card.lastWrong = today;
  card.due = addDays(today, INTERVALS[0]);
  return card;
}

export function stats(cards, progress, today = dayKey()) {
  let due = 0, fresh = 0, mastered = 0;
  for (const c of cards) {
    const p = progress[c.id];
    if (!p?.seen) fresh++;
    else {
      if (p.due <= today) due++;
      if (p.box >= MASTERED) mastered++;
    }
  }
  return { due, fresh, mastered, total: cards.length };
}
