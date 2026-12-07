export type CatColor =
  // 1-8: Basic cats (Levels 1-8)
  | 'turquoise'
  | 'yellow'
  | 'orange'
  | 'purple'
  | 'pink'
  | 'blue'
  | 'green'
  | 'red'
  // 9-20: Row 2
  | 'celeste'
  | 'lila'
  | 'fucsia'
  | 'coral'
  | 'magenta'
  | 'salmon'
  | 'menta'
  | 'aguamarina'
  | 'verde_lima'
  | 'oliva'
  | 'esmeralda'
  // 20-28: Special patterns (formerly 51-59)
  | 'calico'
  | 'siames'
  | 'carey'
  | 'cafe_con_leche'
  | 'arcoiris'
  | 'galaxia'
  | 'menta_chocolate'
  | 'cereza'
  | 'amarillo_neon'
  // 60-89: 30 Original Costumed & Expressive Cats
  | 'pirata'
  | 'mago'
  | 'astronauta'
  | 'ninja'
  | 'chef'
  | 'rey'
  | 'caballero'
  | 'vampiro'
  | 'momia'
  | 'robot'
  | 'rockstar'
  | 'payaso'
  | 'vaquero'
  | 'sirena'
  | 'unicornio'
  | 'samurai'
  | 'detective'
  | 'medico'
  | 'bombero'
  | 'piloto'
  | 'hada'
  | 'brujita'
  | 'diablillo'
  | 'angel'
  | 'zombie'
  | 'cyberpunk'
  | 'princesa_pop'
  | 'vikingo'
  | 'sushi_chef'
  | 'dragon';

export interface CatSpecies {
  id: CatColor;
  name: string;
  hex: number;
  index: number; // 1..59
  isBasic: boolean;
}

export const CAT_CATALOG: CatSpecies[] = [
  // Row 1 (1-8: Basic)
  { id: 'turquoise', name: 'Turquesa', hex: 0x4de0d0, index: 1, isBasic: true },
  { id: 'yellow', name: 'Amarillo', hex: 0xffd942, index: 2, isBasic: true },
  { id: 'orange', name: 'Naranja', hex: 0xff9b35, index: 3, isBasic: true },
  { id: 'purple', name: 'Morado', hex: 0xb16ef5, index: 4, isBasic: true },
  { id: 'pink', name: 'Rosa', hex: 0xff8bb7, index: 5, isBasic: true },
  { id: 'blue', name: 'Azul', hex: 0x5dbbff, index: 6, isBasic: true },
  { id: 'green', name: 'Verde', hex: 0x7ad647, index: 7, isBasic: true },
  { id: 'red', name: 'Rojo', hex: 0xf44949, index: 8, isBasic: true },
  // Row 2 (9-20)
  { id: 'celeste', name: 'Celeste', hex: 0xa8d8e9, index: 9, isBasic: false },
  { id: 'lila', name: 'Lila', hex: 0xce99e1, index: 10, isBasic: false },
  { id: 'fucsia', name: 'Fucsia', hex: 0xf24092, index: 11, isBasic: false },
  { id: 'coral', name: 'Coral', hex: 0xfb7469, index: 12, isBasic: false },
  { id: 'magenta', name: 'Magenta', hex: 0xd835a2, index: 13, isBasic: false },
  { id: 'salmon', name: 'Salmón', hex: 0xfe9884, index: 14, isBasic: false },
  { id: 'menta', name: 'Menta', hex: 0xa2edb8, index: 15, isBasic: false },
  { id: 'aguamarina', name: 'Aguamarina', hex: 0x6ef8bd, index: 16, isBasic: false },
  { id: 'verde_lima', name: 'Verde Lima', hex: 0xa1e23f, index: 17, isBasic: false },
  { id: 'oliva', name: 'Oliva', hex: 0x8d9635, index: 18, isBasic: false },
  { id: 'esmeralda', name: 'Esmeralda', hex: 0x03a85b, index: 19, isBasic: false },
  // Special patterns (20-28)
  { id: 'calico', name: 'Calicó', hex: 0xf4a261, index: 20, isBasic: false },
  { id: 'siames', name: 'Siamés', hex: 0x8b6f5c, index: 21, isBasic: false },
  { id: 'carey', name: 'Carey', hex: 0xbb8150, index: 22, isBasic: false },
  { id: 'cafe_con_leche', name: 'Café con Leche', hex: 0xd8ad83, index: 23, isBasic: false },
  { id: 'arcoiris', name: 'Arcoíris', hex: 0xfbda3e, index: 24, isBasic: false },
  { id: 'galaxia', name: 'Galaxia', hex: 0x8850bf, index: 25, isBasic: false },
  { id: 'menta_chocolate', name: 'Menta Chocolate', hex: 0x93ebb4, index: 26, isBasic: false },
  { id: 'cereza', name: 'Cereza', hex: 0xe11a51, index: 27, isBasic: false },
  { id: 'amarillo_neon', name: 'Amarillo Neón', hex: 0xeafd24, index: 28, isBasic: false },
  // 29-43: Costumed & Expressive Cats (Set 1)
  { id: 'pirata', name: 'Pirata', hex: 0xfbbc7d, index: 29, isBasic: false },
  { id: 'mago', name: 'Mago', hex: 0x4b7bec, index: 30, isBasic: false },
  { id: 'astronauta', name: 'Astronauta', hex: 0xf9b981, index: 31, isBasic: false },
  { id: 'ninja', name: 'Ninja', hex: 0xe96c63, index: 32, isBasic: false },
  { id: 'chef', name: 'Chef', hex: 0xfcbf82, index: 33, isBasic: false },
  { id: 'rey', name: 'Rey', hex: 0x9b59b6, index: 34, isBasic: false },
  { id: 'caballero', name: 'Caballero', hex: 0xb0bec5, index: 35, isBasic: false },
  { id: 'vampiro', name: 'Vampiro', hex: 0xc0392b, index: 36, isBasic: false },
  { id: 'momia', name: 'Momia', hex: 0xcebc99, index: 37, isBasic: false },
  { id: 'robot', name: 'Robot', hex: 0x54d5cd, index: 38, isBasic: false },
  { id: 'rockstar', name: 'Rockstar', hex: 0xff3fbf, index: 39, isBasic: false },
  { id: 'payaso', name: 'Payaso', hex: 0xff6b35, index: 40, isBasic: false },
  { id: 'vaquero', name: 'Vaquero', hex: 0xda8452, index: 41, isBasic: false },
  { id: 'sirena', name: 'Sirena', hex: 0x4de0d0, index: 42, isBasic: false },
  { id: 'unicornio', name: 'Unicornio', hex: 0xe4b5c4, index: 43, isBasic: false },
  // 44-58: Costumed & Expressive Cats (Set 2)
  { id: 'samurai', name: 'Samurái', hex: 0xf0a248, index: 44, isBasic: false },
  { id: 'detective', name: 'Detective', hex: 0xc29a75, index: 45, isBasic: false },
  { id: 'medico', name: 'Médico', hex: 0xf1a2ac, index: 46, isBasic: false },
  { id: 'bombero', name: 'Bombero', hex: 0xef9b2d, index: 47, isBasic: false },
  { id: 'piloto', name: 'Piloto', hex: 0xe8a555, index: 48, isBasic: false },
  { id: 'hada', name: 'Hada', hex: 0xd9c2ef, index: 49, isBasic: false },
  { id: 'brujita', name: 'Brujita', hex: 0x794399, index: 50, isBasic: false },
  { id: 'diablillo', name: 'Diablillo', hex: 0xcb3545, index: 51, isBasic: false },
  { id: 'angel', name: 'Ángel', hex: 0x90e0ef, index: 52, isBasic: false },
  { id: 'zombie', name: 'Zombie', hex: 0xaddcbd, index: 53, isBasic: false },
  { id: 'cyberpunk', name: 'Cyberpunk', hex: 0x00d2ff, index: 54, isBasic: false },
  { id: 'princesa_pop', name: 'Princesa Pop', hex: 0xfd83be, index: 55, isBasic: false },
  { id: 'vikingo', name: 'Vikingo', hex: 0xe7b77e, index: 56, isBasic: false },
  { id: 'sushi_chef', name: 'Sushi Chef', hex: 0xf8a354, index: 57, isBasic: false },
  { id: 'dragon', name: 'Dragón', hex: 0xf16333, index: 58, isBasic: false },
];

export const CAT_IDS: CatColor[] = CAT_CATALOG.map((c) => c.id);

export const CAT_HEX: Record<CatColor, number> = Object.fromEntries(
  CAT_CATALOG.map((c) => [c.id, c.hex])
) as Record<CatColor, number>;

export const CAT_MAP: Record<CatColor, CatSpecies> = Object.fromEntries(
  CAT_CATALOG.map((c) => [c.id, c])
) as Record<CatColor, CatSpecies>;

/**
 * Levels 1-8 use the 8 basic cats.
 * Level 9 introduces cat #9 (9 random species), Level 10 adds cat #10 (10 random species), etc.
 */
export function getUnlockedCatsForLevel(levelId: number): CatColor[] {
  const count = levelId <= 8 ? 8 : Math.min(levelId, CAT_IDS.length);
  return CAT_IDS.slice(0, count);
}

export type TetrominoType = 'I' | 'O' | 'T' | 'L' | 'J' | 'S' | 'Z';

export const BOARD_COLS = 6;
export const BOARD_ROWS = 13;

export const GAME_WIDTH = 450;
export const GAME_HEIGHT = 800;

export interface TetrominoDef {
  type: TetrominoType;
  color: CatColor;
  matrix: number[][];
}

export const TETROMINOES: Record<TetrominoType, TetrominoDef> = {
  I: {
    type: 'I',
    color: 'turquoise',
    matrix: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  },
  O: {
    type: 'O',
    color: 'yellow',
    matrix: [
      [1, 1],
      [1, 1],
    ],
  },
  T: {
    type: 'T',
    color: 'purple',
    matrix: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  L: {
    type: 'L',
    color: 'orange',
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  J: {
    type: 'J',
    color: 'blue',
    matrix: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  S: {
    type: 'S',
    color: 'green',
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
  },
  Z: {
    type: 'Z',
    color: 'red',
    matrix: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
  },
};

export const TETROMINO_TYPES: TetrominoType[] = ['I', 'O', 'T', 'L', 'J', 'S', 'Z'];

export interface LevelConfig {
  id: number;
  name: string;
  targetCat: CatColor;
  targetCatCount: number;
  targetLines: number;
  dropIntervalMs: number;
  badgeType: 'paw' | 'yarn';
  starThresholds: [number, number, number];
}

export const LEVELS: LevelConfig[] = CAT_CATALOG.map((cat, idx) => {
  const id = idx + 1;
  const targetCatCount = 4 + Math.floor(idx / 6);
  const targetLines = 4 + Math.floor(idx / 2);
  const dropIntervalMs = Math.max(250, Math.round(780 - idx * 9));
  const baseScore = 300 + idx * 180;
  return {
    id,
    name: `Gato ${cat.name}`,
    targetCat: cat.id,
    targetCatCount,
    targetLines,
    dropIntervalMs,
    badgeType: id % 4 === 0 ? 'yarn' : 'paw',
    starThresholds: [baseScore, Math.round(baseScore * 1.8), Math.round(baseScore * 2.8)],
  };
});

export interface ShopTheme {
  id: string;
  name: string;
  cost: number;
  bgTop: number;
  bgBottom: number;
  bgColor: number;
  gridColor: number;
  frameColor: number;
}

export const SHOP_THEMES: ShopTheme[] = [
  {
    id: 'navy',
    name: 'Algodón Pastel',
    cost: 0,
    bgTop: 0xffdfef,
    bgBottom: 0xdff2ff,
    bgColor: 0xf7e6f7,
    gridColor: 0xebd6f2,
    frameColor: 0xff8bb7,
  },
  {
    id: 'berry',
    name: 'Durazno & Lila',
    cost: 4,
    bgTop: 0xffe6d6,
    bgBottom: 0xeedfff,
    bgColor: 0xfbe5ef,
    gridColor: 0xf2d0e4,
    frameColor: 0xb983ff,
  },
  {
    id: 'mint',
    name: 'Menta & Crema',
    cost: 8,
    bgTop: 0xd9faec,
    bgBottom: 0xfff5d8,
    bgColor: 0xe4fbf0,
    gridColor: 0xc9ece0,
    frameColor: 0x56d896,
  },
];
