export type CatBreedId =
  | 'tabby'
  | 'orange'
  | 'calico'
  | 'tortoiseshell'
  | 'tuxedo'
  | 'white'
  | 'black';

export type CatPose = 'idle' | 'happy' | 'eating' | 'sleeping' | 'playful';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export type TimeOverride = 'auto' | TimeOfDay;

export type PetZone = 'head' | 'back' | 'belly';

export type CareActionType = 'water' | 'litter' | 'brush';

export type MoodStatus =
  | 'content'
  | 'purring'
  | 'happy'
  | 'hungry'
  | 'hiding-box'
  | 'sulking'
  | 'sleepy'
  | 'airplane-ears'
  | 'belly-trust'
  | 'sunlit-aura'
  | 'night-eyes';

export interface CatStats {
  hunger: number; // 0..100
  mood: number; // 0..100
  cleanliness: number; // 0..100
  energy: number; // 0..100
}

export interface GiftRecord {
  id: string;
  name: string;
  emoji: string;
  description: string;
  receivedAt: number;
  fromCatId: string;
  fromCatName: string;
}

export interface CatRecord {
  id: string;
  breed: CatBreedId;
  name: string;
  adoptedAt: number;
  updatedAt: number;
  lastSimulatedAt: number;
  lastFedAt: number;
  lastPettedAt: number;
  recentSnackBoost: number; // 0..100, decays over time (triggers chubby orange egg)
  stats: CatStats;
  intimacyXp: number;
  equippedAccessories: string[];
  gifts: GiftRecord[];
}

export interface DiaryEntry {
  id: string;
  catId: string;
  catName: string;
  breed: CatBreedId;
  timestamp: number;
  timeOfDay: TimeOfDay;
  tag: string;
  content: string;
}

export interface FurniturePlacement {
  /** For windowsill items (succulent-pot): room image imgX (365..895). For floor items: stage center xPct (8..92). */
  x: number;
  /** For floor items: stage bottomPct (5..22). Ignored for windowsill items. */
  y: number;
}

export interface SaveData {
  version: 1;
  fishCoins: number;
  totalFishEarned: number;
  activeCatId: string | null;
  cats: CatRecord[];
  unlockedAccessories: string[];
  unlockedFurniture: string[];
  placedFurniture: string[];
  furnitureLayout?: Record<string, FurniturePlacement>;
  diary: DiaryEntry[];
  lampOn: boolean;
  lastUpdatedAt: number;
}

export interface PolaroidRecord {
  id: string;
  catId: string;
  catName: string;
  breed: CatBreedId;
  caption: string;
  timeOfDay: TimeOfDay;
  createdAt: number;
  blob: Blob;
}

export interface TransientAction {
  pose: CatPose;
  until: number;
  reason?: string;
}
