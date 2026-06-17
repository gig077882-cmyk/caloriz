// Модальное окно ручного добавления еды в дневник.
// Вводим название, граммы и БЖУ/калории на 100 г → сохраняем в базу.
import React, { useState, useEffect } from 'react';
import {
  Modal, View, Text, StyleSheet, TextInput, Pressable, ScrollView,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, font, cardShadow } from '../theme';
import { addDiaryEntry, Meal } from '../db/database';
import { todayISO } from '../utils/date';
import { MEAL_INFO } from './MealCard';
import { searchProducts, CatalogProduct } from '../db/catalog';

interface Props {
  visible: boolean;
  meal: Meal;
  onClose: () => void;
  onSaved: () => void; // вызвать после успешного сохранения
}

export default function AddFoodModal({ visible, meal, onClose, onSaved }: Props) {
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('100');
  const [cal, setCal] = useState('');
  const [prot, setProt] = useState('');
  const [fat, setFat] = useState('');
  const [carb, setCarb] = useState('');
  const [picked, setPicked] = useState(false); // выбрали продукт из каталога
  const [suggestions, setSuggestions] = useState<CatalogProduct[]>([]);

  // Сбрасываем поля при каждом открытии
  useEffect(() => {
    if (visible) {
      setName('');
      setGrams('100');
      setCal('');
      setProt('');
      setFat('');
      setCarb('');
      setPicked(false);
      setSuggestions([]);
    }
  }, [visible]);

  // Подсказки из каталога (большая база с фолбэком на FOODS). Поиск асинхронный —
  // debounce + отмена устаревших результатов, чтобы не было гонок.
  useEffect(() => {
    if (picked || name.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      const r = await searchProducts(name, 6);
      if (alive) setSuggestions(r);
    }, 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [name, picked]);

  function choose(f: CatalogProduct) {
    setName(f.name);
    setCal(String(f.per100.calories));
    setProt(String(f.per100.protein));
    setFat(String(f.per100.fat));
    setCarb(String(f.per100.carbs));
    if (f.piece) setGrams(String(f.piece));
    setPicked(true);
  }

  const gramsNum = Number(grams) || 0;
  const calNum = Number(cal) || 0;
  const preview = Math.round((calNum * gramsNum) / 100);

  const canSave = name.trim().length > 0 && gramsNum > 0 && calNum > 0;

  async function save() {
    await addDiaryEntry({
      date: todayISO(),
      meal,
      name: name.trim(),
      grams: gramsNum,
      per100: {
        calories: calNum,
        protein: Number(prot) || 0,
        fat: Number(fat) || 0,
        carbs: Number(carb) || 0,
      },
    });
    onSaved();
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.sheet}>
            {/* Шапка */}
            <View style={styles.head}>
              <Text style={styles.title}>Добавить в «{MEAL_INFO[meal].title}»</Text>
              <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
                <Feather name="x" size={20} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Название</Text>
              <View style={[styles.inputCard, cardShadow]}>
                <TextInput
                  style={styles.input}
                  placeholder="Например, Гречка варёная"
                  placeholderTextColor={colors.muted}
                  value={name}
                  onChangeText={(t) => {
                    setName(t);
                    setPicked(false);
                  }}
                />
              </View>

              {/* Подсказки из встроенного каталога — тап заполняет БЖУ */}
              {suggestions.length > 0 && (
                <View style={[styles.suggest, cardShadow]}>
                  {suggestions.map((f) => (
                    <Pressable key={f.id} style={styles.suggestRow} onPress={() => choose(f)}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.suggestName}>{f.name}</Text>
                        <Text style={styles.suggestSub}>
                          {f.per100.calories} ккал · Б {f.per100.protein} · Ж {f.per100.fat} · У {f.per100.carbs} · 100 г
                        </Text>
                      </View>
                      <Feather name="plus-circle" size={20} color={colors.accent} />
                    </Pressable>
                  ))}
                </View>
              )}

              <Text style={styles.label}>Сколько граммов</Text>
              <View style={[styles.inputCard, cardShadow]}>
                <TextInput
                  style={styles.input}
                  value={grams}
                  onChangeText={(t) => setGrams(t.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </View>

              <Text style={styles.label}>На 100 граммов</Text>
              <View style={styles.macroGrid}>
                <Field label="Ккал" value={cal} onChange={setCal} />
                <Field label="Белки" value={prot} onChange={setProt} />
                <Field label="Жиры" value={fat} onChange={setFat} />
                <Field label="Углев." value={carb} onChange={setCarb} />
              </View>

              {/* Предпросмотр итога */}
              <View style={[styles.preview, cardShadow]}>
                <Text style={styles.previewLabel}>Итого в порции ({gramsNum} г)</Text>
                <Text style={styles.previewVal}>{preview} ккал</Text>
              </View>
            </ScrollView>

            <Pressable
              style={[styles.save, !canSave && styles.saveOff]}
              disabled={!canSave}
              onPress={save}
            >
              <Text style={styles.saveText}>Добавить в дневник</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <View style={[styles.field, cardShadow]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.fieldInput}
        value={value}
        onChangeText={(t) => onChange(t.replace(/[^0-9.]/g, ''))}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor="#CFCBC6"
        maxLength={5}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(20,16,12,0.35)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 28,
    maxHeight: '88%',
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 20, fontFamily: font.extrabold, color: colors.ink, letterSpacing: -0.3 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontFamily: font.extrabold,
    color: colors.muted,
    marginTop: 18,
    marginBottom: 8,
    marginLeft: 4,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  inputCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 2,
  },
  input: {
    fontSize: 16,
    color: colors.ink,
    fontFamily: font.medium,
    paddingVertical: 14,
  },
  suggest: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 18,
    marginTop: 10,
    overflow: 'hidden',
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  suggestName: { fontSize: 14, fontFamily: font.bold, color: colors.ink },
  suggestSub: { fontSize: 11, fontFamily: font.medium, color: colors.muted, marginTop: 2 },
  macroGrid: { flexDirection: 'row', gap: 10, marginTop: 2 },
  field: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 18,
    paddingVertical: 12,
    alignItems: 'center',
  },
  fieldLabel: { fontSize: 10, color: colors.muted, fontFamily: font.bold, textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldInput: { fontSize: 18, fontFamily: font.extrabold, color: colors.ink, textAlign: 'center', paddingVertical: 3, minWidth: 40 },
  preview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 18,
    borderWidth: 1,
    borderColor: '#FFD8CC',
  },
  previewLabel: { fontSize: 13, color: '#9a5a44', fontFamily: font.semibold },
  previewVal: { fontSize: 18, fontFamily: font.extrabold, color: colors.accent },
  save: {
    backgroundColor: colors.accent,
    borderRadius: 17,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 18,
    shadowColor: colors.accent,
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  saveOff: { backgroundColor: '#E7E4DF', shadowOpacity: 0, elevation: 0 },
  saveText: { color: '#fff', fontSize: 16, fontFamily: font.bold },
});
