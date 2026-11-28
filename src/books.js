const GUTENBERG = 'https://gutendex.com/books';
const ARCHIVE = 'https://archive.org';

const textUrl = formats =>
  Object.entries(formats).find(([type, url]) => type.startsWith('text/plain') && !url.endsWith('.zip'))?.[1];

const fromGutenberg = b => ({
  id: `gutenberg-${b.id}`,
  title: b.title,
  author: b.authors.map(a => a.name).join(', ') || 'Unknown',
  lang: b.languages[0] ?? 'en',
  url: textUrl(b.formats),
});

const getJson = async url => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
};

async function searchGutenberg(query, language) {
  const params = new URLSearchParams({ search: query });
  if (language === 'ar' || language === 'en') params.set('languages', language);
  const { results } = await getJson(`${GUTENBERG}?${params}`);
  return results.filter(b => textUrl(b.formats)).slice(0, 6).map(fromGutenberg);
}

async function searchArchive(query, language) {
  const lang = language === 'en' ? 'language:(eng OR English)' : 'language:(ara OR Arabic)';
  const q = `(${query}) AND ${lang} AND mediatype:texts AND NOT collection:inlibrary AND NOT collection:printdisabled`;
  const params = new URLSearchParams({ q, rows: '8', output: 'json', 'sort[]': 'downloads desc' });
  ['identifier', 'title', 'creator'].forEach(f => params.append('fl[]', f));
  const { response } = await getJson(`${ARCHIVE}/advancedsearch.php?${params}`);
  return response.docs.map(d => ({
    id: `archive-${d.identifier}`,
    title: Array.isArray(d.title) ? d.title[0] : d.title,
    author: (Array.isArray(d.creator) ? d.creator.join(', ') : d.creator) || 'Unknown',
    lang: language === 'en' ? 'en' : 'ar',
  }));
}

export async function searchBooks(query, language = 'any') {
  if (language === 'ar') return searchArchive(query, 'ar');
  if (language === 'en') return searchGutenberg(query, 'en');
  const [g, a] = await Promise.allSettled([searchGutenberg(query), searchArchive(query, 'ar')]);
  return [...(g.value ?? []), ...(a.value ?? [])];
}

export async function getBook(id) {
  if (id.startsWith('archive-')) {
    const identifier = id.slice(8);
    const meta = await getJson(`${ARCHIVE}/metadata/${encodeURIComponent(identifier)}`);
    const txt = meta.files?.find(f => f.name.endsWith('_djvu.txt')) ?? meta.files?.find(f => f.name.endsWith('.txt'));
    const lang = String(meta.metadata?.language ?? '').toLowerCase().startsWith('en') ? 'en' : 'ar';
    const title = [].concat(meta.metadata?.title ?? identifier)[0];
    const author = [].concat(meta.metadata?.creator ?? 'Unknown').join(', ');
    return { id, title, author, lang, url: txt && `${ARCHIVE}/download/${encodeURIComponent(identifier)}/${encodeURIComponent(txt.name)}` };
  }
  return fromGutenberg(await getJson(`${GUTENBERG}/${id.replace('gutenberg-', '')}`));
}

export async function downloadText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  return res.text();
}

export function toParagraphs(raw) {
  let text = raw.replace(/\r/g, '');
  const start = text.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG.*\n/i);
  if (start >= 0) text = text.slice(text.indexOf('\n', start) + 1);
  const end = text.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/i);
  if (end >= 0) text = text.slice(0, end);
  return text
    .split(/\n\s*\n/)
    .map(p => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}
