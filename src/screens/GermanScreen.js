import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import deck from '../german/deckA1';
import { blankProgress, buildQueue, grade, MASTERED, parseCards, shuffle, stats } from '../german/srs';
import { isArabicText } from '../i18n';
import { useLibrary } from '../store';
import { colors } from '../theme';

const KEY = 'german.v1';
const cards = parseCards(deck);
const byId = Object.fromEntries(cards.map(c => [c.id, c]));

const Lines = ({ text, first, rest, center }) =>
  text.split(' · ').map((part, i) => (
    <Text key={i} style={[i ? rest : first, isArabicText(part) && (center ? styles.rtlCenter : styles.rtl)]}>{part}</Text>
  ));

export default function GermanScreen() {
  const { t } = useLibrary();
  const [progress, setProgress] = useState(null);
  const [session, setSession] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(v => setProgress(v ? JSON.parse(v) : {}));
  }, []);

  const saveProgress = next => {
    setProgress(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next));
  };

  const start = () => {
    const { ids, graded } = buildQueue(cards, progress);
    if (!ids.length) return;
    setSession({ queue: ids, pos: 0, graded, tried: {}, firstRight: 0, picked: null, options: shuffle([byId[ids[0]].a, ...byId[ids[0]].w]) });
  };

  const pick = option => {
    if (session.picked) return;
    const id = session.queue[session.pos];
    const card = byId[id];
    const correct = option === card.a;
    const first = !session.tried[id];
    if (first) saveProgress({ ...progress, [id]: grade(progress[id] ?? blankProgress(), correct, session.graded) });
    setSession(s => ({
      ...s,
      picked: option,
      tried: { ...s.tried, [id]: true },
      firstRight: s.firstRight + (first && correct ? 1 : 0),
      queue: correct ? s.queue : [...s.queue, id],
    }));
  };

  const next = () => {
    const pos = session.pos + 1;
    if (pos >= session.queue.length) return setSession(s => ({ ...s, done: true }));
    const card = byId[session.queue[pos]];
    setSession(s => ({ ...s, pos, picked: null, options: shuffle([card.a, ...card.w]) }));
  };

  const info = useMemo(() => progress && stats(cards, progress), [progress]);
  const subjects = useMemo(() => {
    if (!progress) return [];
    const map = {};
    for (const c of cards) {
      map[c.subject] ??= { total: 0, mastered: 0 };
      map[c.subject].total++;
      if ((progress[c.id]?.box ?? 0) >= MASTERED) map[c.subject].mastered++;
    }
    return Object.entries(map);
  }, [progress]);

  if (!progress) return <View style={styles.screen} />;

  if (session?.done) {
    const unique = Object.keys(session.tried).length;
    return (
      <View style={[styles.screen, styles.center]}>
        <Ionicons name="trophy" size={56} color={colors.accent} />
        <Text style={styles.bigTitle}>{t('deDone')}</Text>
        <Text style={styles.sub}>{`${session.firstRight} / ${unique} ${t('deFirstTry')}`}</Text>
        <Pressable onPress={() => setSession(null)} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
          <Text style={styles.primaryText}>{t('deBack')}</Text>
        </Pressable>
      </View>
    );
  }

  if (session) {
    const card = byId[session.queue[session.pos]];
    const right = session.picked === card.a;
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.quiz}>
        <View style={styles.bar}><View style={[styles.fill, { width: `${(session.pos / session.queue.length) * 100}%` }]} /></View>
        <Text style={styles.subject}>{card.subject}</Text>
        <View style={styles.question}>
          <Lines text={card.q} first={styles.qMain} rest={styles.qSub} center />
        </View>
        {session.options.map(option => {
          const isAnswer = option === card.a;
          const state = session.picked && (isAnswer ? styles.good : option === session.picked ? styles.bad : styles.dim);
          return (
            <Pressable key={option} onPress={() => pick(option)} style={({ pressed }) => [styles.option, state, pressed && !session.picked && styles.pressed]}>
              <Lines text={option} first={styles.optMain} rest={styles.optSub} />
            </Pressable>
          );
        })}
        {session.picked && (
          <View style={[styles.panel, right ? styles.panelGood : styles.panelBad]}>
            <Text style={[styles.verdict, { color: right ? colors.good : colors.danger }]}>{right ? t('deRight') : t('deWrong')}</Text>
            {card.name.split(' — ').map((part, i) => (
              <Text key={i} style={[i ? styles.nameSub : styles.nameMain, isArabicText(part) && styles.rtl]}>{part}</Text>
            ))}
            {card.note.map((line, i) => (
              <Text key={i} style={[styles.note, isArabicText(line) && styles.rtl]}>{line}</Text>
            ))}
            <Pressable onPress={next} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
              <Text style={styles.primaryText}>{t('deNext')}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.home}>
      <Text style={styles.bigTitle}>Deutsch A1</Text>
      <Text style={styles.sub}>{t('deIntro')}</Text>
      <View style={styles.tiles}>
        {[['deNew', info.fresh], ['deDue', info.due], ['deMastered', info.mastered]].map(([key, n]) => (
          <View key={key} style={styles.tile}>
            <Text style={styles.tileNum}>{n}</Text>
            <Text style={styles.tileLabel}>{t(key)}</Text>
          </View>
        ))}
      </View>
      <Pressable onPress={start} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
        <Text style={styles.primaryText}>{info.due || info.fresh ? t('deStart') : t('dePractice')}</Text>
      </Pressable>
      {subjects.map(([name, s]) => (
        <View key={name} style={styles.subjectRow}>
          <Text style={styles.subjectName}>{name}</Text>
          <Text style={styles.subjectCount}>{`${s.mastered}/${s.total}`}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  home: { padding: 20, gap: 14 },
  quiz: { padding: 20, gap: 12, paddingBottom: 40 },
  bigTitle: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  sub: { color: colors.sub, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: colors.card, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  tileNum: { color: colors.accent, fontSize: 26, fontWeight: '800' },
  tileLabel: { color: colors.sub, fontSize: 12, marginTop: 2, textAlign: 'center' },
  primary: { backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 15, alignItems: 'center', alignSelf: 'stretch', marginTop: 6 },
  primaryText: { color: colors.bg, fontSize: 17, fontWeight: '800' },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
  subjectRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.card, borderRadius: 12, padding: 14 },
  subjectName: { color: colors.text, fontSize: 15, flex: 1 },
  subjectCount: { color: colors.sub, fontSize: 15, fontWeight: '700' },
  bar: { height: 5, backgroundColor: colors.line, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 5, backgroundColor: colors.accent },
  subject: { color: colors.sub, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  question: { backgroundColor: colors.card, borderRadius: 18, padding: 22, gap: 6, alignItems: 'center', marginBottom: 6 },
  qMain: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  qSub: { color: colors.sub, fontSize: 16, textAlign: 'center' },
  option: { backgroundColor: colors.card, borderRadius: 14, padding: 16, borderWidth: 2, borderColor: colors.line, gap: 4 },
  optMain: { color: colors.text, fontSize: 18, fontWeight: '700' },
  optSub: { color: colors.sub, fontSize: 16 },
  good: { borderColor: colors.good },
  bad: { borderColor: colors.danger },
  dim: { opacity: 0.45 },
  panel: { borderRadius: 16, padding: 16, gap: 6, borderWidth: 1, marginTop: 6 },
  panelGood: { backgroundColor: '#17261c', borderColor: colors.good },
  panelBad: { backgroundColor: '#2a1718', borderColor: colors.danger },
  verdict: { fontSize: 15, fontWeight: '800' },
  nameMain: { color: colors.text, fontSize: 20, fontWeight: '800' },
  nameSub: { color: colors.text, fontSize: 16 },
  note: { color: colors.sub, fontSize: 15, lineHeight: 22 },
  rtl: { textAlign: 'right', writingDirection: 'rtl', alignSelf: 'stretch' },
  rtlCenter: { writingDirection: 'rtl' },
});
