// Корень приложения.
//   1) открываем базу и создаём/мигрируем таблицы (initDatabase)
//   2) если онбординг не пройден — показываем его
//   3) иначе — главный интерфейс: вкладки + ассистент (FAB встроен в TabBar)
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { colors, font } from './src/theme';

const TextAny = Text as unknown as { defaultProps?: { style?: unknown } };
TextAny.defaultProps = TextAny.defaultProps ?? {};
TextAny.defaultProps.style = [{ fontFamily: font.regular, color: colors.ink }];

import { initDatabase, isOnboarded, Meal } from './src/db/database';
import { attachCatalog } from './src/db/catalog';
import OnboardingScreen from './src/screens/OnboardingScreen';
import TodayScreen from './src/screens/TodayScreen';
import ProgressScreen from './src/screens/ProgressScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import AssistantScreen from './src/screens/AssistantScreen';
import AddFoodModal from './src/components/AddFoodModal';
import TabBar, { TabKey } from './src/components/TabBar';

function AppInner() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [onboarded, setOnboarded] = useState(false);

  const [tab, setTab] = useState<TabKey>('today');
  const [refreshKey, setRefreshKey] = useState(0);
  const [addMeal, setAddMeal] = useState<Meal | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await initDatabase();
        // Подключаем большой каталог, если он уже скачан. Сбой не критичен —
        // приложение работает на встроенном FOODS-фолбэке.
        await attachCatalog().catch(() => {});
        setOnboarded(await isOnboarded());
        setReady(true);
      } catch (e) {
        setError(String(e));
      }
    })();
  }, []);

  const bump = () => setRefreshKey((k) => k + 1);

  if (error) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.errTitle}>Ошибка запуска</Text>
        <Text style={styles.errText}>{error}</Text>
      </SafeAreaView>
    );
  }

  if (!ready || !fontsLoaded) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={styles.loading}>Загрузка…</Text>
      </SafeAreaView>
    );
  }

  if (!onboarded) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <OnboardingScreen
          onDone={() => {
            setOnboarded(true);
            setTab('today');
            bump();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <StatusBar style="dark" />

      <View style={styles.content}>
        {tab === 'today' && (
          <TodayScreen
            refreshKey={refreshKey}
            onAddMeal={(m) => setAddMeal(m)}
            onOpenProfile={() => setTab('profile')}
          />
        )}
        {tab === 'progress' && <ProgressScreen refreshKey={refreshKey} />}
        {tab === 'history' && <HistoryScreen refreshKey={refreshKey} />}
        {tab === 'profile' && (
          <ProfileScreen
            refreshKey={refreshKey}
            onReset={() => {
              setOnboarded(false);
              setTab('today');
              bump();
            }}
          />
        )}
      </View>

      {/* TabBar со встроенной FAB-кнопкой ассистента */}
      <TabBar active={tab} onChange={setTab} onAssistant={() => setChatOpen(true)} />

      {/* Модалка ручного добавления еды */}
      <AddFoodModal
        visible={addMeal !== null}
        meal={addMeal ?? 'breakfast'}
        onClose={() => setAddMeal(null)}
        onSaved={() => {
          setAddMeal(null);
          bump();
        }}
      />

      {/* Чат-ассистент */}
      <AssistantScreen
        visible={chatOpen}
        onClose={() => setChatOpen(false)}
        onSaved={() => {
          bump();
        }}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppInner />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loading: { color: colors.muted, fontSize: 14, fontFamily: font.medium },
  errTitle: { color: colors.accent, fontSize: 18, fontFamily: font.extrabold },
  errText: {
    color: colors.ink,
    fontSize: 13,
    paddingHorizontal: 30,
    textAlign: 'center',
    fontFamily: font.regular,
  },
});
