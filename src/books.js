const API = 'https://gutendex.com/books';

const textUrl = formats =>
  Object.entries(formats).find(([type, url]) => type.startsWith('text/plain') && !url.endsWith('.zip'))?.[1];

export async function searchBooks(query, language) {
  const params = new URLSearchParams({ search: query });
  if (language === 'ar' || language === 'en') params.set('languages', language);
  const res = await fetch(`${API}?${params}`);
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const { results } = await res.json();
  return results
    .filter(b => textUrl(b.formats))
    .slice(0, 8)
    .map(b => ({
      id: `gutenberg-${b.id}`,
      title: b.title,
      author: b.authors.map(a => a.name).join(', ') || 'Unknown',
      lang: b.languages[0] ?? 'en',
      url: textUrl(b.formats),
    }));
}

export async function getBook(gutenbergId) {
  const res = await fetch(`${API}/${String(gutenbergId).replace('gutenberg-', '')}`);
  if (!res.ok) throw new Error(`Book not found (${res.status})`);
  const b = await res.json();
  return {
    id: `gutenberg-${b.id}`,
    title: b.title,
    author: b.authors.map(a => a.name).join(', ') || 'Unknown',
    lang: b.languages[0] ?? 'en',
    url: textUrl(b.formats),
  };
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
