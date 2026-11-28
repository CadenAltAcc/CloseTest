const ARCHIVE = 'https://archive.org';

async function request(url, { timeout = 20000, tries = 3 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (res.ok) return res;
      last = new Error(`Server error ${res.status}`);
      if (res.status < 500) break;
    } catch (e) {
      last = e.name === 'AbortError' ? new Error('The book server is too slow right now') : e;
    } finally {
      clearTimeout(timer);
    }
  }
  throw last;
}

const first = v => (Array.isArray(v) ? v[0] : v);
const list = v => (Array.isArray(v) ? v.join(', ') : v);

export async function searchBooks(query, language = 'any') {
  const scope = language === 'en'
    ? 'collection:gutenberg'
    : language === 'ar'
      ? 'language:(ara OR Arabic) AND mediatype:texts AND NOT collection:inlibrary AND NOT collection:printdisabled'
      : '(collection:gutenberg OR (language:(ara OR Arabic) AND mediatype:texts AND NOT collection:inlibrary AND NOT collection:printdisabled))';
  const params = new URLSearchParams({ q: `(${query}) AND ${scope}`, rows: '8', output: 'json', 'sort[]': 'downloads desc' });
  ['identifier', 'title', 'creator', 'language'].forEach(f => params.append('fl[]', f));
  const res = await request(`${ARCHIVE}/advancedsearch.php?${params}`);
  const { response } = await res.json();
  return response.docs.map(d => ({
    id: `archive-${d.identifier}`,
    title: first(d.title) ?? d.identifier,
    author: list(d.creator) || 'Unknown',
    lang: String(first(d.language) ?? '').toLowerCase().startsWith('ar') ? 'ar' : language === 'ar' ? 'ar' : 'en',
  }));
}

export async function getBook(id) {
  const identifier = id.replace(/^archive-/, '');
  const res = await request(`${ARCHIVE}/metadata/${encodeURIComponent(identifier)}`);
  const meta = await res.json();
  const texts = (meta.files ?? []).filter(f => f.name.endsWith('.txt'));
  const clean = texts.filter(f => !f.name.endsWith('_djvu.txt')).sort((a, b) => Number(b.size) - Number(a.size))[0];
  const file = clean ?? texts[0];
  const lang = String(first(meta.metadata?.language) ?? '').toLowerCase();
  return {
    id: `archive-${identifier}`,
    title: first(meta.metadata?.title) ?? identifier,
    author: list(meta.metadata?.creator) || 'Unknown',
    lang: lang.startsWith('ar') ? 'ar' : 'en',
    url: file && `${ARCHIVE}/download/${encodeURIComponent(identifier)}/${encodeURIComponent(file.name)}`,
  };
}

export async function downloadText(url) {
  const res = await request(url, { timeout: 60000, tries: 2 });
  return res.text();
}

export function toParagraphs(raw) {
  let text = raw.replace(/\r/g, '');
  const start = text.search(/\*\*\*\s*START OF (THE|THIS) PROJECT GUTENBERG.*\n/i);
  if (start >= 0) text = text.slice(text.indexOf('\n', start) + 1);
  const end = text.search(/\*\*\*\s*END OF (THE|THIS) PROJECT GUTENBERG/i);
  if (end >= 0) text = text.slice(0, end);
  return text
    .split(/\n\s*\n/)
    .map(p => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}
