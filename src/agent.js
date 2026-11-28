import { downloadText, getBook, searchBooks } from './books';

const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const endpoint = model => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

async function generate(body, apiKey) {
  let last;
  for (const model of MODELS) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    let res;
    try {
      res = await fetch(endpoint(model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body,
        signal: ctrl.signal,
      });
    } catch (e) {
      last = e.name === 'AbortError' ? 'The AI took too long to answer' : e.message;
      continue;
    } finally {
      clearTimeout(timer);
    }
    const data = await res.json();
    if (res.ok) return data;
    last = data.error?.message ?? `Gemini error ${res.status}`;
    if (![404, 429, 500, 503].includes(res.status)) break;
  }
  throw new Error(last);
}

const SYSTEM = `You are the book agent inside the user's personal reading app.
Reply in the language the user writes in (Arabic or English), short and friendly.
To add a book: call search_books (use language "ar" for Arabic books, "en" for English), pick the best match, then call add_book with its id.
If several results fit and the choice is unclear, list them briefly and ask which one.
All books come from the Internet Archive: English ones from its Project Gutenberg collection, Arabic ones from its Arabic texts (search with Arabic words for Arabic books). Search with short keywords (title words or author surname). You can only add free public books: classics and old works whose authors died long ago (for example Ibn al-Muqaffa, al-Jahiz, Taha Hussein's era and older). Never add modern novels or recent books, even if they appear in results, because those uploads are not legal copies; tell the user to buy those or import their own file. If a book is not there, say so and suggest the user import their own .txt file.
Use list_library to see what the user already has.`;

const TOOLS = [{
  functionDeclarations: [
    {
      name: 'search_books',
      description: 'Search free public-domain books by title or author.',
      parameters: {
        type: 'OBJECT',
        properties: {
          query: { type: 'STRING', description: 'Title and/or author words' },
          language: { type: 'STRING', description: '"en", "ar" or "any"' },
        },
        required: ['query'],
      },
    },
    {
      name: 'add_book',
      description: 'Download a book from search results and add it to the library.',
      parameters: {
        type: 'OBJECT',
        properties: { id: { type: 'STRING', description: 'The id from search_books, like gutenberg-1342' } },
        required: ['id'],
      },
    },
    {
      name: 'list_library',
      description: 'List the books already in the library, most recently read first.',
      parameters: { type: 'OBJECT', properties: {} },
    },
  ],
}];

async function runTool(name, args, library, step) {
  if (name === 'search_books') {
    step(`🔎 Searching "${args.query}"${args.language === 'ar' ? ' (Arabic)' : args.language === 'en' ? ' (English)' : ''}`);
    const results = await searchBooks(args.query, args.language);
    step(results.length ? `📚 Found ${results.length}: ${results.slice(0, 3).map(r => r.title).join(' · ')}` : '📭 Found nothing');
    return { results };
  }
  if (name === 'add_book') {
    step('📄 Getting book info');
    const meta = await getBook(args.id);
    if (!meta.url) {
      step('⚠️ This book has no text file');
      return { error: 'No plain text version of this book' };
    }
    step(`⬇️ Downloading "${meta.title}"`);
    const text = await downloadText(meta.url);
    step(`📖 Downloaded ${Math.round(text.length / 1000)}k characters, saving`);
    const book = library.addBook({ id: meta.id, title: meta.title, author: meta.author, lang: meta.lang, source: 'archive' }, text);
    step(`✅ Added "${book.title}" (${book.length} paragraphs)`);
    return { added: { title: book.title, author: book.author } };
  }
  if (name === 'list_library') {
    step('🗂️ Checking your library');
    return { books: library.books.map(b => ({ title: b.title, author: b.author, lang: b.lang })) };
  }
  return { error: `Unknown tool ${name}` };
}

export async function askAgent(history, apiKey, library, step = () => {}) {
  const contents = [...history];
  for (let round = 0; round < 6; round++) {
    step(round ? '🤔 Deciding next step' : '🤔 Thinking');
    const data = await generate(JSON.stringify({ contents, tools: TOOLS, systemInstruction: { parts: [{ text: SYSTEM }] } }), apiKey);
    const content = data.candidates?.[0]?.content;
    if (!content?.parts?.length) throw new Error('Empty reply');
    contents.push(content);
    const calls = content.parts.filter(p => p.functionCall);
    if (!calls.length) return { contents, reply: content.parts.map(p => p.text ?? '').join('').trim() };
    const responses = [];
    for (const { functionCall } of calls) {
      let response;
      try {
        response = await runTool(functionCall.name, functionCall.args ?? {}, library, step);
      } catch (e) {
        step(`❌ ${e.message}`);
        response = { error: e.message };
      }
      responses.push({ functionResponse: { name: functionCall.name, response } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  throw new Error('The agent took too many steps');
}
