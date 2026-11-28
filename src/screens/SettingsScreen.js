import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLibrary } from '../store';
import { colors } from '../theme';

const Choice = ({ label, active, onPress }) => (
  <Pressable onPress={onPress} style={[styles.choice, active && styles.choiceOn]}>
    <Text style={[styles.choiceText, active && styles.choiceTextOn]}>{label}</Text>
  </Pressable>
);

export default function SettingsScreen() {
  const { settings, setSettings, t, rtl } = useLibrary();
  const align = rtl && styles.rtl;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={[styles.label, align]}>{t('language')}</Text>
      <View style={[styles.row, rtl && styles.rowRtl]}>
        <Choice label="English" active={settings.lang === 'en'} onPress={() => setSettings({ lang: 'en' })} />
        <Choice label="العربية" active={settings.lang === 'ar'} onPress={() => setSettings({ lang: 'ar' })} />
      </View>

      <Text style={[styles.label, align]}>{t('fontSize')}</Text>
      <View style={[styles.row, rtl && styles.rowRtl]}>
        {[16, 19, 22, 26].map(size => (
          <Choice key={size} label={`${size}`} active={settings.fontSize === size} onPress={() => setSettings({ fontSize: size })} />
        ))}
      </View>

      <Text style={[styles.label, align]}>{t('geminiKey')}</Text>
      <TextInput
        value={settings.geminiKey}
        onChangeText={geminiKey => setSettings({ geminiKey: geminiKey.trim() })}
        placeholder="AIza..."
        placeholderTextColor={colors.sub}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />
      <Pressable onPress={() => Linking.openURL('https://aistudio.google.com/apikey')}>
        <Text style={[styles.link, align]}>{t('geminiHelp')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 10 },
  label: { color: colors.sub, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', marginTop: 16 },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  rowRtl: { flexDirection: 'row-reverse' },
  choice: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.card },
  choiceOn: { backgroundColor: colors.accent },
  choiceText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  choiceTextOn: { color: colors.bg },
  input: { backgroundColor: colors.card, color: colors.text, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  link: { color: colors.accent, fontSize: 14 },
  rtl: { textAlign: 'right' },
});
