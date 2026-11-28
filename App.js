import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

export default function App() {
  const [closed, setClosed] = useState(false);

  const close = () => {
    if (Platform.OS === 'android') return BackHandler.exitApp();
    setClosed(true);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      {closed ? (
        <Pressable onPress={() => setClosed(false)}>
          <Text style={styles.closedText}>Closed. Tap to open again</Text>
        </Pressable>
      ) : (
        <Pressable onPress={close} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <Text style={styles.buttonText}>Close</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  button: { backgroundColor: '#e5484d', paddingVertical: 18, paddingHorizontal: 56, borderRadius: 16 },
  pressed: { transform: [{ scale: 0.94 }], opacity: 0.85 },
  buttonText: { color: '#fff', fontSize: 24, fontWeight: '700' },
  closedText: { color: '#888', fontSize: 18 },
});
