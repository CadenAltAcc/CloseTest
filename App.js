import 'react-native-gesture-handler';
import { useEffect } from 'react';
import * as Updates from 'expo-updates';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createDrawerNavigator, DrawerContentScrollView } from '@react-navigation/drawer';
import { Ionicons } from '@expo/vector-icons';
import { LibraryProvider, useLibrary } from './src/store';
import LibraryScreen from './src/screens/LibraryScreen';
import ReaderScreen from './src/screens/ReaderScreen';
import ChatScreen from './src/screens/ChatScreen';
import GermanScreen from './src/screens/GermanScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator();
const Drawer = createDrawerNavigator();
const Tabs = createBottomTabNavigator();

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, text: colors.text, border: colors.line, primary: colors.accent } };
const tabIcons = { Library: 'library', German: 'school', Chat: 'chatbubbles', Settings: 'settings' };
const tabTitles = { Library: 'library', German: 'german', Chat: 'chat', Settings: 'settings' };

function TabsScreen() {
  const { t } = useLibrary();
  return (
    <Tabs.Navigator
      screenOptions={({ route, navigation }) => ({
        title: t(tabTitles[route.name]),
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.sub,
        tabBarIcon: ({ color, size, focused }) => (
          <Ionicons name={focused ? tabIcons[route.name] : `${tabIcons[route.name]}-outline`} size={size} color={color} />
        ),
        headerLeft: () => (
          <Pressable onPress={() => navigation.getParent()?.openDrawer()} hitSlop={10} style={styles.menuBtn}>
            <Ionicons name="menu" size={26} color={colors.text} />
          </Pressable>
        ),
      })}
    >
      <Tabs.Screen name="Library" component={LibraryScreen} />
      <Tabs.Screen name="German" component={GermanScreen} />
      <Tabs.Screen name="Chat" component={ChatScreen} />
      <Tabs.Screen name="Settings" component={SettingsScreen} />
    </Tabs.Navigator>
  );
}

function Sidebar({ navigation }) {
  const { books, filter, setFilter, t, rtl } = useLibrary();
  const open = (screen, params) => {
    navigation.closeDrawer();
    navigation.navigate(screen, params);
  };
  const filters = [['all', 'allBooks', 'albums-outline'], ['en', 'english', 'language-outline'], ['ar', 'arabic', 'book-outline']];
  const align = rtl && styles.rtl;

  return (
    <DrawerContentScrollView style={styles.drawer}>
      <Text style={[styles.brand, align]}>{t('appName')}</Text>
      {filters.map(([key, label, icon]) => (
        <Pressable
          key={key}
          onPress={() => { setFilter(key); open('Tabs', { screen: 'Library' }); }}
          style={[styles.item, rtl && styles.itemRtl, filter === key && styles.itemOn]}
        >
          <Ionicons name={icon} size={20} color={filter === key ? colors.accent : colors.sub} />
          <Text style={[styles.itemText, filter === key && styles.itemTextOn]}>{t(label)}</Text>
        </Pressable>
      ))}
      <Text style={[styles.section, align]}>{t('recent')}</Text>
      {books.filter(b => b.lastReadAt).slice(0, 6).map(b => (
        <Pressable key={b.id} onPress={() => open('Reader', { id: b.id })} style={[styles.item, rtl && styles.itemRtl]}>
          <Ionicons name={b.savePoint != null ? 'bookmark' : 'book-outline'} size={18} color={colors.sub} />
          <Text style={[styles.recentText, b.lang === 'ar' && styles.rtl]} numberOfLines={1}>{b.title}</Text>
        </Pressable>
      ))}
    </DrawerContentScrollView>
  );
}

function DrawerScreen() {
  return (
    <Drawer.Navigator drawerContent={props => <Sidebar {...props} />} screenOptions={{ headerShown: false, drawerStyle: { backgroundColor: colors.bg } }}>
      <Drawer.Screen name="Tabs" component={TabsScreen} />
    </Drawer.Navigator>
  );
}

function Root() {
  const { ready } = useLibrary();
  useEffect(() => {
    if (__DEV__) return;
    Updates.checkForUpdateAsync()
      .then(r => r.isAvailable && Updates.fetchUpdateAsync().then(() => Updates.reloadAsync()))
      .catch(() => {});
  }, []);
  if (!ready) return <View style={styles.boot} />;
  return (
    <NavigationContainer theme={theme}>
      <StatusBar style="light" />
      <Stack.Navigator>
        <Stack.Screen name="Home" component={DrawerScreen} options={{ headerShown: false }} />
        <Stack.Screen
          name="Reader"
          component={ReaderScreen}
          options={{ headerStyle: { backgroundColor: colors.paper }, headerTintColor: colors.ink, headerBackButtonDisplayMode: 'minimal' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <LibraryProvider>
          <Root />
        </LibraryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  boot: { flex: 1, backgroundColor: colors.bg },
  menuBtn: { paddingHorizontal: 14 },
  drawer: { backgroundColor: colors.bg },
  brand: { color: colors.accent, fontSize: 26, fontWeight: '800', paddingHorizontal: 16, paddingVertical: 18 },
  section: { color: colors.sub, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', paddingHorizontal: 16, marginTop: 22, marginBottom: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, marginHorizontal: 8 },
  itemRtl: { flexDirection: 'row-reverse' },
  itemOn: { backgroundColor: colors.card },
  itemText: { color: colors.text, fontSize: 16 },
  itemTextOn: { color: colors.accent, fontWeight: '700' },
  recentText: { color: colors.text, fontSize: 15, flex: 1 },
  rtl: { textAlign: 'right' },
});
