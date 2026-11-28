import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { translate } from './i18n';
import { toParagraphs } from './books';

const BOOKS_KEY = 'books.v1';
const SETTINGS_KEY = 'settings.v1';
const Ctx = createContext(null);

const bookFile = id => new File(Paths.document, `${id.replace(/[^\w-]/g, '_')}.json`);
export const pdfFile = id => new File(Paths.document, `${id.replace(/[^\w-]/g, '_')}.pdf`);

export function LibraryProvider({ children }) {
  const [books, setBooks] = useState([]);
  const [settings, setSettings] = useState({ lang: 'en', geminiKey: '', fontSize: 19 });
  const [filter, setFilter] = useState('all');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(BOOKS_KEY), AsyncStorage.getItem(SETTINGS_KEY)]).then(([b, s]) => {
      if (b) setBooks(JSON.parse(b));
      if (s) setSettings(prev => ({ ...prev, ...JSON.parse(s) }));
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(BOOKS_KEY, JSON.stringify(books));
  }, [books, ready]);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings, ready]);

  const updateBook = useCallback((id, patch) => {
    setBooks(list => list.map(b => (b.id === id ? { ...b, ...patch } : b)));
  }, []);

  const addBook = useCallback((meta, rawText, pdf) => {
    const paragraphs = toParagraphs(rawText);
    if (!paragraphs.length) throw new Error('The book is empty');
    const file = bookFile(meta.id);
    if (!file.exists) file.create();
    file.write(JSON.stringify(paragraphs));
    if (pdf) new File(pdf.uri).copy(pdfFile(meta.id));
    const book = {
      ...meta,
      length: paragraphs.length,
      position: 0,
      savePoint: null,
      addedAt: Date.now(),
      lastReadAt: null,
      ...(pdf && { pdf: true, pages: pdf.pages, page: 0, savePage: null, view: 'pages' }),
    };
    setBooks(list => [book, ...list.filter(b => b.id !== meta.id)]);
    return book;
  }, []);

  const removeBook = useCallback(id => {
    [bookFile(id), pdfFile(id)].forEach(f => f.exists && f.delete());
    setBooks(list => list.filter(b => b.id !== id));
  }, []);

  const readParagraphs = useCallback(async id => JSON.parse(await bookFile(id).text()), []);

  const sorted = useMemo(
    () => [...books].sort((a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt)),
    [books],
  );

  const value = {
    ready,
    books: sorted,
    filter,
    setFilter,
    settings,
    setSettings: patch => setSettings(s => ({ ...s, ...patch })),
    t: translate(settings.lang),
    rtl: settings.lang === 'ar',
    addBook,
    updateBook,
    removeBook,
    readParagraphs,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useLibrary = () => useContext(Ctx);
