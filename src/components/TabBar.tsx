// Нижняя навигация — новый дизайн: скруглённые углы сверху, центральная FAB-кнопка
// для ассистента, четыре вкладки без подписей, активная = коралл + точка.
import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../theme';

export type TabKey = 'today' | 'progress' | 'history' | 'profile';

interface Props {
  active: TabKey;
  onChange: (key: TabKey) => void;
  onAssistant: () => void; // открыть чат-ассистент
}

const LEFT_TABS: { key: TabKey; icon: keyof typeof Feather.glyphMap }[] = [
  { key: 'today', icon: 'home' },
  { key: 'progress', icon: 'bar-chart-2' },
];

const RIGHT_TABS: { key: TabKey; icon: keyof typeof Feather.glyphMap }[] = [
  { key: 'history', icon: 'clock' },
  { key: 'profile', icon: 'user' },
];

const FAB_SIZE = 56;

export default function TabBar({ active, onChange, onAssistant }: Props) {
  return (
    // paddingTop резервирует место внутри bounds для FAB (иначе тач на Android не сработает)
    <View style={styles.wrapper}>
      {/* Бар навигации */}
      <View style={styles.bar}>
        {LEFT_TABS.map((t) => {
          const on = t.key === active;
          return (
            <Pressable key={t.key} style={styles.tab} onPress={() => onChange(t.key)} hitSlop={8}>
              <Feather
                name={t.icon}
                size={20}
                color={on ? colors.accent : colors.muted}
                style={{ opacity: on ? 1 : 0.38 }}
              />
              {on && <View style={styles.activeDot} />}
            </Pressable>
          );
        })}

        {/* Spacer под FAB */}
        <View style={styles.center} />

        {RIGHT_TABS.map((t) => {
          const on = t.key === active;
          return (
            <Pressable key={t.key} style={styles.tab} onPress={() => onChange(t.key)} hitSlop={8}>
              <Feather
                name={t.icon}
                size={20}
                color={on ? colors.accent : colors.muted}
                style={{ opacity: on ? 1 : 0.38 }}
              />
              {on && <View style={styles.activeDot} />}
            </Pressable>
          );
        })}
      </View>

      {/* FAB — плавает над баром, привязан к paddingTop wrapper */}
      <Pressable style={styles.fab} onPress={onAssistant}>
        <Feather name="message-circle" size={26} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingTop: FAB_SIZE / 2, // пространство в bounds для FAB
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    paddingTop: 20,
    paddingBottom: 20,
    paddingHorizontal: 40,
    alignItems: 'center',
    shadowColor: '#281E14',
    shadowOpacity: 0.05,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
    gap: 5,
  },
  center: {
    width: FAB_SIZE + 12, // равен ширине FAB + немного отступа
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  fab: {
    position: 'absolute',
    top: 0, // у верхнего края wrapper (= paddingTop пространство)
    left: '50%',
    marginLeft: -(FAB_SIZE / 2),
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.bg,
    shadowColor: colors.accent,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
});
