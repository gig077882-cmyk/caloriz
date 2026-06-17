// Дизайн-токены приложения. Взяты из design/mockup.html — светлый минимализм, коралл.
// Меняешь цвет здесь — меняется во всём приложении.

export const colors = {
  bg: '#FBFAF8', // фон экрана
  surface: '#FFFFFF', // карточки
  accent: '#FF6A45', // коралл — главный акцент
  accent2: '#FF8A66',
  accentSoft: '#FFEDE6', // мягкий коралловый фон (иконки, кнопки)
  ink: '#1C1B1A', // основной текст
  muted: '#9B9794', // серый текст
  hairline: '#F0EEEA', // тонкие линии/границы
  track: '#F1EFEC', // фон полосок-прогресса

  // макросы
  carb: '#F2B66D', // углеводы
  fat: '#E9A0A0', // жиры
  protein: '#7FB8A6', // белки
  fiber: '#C3AED6', // клетчатка
};

// Шрифт Inter (как в дизайн-макете). Имена должны совпадать с ключами в useFonts (App.tsx).
// На RN fontWeight не работает с кастомным шрифтом — вес задаётся именем семейства.
export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
};

export const radius = {
  card: 22,
  sm: 14,
  pill: 999,
};

export const spacing = {
  screenH: 24, // горизонтальные поля экрана (px-6 в макете)
};

// Тень для карточек (мягкая, как в мокапе)
export const cardShadow = {
  shadowColor: '#281E14',
  shadowOpacity: 0.12,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3, // для Android
};
