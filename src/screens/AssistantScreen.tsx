// Чат-ассистент распознавания еды (офлайн).
// Пользователь пишет, что съел → парсер находит блюда, считает БЖУ →
// показываем карточку с итогом и кнопкой «Добавить в дневник».
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal, View, Text, StyleSheet, TextInput, Pressable, ScrollView,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  useAudioRecorder,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import { colors, font, cardShadow } from '../theme';
import { addComputedEntry, Meal } from '../db/database';
import { todayISO } from '../utils/date';
import { parseFood, sumParsed, ParsedItem } from '../utils/foodParser';
import { MEAL_INFO } from '../components/MealCard';
import { isAiAvailable } from '../ai/runtime';
import { recognizeDish } from '../ai/vision';
import { transcribeAudio, WAV_RECORDING_OPTIONS } from '../ai/voice';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

// Сообщение в ленте
interface TextBubble {
  id: number;
  role: 'bot' | 'me';
  text: string;
  time: string;
}

interface ResultBubble {
  id: number;
  role: 'result';
  items: ParsedItem[];
  meal: Meal;
  saved: boolean;
}

type Bubble = TextBubble | ResultBubble;

const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snack'];

const HELLO = 'Привет! Расскажи, что ты съел сегодня, а я помогу рассчитать калории.';

const QUICK_CHIPS = ['Сегодня я съел...', 'Рассчитай калорий', 'Составь план питания'];

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function AssistantScreen({ visible, onClose, onSaved }: Props) {
  const [text, setText] = useState('');
  const [meal, setMeal] = useState<Meal>(currentMeal());
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const idRef = useRef(1);
  const scrollRef = useRef<ScrollView>(null);

  // Локальный ИИ (голос/фото) — доступен только в dev build, не в Expo Go.
  const [aiReady, setAiReady] = useState(false);
  // Текущая фоновая ИИ-операция: подпись + прогресс скачивания модели (0..1 или null).
  const [aiBusy, setAiBusy] = useState<{ label: string; progress: number | null } | null>(null);
  const recorder = useAudioRecorder(WAV_RECORDING_OPTIONS);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    isAiAvailable().then(setAiReady);
  }, []);

  useEffect(() => {
    if (visible) {
      setText('');
      setMeal(currentMeal());
      setBubbles([{ id: 0, role: 'bot', text: HELLO, time: nowTime() }]);
      setAiBusy(null);
      setRecording(false);
    }
  }, [visible]);

  function push(b: Omit<TextBubble, 'id'> | Omit<ResultBubble, 'id'>) {
    const id = idRef.current++;
    setBubbles((prev) => [...prev, { ...b, id } as Bubble]);
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }

  async function send(raw = text.trim()) {
    if (!raw) return;
    if (raw === text) setText('');
    push({ role: 'me', text: raw, time: nowTime() });

    const items = await parseFood(raw);
    const matched = items.filter((i) => i.matched);

    if (matched.length === 0) {
      push({
        role: 'bot',
        text: 'Не получилось распознать. Попробуй указать продукт и количество — «150 г риса» или «банан».',
        time: nowTime(),
      });
      return;
    }

    const unknown = items.filter((i) => !i.matched);
    const note =
      unknown.length > 0
        ? `Распознал не всё — пропустил: ${unknown.map((u) => u.raw).join(', ')}.`
        : 'Вот что получилось:';
    push({ role: 'bot', text: note, time: nowTime() });
    push({ role: 'result', items: matched, meal, saved: false });
  }

  async function saveResult(bubbleId: number, items: ParsedItem[], targetMeal: Meal) {
    const date = todayISO();
    for (const it of items) {
      await addComputedEntry({
        date,
        meal: targetMeal,
        name: it.name,
        grams: it.grams,
        calories: it.calories,
        protein: it.protein,
        fat: it.fat,
        carbs: it.carbs,
        fiber: it.fiber,
      });
    }
    setBubbles((prev) =>
      prev.map((b) => (b.id === bubbleId && b.role === 'result' ? { ...b, saved: true } : b))
    );
    push({ role: 'bot', text: `Готово! Добавил в «${MEAL_INFO[targetMeal].title}». Что ещё?`, time: nowTime() });
    onSaved();
  }

  // Подсказка-заглушка, если ИИ недоступен (Expo Go / веб).
  function aiUnavailableHint() {
    push({
      role: 'bot',
      text: 'Распознавание по фото и голосу работает в установленном приложении. ' +
        'А пока просто напишите, что съели — например «150 г риса и котлета».',
      time: nowTime(),
    });
  }

  // 📷 Фото → VLM → русский текст → парсер.
  async function onPhoto() {
    if (!aiReady) {
      aiUnavailableHint();
      return;
    }
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      push({ role: 'bot', text: 'Нужен доступ к камере, чтобы распознать блюдо по фото.', time: nowTime() });
      return;
    }
    const shot = await ImagePicker.launchCameraAsync({ quality: 0.6 });
    if (shot.canceled || !shot.assets[0]) return;

    setAiBusy({ label: 'Распознаю блюдо…', progress: null });
    try {
      const recognized = await recognizeDish(shot.assets[0].uri, (p) =>
        setAiBusy({ label: 'Загружаю модель распознавания…', progress: p })
      );
      if (!recognized) {
        push({ role: 'bot', text: 'Не удалось распознать еду на фото. Попробуйте снять ближе или ввести вручную.', time: nowTime() });
        return;
      }
      await send(recognized);
    } catch {
      push({ role: 'bot', text: 'Ошибка распознавания фото. Попробуйте ещё раз или введите вручную.', time: nowTime() });
    } finally {
      setAiBusy(null);
    }
  }

  // 🎤 Запись голоса (тап — старт, повторный тап — стоп → Whisper → парсер).
  async function onMic() {
    if (!aiReady) {
      aiUnavailableHint();
      return;
    }
    if (recording) {
      await stopAndTranscribe();
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      push({ role: 'bot', text: 'Нужен доступ к микрофону, чтобы распознать речь.', time: nowTime() });
      return;
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync(WAV_RECORDING_OPTIONS);
      recorder.record();
      setRecording(true);
    } catch {
      push({ role: 'bot', text: 'Не получилось начать запись. Попробуйте ещё раз.', time: nowTime() });
      setRecording(false);
    }
  }

  async function stopAndTranscribe() {
    setRecording(false);
    let uri: string | null = null;
    try {
      await recorder.stop();
      uri = recorder.uri;
    } catch {
      push({ role: 'bot', text: 'Не удалось остановить запись.', time: nowTime() });
      return;
    }
    if (!uri) return;

    setAiBusy({ label: 'Распознаю речь…', progress: null });
    try {
      const recognized = await transcribeAudio(uri, (p) =>
        setAiBusy({ label: 'Загружаю модель речи…', progress: p })
      );
      if (!recognized) {
        push({ role: 'bot', text: 'Не разобрал речь. Попробуйте ещё раз или введите текстом.', time: nowTime() });
        return;
      }
      await send(recognized);
    } catch {
      push({ role: 'bot', text: 'Ошибка распознавания речи. Введите текстом, пожалуйста.', time: nowTime() });
    } finally {
      setAiBusy(null);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Шапка */}
          <View style={styles.head}>
            <Pressable style={styles.headBtn} onPress={onClose} hitSlop={10}>
              <Feather name="x" size={20} color={colors.ink} />
            </Pressable>
            <Text style={styles.headTitle}>AI-ассистент</Text>
            <View style={styles.headSparkle}>
              <Feather name="zap" size={18} color={colors.accent} />
            </View>
          </View>

          {/* Выбор приёма пищи для сохранения */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.mealsWrap}
            contentContainerStyle={styles.mealsRow}
          >
            {MEALS.map((m) => {
              const active = m === meal;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMeal(m)}
                  style={[styles.mealChip, active && styles.mealChipOn]}
                >
                  <Feather
                    name={MEAL_INFO[m].icon}
                    size={14}
                    color={active ? '#fff' : colors.muted}
                  />
                  <Text style={[styles.mealChipText, active && styles.mealChipTextOn]}>
                    {MEAL_INFO[m].title}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Лента сообщений */}
          <ScrollView
            ref={scrollRef}
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {bubbles.map((b) => {
              if (b.role === 'result') {
                return (
                  <ResultCard
                    key={b.id}
                    items={b.items}
                    saved={b.saved}
                    onSave={() => saveResult(b.id, b.items, b.meal)}
                  />
                );
              }
              const isMe = b.role === 'me';
              return (
                <View key={b.id} style={[styles.bubbleWrap, isMe ? styles.bubbleWrapMe : styles.bubbleWrapBot]}>
                  <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleBot]}>
                    <Text style={[styles.bubbleText, isMe && styles.bubbleTextMe]}>{b.text}</Text>
                  </View>
                  <Text style={[styles.time, isMe && styles.timeMe]}>{b.time}</Text>
                </View>
              );
            })}
          </ScrollView>

          {/* Индикатор фоновой ИИ-операции (распознавание/скачивание модели) */}
          {aiBusy && (
            <View style={styles.busyBar}>
              <Feather name="cpu" size={15} color={colors.accent} />
              <Text style={styles.busyText}>{aiBusy.label}</Text>
              {aiBusy.progress !== null && (
                <Text style={styles.busyPct}>{Math.round(aiBusy.progress * 100)}%</Text>
              )}
            </View>
          )}

          {/* Быстрые подсказки + ввод */}
          <View style={styles.footer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {QUICK_CHIPS.map((chip) => (
                <Pressable key={chip} style={styles.chip} onPress={() => send(chip)}>
                  <Text style={styles.chipText}>{chip}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.inputBar}>
              <Pressable style={styles.iconBtn} onPress={onPhoto} hitSlop={6} disabled={!!aiBusy}>
                <Feather name="camera" size={20} color={aiBusy ? colors.muted : colors.accent} />
              </Pressable>
              <Pressable
                style={[styles.iconBtn, recording && styles.iconBtnRec]}
                onPress={onMic}
                hitSlop={6}
                disabled={!!aiBusy}
              >
                <Feather name={recording ? 'square' : 'mic'} size={20} color={recording ? '#fff' : (aiBusy ? colors.muted : colors.accent)} />
              </Pressable>
              <TextInput
                style={styles.input}
                placeholder={recording ? 'Идёт запись…' : 'Напишите сообщение...'}
                placeholderTextColor={colors.muted}
                value={text}
                onChangeText={setText}
                onSubmitEditing={() => send()}
                returnKeyType="send"
                multiline
                editable={!recording && !aiBusy}
              />
              <Pressable
                style={[styles.send, !text.trim() && styles.sendOff]}
                onPress={() => send()}
                disabled={!text.trim()}
              >
                <Feather name="send" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// Карточка с распознанными блюдами и итогом
function ResultCard({
  items,
  saved,
  onSave,
}: {
  items: ParsedItem[];
  saved: boolean;
  onSave: () => void;
}) {
  const total = sumParsed(items);
  return (
    <View style={[styles.card, cardShadow]}>
      {items.map((it, i) => (
        <View key={i} style={styles.cardRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardName}>{it.name}</Text>
            <Text style={styles.cardSub}>
              {it.grams} г · Б {it.protein} · Ж {it.fat} · У {it.carbs}
            </Text>
          </View>
          <Text style={styles.cardKcal}>{it.calories}</Text>
        </View>
      ))}

      <View style={styles.cardTotal}>
        <Text style={styles.cardTotalLabel}>Итого</Text>
        <Text style={styles.cardTotalVal}>{total.calories} ккал</Text>
      </View>

      <Pressable
        style={[styles.cardBtn, saved && styles.cardBtnDone]}
        onPress={onSave}
        disabled={saved}
      >
        <Feather name={saved ? 'check' : 'plus'} size={18} color="#fff" />
        <Text style={styles.cardBtnText}>{saved ? 'Добавлено' : 'Добавить в дневник'}</Text>
      </Pressable>
    </View>
  );
}

function currentMeal(): Meal {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },

  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  headBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headTitle: { fontSize: 17, fontFamily: font.bold, color: colors.ink, letterSpacing: -0.3 },
  headSparkle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },

  mealsWrap: { maxHeight: 52 },
  mealsRow: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  mealChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  mealChipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  mealChipText: { fontSize: 12, fontFamily: font.semibold, color: colors.muted },
  mealChipTextOn: { color: '#fff' },

  body: { flex: 1 },
  bodyContent: { padding: 16, gap: 14, paddingBottom: 20 },

  bubbleWrap: { maxWidth: '85%' },
  bubbleWrapBot: { alignSelf: 'flex-start' },
  bubbleWrapMe: { alignSelf: 'flex-end' },
  bubble: { paddingHorizontal: 14, paddingVertical: 10 },
  bubbleBot: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    borderRadius: 22,
    borderTopLeftRadius: 4,
  },
  bubbleMe: {
    backgroundColor: colors.accent,
    borderRadius: 22,
    borderTopRightRadius: 4,
  },
  bubbleText: { fontSize: 14, lineHeight: 20, fontFamily: font.medium, color: colors.ink },
  bubbleTextMe: { color: '#fff' },
  time: {
    fontSize: 10,
    fontFamily: font.medium,
    color: colors.muted,
    marginTop: 4,
  },
  timeMe: { textAlign: 'right' },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.hairline,
    padding: 14,
    alignSelf: 'stretch',
    gap: 2,
    marginVertical: 4,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  cardName: { fontSize: 15, fontFamily: font.bold, color: colors.ink },
  cardSub: { fontSize: 12, fontFamily: font.medium, color: colors.muted, marginTop: 2 },
  cardKcal: { fontSize: 16, fontFamily: font.extrabold, color: colors.ink, marginLeft: 10 },
  cardTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  cardTotalLabel: { fontSize: 14, fontFamily: font.bold, color: colors.muted },
  cardTotalVal: { fontSize: 20, fontFamily: font.extrabold, color: colors.accent },
  cardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: 16,
    paddingVertical: 13,
  },
  cardBtnDone: { backgroundColor: colors.protein },
  cardBtnText: { color: '#fff', fontSize: 15, fontFamily: font.bold },

  footer: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 20 : 12,
    backgroundColor: colors.bg,
  },
  chipsRow: { gap: 8, paddingBottom: 10 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  chipText: { fontSize: 12, fontFamily: font.semibold, color: colors.ink },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnRec: { backgroundColor: colors.accent },

  busyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.accentSoft,
    borderRadius: 14,
  },
  busyText: { flex: 1, fontSize: 13, fontFamily: font.semibold, color: colors.ink },
  busyPct: { fontSize: 13, fontFamily: font.bold, color: colors.accent },
  input: {
    flex: 1,
    maxHeight: 110,
    fontSize: 15,
    fontFamily: font.medium,
    color: colors.ink,
    paddingTop: 8,
    paddingBottom: 8,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: { backgroundColor: '#E7E4DF' },
});
