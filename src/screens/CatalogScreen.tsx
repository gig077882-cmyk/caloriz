// Экран докачки большой базы продуктов (каталога). Открывается из «Профиля».
// Состояния: не установлено → качается (прогресс) → готово (версия + кол-во + удалить).
// Без каталога приложение работает на встроенном FOODS-фолбэке.
import React, { useEffect, useState } from 'react';
import {
  Modal, View, Text, StyleSheet, Pressable, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { colors, font, cardShadow, spacing } from '../theme';
import {
  CatalogState,
  getCatalogState,
  isCatalogInstalled,
  getCatalogInfo,
  downloadCatalog,
  removeCatalog,
} from '../db/catalog';
import { ATTRIBUTION, CATALOG_VERSION } from '../db/catalogConfig';

interface Props {
  visible: boolean;
  onClose: () => void;
  onChanged?: () => void; // каталог скачан/удалён — обновить зависимые экраны
}

export default function CatalogScreen({ visible, onClose, onChanged }: Props) {
  const [state, setState] = useState<CatalogState>('absent');
  const [info, setInfo] = useState<{ version: number; products: number } | null>(null);
  const [progress, setProgress] = useState<{ recv: number; total: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function refresh() {
    const installed = await isCatalogInstalled();
    setState(installed ? getCatalogState() : 'absent');
    setInfo(await getCatalogInfo());
  }

  useEffect(() => {
    if (visible) {
      setProgress(null);
      setErrorMsg(null);
      refresh();
    }
  }, [visible]);

  async function onDownload() {
    setErrorMsg(null);
    setState('downloading');
    setProgress({ recv: 0, total: 0 });
    try {
      await downloadCatalog({
        onProgress: (recv, total) => setProgress({ recv, total }),
      });
      await refresh();
      onChanged?.();
    } catch (e) {
      setErrorMsg('Не удалось скачать базу. Проверьте подключение и попробуйте снова.');
      setState('error');
    } finally {
      setProgress(null);
    }
  }

  function onRemove() {
    Alert.alert(
      'Удалить базу продуктов?',
      'Освободит место. Приложение продолжит работать на встроенном наборе продуктов.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: async () => {
            await removeCatalog();
            await refresh();
            onChanged?.();
          },
        },
      ]
    );
  }

  const pct =
    progress && progress.total > 0
      ? Math.round((progress.recv / progress.total) * 100)
      : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        {/* Шапка */}
        <View style={styles.head}>
          <Pressable style={styles.headBtn} onPress={onClose} hitSlop={10}>
            <Feather name="x" size={20} color={colors.ink} />
          </Pressable>
          <Text style={styles.headTitle}>База продуктов</Text>
          <View style={styles.headBtn}>
            <Feather name="database" size={18} color={colors.accent} />
          </View>
        </View>

        <View style={styles.body}>
          {/* Главная карточка состояния */}
          <View style={[styles.card, cardShadow]}>
            <View style={styles.iconWrap}>
              <Feather
                name={state === 'ready' ? 'check-circle' : 'download-cloud'}
                size={28}
                color={colors.accent}
              />
            </View>

            {state === 'ready' && info ? (
              <>
                <Text style={styles.cardTitle}>База установлена</Text>
                <Text style={styles.cardSub}>
                  Версия {info.version} · {info.products.toLocaleString('ru-RU')} продуктов
                </Text>
                <Pressable style={styles.removeBtn} onPress={onRemove}>
                  <Feather name="trash-2" size={16} color={colors.fat} />
                  <Text style={styles.removeText}>Удалить базу</Text>
                </Pressable>
              </>
            ) : state === 'downloading' ? (
              <>
                <Text style={styles.cardTitle}>Скачиваем…</Text>
                <ActivityIndicator color={colors.accent} style={{ marginTop: 12 }} />
                {pct !== null && <Text style={styles.cardSub}>{pct}%</Text>}
              </>
            ) : (
              <>
                <Text style={styles.cardTitle}>Расширенная база</Text>
                <Text style={styles.cardSub}>
                  Тысячи продуктов с БЖУ и распознавание блюд по составу.
                  Лучше качать по Wi-Fi.
                </Text>
                <Pressable style={styles.downloadBtn} onPress={onDownload}>
                  <Feather name="download" size={18} color="#fff" />
                  <Text style={styles.downloadText}>Скачать базу v{CATALOG_VERSION}</Text>
                </Pressable>
              </>
            )}

            {errorMsg && <Text style={styles.error}>{errorMsg}</Text>}
          </View>

          <Text style={styles.note}>
            Пока база не скачана, приложение использует встроенный набор продуктов и
            работает полностью офлайн.
          </Text>

          <Text style={styles.attribution}>{ATTRIBUTION}</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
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

  body: { flex: 1, paddingHorizontal: spacing.screenH, paddingTop: 16 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.hairline,
    padding: 24,
    alignItems: 'center',
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  cardTitle: { fontSize: 20, fontFamily: font.extrabold, color: colors.ink, letterSpacing: -0.3 },
  cardSub: {
    fontSize: 14,
    fontFamily: font.medium,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 24,
    marginTop: 20,
    alignSelf: 'stretch',
  },
  downloadText: { color: '#fff', fontSize: 15, fontFamily: font.bold },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FBEFEF',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 20,
  },
  removeText: { color: colors.accent, fontSize: 14, fontFamily: font.bold },
  error: { color: colors.fat, fontSize: 13, fontFamily: font.medium, textAlign: 'center', marginTop: 14 },

  note: {
    fontSize: 13,
    fontFamily: font.medium,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 20,
    lineHeight: 19,
    paddingHorizontal: 8,
  },
  attribution: {
    fontSize: 11,
    fontFamily: font.regular,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 'auto',
    marginBottom: 16,
    lineHeight: 16,
  },
});
