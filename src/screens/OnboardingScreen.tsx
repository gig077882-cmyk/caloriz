// Онбординг («авторизация» офлайн): имя → параметры → расчёт нормы. Сохраняет профиль в БД.
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable, ScrollView,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, font, cardShadow } from '../theme';
import OptionRow from '../components/OptionRow';
import {
  Activity, Gender, GoalType, saveProfile,
} from '../db/database';
import {
  calcGoals, GOAL_LABELS, ACTIVITY_LABELS,
} from '../utils/nutrition';

interface Props {
  onDone: () => void; // вызвать после сохранения профиля
}

const GOALS: GoalType[] = ['lose', 'maintain', 'gain'];
const GOAL_ICONS: Record<GoalType, keyof typeof Feather.glyphMap> = {
  lose: 'trending-down',
  maintain: 'anchor',
  gain: 'trending-up',
};
const ACTIVITIES: Activity[] = ['low', 'light', 'medium', 'high'];

export default function OnboardingScreen({ onDone }: Props) {
  const [step, setStep] = useState(0); // 0,1,2

  // Поля профиля
  const [name, setName] = useState('');
  const [goal, setGoal] = useState<GoalType>('maintain');
  const [gender, setGender] = useState<Gender>('female');
  const [age, setAge] = useState('25');
  const [weight, setWeight] = useState('60');
  const [height, setHeight] = useState('165');
  const [activity, setActivity] = useState<Activity>('light');

  // Расчёт нормы для шага 2
  const result = calcGoals({
    gender,
    age: Number(age) || 0,
    weight: Number(weight) || 0,
    height: Number(height) || 0,
    activity,
    goal_type: goal,
  });

  // Можно ли идти дальше с текущего шага
  const canNext =
    step === 0
      ? name.trim().length > 0
      : step === 1
      ? Number(age) > 0 && Number(weight) > 0 && Number(height) > 0
      : true;

  async function finish() {
    await saveProfile({
      name: name.trim(),
      gender,
      age: Number(age),
      weight: Number(weight),
      height: Number(height),
      activity,
      goal_type: goal,
      ...result,
    });
    onDone();
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Прогресс шагов */}
      <View style={styles.prog}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.progBar, i <= step && styles.progOn]} />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {step === 0 && (
          <>
            <Text style={styles.h}>Привет! 👋{'\n'}Как тебя зовут?</Text>
            <Text style={styles.sub}>Имя будет показано на главном экране</Text>

            <View style={[styles.inputCard, cardShadow]}>
              <TextInput
                style={styles.input}
                placeholder="Например, Анна"
                placeholderTextColor={colors.muted}
                value={name}
                onChangeText={setName}
              />
            </View>

            <Text style={styles.label}>Твоя цель</Text>
            <View style={styles.options}>
              {GOALS.map((g) => (
                <OptionRow
                  key={g}
                  title={GOAL_LABELS[g].title}
                  desc={GOAL_LABELS[g].desc}
                  icon={GOAL_ICONS[g]}
                  selected={goal === g}
                  onPress={() => setGoal(g)}
                />
              ))}
            </View>
          </>
        )}

        {step === 1 && (
          <>
            <Text style={styles.h}>Немного о тебе</Text>
            <Text style={styles.sub}>Это нужно, чтобы точно рассчитать норму</Text>

            <Text style={styles.label}>Пол</Text>
            <View style={styles.genderRow}>
              <GenderBtn label="Женский" on={gender === 'female'} onPress={() => setGender('female')} />
              <GenderBtn label="Мужской" on={gender === 'male'} onPress={() => setGender('male')} />
            </View>

            <Text style={styles.label}>Параметры</Text>
            <View style={styles.numsRow}>
              <NumField label="Возраст" value={age} onChange={setAge} unit="лет" />
              <NumField label="Вес" value={weight} onChange={setWeight} unit="кг" />
              <NumField label="Рост" value={height} onChange={setHeight} unit="см" />
            </View>

            <Text style={styles.label}>Активность</Text>
            <View style={styles.activityGrid}>
              {ACTIVITIES.map((a) => (
                <Pressable
                  key={a}
                  style={[styles.activityCard, activity === a && styles.activityCardOn]}
                  onPress={() => setActivity(a)}
                >
                  <Text style={[styles.activityTitle, activity === a && styles.activityTitleOn]}>
                    {ACTIVITY_LABELS[a].title}
                  </Text>
                  <Text style={styles.activityDesc}>{ACTIVITY_LABELS[a].desc}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <Text style={styles.h}>Твоя дневная норма</Text>
            <Text style={styles.sub}>Рассчитано по формуле Mifflin-St Jeor. Позже можно изменить в профиле.</Text>

            <View style={[styles.resultCard, cardShadow]}>
              <Text style={styles.resultLabel}>Калории</Text>
              <View style={styles.resultKcalRow}>
                <Text style={styles.resultKcal}>{result.goal_calories}</Text>
                <Text style={styles.resultUnit}>ккал в день</Text>
              </View>

              <View style={styles.macroRow}>
                <MacroChip label="Белки" value={result.goal_protein} color={colors.protein} />
                <MacroChip label="Жиры" value={result.goal_fat} color={colors.fat} />
                <MacroChip label="Углеводы" value={result.goal_carbs} color={colors.carb} />
                <MacroChip label="Клетчатка" value={result.goal_fiber} color={colors.fiber} />
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* Нижние кнопки */}
      <View style={styles.footer}>
        {step > 0 && (
          <Pressable style={styles.backBtn} onPress={() => setStep(step - 1)}>
            <Text style={styles.backText}>Назад</Text>
          </Pressable>
        )}
        <Pressable
          style={[styles.primary, !canNext && styles.primaryOff]}
          disabled={!canNext}
          onPress={() => (step < 2 ? setStep(step + 1) : finish())}
        >
          <Text style={styles.primaryText}>{step < 2 ? 'Далее' : 'Начать'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function GenderBtn({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.genderBtn, on && styles.genderOn]} onPress={onPress}>
      <Text style={[styles.genderText, on && { color: colors.ink }]}>{label}</Text>
    </Pressable>
  );
}

function NumField({ label, value, onChange, unit }: { label: string; value: string; onChange: (v: string) => void; unit: string }) {
  return (
    <View style={[styles.numField, cardShadow]}>
      <Text style={styles.numLabel}>{label}</Text>
      <TextInput
        style={styles.numInput}
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        maxLength={3}
      />
      <Text style={styles.numUnit}>{unit}</Text>
    </View>
  );
}

function MacroChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.chip}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.chipVal}>{value} г</Text>
      <Text style={styles.chipLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 22, paddingTop: 14 },

  prog: { flexDirection: 'row', gap: 6, marginBottom: 24, marginTop: 6 },
  progBar: { flex: 1, height: 5, borderRadius: 99, backgroundColor: '#E7E4DF' },
  progOn: { backgroundColor: colors.accent },

  scroll: { paddingBottom: 20 },
  h: { fontSize: 26, fontFamily: font.extrabold, color: colors.ink, letterSpacing: -0.5, lineHeight: 32 },
  sub: { color: colors.muted, fontSize: 14, marginTop: 10, fontFamily: font.medium },
  label: {
    fontSize: 11,
    fontFamily: font.extrabold,
    color: colors.muted,
    marginTop: 24,
    marginBottom: 10,
    marginLeft: 4,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },

  inputCard: {
    marginTop: 20,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingHorizontal: 18,
    paddingVertical: 4,
  },
  input: {
    fontSize: 16,
    color: colors.ink,
    fontFamily: font.semibold,
    paddingVertical: 14,
  },

  options: { gap: 12, marginTop: 2 },

  genderRow: { flexDirection: 'row', gap: 12, marginTop: 2 },
  genderBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  genderOn: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  genderText: { fontSize: 14, fontFamily: font.bold, color: colors.ink },

  numsRow: { flexDirection: 'row', gap: 12, marginTop: 2 },
  numField: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 20,
    paddingVertical: 14,
    alignItems: 'center',
  },
  numLabel: { fontSize: 10, color: colors.muted, fontFamily: font.bold, textTransform: 'uppercase', letterSpacing: 0.5 },
  numInput: { fontSize: 28, fontFamily: font.extrabold, color: colors.ink, paddingVertical: 4, minWidth: 50, textAlign: 'center' },
  numUnit: { fontSize: 10, color: colors.muted, fontFamily: font.semibold },

  activityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 2 },
  activityCard: {
    width: '48%',
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  activityCardOn: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentSoft },
  activityTitle: { fontSize: 14, fontFamily: font.bold, color: colors.ink },
  activityTitleOn: { color: colors.ink },
  activityDesc: { fontSize: 10, color: colors.muted, fontFamily: font.medium, marginTop: 4, lineHeight: 14 },

  resultCard: {
    marginTop: 24,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  resultLabel: {
    fontSize: 10,
    fontFamily: font.extrabold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  resultKcalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 8 },
  resultKcal: { fontSize: 56, fontFamily: font.extrabold, color: colors.accent, letterSpacing: -2 },
  resultUnit: { fontSize: 14, color: colors.muted, fontFamily: font.semibold },
  macroRow: { flexDirection: 'row', gap: 18, marginTop: 24, width: '100%', justifyContent: 'center' },
  chip: { alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipVal: { fontSize: 15, fontFamily: font.extrabold, color: colors.ink },
  chipLabel: { fontSize: 11, color: colors.muted, fontFamily: font.medium },

  footer: { flexDirection: 'row', gap: 12, paddingVertical: 14 },
  backBtn: { paddingHorizontal: 22, justifyContent: 'center' },
  backText: { fontSize: 15, fontFamily: font.bold, color: colors.muted },
  primary: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: 17,
    paddingVertical: 17,
    alignItems: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  primaryOff: { backgroundColor: '#E7E4DF', shadowOpacity: 0 },
  primaryText: { color: '#fff', fontSize: 16, fontFamily: font.bold },
});
