// Встроенный каталог продуктов для офлайн-распознавания еды из текста.
// Значения БЖУ — на 100 г (как в таблицах калорийности, усреднённо).
// aliases — формы слова в нижнем регистре (для поиска по тексту).
// piece — вес одной «штуки/ломтика/порции» в граммах (для штучных продуктов).

export interface FoodItem {
  name: string; // отображаемое название
  aliases: string[]; // как может написать пользователь
  per100: { calories: number; protein: number; fat: number; carbs: number };
  piece?: number; // граммов в 1 шт (яйцо, банан, ломтик хлеба…)
}

export const FOODS: FoodItem[] = [
  // --- Яйца и молочное ---
  { name: 'Яйцо куриное', aliases: ['яйцо', 'яйца', 'яиц', 'яйцом', 'яйце'], per100: { calories: 157, protein: 12.7, fat: 11.5, carbs: 0.7 }, piece: 55 },
  { name: 'Молоко 2.5%', aliases: ['молоко', 'молока', 'молоком'], per100: { calories: 52, protein: 2.8, fat: 2.5, carbs: 4.7 }, piece: 250 },
  { name: 'Кефир 2.5%', aliases: ['кефир', 'кефира', 'кефиром'], per100: { calories: 50, protein: 2.9, fat: 2.5, carbs: 4 }, piece: 250 },
  { name: 'Творог 5%', aliases: ['творог', 'творога', 'творогом', 'творожок'], per100: { calories: 121, protein: 17, fat: 5, carbs: 1.8 }, piece: 150 },
  { name: 'Сыр', aliases: ['сыр', 'сыра', 'сыром', 'сыр российский'], per100: { calories: 364, protein: 24, fat: 30, carbs: 0 }, piece: 30 },
  { name: 'Сметана 20%', aliases: ['сметана', 'сметаны', 'сметаной'], per100: { calories: 206, protein: 2.8, fat: 20, carbs: 3.2 }, piece: 30 },
  { name: 'Йогурт натуральный', aliases: ['йогурт', 'йогурта', 'йогуртом'], per100: { calories: 66, protein: 5, fat: 3.2, carbs: 3.5 }, piece: 125 },
  { name: 'Масло сливочное', aliases: ['масло сливочное', 'сливочное масло', 'масло'], per100: { calories: 748, protein: 0.5, fat: 82.5, carbs: 0.8 }, piece: 10 },

  // --- Хлеб, крупы, гарниры ---
  { name: 'Хлеб белый', aliases: ['хлеб', 'хлеба', 'тост', 'тоста', 'тосты', 'батон', 'булка'], per100: { calories: 265, protein: 8, fat: 3.2, carbs: 49 }, piece: 25 },
  { name: 'Хлеб чёрный', aliases: ['хлеб чёрный', 'чёрный хлеб', 'ржаной хлеб', 'бородинский'], per100: { calories: 214, protein: 6.6, fat: 1.2, carbs: 41 }, piece: 25 },
  { name: 'Гречка варёная', aliases: ['гречка', 'гречки', 'гречкой', 'гречневая каша', 'греча'], per100: { calories: 110, protein: 4.2, fat: 1.1, carbs: 21 }, piece: 200 },
  { name: 'Рис варёный', aliases: ['рис', 'риса', 'рисом', 'рисовая каша'], per100: { calories: 116, protein: 2.2, fat: 0.5, carbs: 25 }, piece: 200 },
  { name: 'Макароны варёные', aliases: ['макароны', 'паста', 'спагетти', 'вермишель'], per100: { calories: 112, protein: 3.5, fat: 0.4, carbs: 23 }, piece: 200 },
  { name: 'Овсяная каша на воде', aliases: ['овсянка', 'овсянки', 'овсяная каша', 'геркулес', 'овсяноблин'], per100: { calories: 88, protein: 3, fat: 1.7, carbs: 15 }, piece: 220 },
  { name: 'Картофель варёный', aliases: ['картофель', 'картошка', 'картошки', 'пюре', 'картофельное пюре'], per100: { calories: 82, protein: 2, fat: 0.4, carbs: 17 }, piece: 200 },
  { name: 'Картофель жареный', aliases: ['жареная картошка', 'картошка жареная', 'картофель фри', 'фри'], per100: { calories: 192, protein: 2.8, fat: 9.5, carbs: 23 }, piece: 200 },

  // --- Мясо, рыба, птица ---
  { name: 'Куриная грудка', aliases: ['курица', 'куриная грудка', 'грудка', 'курицы', 'куриное филе', 'филе курицы'], per100: { calories: 113, protein: 23.6, fat: 1.9, carbs: 0.4 }, piece: 150 },
  { name: 'Говядина', aliases: ['говядина', 'говядины', 'мясо', 'мяса'], per100: { calories: 187, protein: 18.9, fat: 12.4, carbs: 0 }, piece: 150 },
  { name: 'Свинина', aliases: ['свинина', 'свинины'], per100: { calories: 259, protein: 16, fat: 21.6, carbs: 0 }, piece: 150 },
  { name: 'Котлета', aliases: ['котлета', 'котлеты', 'котлету', 'котлет'], per100: { calories: 221, protein: 14, fat: 16, carbs: 6 }, piece: 90 },
  { name: 'Лосось', aliases: ['лосось', 'лосося', 'сёмга', 'семга', 'красная рыба'], per100: { calories: 208, protein: 20, fat: 13, carbs: 0 }, piece: 150 },
  { name: 'Рыба (треска)', aliases: ['рыба', 'рыбы', 'треска', 'минтай', 'хек'], per100: { calories: 78, protein: 17.7, fat: 0.7, carbs: 0 }, piece: 150 },
  { name: 'Сосиска', aliases: ['сосиска', 'сосиски', 'сарделька', 'сардельки'], per100: { calories: 266, protein: 10, fat: 24, carbs: 1.6 }, piece: 50 },
  { name: 'Колбаса варёная', aliases: ['колбаса', 'колбасы', 'докторская'], per100: { calories: 257, protein: 12.8, fat: 22.2, carbs: 1.5 }, piece: 30 },
  { name: 'Бекон', aliases: ['бекон', 'бекона'], per100: { calories: 500, protein: 23, fat: 45, carbs: 0 }, piece: 20 },

  // --- Супы и блюда ---
  { name: 'Борщ', aliases: ['борщ', 'борща', 'борщом'], per100: { calories: 49, protein: 1.8, fat: 2.6, carbs: 4.6 }, piece: 300 },
  { name: 'Суп куриный', aliases: ['суп', 'супа', 'супом', 'куриный суп', 'бульон'], per100: { calories: 36, protein: 2.5, fat: 1.5, carbs: 3 }, piece: 300 },
  { name: 'Щи', aliases: ['щи', 'щей'], per100: { calories: 40, protein: 1.5, fat: 2, carbs: 4 }, piece: 300 },
  { name: 'Плов', aliases: ['плов', 'плова', 'пловом'], per100: { calories: 187, protein: 7, fat: 8, carbs: 22 }, piece: 250 },
  { name: 'Пельмени', aliases: ['пельмени', 'пельменей', 'пельмешки'], per100: { calories: 248, protein: 11, fat: 12, carbs: 24 }, piece: 12 },
  { name: 'Блины', aliases: ['блин', 'блины', 'блинов', 'блинчики'], per100: { calories: 233, protein: 6, fat: 12, carbs: 26 }, piece: 50 },
  { name: 'Сырники', aliases: ['сырник', 'сырники', 'сырников'], per100: { calories: 220, protein: 18, fat: 11, carbs: 18 }, piece: 70 },
  { name: 'Пицца', aliases: ['пицца', 'пиццы', 'пиццу'], per100: { calories: 266, protein: 11, fat: 10, carbs: 33 }, piece: 120 },
  { name: 'Бургер', aliases: ['бургер', 'бургера', 'гамбургер', 'чизбургер'], per100: { calories: 250, protein: 13, fat: 12, carbs: 22 }, piece: 200 },
  { name: 'Салат овощной', aliases: ['салат', 'салата', 'овощной салат'], per100: { calories: 70, protein: 1.3, fat: 5, carbs: 5 }, piece: 150 },
  { name: 'Салат оливье', aliases: ['оливье', 'салат оливье'], per100: { calories: 198, protein: 5.5, fat: 16, carbs: 7.8 }, piece: 150 },

  // --- Овощи ---
  { name: 'Помидор', aliases: ['помидор', 'помидоры', 'томат', 'томаты'], per100: { calories: 20, protein: 1.1, fat: 0.2, carbs: 3.7 }, piece: 100 },
  { name: 'Огурец', aliases: ['огурец', 'огурцы', 'огурца'], per100: { calories: 15, protein: 0.8, fat: 0.1, carbs: 2.8 }, piece: 100 },
  { name: 'Морковь', aliases: ['морковь', 'моркови', 'морковка'], per100: { calories: 35, protein: 1.3, fat: 0.1, carbs: 6.9 }, piece: 80 },
  { name: 'Капуста', aliases: ['капуста', 'капусты'], per100: { calories: 28, protein: 1.8, fat: 0.1, carbs: 4.7 }, piece: 100 },
  { name: 'Авокадо', aliases: ['авокадо'], per100: { calories: 160, protein: 2, fat: 14.7, carbs: 8.5 }, piece: 200 },

  // --- Фрукты ---
  { name: 'Банан', aliases: ['банан', 'бананы', 'банана'], per100: { calories: 95, protein: 1.5, fat: 0.2, carbs: 21 }, piece: 120 },
  { name: 'Яблоко', aliases: ['яблоко', 'яблоки', 'яблока', 'яблок'], per100: { calories: 47, protein: 0.4, fat: 0.4, carbs: 9.8 }, piece: 150 },
  { name: 'Апельсин', aliases: ['апельсин', 'апельсины', 'апельсина'], per100: { calories: 43, protein: 0.9, fat: 0.2, carbs: 8.1 }, piece: 150 },
  { name: 'Мандарин', aliases: ['мандарин', 'мандарины', 'мандаринов'], per100: { calories: 38, protein: 0.8, fat: 0.2, carbs: 7.5 }, piece: 60 },
  { name: 'Груша', aliases: ['груша', 'груши', 'грушу'], per100: { calories: 47, protein: 0.4, fat: 0.3, carbs: 10.3 }, piece: 150 },
  { name: 'Виноград', aliases: ['виноград', 'винограда'], per100: { calories: 65, protein: 0.6, fat: 0.2, carbs: 16.8 }, piece: 100 },
  { name: 'Ягоды', aliases: ['ягоды', 'ягод', 'клубника', 'малина', 'черника', 'голубика'], per100: { calories: 44, protein: 0.8, fat: 0.4, carbs: 8 }, piece: 100 },

  // --- Орехи, снеки, сладкое ---
  { name: 'Орехи грецкие', aliases: ['орехи', 'орех', 'грецкие орехи', 'грецкий орех'], per100: { calories: 654, protein: 15, fat: 65, carbs: 14 }, piece: 30 },
  { name: 'Миндаль', aliases: ['миндаль', 'миндаля'], per100: { calories: 645, protein: 18.6, fat: 53.7, carbs: 13 }, piece: 30 },
  { name: 'Шоколад молочный', aliases: ['шоколад', 'шоколада', 'шоколадка'], per100: { calories: 535, protein: 7.7, fat: 30, carbs: 58 }, piece: 25 },
  { name: 'Печенье', aliases: ['печенье', 'печенья', 'печеньки'], per100: { calories: 417, protein: 7.5, fat: 11.8, carbs: 74 }, piece: 15 },
  { name: 'Конфета', aliases: ['конфета', 'конфеты', 'конфет'], per100: { calories: 453, protein: 4, fat: 20, carbs: 65 }, piece: 12 },
  { name: 'Мёд', aliases: ['мёд', 'мед', 'меда', 'мёда'], per100: { calories: 329, protein: 0.8, fat: 0, carbs: 81 }, piece: 20 },
  { name: 'Сахар', aliases: ['сахар', 'сахара'], per100: { calories: 399, protein: 0, fat: 0, carbs: 99.7 }, piece: 5 },
  { name: 'Чипсы', aliases: ['чипсы', 'чипсов'], per100: { calories: 526, protein: 5.5, fat: 30, carbs: 53 }, piece: 50 },

  // --- Напитки ---
  { name: 'Кофе с молоком', aliases: ['кофе с молоком', 'латте', 'капучино', 'кофе'], per100: { calories: 30, protein: 1.5, fat: 1.2, carbs: 3.5 }, piece: 200 },
  { name: 'Чай без сахара', aliases: ['чай', 'чая', 'чаю'], per100: { calories: 1, protein: 0, fat: 0, carbs: 0.2 }, piece: 200 },
  { name: 'Сок апельсиновый', aliases: ['сок', 'сока', 'апельсиновый сок'], per100: { calories: 45, protein: 0.7, fat: 0.2, carbs: 10.4 }, piece: 200 },
  { name: 'Кола', aliases: ['кола', 'колы', 'газировка', 'пепси', 'кока-кола'], per100: { calories: 42, protein: 0, fat: 0, carbs: 10.6 }, piece: 330 },
];
