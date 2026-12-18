export type CatBreedId =
  | 'tabby'
  | 'orange'
  | 'calico'
  | 'tortoiseshell'
  | 'tuxedo'
  | 'white'
  | 'black';

export type CatPose = 'idle' | 'happy' | 'eating' | 'sleeping' | 'playful';

export type CatGrowthStage = 'kitten' | 'junior' | 'adult';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export type TimeOverride = 'auto' | TimeOfDay;

export type WeatherMode = 'clear' | 'rain' | 'sakura' | 'fireflies';

export type RoomThemeId =
  | 'warm-wood'
  | 'taiwan-retro'
  | 'cat-cafe'
  | 'sunlit-conservatory';

export type AmbientAudioMode = 'off' | 'musicbox' | 'rain' | 'both';

export type DailyGoalId = 'interact' | 'care' | 'photo';

export interface DailyProgress {
  dateKey: string;
  completedIds: DailyGoalId[];
  claimedIds: DailyGoalId[];
}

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
  appearanceOverride?: 'auto' | 'kitten';
  appearanceUpdatedAt?: number;
  nameUpdatedAt?: number;
  lastPetXpAt?: number;
  lastPetFishAt?: number;
  lastCareRewardAt?: number;
  lastPlayRewardAt?: number;
  lastFreeFeedXpAt?: number;
  claimedIntimacyLevel?: number;
  claimedStarlightCount?: number;
  equippedAccessories: string[];
  accessoriesUpdatedAt?: number;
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

export interface PublicCatSnapshot {
  id: string;
  breed: CatBreedId;
  name: string;
  intimacyXp: number;
  appearanceOverride?: 'auto' | 'kitten';
  equippedAccessories: string[];
}

export interface PublicHouseSnapshot {
  houseCode: string;
  ownerUid?: string;
  ownerName: string;
  greeting: string;
  roomTheme: RoomThemeId;
  weather: WeatherMode;
  placedFurniture: string[];
  furnitureLayout?: Record<string, FurniturePlacement>;
  activeCat: PublicCatSnapshot;
  companions: PublicCatSnapshot[];
  updatedAt: number;
  isNpc?: boolean;
}

export interface GuestbookEntry {
  id: string;
  visitorName: string;
  visitorHouseCode?: string;
  visitorCat?: PublicCatSnapshot;
  message: string;
  sticker: string;
  giftFish: number;
  createdAt: number;
}

export interface LiveVisitorPresence {
  id: string;
  visitorUid?: string;
  visitorName: string;
  visitorHouseCode?: string;
  cat: PublicCatSnapshot;
  enteredAt: number;
  lastSeenAt: number;
}

export interface VisitLogEntry {
  id: string;
  visitorName: string;
  visitorHouseCode?: string;
  catName: string;
  catBreed: CatBreedId;
  visitedAt: number;
  message?: string;
}

export interface HouseVisitStats {
  todayDate: string; // YYYY-MM-DD (UTC+8 Taipei time)
  todayCount: number;
  totalCount: number;
  updatedAt: number;
}

export interface VisitProgress {
  dateKey: string;
  visitedKeys: string[];
}

export interface SaveData {
  version: 1;
  fishCoins: number;
  totalFishEarned: number;
  activeCatId: string | null;
  cats: CatRecord[];
  removedCatIds?: string[];
  unlockedAccessories: string[];
  unlockedFurniture: string[];
  placedFurniture: string[];
  furnitureLayout?: Record<string, FurniturePlacement>;
  furnitureUpdatedAt?: number;
  unlockedRooms?: RoomThemeId[];
  activeRoom?: RoomThemeId;
  roomUpdatedAt?: number;
  showCompanions?: boolean;
  weather?: WeatherMode;
  companionDays?: number;
  lastVisitDateKey?: string;
  dailyProgress?: DailyProgress;
  ownerNickname?: string;
  houseCode?: string;
  hasCustomizedHouseCode?: boolean;
  houseGreeting?: string;
  housePublic?: boolean;
  visitProgress?: VisitProgress;
  guestbook?: GuestbookEntry[];
  claimedGuestbookIds?: string[];
  deletedGuestbookIds?: string[];
  visitLogs?: VisitLogEntry[];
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

export interface LiveCatSnapshot {
  cat: CatRecord;
  pose: CatPose;
  xPct: number;
  bottomPct: number;
  scale: number;
  surface?: 'floor' | 'windowsill';
  sillImgX?: number;
  facingRight: boolean;
  isInsideBox: boolean;
  isKitten?: boolean;
  hasSunlitAura: boolean;
  hasStarlightAura?: boolean;
  isChubbyOrange: boolean;
  hasNightEyes: boolean;
}

export interface LiveSceneSnapshot {
  stageWidth: number;
  stageHeight: number;
  viewportWidth: number;
  weather: WeatherMode;
  roomTheme?: RoomThemeId;
  active: LiveCatSnapshot | null;
  companions: LiveCatSnapshot[];
}
