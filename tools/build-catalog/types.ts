// Общий тип продукта на входе пайплайна (до записи в SQLite).
export interface ProductSeed {
  name: string;
  per100: { calories: number; protein: number; fat: number; carbs: number; fiber: number };
  pieceG?: number;
  barcode?: string | null;
  source: 'usda' | 'off' | 'seed';
  sourceId?: string | null;
  isIngredient: boolean;
  aliases: string[]; // нормализованные формы (lower, ё->е) для поиска
}
