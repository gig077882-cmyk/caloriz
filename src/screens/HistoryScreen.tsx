// Экран «История»: список дней с суммой калорий и БЖУ.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { colors, spacing, font, cardShadow } from '../theme';
import { DaySummary, UserProfile, getDaySummaries, getUser } from '../db/database';
import { historyLabel } from '../utils/date';

interface Props {
  refreshKey?: number;
}

export default function HistoryScreen({ refreshKey }: Props) {
  const [days, setDays] = useState<DaySummary[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    (async () => {
      const [summaries, u] = await Promise.all([getDaySummaries(60), getUser()]);
      setDays(summaries);
      setUser(u);
    })();
  }, [refreshKey]);

  const goal = user?.goal_calories ?? 2000;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>История</Text>
      <Text style={styles.sub}>Все дни с записями</Text>

      {days.length === 0 ? (
        <Text style={styles.empty}>Пока пусто. Заполняй дневник — здесь появится история 📅</Text>
      ) : (
        days.map((d) => {
          const over = d.calories > goal;
          return (
            <View key={d.date} style={[styles.row, cardShadow]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.day}>{historyLabel(d.date)}</Text>
                <Text style={styles.macros}>
                  Б {Math.round(d.protein)} · Ж {Math.round(d.fat)} · У {Math.round(d.carbs)}
                </Text>
              </View>
              <View style={styles.kcalWrap}>
                <Text style={[styles.kcal, { color: over ? colors.fat : colors.ink }]}>
                  {d.calories.toLocaleString('ru-RU')}
                </Text>
                <Text style={styles.kcalUnit}>ккал</Text>
              </View>
            </View>
          );
        })
      )}

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.screenH, paddingTop: 40 },
  h1: { fontSize: 30, fontFamily: font.extrabold, color: colors.ink, letterSpacing: -0.5, lineHeight: 34 },
  sub: { color: colors.muted, fontSize: 14, marginTop: 4, fontFamily: font.medium },
  empty: {
    color: colors.muted,
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 40,
    fontFamily: font.regular,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 24,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  day: { fontSize: 14, fontFamily: font.bold, color: colors.ink },
  macros: { fontSize: 11, color: colors.muted, marginTop: 2, fontFamily: font.medium },
  kcalWrap: { alignItems: 'flex-end' },
  kcal: { fontSize: 20, fontFamily: font.extrabold, letterSpacing: -0.5 },
  kcalUnit: { fontSize: 10, color: colors.muted, fontFamily: font.semibold, marginTop: 1 },
});
