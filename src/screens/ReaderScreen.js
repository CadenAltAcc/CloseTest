import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { pdfFile, useLibrary } from '../store';
import { PdfPagesView } from '../../modules/pdf-ocr';
import { colors } from '../theme';

export default function ReaderScreen({ route, navigation }) {
  const { id } = route.params;
  const { books, readParagraphs, updateBook, settings, setSettings, t } = useLibrary();
  const book = books.find(b => b.id === id);
  const [paragraphs, setParagraphs] = useState(null);
  const [toast, setToast] = useState(false);
  const [pageTarget, setPageTarget] = useState(book?.savePage ?? book?.page ?? 0);
  const [pageShown, setPageShown] = useState(pageTarget);
  const list = useRef(null);
  const current = useRef(book?.savePoint ?? book?.position ?? 0);
  const currentPage = useRef(pageTarget);
  const rtl = book?.lang === 'ar';
  const fontSize = settings.fontSize;
  const pagesMode = !!(book?.pdf && book.view === 'pages' && PdfPagesView);

  const savePosition = () => updateBook(id, { position: current.current, page: currentPage.current, lastReadAt: Date.now() });

  const jumpTo = index => {
    if (index > 0) list.current?.scrollToIndex({ index, animated: false });
  };

  const showToast = () => {
    setToast(true);
    setTimeout(() => setToast(false), 1400);
  };

  const setSavePoint = () => {
    if (pagesMode) updateBook(id, { savePage: currentPage.current, page: currentPage.current, lastReadAt: Date.now() });
    else updateBook(id, { savePoint: current.current, position: current.current, lastReadAt: Date.now() });
    showToast();
  };

  const goToSave = () => (pagesMode ? setPageTarget(book.savePage) : jumpTo(book.savePoint));
  const hasSave = pagesMode ? book?.savePage != null : book?.savePoint != null;

  useEffect(() => {
    readParagraphs(id).then(setParagraphs);
    updateBook(id, { lastReadAt: Date.now() });
    const sub = AppState.addEventListener('change', s => s !== 'active' && savePosition());
    return () => {
      sub.remove();
      savePosition();
    };
  }, [id]);

  useEffect(() => {
    if (paragraphs && !pagesMode) setTimeout(() => jumpTo(current.current), 50);
  }, [paragraphs, pagesMode]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: book?.title ?? '',
      headerRight: () => (
        <View style={styles.actions}>
          {book?.pdf && PdfPagesView && (
            <Pressable hitSlop={8} onPress={() => updateBook(id, { view: pagesMode ? 'text' : 'pages' })}>
              <Ionicons name={pagesMode ? 'reader-outline' : 'document-outline'} size={22} color={colors.ink} />
            </Pressable>
          )}
          {!pagesMode && (
            <>
              <Pressable hitSlop={8} onPress={() => setSettings({ fontSize: Math.max(14, fontSize - 2) })}>
                <Text style={styles.fontBtn}>A-</Text>
              </Pressable>
              <Pressable hitSlop={8} onPress={() => setSettings({ fontSize: Math.min(32, fontSize + 2) })}>
                <Text style={styles.fontBtn}>A+</Text>
              </Pressable>
            </>
          )}
          {hasSave && (
            <Pressable hitSlop={8} onPress={goToSave} accessibilityLabel={t('goToSave')}>
              <Ionicons name="arrow-undo-outline" size={23} color={colors.ink} />
            </Pressable>
          )}
          <Pressable hitSlop={8} onPress={setSavePoint} accessibilityLabel={t('savePoint')}>
            <Ionicons name="bookmark" size={23} color={colors.accent} />
          </Pressable>
        </View>
      ),
    });
  });

  const onViewable = useRef(({ viewableItems }) => {
    if (viewableItems.length) current.current = viewableItems[0].index;
  }).current;

  if (!book) return null;

  if (pagesMode) {
    return (
      <View style={styles.screen}>
        <PdfPagesView
          style={styles.fill}
          uri={pdfFile(id).uri}
          page={pageTarget}
          onPageChange={({ nativeEvent }) => {
            currentPage.current = nativeEvent.page;
            setPageShown(nativeEvent.page);
          }}
        />
        <View style={styles.pageTag}>
          <Text style={styles.pageTagText}>
            {`${pageShown + 1} / ${book.pages ?? '?'}${book.savePage === pageShown ? '  🔖' : ''}`}
          </Text>
        </View>
        {toast && <View style={styles.toast}><Text style={styles.toastText}>{t('saved')}</Text></View>}
      </View>
    );
  }

  if (!paragraphs) return <View style={styles.loading}><ActivityIndicator color={colors.ink} /></View>;

  return (
    <View style={styles.screen}>
      <FlatList
        ref={list}
        data={paragraphs}
        keyExtractor={(_, i) => String(i)}
        initialNumToRender={20}
        windowSize={11}
        viewabilityConfig={{ itemVisiblePercentThreshold: 10 }}
        onViewableItemsChanged={onViewable}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          list.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
          setTimeout(() => list.current?.scrollToIndex({ index, animated: false }), 120);
        }}
        contentContainerStyle={styles.page}
        renderItem={({ item, index }) => (
          <View>
            {index === book.savePoint && <View style={styles.marker}><Ionicons name="bookmark" size={14} color={colors.accent} /><View style={styles.markerLine} /></View>}
            <Text style={[styles.para, { fontSize, lineHeight: fontSize * 1.6 }, rtl && styles.rtl]}>{item}</Text>
          </View>
        )}
      />
      {toast && <View style={styles.toast}><Text style={styles.toastText}>{t('saved')}</Text></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  loading: { flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  page: { paddingHorizontal: 22, paddingVertical: 18 },
  para: { color: colors.ink, marginBottom: 14 },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 8 },
  fontBtn: { fontSize: 16, fontWeight: '700', color: colors.ink },
  marker: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  markerLine: { flex: 1, height: 1, backgroundColor: colors.accent },
  pageTag: { position: 'absolute', bottom: 24, alignSelf: 'center', backgroundColor: 'rgba(42,37,32,0.75)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14 },
  pageTagText: { color: colors.paper, fontWeight: '600', fontSize: 13 },
  toast: { position: 'absolute', bottom: 70, alignSelf: 'center', backgroundColor: colors.ink, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20 },
  toastText: { color: colors.paper, fontWeight: '600' },
});
