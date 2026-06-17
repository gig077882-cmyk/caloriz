// Круговое кольцо калорий — центрированное большое число + «из X ккал» снизу.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors, font } from '../theme';

interface Props {
  consumed: number; // съедено ккал
  goal: number;     // цель ккал
  size?: number;
}

export default function CalorieRing({ consumed, goal, size = 160 }: Props) {
  const STROKE = 5;
  const R = (size - STROKE * 2) / 2;
  const CIRC = 2 * Math.PI * R;

  const ratio = goal > 0 ? Math.min(consumed / goal, 1) : 0;
  const dash = CIRC * ratio;

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.accent2} />
            <Stop offset="1" stopColor={colors.accent} />
          </LinearGradient>
        </Defs>
        {/* Трек */}
        <Circle cx={size / 2} cy={size / 2} r={R} stroke={colors.track} strokeWidth={STROKE} fill="none" />
        {/* Прогресс */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={R}
          stroke="url(#ring)"
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${CIRC}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        {/* Декоративная точка сверху */}
        <Circle cx={size / 2} cy={STROKE} r={2.5} fill={colors.accent} />
      </Svg>
      <View style={styles.center}>
        <Text style={styles.num}>{Math.round(consumed)}</Text>
        <Text style={styles.unit}>из {goal} ккал</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  num: {
    fontSize: 36,
    fontFamily: font.extrabold,
    color: colors.ink,
    letterSpacing: -1.5,
    lineHeight: 38,
  },
  unit: {
    fontSize: 10,
    color: colors.muted,
    fontFamily: font.bold,
    marginTop: 8,
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
});
