// Экран «Профиль» — новый дизайн: аватар-шапка, карточка дневной нормы,
// мини-график недели, параметры пользователя и кнопка сброса.
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, font, cardShadow } from '../theme';
import { DaySummary, UserProfile, getUser, getDaySummaries, resetAll } from '../db/database';
import { GOAL_LABELS, ACTIVITY_LABELS } from '../utils/nutrition';
import { todayISO, toISO } from '../utils/date';
import { isCatalogReady } from '../db/catalog';
import CatalogScreen from './CatalogScreen';

const WEEK_LABELS = ['ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ', 'ВС'];
const CHART_H = 80; // высота столбцов в пикселях

interface Props {
  refreshKey: number;
  onReset: () => void;
}

export default function ProfileScreen({ refreshKey, onReset }: Props) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [weekData, setWeekData] = useState<DaySummary[]>([]);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogReady, setCatalogReady] = useState(isCatalogReady());

  useEffect(() => {
    (async () => {
      const [u, summaries] = await Promise.all([getUser(), getDaySummaries(7)]);
      setUser(u);
      setWeekData(summaries);
      setCatalogReady(isCatalogReady());
    })();
  }, [refreshKey]);

  if (!user) return null;

  const firstName = (user.name || '').split(' ')[0];

  // Строим массив текущей недели (Пн–Вс)
  const today = new Date();
  const todayStr = todayISO();
  const mondayOffset = (today.getDay() + 6) % 7; // дней с понедельника
  const weekDates = WEEK_LABELS.map((_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - mondayOffset + i);
    return toISO(d);
  });

  const summaryMap = new Map(weekData.map((d) => [d.date, d.calories]));
  const maxCal = Math.max(user.goal_calories, ...weekData.map((d) => d.calories), 1);

  const chartBars = weekDates.map((date, i) => ({
    label: WEEK_LABELS[i],
    calories: summaryMap.get(date) ?? 0,
    isToday: date === todayStr,
  }));

  function confirmReset() {
    Alert.alert(
      'Сбросить профиль?',
      'Это удалит профиль и все записи дневника. Действие нельзя отменить.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Сбросить',
          style: 'destructive',
          onPress: async () => {
            await resetAll();
            onReset();
          },
        },
      ]
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

      {/* Шапка: аватар + имя + цель */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{firstName ? firstName[0].toUpperCase() : '?'}</Text>
        </View>
        <Text style={styles.name}>{user.name || 'Без имени'}</Text>
        <View style={styles.goalPill}>
          <Text style={styles.goalPillText}>{GOAL_LABELS[user.goal_type].title.toUpperCase()}</Text>
        </View>
      </View>

      {/* Дневная норма */}
      <Text style={styles.sectionH}>ДНЕВНАЯ НОРМА</Text>
      <View style={[styles.card, cardShadow]}>
        <View style={styles.calorieRow}>
          <View>
            <Text style={styles.calorieLabel}>КАЛОРИИ</Text>
            <View style={styles.calorieValueRow}>
              <Text style={styles.calorieValue}>{user.goal_calories}</Text>
              <Text style={styles.calorieUnit}>ккал</Text>
            </View>
          </View>
          <View style={styles.targetIconWrap}>
            <Feather name="target" size={24} color={colors.accent} />
          </View>
        </View>

        <View style={styles.macros4Row}>
          {[
            { label: 'БЕЛКИ', value: user.goal_protein, color: colors.protein },
            { label: 'ЖИРЫ', value: user.goal_fat, color: colors.fat },
            { label: 'УГЛЕВ.', value: user.goal_carbs, color: colors.carb },
            { label: 'КЛЕТЧ.', value: user.goal_fiber, color: colors.fiber },
          ].map((m) => (
            <View key={m.label} style={styles.macroCol}>
              <View style={[styles.macroDot, { backgroundColor: m.color }]} />
              <Text style={styles.macroVal}>{m.value}г</Text>
              <Text style={styles.macroLabel}>{m.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Статистика за неделю */}
      <Text style={styles.sectionH}>СТАТИСТИКА</Text>
      <View style={[styles.card, cardShadow]}>
        <View style={styles.chart}>
          {chartBars.map((bar) => {
            const h = bar.calories > 0
              ? Math.max(Math.round((bar.calories / maxCal) * CHART_H), 4)
              : 4;
            return (
              <View key={bar.label} style={styles.barCol}>
                <View style={[styles.barTrack, { height: CHART_H }]}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: h,
                        backgroundColor: bar.isToday ? colors.accentSoft : colors.track,
                        borderWidth: bar.isToday ? 1 : 0,
                        borderColor: '#FFD8CC',
                        opacity: bar.calories === 0 ? 0.6 : 1,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.barLabel, bar.isToday && styles.barLabelToday]}>
                  {bar.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Параметры */}
      <View style={[styles.card, cardShadow, { marginTop: 20 }]}>
        {[
          { icon: 'user' as const, label: 'Пол', value: user.gender === 'male' ? 'Мужской' : 'Женский', accent: false },
          { icon: 'calendar' as const, label: 'Возраст', value: `${user.age} лет`, accent: false },
          { icon: 'trending-up' as const, label: 'Вес', value: `${user.weight} кг`, accent: true },
          { icon: 'bar-chart' as const, label: 'Рост', value: `${user.height} см`, accent: false },
          { icon: 'activity' as const, label: 'Активность', value: ACTIVITY_LABELS[user.activity].title, accent: false },
        ].map((row, idx, arr) => (
          <View key={row.label} style={[styles.paramRow, idx < arr.length - 1 && styles.paramBorder]}>
            <View style={styles.paramLeft}>
              <Feather name={row.icon} size={18} color={colors.muted} />
              <Text style={styles.paramLabel}>{row.label}</Text>
            </View>
            <Text style={[styles.paramValue, row.accent && { color: colors.accent }]}>
              {row.value}
            </Text>
          </View>
        ))}
      </View>

      {/* База продуктов */}
      <Text style={styles.sectionH}>РАСПОЗНАВАНИЕ ЕДЫ</Text>
      <Pressable style={[styles.card, cardShadow, styles.catalogRow]} onPress={() => setCatalogOpen(true)}>
        <View style={styles.catalogIcon}>
          <Feather name="database" size={18} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.catalogTitle}>База продуктов</Text>
          <Text style={styles.catalogSub}>
            {catalogReady ? 'Расширенная база установлена' : 'Встроенный набор · можно скачать больше'}
          </Text>
        </View>
        <Feather name="chevron-right" size={20} color={colors.muted} />
      </Pressable>

      {/* Сброс */}
      <Pressable style={styles.reset} onPress={confirmReset}>
        <Feather name="log-out" size={17} color={colors.fat} />
        <Text style={styles.resetText}>Сбросить профиль</Text>
      </Pressable>

      <Text style={styles.footer}>Caloriz · работает офлайн 🔒</Text>
      <View style={{ height: 24 }} />

      <CatalogScreen
        visible={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        onChanged={() => setCatalogReady(isCatalogReady())}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.screenH, paddingTop: 24 },

  // Шапка
  header: { alignItems: 'center', paddingTop: 16, marginBottom: 4 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#fff',
    shadowColor: '#281E14',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  avatarText: { fontSize: 26, fontFamily: font.extrabold, color: colors.accent },
  name: {
    fontSize: 24,
    fontFamily: font.extrabold,
    color: colors.ink,
    marginTop: 12,
    letterSpacing: -0.5,
  },
  goalPill: {
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 6,
    backgroundColor: colors.accentSoft,
    borderRadius: 999,
  },
  goalPillText: {
    fontSize: 10,
    fontFamily: font.bold,
    color: colors.accent,
    letterSpacing: 1.5,
  },

  sectionH: {
    fontSize: 11,
    fontFamily: font.extrabold,
    color: colors.muted,
    marginTop: 20,
    marginBottom: 10,
    marginLeft: 4,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.hairline,
  },

  // Калории
  calorieRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  calorieLabel: {
    fontSize: 10,
    fontFamily: font.bold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  calorieValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  calorieValue: {
    fontSize: 42,
    fontFamily: font.extrabold,
    color: colors.accent,
    letterSpacing: -1.5,
    lineHeight: 44,
  },
  calorieUnit: { fontSize: 14, fontFamily: font.semibold, color: colors.muted },
  targetIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Макросы 4 колонки
  macros4Row: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  macroCol: { flex: 1, alignItems: 'center', gap: 4 },
  macroDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 2 },
  macroVal: { fontSize: 14, fontFamily: font.extrabold, color: colors.ink },
  macroLabel: {
    fontSize: 9,
    fontFamily: font.medium,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // График
  chart: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  barCol: { flex: 1, alignItems: 'center', gap: 8 },
  barTrack: { width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 8, minHeight: 4 },
  barLabel: {
    fontSize: 10,
    fontFamily: font.bold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  barLabelToday: { color: colors.accent },

  // Параметры
  paramRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  paramBorder: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  paramLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  paramLabel: { fontSize: 14, fontFamily: font.medium, color: colors.ink },
  paramValue: { fontSize: 14, fontFamily: font.extrabold, color: colors.ink },

  // База продуктов
  catalogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
  },
  catalogIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogTitle: { fontSize: 15, fontFamily: font.bold, color: colors.ink },
  catalogSub: { fontSize: 12, fontFamily: font.medium, color: colors.muted, marginTop: 2 },

  // Сброс
  reset: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FBEFEF',
    borderRadius: 22,
    paddingVertical: 15,
    marginTop: 20,
  },
  resetText: { color: colors.accent, fontSize: 14, fontFamily: font.bold },
  footer: {
    textAlign: 'center',
    color: colors.muted,
    fontSize: 10,
    marginTop: 16,
    fontFamily: font.regular,
  },
});
