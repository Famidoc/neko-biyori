import { BREEDS, CALICO_GIFTS } from '../data/breeds';
import { getIntimacyInfo } from '../data/intimacy';
import { ACCESSORIES, FURNITURE, SNACKS } from '../data/shop';
import type {
  CareActionType,
  CatBreedId,
  CatRecord,
  DiaryEntry,
  FurniturePlacement,
  GiftRecord,
  PetZone,
  SaveData,
  TimeOfDay,
  TransientAction,
} from '../data/types';
import { clampStat } from './simulation';

export function createInitialSave(nowMs: number = Date.now()): SaveData {
  return {
    version: 1,
    fishCoins: 60, // 新手見面禮 60 小魚乾
    totalFishEarned: 60,
    activeCatId: null,
    cats: [],
    unlockedAccessories: [],
    unlockedFurniture: ['cardboard-box'], // 贈送一個溫馨小紙箱當初始傢俱
    placedFurniture: ['cardboard-box'],
    diary: [],
    lampOn: true,
    lastUpdatedAt: nowMs,
  };
}

export function getActiveCat(save: SaveData): CatRecord | null {
  if (!save.activeCatId) return save.cats[0] ?? null;
  return save.cats.find((c) => c.id === save.activeCatId) ?? save.cats[0] ?? null;
}

function replaceCat(save: SaveData, updated: CatRecord, nowMs: number): SaveData {
  return {
    ...save,
    cats: save.cats.map((c) => (c.id === updated.id ? updated : c)),
    lastUpdatedAt: nowMs,
  };
}

function prependDiary(diary: DiaryEntry[], entry: DiaryEntry): DiaryEntry[] {
  return [entry, ...diary].slice(0, 100);
}

export function adoptCat(
  save: SaveData,
  breed: CatBreedId,
  name: string,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): { save: SaveData; cat: CatRecord } {
  const cleanName = name.trim() || BREEDS[breed].name;
  const id = `cat-${breed}-${nowMs}`;
  const cat: CatRecord = {
    id,
    breed,
    name: cleanName,
    adoptedAt: nowMs,
    updatedAt: nowMs,
    lastSimulatedAt: nowMs,
    lastFedAt: nowMs,
    lastPettedAt: 0,
    recentSnackBoost: 0,
    stats: {
      hunger: 78,
      mood: 82,
      cleanliness: 88,
      energy: 90,
    },
    intimacyXp: 0,
    equippedAccessories: [],
    gifts: [],
  };

  const entry: DiaryEntry = {
    id: `diary-adopt-${nowMs}`,
    catId: id,
    catName: cleanName,
    breed,
    timestamp: nowMs,
    timeOfDay,
    tag: '領養紀念',
    content: `歡迎${cleanName}（${BREEDS[breed].name}）來到這個溫暖的窗邊小屋！這段療癒的日常故事正式開始了。`,
  };

  return {
    cat,
    save: {
      ...save,
      activeCatId: id,
      cats: [...save.cats, cat],
      diary: prependDiary(save.diary, entry),
      lastUpdatedAt: nowMs,
    },
  };
}

export function switchActiveCat(save: SaveData, catId: string, nowMs: number = Date.now()): SaveData {
  if (!save.cats.some((c) => c.id === catId)) return save;
  return {
    ...save,
    activeCatId: catId,
    lastUpdatedAt: nowMs,
  };
}

export interface PetResult {
  save: SaveData;
  transient: TransientAction;
  feedbackText: string;
  zoneOutcome: 'purr' | 'relax' | 'airplane-ears' | 'belly-trust';
  unlockedGift: GiftRecord | null;
  fishBonus: number;
}

export function petCat(
  save: SaveData,
  zone: PetZone,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
  giftRoll: number = Math.random(),
): PetResult | null {
  const cat = getActiveCat(save);
  if (!cat) return null;

  const breed = BREEDS[cat.breed];
  const { level } = getIntimacyInfo(cat.intimacyXp);

  // Night bonus for black cat
  const timeMult =
    cat.breed === 'black' && (timeOfDay === 'evening' || timeOfDay === 'night')
      ? breed.nightBonusMultiplier
      : 1.0;

  // Calico slow starter before Lv.2
  const starterMult = level === 1 ? breed.slowStarterMultiplier : 1.0;
  const xpMult = breed.petXpMultiplier * timeMult * starterMult;

  let moodDelta = 0;
  let xpDelta = 0;
  let zoneOutcome: PetResult['zoneOutcome'] = 'purr';
  let transient: TransientAction;
  let feedbackText = '';
  let fishBonus = 0;

  if (zone === 'head') {
    moodDelta = 8 * timeMult;
    xpDelta = Math.round(9 * xpMult);
    zoneOutcome = 'purr';
    transient = { pose: 'happy', until: nowMs + 2800, reason: 'purring' };
    feedbackText = cat.breed === 'tabby' ? '大聲呼嚕♪ 親密度↑' : '最喜歡摸頭下巴了♪';
  } else if (zone === 'back') {
    moodDelta = 6 * timeMult;
    xpDelta = Math.round(7 * xpMult);
    zoneOutcome = 'relax';
    transient = { pose: 'happy', until: nowMs + 2400, reason: 'purring' };
    feedbackText = '背背好舒服，心情放鬆了';
  } else {
    // Belly zone: Lv < 3 triggers cute airplane-ears reminder; Lv >= 3 triggers belly-trust!
    if (level < 3) {
      moodDelta = 2;
      xpDelta = Math.round(3 * xpMult);
      zoneOutcome = 'airplane-ears';
      transient = { pose: 'idle', until: nowMs + 2600, reason: 'airplane-ears' };
      feedbackText = '飛機耳警示！親密度 Lv.3 解鎖翻肚肚';
    } else {
      moodDelta = 12 * timeMult;
      xpDelta = Math.round(14 * xpMult);
      zoneOutcome = 'belly-trust';
      transient = { pose: 'happy', until: nowMs + 3000, reason: 'belly-trust' };
      feedbackText = '翻肚肚撒嬌！完全信任你了 ♥';
    }
  }

  // Cooldown gentle fish coin trickle for petting (every 20s)
  if (nowMs - cat.lastPettedAt >= 20_000) {
    fishBonus = 2;
  }

  // Calico Lv.3+ secret gift on cushion egg
  let unlockedGift: GiftRecord | null = null;
  let nextGifts = cat.gifts;
  let nextDiary = save.diary;

  if (
    cat.breed === 'calico' &&
    level >= 3 &&
    zone !== 'belly' &&
    giftRoll < 0.22
  ) {
    const uncollected = CALICO_GIFTS.filter(
      (g) => !cat.gifts.some((owned) => owned.id === g.id),
    );
    const pool = uncollected.length > 0 ? uncollected : CALICO_GIFTS;
    const picked = pool[Math.floor((giftRoll * 100) % pool.length)];
    if (!cat.gifts.some((owned) => owned.id === picked.id)) {
      unlockedGift = {
        ...picked,
        receivedAt: nowMs,
        fromCatId: cat.id,
        fromCatName: cat.name,
      };
      nextGifts = [unlockedGift, ...cat.gifts];
      nextDiary = prependDiary(nextDiary, {
        id: `diary-gift-${nowMs}`,
        catId: cat.id,
        catName: cat.name,
        breed: cat.breed,
        timestamp: nowMs,
        timeOfDay,
        tag: '三花回禮',
        content: `${cat.name}悄悄在墊子上放了一個「${picked.emoji} ${picked.name}」，嘴上說不是特地送你的，尾巴卻開心地搖來搖去。`,
      });
    }
  }

  const updatedCat: CatRecord = {
    ...cat,
    stats: {
      ...cat.stats,
      mood: clampStat(cat.stats.mood + moodDelta, 0, 100),
    },
    intimacyXp: cat.intimacyXp + xpDelta,
    lastPettedAt: nowMs,
    updatedAt: nowMs,
    gifts: nextGifts,
  };

  return {
    save: {
      ...replaceCat(save, updatedCat, nowMs),
      fishCoins: save.fishCoins + fishBonus,
      totalFishEarned: save.totalFishEarned + fishBonus,
      diary: nextDiary,
    },
    transient,
    feedbackText,
    zoneOutcome,
    unlockedGift,
    fishBonus,
  };
}

export interface FeedResult {
  save: SaveData;
  transient: TransientAction;
  feedbackText: string;
}

export function feedCat(
  save: SaveData,
  snackId: string,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): FeedResult | null {
  const cat = getActiveCat(save);
  const snack = SNACKS.find((s) => s.id === snackId);
  if (!cat || !snack) return null;
  if (save.fishCoins < snack.price) return null;

  const breed = BREEDS[cat.breed];
  const timeMult =
    cat.breed === 'black' && (timeOfDay === 'evening' || timeOfDay === 'night')
      ? breed.nightBonusMultiplier
      : 1.0;

  const hungerGain = snack.hungerGain * breed.feedBonusMultiplier;
  const moodGain = snack.moodGain * breed.feedBonusMultiplier * timeMult;
  const minMoodAfterSnack = snack.calmsSulking ? 65 : 0;

  const nextMood = Math.max(
    minMoodAfterSnack,
    clampStat(cat.stats.mood + moodGain, 0, 100),
  );

  const snackBoostGain = snack.price > 0 ? 45 : 22;

  const updatedCat: CatRecord = {
    ...cat,
    stats: {
      ...cat.stats,
      hunger: clampStat(cat.stats.hunger + hungerGain, 0, 100),
      mood: nextMood,
      energy: clampStat(cat.stats.energy + 6, 0, 100),
    },
    recentSnackBoost: clampStat(cat.recentSnackBoost + snackBoostGain, 0, 100),
    intimacyXp: cat.intimacyXp + Math.round(snack.xpGain * timeMult),
    lastFedAt: nowMs,
    updatedAt: nowMs,
  };

  let nextDiary = save.diary;
  if (snack.id === 'premium-puree') {
    nextDiary = prependDiary(nextDiary, {
      id: `diary-feed-${nowMs}`,
      catId: cat.id,
      catName: cat.name,
      breed: cat.breed,
      timestamp: nowMs,
      timeOfDay,
      tag: '美食時光',
      content: `享用了極品干貝肉泥的${cat.name}眼睛亮晶晶的，整隻貓都散發著幸福的泡泡！`,
    });
  }

  return {
    save: {
      ...replaceCat(save, updatedCat, nowMs),
      fishCoins: save.fishCoins - snack.price,
      diary: nextDiary,
    },
    transient: { pose: 'eating', until: nowMs + 3400, reason: 'eating' },
    feedbackText:
      cat.breed === 'orange' && updatedCat.stats.hunger >= 85
        ? '大橘吃飽飽變圓滾滾麻糬了！'
        : `${cat.name}開心地吃完了${snack.name}！`,
  };
}

export function performCare(
  save: SaveData,
  action: CareActionType,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): { save: SaveData; transient: TransientAction; feedbackText: string; fishReward: number } | null {
  const cat = getActiveCat(save);
  if (!cat) return null;

  const timeMult =
    cat.breed === 'black' && (timeOfDay === 'evening' || timeOfDay === 'night')
      ? BREEDS[cat.breed].nightBonusMultiplier
      : 1.0;

  let hungerDelta = 0;
  let cleanDelta = 0;
  let moodDelta = 0;
  let xpDelta = 8;
  let feedbackText = '';
  let pose: TransientAction['pose'] = 'happy';

  if (action === 'water') {
    hungerDelta = 10;
    cleanDelta = 8;
    moodDelta = 8;
    feedbackText = '換上冰涼甜美的山泉清水 💧';
  } else if (action === 'litter') {
    cleanDelta = 28;
    moodDelta = 10;
    xpDelta = 10;
    feedbackText = '貓砂盆變得乾爽又香噴噴 ✨';
  } else {
    cleanDelta = 24;
    moodDelta = 14;
    xpDelta = 12;
    feedbackText =
      cat.breed === 'white'
        ? '白毛梳得像雲朵一樣蓬鬆發亮 ☁️'
        : '輕柔梳毛讓廢毛通通掰掰～';
  }

  const fishReward = 4;
  const updatedCat: CatRecord = {
    ...cat,
    stats: {
      ...cat.stats,
      hunger: clampStat(cat.stats.hunger + hungerDelta, 0, 100),
      cleanliness: clampStat(cat.stats.cleanliness + cleanDelta, 0, 100),
      mood: clampStat(cat.stats.mood + moodDelta * timeMult, 0, 100),
    },
    intimacyXp: cat.intimacyXp + Math.round(xpDelta * timeMult),
    updatedAt: nowMs,
  };

  return {
    save: {
      ...replaceCat(save, updatedCat, nowMs),
      fishCoins: save.fishCoins + fishReward,
      totalFishEarned: save.totalFishEarned + fishReward,
    },
    transient: { pose, until: nowMs + 2500, reason: 'purring' },
    feedbackText,
    fishReward,
  };
}

export function buyAccessory(
  save: SaveData,
  accessoryId: string,
  nowMs: number = Date.now(),
): SaveData | null {
  const item = ACCESSORIES.find((a) => a.id === accessoryId);
  if (!item) return null;
  if (save.unlockedAccessories.includes(accessoryId)) return save;
  if (save.fishCoins < item.price) return null;

  const active = getActiveCat(save);
  const nextCats = active
    ? save.cats.map((c) =>
        c.id === active.id
          ? {
              ...c,
              equippedAccessories: equipSlotHelper(c.equippedAccessories, accessoryId),
              updatedAt: nowMs,
            }
          : c,
      )
    : save.cats;

  return {
    ...save,
    fishCoins: save.fishCoins - item.price,
    unlockedAccessories: [...save.unlockedAccessories, accessoryId],
    cats: nextCats,
    lastUpdatedAt: nowMs,
  };
}

function equipSlotHelper(current: string[], targetId: string): string[] {
  const target = ACCESSORIES.find((a) => a.id === targetId);
  if (!target) return current;
  // Replace any item occupying the same slot (head or neck)
  const filtered = current.filter((id) => {
    const acc = ACCESSORIES.find((a) => a.id === id);
    return acc && acc.slot !== target.slot;
  });
  return [...filtered, targetId];
}

export function toggleAccessory(
  save: SaveData,
  accessoryId: string,
  nowMs: number = Date.now(),
): SaveData {
  if (!save.unlockedAccessories.includes(accessoryId)) return save;
  const active = getActiveCat(save);
  if (!active) return save;

  const isEquipped = active.equippedAccessories.includes(accessoryId);
  const nextEquipped = isEquipped
    ? active.equippedAccessories.filter((id) => id !== accessoryId)
    : equipSlotHelper(active.equippedAccessories, accessoryId);

  return replaceCat(
    save,
    { ...active, equippedAccessories: nextEquipped, updatedAt: nowMs },
    nowMs,
  );
}

export function buyFurniture(
  save: SaveData,
  furnitureId: string,
  nowMs: number = Date.now(),
): SaveData | null {
  const item = FURNITURE.find((f) => f.id === furnitureId);
  if (!item) return null;
  if (save.unlockedFurniture.includes(furnitureId)) return save;
  if (save.fishCoins < item.price) return null;

  return {
    ...save,
    fishCoins: save.fishCoins - item.price,
    unlockedFurniture: [...save.unlockedFurniture, furnitureId],
    placedFurniture: [...save.placedFurniture, furnitureId],
    lastUpdatedAt: nowMs,
  };
}

export function toggleFurniture(
  save: SaveData,
  furnitureId: string,
  nowMs: number = Date.now(),
): SaveData {
  if (!save.unlockedFurniture.includes(furnitureId)) return save;
  const isPlaced = save.placedFurniture.includes(furnitureId);
  return {
    ...save,
    placedFurniture: isPlaced
      ? save.placedFurniture.filter((id) => id !== furnitureId)
      : [...save.placedFurniture, furnitureId],
    lastUpdatedAt: nowMs,
  };
}

export function completeMinigame(
  save: SaveData,
  hits: number,
  maxCombo: number,
  toyMode: 'feather' | 'laser',
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): {
  save: SaveData;
  fishEarned: number;
  xpEarned: number;
  transient: TransientAction;
} {
  const cat = getActiveCat(save);
  if (!cat) {
    return {
      save,
      fishEarned: 0,
      xpEarned: 0,
      transient: { pose: 'playful', until: nowMs + 2500, reason: 'playful' },
    };
  }

  const breed = BREEDS[cat.breed];
  const baseFish = Math.max(8, Math.round(hits * 1.4 + maxCombo * 1.2));
  const fishEarned = Math.round(baseFish * breed.minigameFishMultiplier);

  const timeMult =
    cat.breed === 'black' && (timeOfDay === 'evening' || timeOfDay === 'night')
      ? breed.nightBonusMultiplier
      : 1.0;
  const xpEarned = Math.round(Math.max(12, hits * 1.5 + 8) * timeMult);

  const updatedCat: CatRecord = {
    ...cat,
    stats: {
      ...cat.stats,
      mood: clampStat(cat.stats.mood + 24, 0, 100),
      energy: clampStat(cat.stats.energy - 10, 15, 100),
      hunger: clampStat(cat.stats.hunger - 4, 8, 100),
    },
    intimacyXp: cat.intimacyXp + xpEarned,
    updatedAt: nowMs,
  };

  const toyLabel = toyMode === 'feather' ? '逗貓棒羽毛' : '雷射小紅點';
  const nextDiary = prependDiary(save.diary, {
    id: `diary-play-${nowMs}`,
    catId: cat.id,
    catName: cat.name,
    breed: cat.breed,
    timestamp: nowMs,
    timeOfDay,
    tag: '逗貓大作戰',
    content: `${cat.name}全力追逐${toyLabel}，成功撲抓 ${hits} 次（最高 ${maxCombo} 連擊），抱回 ${fishEarned} 條小魚乾！`,
  });

  return {
    save: {
      ...replaceCat(save, updatedCat, nowMs),
      fishCoins: save.fishCoins + fishEarned,
      totalFishEarned: save.totalFishEarned + fishEarned,
      diary: nextDiary,
    },
    fishEarned,
    xpEarned,
    transient: { pose: 'playful', until: nowMs + 3000, reason: 'playful' },
  };
}

export type InteractivePlayKind =
  | 'call'
  | 'highfive'
  | 'ball-catch'
  | 'furniture'
  | 'hand-feed'
  | 'hand-brush';

export interface InteractivePlayResult {
  save: SaveData;
  transient: TransientAction;
  feedbackText: string;
  fishReward: number;
  xpReward: number;
}

export function rewardInteractivePlay(
  save: SaveData,
  kind: InteractivePlayKind,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): InteractivePlayResult | null {
  const cat = getActiveCat(save);
  if (!cat) return null;

  const breed = BREEDS[cat.breed];
  const { level } = getIntimacyInfo(cat.intimacyXp);

  const timeMult =
    cat.breed === 'black' && (timeOfDay === 'evening' || timeOfDay === 'night')
      ? breed.nightBonusMultiplier
      : 1.0;
  const starterMult = level === 1 ? breed.slowStarterMultiplier : 1.0;
  const xpMult = breed.petXpMultiplier * timeMult * starterMult;

  let hungerDelta = 0;
  let cleanDelta = 0;
  let moodDelta = 0;
  let baseXp = 6;
  let fishReward = 0;
  let snackBoostDelta = 0;
  let pose: TransientAction['pose'] = 'happy';
  let reason: TransientAction['reason'] = 'purring';
  let feedbackText = '';

  switch (kind) {
    case 'call':
      moodDelta = 5;
      baseXp = 5;
      pose = 'happy';
      reason = 'purring';
      feedbackText = `${cat.name}聽到呼喚立刻跑過來蹭你了！`;
      break;
    case 'highfive':
      moodDelta = 10;
      baseXp = 10;
      fishReward = 3;
      pose = 'playful';
      reason = 'playful';
      feedbackText = `啪！和 ${cat.name} 擊掌成功！(+3 🐟)`;
      break;
    case 'ball-catch':
      moodDelta = 8;
      baseXp = 8;
      fishReward = 2;
      pose = 'playful';
      reason = 'playful';
      feedbackText = `${cat.name}飛撲接住毛線球踢回來了！(+2 🐟)`;
      break;
    case 'furniture':
      moodDelta = 6;
      baseXp = 5;
      pose = 'playful';
      reason = 'playful';
      feedbackText = `${cat.name}開心地在家具旁玩耍！`;
      break;
    case 'hand-feed':
      hungerDelta = 28 * breed.feedBonusMultiplier;
      moodDelta = 14 * breed.feedBonusMultiplier;
      baseXp = 12;
      snackBoostDelta = 28;
      pose = 'eating';
      reason = 'eating';
      feedbackText = `親手餵肉泥成功！${cat.name}吃得超滿足 ♥`;
      break;
    case 'hand-brush':
      cleanDelta = 24;
      moodDelta = 16;
      baseXp = 12;
      fishReward = 4;
      pose = 'happy';
      reason = 'purring';
      feedbackText = `親手梳毛完成！毛髮蓬鬆發亮 (+4 🐟)`;
      break;
  }

  const xpReward = Math.max(1, Math.round(baseXp * xpMult));
  const updatedCat: CatRecord = {
    ...cat,
    stats: {
      ...cat.stats,
      hunger: clampStat(cat.stats.hunger + hungerDelta, 0, 100),
      cleanliness: clampStat(cat.stats.cleanliness + cleanDelta, 0, 100),
      mood: clampStat(cat.stats.mood + moodDelta * timeMult, 0, 100),
    },
    recentSnackBoost: clampStat(cat.recentSnackBoost + snackBoostDelta, 0, 100),
    intimacyXp: cat.intimacyXp + xpReward,
    updatedAt: nowMs,
  };

  return {
    save: {
      ...replaceCat(save, updatedCat, nowMs),
      fishCoins: save.fishCoins + fishReward,
      totalFishEarned: save.totalFishEarned + fishReward,
    },
    transient: { pose, until: nowMs + 2400, reason },
    feedbackText,
    fishReward,
    xpReward,
  };
}

export function updateFurniturePosition(
  save: SaveData,
  itemId: string,
  placement: FurniturePlacement,
  nowMs: number = Date.now(),
): SaveData {
  return {
    ...save,
    furnitureLayout: {
      ...(save.furnitureLayout ?? {}),
      [itemId]: placement,
    },
    lastUpdatedAt: nowMs,
  };
}

export function resetFurnitureLayout(
  save: SaveData,
  nowMs: number = Date.now(),
): SaveData {
  return {
    ...save,
    furnitureLayout: {},
    lastUpdatedAt: nowMs,
  };
}
