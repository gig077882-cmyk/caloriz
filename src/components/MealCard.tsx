// Карточка приёма пищи: шапка (иконка + название + сумма ккал) и раскрываемый список.
// Тап по шапке разворачивает записи; у каждой записи — удаление, снизу — кнопка «Добавить».
import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, LayoutAnimation, Platform, UIManager } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, radius, cardShadow, font } from '../theme';
import { DiaryEntry, Meal } from '../db/database';

// Включаем плавное разворачивание на Android
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// Названия и иконки приёмов пищи
export const MEAL_INFO: Record<Meal, { title: string; icon: keyof typeof Feather.glyphMap }> = {
  breakfast: { title: 'Завтрак', icon: 'coffee' },
  second_breakfast: { title: '2-й Завтрак', icon: 'coffee' },
  lunch: { title: 'Обед', icon: 'sun' },
  snack: { title: 'Полдник', icon: 'gift' }, // using feather box/cookie/gift equivalents. Coffee/Sun/Moon/Gift are very clean in Feather.
  dinner: { title: 'Ужин', icon: 'moon' },
  second_dinner: { title: '2-й Ужин', icon: 'activity' },
};

interface Props {
  meal: Meal;
  entries: DiaryEntry[];
  onAdd: () => void; // открыть добавление еды
  onDelete: (id: number) => void; // удалить запись
}

export default function MealCard({ meal, entries, onAdd, onDelete }: Props) {
  const info = MEAL_INFO[meal];
  const kcal = Math.round(entries.reduce((s, e) => s + e.calories, 0));
  const hasItems = entries.length > 0;
  const [open, setOpen] = useState(false);

  function toggle() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setOpen((v) => !v);
  }

  function remove(id: number) {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onDelete(id);
  }

  return (
    <View style={[styles.card, cardShadow]}>
      {/* Шапка: если пусто — сразу открывает добавление; если есть еда — разворачивает список */}
      <Pressable style={styles.head} onPress={hasItems ? toggle : onAdd}>
        <View style={styles.icon}>
          <Feather name={info.icon} size={22} color={colors.accent} />
        </View>
        <View style={styles.body}>
          <Text style={styles.name}>{info.title}</Text>
          <Text style={styles.items} numberOfLines={1}>
            {hasItems ? `${entries.length} ${plural(entries.length)}` : 'Ничего не добавлено'}
          </Text>
        </View>
        {hasItems ? (
          <View style={styles.headRight}>
            <Text style={styles.kcal}>{kcal} ккал</Text>
            <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
          </View>
        ) : (
          <View style={styles.addPill}>
            <Feather name="plus" size={20} color={colors.accent} />
          </View>
        )}
      </Pressable>

      {/* Раскрытый список записей */}
      {hasItems && open && (
        <View style={styles.list}>
          {entries.map((e) => (
            <View key={e.id} style={styles.entry}>
              <View style={styles.entryBody}>
                <Text style={styles.entryName} numberOfLines={1}>{e.name}</Text>
                <Text style={styles.entryMeta}>{Math.round(e.grams)} г · {Math.round(e.calories)} ккал</Text>
              </View>
              <Pressable
                style={styles.delBtn}
                onPress={() => remove(e.id)}
                hitSlop={8}
              >
                <Feather name="trash-2" size={18} color={colors.fat} />
              </Pressable>
            </View>
          ))}

          <Pressable style={styles.addRow} onPress={onAdd}>
            <Feather name="plus" size={18} color={colors.accent} />
            <Text style={styles.addText}>Добавить ещё</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function plural(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'позиция';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'позиции';
  return 'позиций';
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingHorizontal: 16,
    marginBottom: 11,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontFamily: font.bold, color: colors.ink },
  items: { fontSize: 12, color: colors.muted, marginTop: 1, fontFamily: font.regular },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kcal: { fontSize: 15, fontFamily: font.bold, color: colors.ink },
  addPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    paddingTop: 6,
    paddingBottom: 10,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  entryBody: { flex: 1, minWidth: 0 },
  entryName: { fontSize: 14, fontFamily: font.semibold, color: colors.ink },
  entryMeta: { fontSize: 12, color: colors.muted, marginTop: 1, fontFamily: font.regular },
  delBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FBEFEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    marginTop: 4,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
  },
  addText: { fontSize: 14, fontFamily: font.bold, color: colors.accent },
});
