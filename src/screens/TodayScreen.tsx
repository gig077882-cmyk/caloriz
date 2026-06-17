// Экран «Главная» (Дневник за сегодня). Новый дизайн:
// Приветствие + аватар, центрированное кольцо калорий с 4-колоночными макросами снизу,
// и сетка 2x3 карточек приёмов пищи.
import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { colors, spacing, font, cardShadow } from '../theme';
import { greeting, todayISO } from '../utils/date';
import {
  DiaryEntry, DayTotals, Meal, UserProfile,
  getDiaryForDate, getDayTotals, getUser,
} from '../db/database';
import CalorieRing from '../components/CalorieRing';

const MEALS_GRID: Meal[] = [
  'breakfast', 'second_breakfast',
  'lunch', 'snack',
  'dinner', 'second_dinner',
];

type IconSet = 'Feather' | 'MaterialCommunityIcons';

export const MEAL_INFO: Record<Meal, { title: string; icon: string; set: IconSet }> = {
  breakfast: { title: 'Завтрак', icon: 'coffee', set: 'Feather' },
  second_breakfast: { title: '2-й Завтрак', icon: 'cup', set: 'MaterialCommunityIcons' },
  lunch: { title: 'Обед', icon: 'sun', set: 'Feather' },
  snack: { title: 'Полдник', icon: 'cookie-outline', set: 'MaterialCommunityIcons' },
  dinner: { title: 'Ужин', icon: 'moon', set: 'Feather' },
  second_dinner: { title: '2-й Ужин', icon: 'sleep', set: 'MaterialCommunityIcons' },
};

interface Props {
  refreshKey: number;
  onAddMeal: (meal: Meal) => void;
  onOpenProfile: () => void;
}

export default function TodayScreen({ refreshKey, onAddMeal, onOpenProfile }: Props) {
  const date = todayISO();
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [totals, setTotals] = useState<DayTotals>({ calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0 });
  const [user, setUser] = useState<UserProfile | null>(null);

  const load = useCallback(async () => {
    const [e, t, u] = await Promise.all([
      getDiaryForDate(date),
      getDayTotals(date),
      getUser(),
    ]);
    setEntries(e);
    setTotals(t);
    setUser(u);
  }, [date]);

  React.useEffect(() => {
    load();
  }, [load, refreshKey]);

  const byMeal = (meal: Meal) => entries.filter((e) => e.meal === meal);
  const firstName = (user?.name ?? '').split(' ')[0];

  const macros = [
    { label: 'Белки', value: totals.protein, color: colors.protein },
    { label: 'Жиры', value: totals.fat, color: colors.fat },
    { label: 'Углев.', value: totals.carbs, color: colors.carb },
    { label: 'Клетч.', value: totals.fiber, color: colors.fiber },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {/* Шапка */}
      <View style={styles.header}>
        <Text style={styles.title}>{greeting()}, {firstName || 'GG'}</Text>
        <Pressable style={styles.avatar} onPress={onOpenProfile}>
          <Text style={styles.avatarText}>
            {firstName ? firstName[0].toUpperCase() : 'G'}
          </Text>
        </Pressable>
      </View>

      {/* Bento-карточка калорий: кольцо + макросы */}
      <View style={[styles.calorieCard, cardShadow]}>
        <View style={styles.ringWrap}>
          <CalorieRing consumed={totals.calories} goal={user?.goal_calories ?? 1983} size={160} />
        </View>

        {/* Макросы — 4 колонки */}
        <View style={styles.macrosRow}>
          {macros.map((m) => (
            <View key={m.label} style={styles.macroCol}>
              <View style={[styles.macroDot, { backgroundColor: m.color }]} />
              <Text style={styles.macroVal}>{Math.round(m.value)}г</Text>
              <Text style={styles.macroLabel}>{m.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Приёмы пищи */}
      <Text style={styles.sectionH}>ПРИЁМЫ ПИЩИ</Text>

      <View style={styles.mealsGrid}>
        {MEALS_GRID.map((meal) => {
          const mealEntries = byMeal(meal);
          const info = MEAL_INFO[meal];
          const hasItems = mealEntries.length > 0;
          const kcalSum = Math.round(mealEntries.reduce((s, e) => s + e.calories, 0));

          return (
            <Pressable
              key={meal}
              style={[styles.mealCard, cardShadow]}
              onPress={() => onAddMeal(meal)}
            >
              <View style={styles.mealIconBg}>
                {info.set === 'Feather' ? (
                  <Feather name={info.icon as keyof typeof Feather.glyphMap} size={16} color={colors.accent} />
                ) : (
                  <MaterialCommunityIcons name={info.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={16} color={colors.accent} />
                )}
              </View>
              <View style={styles.mealText}>
                <Text style={styles.mealTitle} numberOfLines={1}>{info.title}</Text>
                <Text style={styles.mealSub}>
                  {hasItems ? `${kcalSum} ккал` : 'Добавить'}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={{ height: 110 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.screenH, paddingTop: 24 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontFamily: font.extrabold,
    color: colors.ink,
    letterSpacing: -0.5,
    lineHeight: 28,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarText: { fontSize: 17, fontFamily: font.extrabold, color: colors.accent },

  calorieCard: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  ringWrap: { alignItems: 'center', marginBottom: 24 },

  macrosRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  macroCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  macroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginBottom: 2,
  },
  macroVal: {
    fontSize: 12,
    fontFamily: font.extrabold,
    color: colors.ink,
  },
  macroLabel: {
    fontSize: 8,
    fontFamily: font.medium,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 1,
  },

  sectionH: {
    fontSize: 11,
    fontFamily: font.extrabold,
    color: colors.muted,
    marginTop: 28,
    marginBottom: 12,
    marginLeft: 4,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },

  mealsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  mealCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: 22,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  mealIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  mealText: {
    flex: 1,
  },
  mealTitle: {
    fontSize: 14,
    fontFamily: font.bold,
    color: colors.ink,
  },
  mealSub: {
    fontSize: 9,
    fontFamily: font.medium,
    color: colors.muted,
    marginTop: 2,
  },
});
