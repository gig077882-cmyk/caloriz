// Курируемые рецепты блюд для фолбэка «по составу».
// items.product — точное имя продукта (FOODS.name / products.name); при сборке оно
// резолвится в product_id. Если продукт не найден — рецепт пропускается с предупреждением.
// yieldG — вес готового блюда (для нормировки на 100 г); если опущен — берётся сумма граммов.

export interface SeedRecipe {
  name: string;
  aliases: string[]; // как пользователь может назвать блюдо (нижний регистр)
  yieldG?: number;
  items: { product: string; grams: number }[];
}

export const RECIPES: SeedRecipe[] = [
  {
    name: 'Бутерброд с сыром',
    aliases: ['бутерброд с сыром', 'бутерброд', 'бутерброды', 'сэндвич с сыром'],
    yieldG: 65,
    items: [
      { product: 'Хлеб белый', grams: 25 },
      { product: 'Масло сливочное', grams: 10 },
      { product: 'Сыр', grams: 30 },
    ],
  },
  {
    name: 'Омлет из 2 яиц',
    aliases: ['омлет', 'омлета', 'омлетом', 'яичница'],
    yieldG: 160,
    items: [
      { product: 'Яйцо куриное', grams: 110 },
      { product: 'Молоко 2.5%', grams: 50 },
    ],
  },
  {
    name: 'Гречка с маслом',
    aliases: ['гречка с маслом', 'гречневая каша с маслом'],
    yieldG: 210,
    items: [
      { product: 'Гречка варёная', grams: 200 },
      { product: 'Масло сливочное', grams: 10 },
    ],
  },
];
