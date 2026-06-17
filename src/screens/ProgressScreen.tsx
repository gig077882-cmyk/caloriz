// Экран «Прогресс»: 7-дневная статистика и столбчатый график по дням недели.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { colors, spacing, font, cardShadow } from '../theme';
import { DaySummary, UserProfile, getDaySummaries, getUser } from '../db/database';
import { todayISO, toISO } from '../utils/date';

const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const CHART_H = 224;

interface Props {
  refreshKey?: number;
}

export default function ProgressScreen({ refreshKey }: Props) {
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

  // Строим текущую неделю (Пн–Вс)
  const today = new Date();
  const todayStr = todayISO();
  const mondayOffset = (today.getDay() + 6) % 7;
  const weekDates = WD.map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - mondayOffset + i);
    return toISO(d);
  });

  const summaryMap = new Map(days.map((d) => [d.date, d.calories]));
  const maxCal = Math.max(goal, ...days.map((d) => d.calories), 1);

  const weekBars = weekDates.map((date, i) => ({
    label: WD[i],
    calories: summaryMap.get(date) ?? 0,
    isToday: date === todayStr,
  }));

  const avg = days.length ? Math.round(days.reduce((s, d) => s + d.calories, 0) / days.length) : 0;
  const tracked = days.length;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>Прогресс</Text>
      <Text style={styles.sub}>Последние 7 дней с записями</Text>

      <View style={styles.statRow}>
        <View style={[styles.statCard, cardShadow]}>
          <Text style={styles.statLabel}>Средние ккал/день</Text>
          <Text style={styles.statVal}>{avg || '—'}</Text>
        </View>
        <View style={[styles.statCard, cardShadow]}>
          <Text style={styles.statLabel}>Дней с записями</Text>
          <Text style={styles.statVal}>{tracked}</Text>
        </View>
      </View>

      <View style={[styles.chartCard, cardShadow]}>
        <Text style={styles.cardTitle}>Калории по дням</Text>

        <View style={styles.chart}>
          {weekBars.map((bar) => {
            const h = bar.calories > 0
              ? Math.max(Math.round((bar.calories / maxCal) * CHART_H), 4)
              : 4;
            return (
              <View key={bar.label} style={styles.barCol}>
                <View
                  style={[
                    styles.barTrack,
                    bar.isToday && styles.barTrackToday,
                    { height: CHART_H },
                  ]}
                >
                  <View
                    style={[
                      styles.bar,
                      {
                        height: h,
                        backgroundColor: bar.calories > 0 ? colors.accent : colors.track,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.barDay, bar.isToday && styles.barDayToday]}>
                  {bar.label}
                </Text>
              </View>
            );
          })}
        </View>

        <Text style={styles.goalNote}>Цель: {goal} ккал/день</Text>
      </View>

      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.screenH, paddingTop: 40 },
  h1: { fontSize: 24, fontFamily: font.extrabold, color: colors.ink, letterSpacing: -0.5, lineHeight: 28 },
  sub: { color: colors.muted, fontSize: 14, marginTop: 4, fontFamily: font.medium },

  statRow: { flexDirection: 'row', gap: 12, marginTop: 18 },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  statVal: { fontSize: 26, fontFamily: font.extrabold, color: colors.ink, letterSpacing: -0.5, marginTop: 8 },
  statLabel: {
    fontSize: 10,
    fontFamily: font.bold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    lineHeight: 14,
  },

  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 20,
    marginTop: 16,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  cardTitle: {
    fontSize: 11,
    fontFamily: font.extrabold,
    color: colors.muted,
    marginBottom: 20,
    marginLeft: 4,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },

  chart: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: CHART_H, paddingHorizontal: 4 },
  barCol: { flex: 1, alignItems: 'center', gap: 8 },
  barTrack: {
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 2,
  },
  barTrackToday: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: '#FFD8CC',
    borderBottomWidth: 0,
  },
  bar: { width: '72%', borderRadius: 10, minHeight: 4 },
  barDay: { fontSize: 10, fontFamily: font.bold, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.3 },
  barDayToday: { color: colors.accent, fontFamily: font.extrabold },

  goalNote: {
    fontSize: 11,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 20,
    fontFamily: font.medium,
  },
});
