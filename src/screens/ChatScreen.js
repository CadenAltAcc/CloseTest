import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useHeaderHeight } from '@react-navigation/elements';
import { useLibrary } from '../store';
import { askAgent } from '../agent';
import { isArabicText } from '../i18n';
import { colors } from '../theme';

export default function ChatScreen() {
  const library = useLibrary();
  const { settings, t } = library;
  const [messages, setMessages] = useState([]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef(null);
  const headerHeight = useHeaderHeight();

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setMessages(m => [...m, { from: 'me', text }]);
    const apiKey = settings.geminiKey || process.env.EXPO_PUBLIC_GEMINI_KEY;
    const step = s => setMessages(m => [...m, { from: 'step', text: s }]);
    if (!apiKey) {
      setMessages(m => [...m, { from: 'agent', text: t('noKey') }]);
      return;
    }
    setBusy(true);
    try {
      const { contents, reply } = await askAgent([...history, { role: 'user', parts: [{ text }] }], apiKey, library, step);
      setHistory(contents.slice(-30));
      setMessages(m => [...m, { from: 'agent', text: reply || '...' }]);
    } catch (e) {
      setMessages(m => [...m, { from: 'agent', text: `⚠️ ${e.message}`, error: true }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={headerHeight}>
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.list}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={<Text style={styles.hint}>{t('chatHint')}</Text>}
        ListFooterComponent={busy ? <Text style={styles.busy}>{t('thinking')}</Text> : null}
        renderItem={({ item }) => {
          const ar = isArabicText(item.text);
          if (item.from === 'step') return <Text style={[styles.step, ar && styles.rtl]}>{item.text}</Text>;
          return (
            <View style={[styles.bubble, item.from === 'me' ? styles.me : styles.agent]}>
              <Text style={[styles.text, item.from === 'me' && styles.meText, item.error && styles.error, ar && styles.rtl]}>{item.text}</Text>
            </View>
          );
        }}
      />
      <View style={styles.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder={t('typeHere')}
          placeholderTextColor={colors.sub}
          style={[styles.input, isArabicText(input) && styles.rtl]}
          multiline
        />
        <Pressable onPress={send} disabled={busy} style={({ pressed }) => [styles.send, (pressed || busy) && styles.pressed]}>
          <Ionicons name="arrow-up" size={22} color={colors.bg} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  list: { padding: 16, gap: 10 },
  hint: { color: colors.sub, textAlign: 'center', marginBottom: 10, lineHeight: 20 },
  busy: { color: colors.sub, marginTop: 6, fontStyle: 'italic' },
  step: { color: colors.sub, fontSize: 13, paddingHorizontal: 6 },
  bubble: { maxWidth: '85%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  me: { alignSelf: 'flex-end', backgroundColor: colors.accent },
  agent: { alignSelf: 'flex-start', backgroundColor: colors.card },
  text: { color: colors.text, fontSize: 16, lineHeight: 22 },
  meText: { color: colors.bg },
  error: { color: colors.danger },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: colors.line },
  input: { flex: 1, maxHeight: 120, backgroundColor: colors.card, color: colors.text, borderRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, fontSize: 16 },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6, transform: [{ scale: 0.94 }] },
});
