import { BREEDS } from '../data/breeds';
import { getCatGrowthInfo, KITTEN_QUOTES } from '../data/growth';
import { getIntimacyInfo, SOULMATE_QUOTES } from '../data/intimacy';
import type {
  CatPose,
  CatRecord,
  MoodStatus,
  TimeOfDay,
  TransientAction,
} from '../data/types';

export const MIN_STAT_FLOOR = 8; // 零壓力療癒保底：數值永遠不會歸零，絕不死亡或生病

export function clampStat(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val * 10) / 10));
}

/**
 * 依真實離線時間進行溫和的零壓力數值演進（約 12-24 小時才需照料一次）。
 * 無論離線幾天，最低保留 MIN_STAT_FLOOR，絕不生病、絕不死亡。
 */
export function simulateElapsedTime(
  cat: CatRecord,
  nowMs: number,
  timeOfDay: TimeOfDay,
  lampOn = true,
): { cat: CatRecord; elapsedHours: number } {
  const prevMs = cat.lastSimulatedAt || cat.updatedAt || nowMs;
  const elapsedMs = Math.max(0, nowMs - prevMs);
  const elapsedHours = elapsedMs / (1000 * 60 * 60);

  if (elapsedHours < 0.02) {
    return { cat, elapsedHours: 0 };
  }

  // Gentle decay rates so 12-24 hours feels natural and zero-stress
  const hungerDecay = elapsedHours * 3.1;
  const cleanDecay = elapsedHours * 1.7;
  const moodDecay = elapsedHours * 2.0;

  // Cats rest peacefully when lamp is off, when you're away, or at night, so energy recovers
  const energyDelta = !lampOn
    ? elapsedHours * 8.5
    : timeOfDay === 'night' || elapsedHours >= 2
      ? elapsedHours * 5.5
      : -elapsedHours * 1.4;

  // Orange chubby boost gently settles after ~6 hours
  const snackDecay = elapsedHours * 14;

  const nextStats = {
    hunger: clampStat(cat.stats.hunger - hungerDecay, MIN_STAT_FLOOR, 100),
    cleanliness: clampStat(cat.stats.cleanliness - cleanDecay, MIN_STAT_FLOOR, 100),
    mood: clampStat(cat.stats.mood - moodDecay, MIN_STAT_FLOOR, 100),
    energy: clampStat(cat.stats.energy + energyDelta, 15, 100),
  };

  return {
    elapsedHours,
    cat: {
      ...cat,
      stats: nextStats,
      recentSnackBoost: clampStat(cat.recentSnackBoost - snackDecay, 0, 100),
      lastSimulatedAt: nowMs,
      updatedAt: Math.max(cat.updatedAt, nowMs),
    },
  };
}

export interface CatDisplayState {
  pose: CatPose;
  moodStatus: MoodStatus;
  isChubbyOrange: boolean;
  hasSunlitAura: boolean;
  hasStarlightAura: boolean;
  hasNightEyes: boolean;
  isHidingInBox: boolean;
  statusLabel: string;
  quote: string;
}

export function resolveCatDisplayState(
  cat: CatRecord,
  timeOfDay: TimeOfDay,
  lampOn: boolean,
  transientAction: TransientAction | null,
  nowMs: number,
  hasBoxPlaced: boolean,
): CatDisplayState {
  const breed = BREEDS[cat.breed];
  const { level } = getIntimacyInfo(cat.intimacyXp);
  const growth = getCatGrowthInfo(cat);

  // Orange cat chubby egg: full belly + recent snacking
  const isChubbyOrange =
    cat.breed === 'orange' && cat.stats.hunger >= 85 && cat.recentSnackBoost >= 18;

  // White cat sunlit aura egg: high cleanliness during morning/afternoon
  const hasSunlitAura =
    cat.breed === 'white' &&
    cat.stats.cleanliness >= 80 &&
    (timeOfDay === 'morning' || timeOfDay === 'afternoon');

  const isTransientActive = transientAction !== null && transientAction.until > nowMs;

  let pose: CatPose = 'idle';
  let moodStatus: MoodStatus = 'content';
  let isHidingInBox = false;
  let statusLabel = '悠哉陪伴中';
  const defaultQuotePool = growth.isKittenAppearance
    ? [...KITTEN_QUOTES, ...breed.idleQuotes]
    : level >= 5
      ? [...breed.idleQuotes, ...SOULMATE_QUOTES]
      : breed.idleQuotes;
  let quote = defaultQuotePool[Math.floor(nowMs / 15000) % defaultQuotePool.length];

  if (isTransientActive && transientAction) {
    pose = transientAction.pose;
    if (transientAction.reason === 'eating') {
      moodStatus = 'happy';
      statusLabel = '開心享用美食';
      quote = isChubbyOrange
        ? breed.specialQuotes[0]
        : '「啊姆啊姆⋯⋯好好吃喔！謝謝主人！」';
    } else if (transientAction.reason === 'airplane-ears') {
      moodStatus = 'airplane-ears';
      statusLabel = '害羞飛機耳（再熟一點就可以摸肚肚喔）';
      quote = '「唔⋯⋯肚子還有一點害羞，等親密度 Lv.3 再給你翻肚喔！」';
    } else if (transientAction.reason === 'belly-trust') {
      moodStatus = 'belly-trust';
      statusLabel = '翻肚完全信任';
      quote = '「最喜歡你了⋯⋯軟綿綿的肚肚都交給你摸摸♪」';
    } else if (transientAction.reason === 'purring') {
      moodStatus = 'purring';
      statusLabel = cat.breed === 'tabby' ? '大聲呼嚕嚕♪' : '呼嚕滿足中';
      quote = breed.purrQuotes[Math.floor(nowMs / 4000) % breed.purrQuotes.length];
    } else if (transientAction.reason === 'playful') {
      moodStatus = 'happy';
      statusLabel = '玩得超開心';
      quote = '「喵哈哈！剛剛那一撲是不是超帥氣！」';
    }
  } else if (cat.stats.mood <= 25 && hasBoxPlaced) {
    pose = 'sleeping';
    moodStatus = 'hiding-box';
    isHidingInBox = true;
    statusLabel = '躲在紙箱裡探頭看你';
    quote = breed.sulkingQuotes[1] ?? breed.sulkingQuotes[0];
  } else if (cat.stats.mood <= 25) {
    pose = 'idle';
    moodStatus = 'sulking';
    statusLabel = '生悶氣撒嬌中（餵點零食或摸摸就哄好）';
    quote = breed.sulkingQuotes[0];
  } else if (cat.stats.hunger <= 25) {
    pose = 'idle';
    moodStatus = 'hungry';
    statusLabel = '肚子咕嚕叫討吃中';
    quote = breed.hungryQuotes[0];
  } else if (!lampOn || cat.stats.energy <= 28) {
    pose = 'sleeping';
    moodStatus = 'sleepy';
    statusLabel = !lampOn
      ? timeOfDay === 'night'
        ? '熄燈安穩睡覺中'
        : '拉簾午休打盹中'
      : '捲成毛球打盹中';
    quote = !lampOn
      ? timeOfDay === 'night'
        ? '「Zzz⋯⋯呼嚕⋯⋯晚安好夢進行中⋯⋯」'
        : '「拉上窗簾陪你一起午睡一下⋯⋯Zzz」'
      : '「Zzz⋯⋯呼嚕⋯⋯好夢進行中⋯⋯」';
  } else if (cat.stats.mood >= 85 && cat.stats.hunger >= 70) {
    pose = 'happy';
    moodStatus = 'happy';
    statusLabel = isChubbyOrange
      ? '幸福圓滾滾大橘'
      : hasSunlitAura
        ? '日光浴閃耀中'
        : '心情滿分療癒中';
    quote =
      (isChubbyOrange || hasSunlitAura) && breed.specialQuotes.length > 0
        ? breed.specialQuotes[0]
        : defaultQuotePool[Math.floor(nowMs / 15000) % defaultQuotePool.length];
  } else if (
    ((level >= 3 && cat.breed === 'calico') || level >= 6) &&
    cat.gifts.length > 0 &&
    cat.stats.mood >= 65
  ) {
    quote = breed.specialQuotes[0];
  }

  // Black cat night eyes egg: during night with lamp off while sleeping/idle
  const hasNightEyes =
    cat.breed === 'black' && timeOfDay === 'night' && !lampOn;
  const hasStarlightAura = level >= 7 && !isHidingInBox && cat.stats.mood > 25;

  if (hasNightEyes && !isTransientActive) {
    moodStatus = 'night-eyes';
    statusLabel = '黑貓夜光大眼彩蛋✨';
    quote = breed.specialQuotes[0];
  } else if (hasSunlitAura && !isTransientActive) {
    moodStatus = 'sunlit-aura';
  }

  return {
    pose,
    moodStatus,
    isChubbyOrange,
    hasSunlitAura,
    hasStarlightAura,
    hasNightEyes,
    isHidingInBox,
    statusLabel,
    quote,
  };
}
