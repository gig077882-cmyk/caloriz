// Полоска макроса (Белки / Жиры / Углеводы) с прогрессом до цели.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, font } from '../theme';

interface Props {
  label: string;
  value: number; // съедено, г
  goal: number; // цель, г
  color: string;
}

export default function MacroBar({ label, value, goal, color }: Props) {
  const ratio = goal > 0 ? Math.min(value / goal, 1) : 0;
  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Text style={styles.name}>{label}</Text>
        <Text style={styles.val}>
          {Math.round(value)} / {goal} г
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 15 },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  name: { fontSize: 13, color: '#4a4744', fontFamily: font.semibold },
  val: { fontSize: 13, color: colors.muted, fontFamily: font.medium },
  track: {
    height: 7,
    backgroundColor: colors.track,
    borderRadius: radius.pill,
    overflow: 'hidden',
    marginTop: 7,
  },
  fill: { height: '100%', borderRadius: radius.pill },
});
