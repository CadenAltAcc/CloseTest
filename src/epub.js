import { strFromU8, unzipSync } from 'fflate';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = s =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
    e[0] === '#'
      ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : ENTITIES[e.toLowerCase()] ?? m,
  );

export const htmlToText = html =>
  decode(
    html
      .replace(/<head[\s\S]*?<\/head>|<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h[1-6]|li|blockquote|section|tr)>/gi, '\n\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\n /g, '\n');

const attr = (tag, name) => tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1];

const resolve = (base, href) => {
  const parts = (base + href).split('/');
  const out = [];
  for (const p of parts) {
    if (p === '..') out.pop();
    else if (p !== '.') out.push(p);
  }
  return out.join('/');
};

export function readEpub(bytes) {
  const files = unzipSync(bytes);
  const read = path => files[path] && strFromU8(files[path]);
  const container = read('META-INF/container.xml');
  const opfPath = container && attr(container.match(/<rootfile\b[^>]*>/i)?.[0] ?? '', 'full-path');
  const opf = opfPath && read(opfPath);
  if (!opf) throw new Error('This EPUB file looks broken');
  if (files['META-INF/encryption.xml'] && /EncryptedData/i.test(read('META-INF/encryption.xml'))) {
    throw new Error('This EPUB is locked (DRM) and cannot be opened');
  }
  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  const manifest = {};
  for (const [tag] of opf.matchAll(/<item\b[^>]*>/gi)) manifest[attr(tag, 'id')] = attr(tag, 'href');
  const spine = [...opf.matchAll(/<itemref\b[^>]*>/gi)].map(([tag]) => attr(tag, 'idref'));
  const text = spine
    .map(id => manifest[id] && read(resolve(base, decodeURIComponent(manifest[id]))))
    .filter(Boolean)
    .map(htmlToText)
    .join('\n\n');
  const title = decode(opf.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i)?.[1] ?? '').trim();
  const author = decode(opf.match(/<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/i)?.[1] ?? '').trim();
  return { title, author, text };
}
