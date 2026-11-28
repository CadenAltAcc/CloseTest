import { useLayoutEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useLibrary } from '../store';
import { isArabicText } from '../i18n';
import { colors } from '../theme';

const ago = (ms, rtl) => {
  const mins = Math.round((Date.now() - ms) / 60000);
  if (mins < 60) return rtl ? `منذ ${mins} د` : `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return rtl ? `منذ ${hours} س` : `${hours}h ago`;
  return new Date(ms).toLocaleDateString(rtl ? 'ar' : 'en');
};

export default function LibraryScreen({ navigation }) {
  const { books, filter, t, rtl, addBook, removeBook } = useLibrary();
  const [query, setQuery] = useState('');

  const importTxt = async () => {
    const pick = await DocumentPicker.getDocumentAsync({ type: 'text/plain', copyToCacheDirectory: true });
    if (pick.canceled) return;
    const asset = pick.assets[0];
    try {
      const text = await new File(asset.uri).text();
      addBook({ id: `file-${Date.now()}`, title: asset.name.replace(/\.txt$/i, ''), author: '', lang: isArabicText(text.slice(0, 2000)) ? 'ar' : 'en', source: 'file' }, text);
    } catch (e) {
      Alert.alert(e.message);
    }
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={importTxt} hitSlop={10} style={styles.headerBtn}>
          <Ionicons name="add-circle-outline" size={26} color={colors.accent} />
        </Pressable>
      ),
    });
  });

  const shown = books.filter(b =>
    (filter === 'all' || b.lang === filter) &&
    (!query || `${b.title} ${b.author}`.toLowerCase().includes(query.toLowerCase())),
  );

  const confirmDelete = book =>
    Alert.alert(t('deleteBook'), book.title, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => removeBook(book.id) },
    ]);

  return (
    <View style={styles.screen}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('search')}
        placeholderTextColor={colors.sub}
        style={[styles.search, rtl && styles.rtl]}
      />
      <FlatList
        data={shown}
        keyExtractor={b => b.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>{t('empty')}</Text>}
        renderItem={({ item }) => {
          const progress = item.length ? Math.round(((item.savePoint ?? item.position) / item.length) * 100) : 0;
          const ar = item.lang === 'ar';
          return (
            <Pressable
              onPress={() => navigation.navigate('Reader', { id: item.id })}
              onLongPress={() => confirmDelete(item)}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={[styles.row, ar && styles.rowRtl]}>
                <View style={styles.cover}>
                  <Text style={styles.coverText}>{item.title.trim()[0]}</Text>
                </View>
                <View style={styles.info}>
                  <Text style={[styles.title, ar && styles.rtl]} numberOfLines={2}>{item.title}</Text>
                  {!!item.author && <Text style={[styles.author, ar && styles.rtl]} numberOfLines={1}>{item.author}</Text>}
                  <View style={styles.bar}><View style={[styles.fill, { width: `${progress}%` }]} /></View>
                  <Text style={[styles.meta, ar && styles.rtl]}>
                    {item.lastReadAt ? `${progress}% · ${ago(item.lastReadAt, rtl)}` : t('neverRead')}
                    {item.savePoint != null ? '  🔖' : ''}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerBtn: { paddingHorizontal: 14 },
  search: { margin: 16, marginBottom: 4, backgroundColor: colors.card, color: colors.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 },
  list: { padding: 16, gap: 12 },
  empty: { color: colors.sub, textAlign: 'center', marginTop: 60, fontSize: 16, lineHeight: 24, paddingHorizontal: 24 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 14 },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  row: { flexDirection: 'row', gap: 14 },
  rowRtl: { flexDirection: 'row-reverse' },
  cover: { width: 56, height: 78, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  coverText: { fontSize: 28, fontWeight: '800', color: colors.bg },
  info: { flex: 1, gap: 4 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
  author: { color: colors.sub, fontSize: 14 },
  bar: { height: 4, backgroundColor: colors.line, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: colors.accent },
  meta: { color: colors.sub, fontSize: 12, marginTop: 2 },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
