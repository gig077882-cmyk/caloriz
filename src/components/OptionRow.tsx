// Строка-вариант выбора (карточка с иконкой и галочкой). Используется в онбординге.
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, font } from '../theme';

interface Props {
  title: string;
  desc?: string;
  icon?: keyof typeof Feather.glyphMap;
  selected: boolean;
  onPress: () => void;
}

export default function OptionRow({ title, desc, icon, selected, onPress }: Props) {
  return (
    <Pressable
      style={[styles.row, selected && styles.rowSel]}
      onPress={onPress}
    >
      {icon && (
        <View style={[styles.icon, selected && styles.iconSel]}>
          <Feather name={icon} size={22} color={colors.accent} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {desc ? <Text style={styles.desc}>{desc}</Text> : null}
      </View>
      {selected && <Feather name="check" size={22} color={colors.accent} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  rowSel: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSel: { backgroundColor: '#fff' },
  title: { fontSize: 14, fontFamily: font.bold, color: colors.ink },
  desc: { fontSize: 11, color: colors.muted, marginTop: 2, fontFamily: font.medium },
});
