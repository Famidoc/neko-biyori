import { BREED_GIFTS, BREEDS } from '../data/breeds';
import {
  getIntimacyInfo,
  INTIMACY_LEVELS,
  STARLIGHT_CROWN_ID,
  STARLIGHT_MILESTONE_FISH,
} from '../data/intimacy';
import { ACCESSORIES, FURNITURE, SNACKS } from '../data/shop';
import { DEFAULT_ROOM_ID, ROOM_THEMES } from '../data/rooms';
import type {
  CareActionType,
  CatBreedId,
  CatRecord,
  DiaryEntry,
  FurniturePlacement,
  GiftRecord,
  PetZone,
  RoomThemeId,
  SaveData,
  TimeOfDay,
  TransientAction,
} from '../data/types';
import { clampStat } from './simulation';

function prependDiary(diary: DiaryEntry[], entry: DiaryEntry): DiaryEntry[] {
  return [entry, ...diary].slice(0, 100);
}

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
    unlockedRooms: [DEFAULT_ROOM_ID],
    activeRoom: DEFAULT_ROOM_ID,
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

export const PET_XP_COOLDOWN_MS = 15_000;
export const PET_FISH_COOLDOWN_MS = 60_000;
export const CARE_REWARD_COOLDOWN_MS = 30_000;
export const PLAY_REWARD_COOLDOWN_MS = 20_000;
export const FREE_FEED_XP_COOLDOWN_MS = 20_000;

export function applyLuckyFishBonus(baseFish: number, level: number): number {
  if (baseFish <= 0 || level < 9) return baseFish;
  return Math.max(baseFish + 1, Math.round(baseFish * 1.15));
}

export function reconcileIntimacyMilestones(
  save: SaveData,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): { save: SaveData; announcements: string[] } {
  let changed = false;
  let bonusFish = 0;
  let nextUnlockedAccessories = save.unlockedAccessories;
  let nextDiary = save.diary;
  const announcements: string[] = [];

  const nextCats = save.cats.map((cat) => {
    const info = getIntimacyInfo(cat.intimacyXp);
    const prevLevel = cat.claimedIntimacyLevel ?? 0;
    const prevStarlight = cat.claimedStarlightCount ?? 0;

    if (info.level <= prevLevel && info.starlightCount <= prevStarlight) {
      return cat;
    }

    changed = true;
    let updatedCat = { ...cat };

    if (info.level > prevLevel) {
      let gainedFish = 0;
      for (const def of INTIMACY_LEVELS) {
        if (def.level > prevLevel && def.level <= info.level) {
          gainedFish += def.rewardFish;
        }
      }
      bonusFish += gainedFish;

      const unlockedCrownNow =
        info.level >= 10 && !nextUnlockedAccessories.includes(STARLIGHT_CROWN_ID);
      if (unlockedCrownNow) {
        nextUnlockedAccessories = [...nextUnlockedAccessories, STARLIGHT_CROWN_ID];
      }

      if (prevLevel > 0 && prevLevel < 3 && info.level >= 3) {
        announcements.push(
          `🎉 ${cat.name} 長高了一圈，變成活潑的「🐾 少年貓」囉！`,
        );
        nextDiary = prependDiary(nextDiary, {
          id: `diary-grow-junior-${cat.id}-${nowMs}`,
          catId: cat.id,
          catName: cat.name,
          breed: cat.breed,
          timestamp: nowMs,
          timeOfDay,
          tag: '成長紀念',
          content: `${cat.name}褪去了剛回家時的奶貓稚氣，抽高成活潑好奇的「🐾 少年貓」了！`,
        });
      }

      if (prevLevel > 0 && prevLevel < 5 && info.level >= 5) {
        nextDiary = prependDiary(nextDiary, {
          id: `diary-grow-adult-${cat.id}-${nowMs}`,
          catId: cat.id,
          catName: cat.name,
          breed: cat.breed,
          timestamp: nowMs + 1,
          timeOfDay,
          tag: '成長紀念',
          content: `在你的細心陪伴下，${cat.name}終於長成毛色亮麗又優雅的「👑 成貓」囉！`,
        });
      }

      if (gainedFish > 0 || unlockedCrownNow) {
        const crownText = unlockedCrownNow ? '，並免費解鎖限定頭飾「✨ 永恆星光桂冠」' : '';
        const fishText = gainedFish > 0 ? `，獲得晉升賀禮 +${gainedFish} 🐟` : '';
        announcements.push(
          `${cat.name} 親密度升到 Lv.${info.level}「${info.title}」${fishText}${crownText}！`,
        );
        nextDiary = prependDiary(nextDiary, {
          id: `diary-lvl-${cat.id}-${info.level}-${nowMs}`,
          catId: cat.id,
          catName: cat.name,
          breed: cat.breed,
          timestamp: nowMs,
          timeOfDay,
          tag: '羈絆晉升',
          content: `你與${cat.name}的親密度達成 Lv.${info.level}「${info.title}」！${info.unlockNote}`,
        });
      }

      updatedCat = {
        ...updatedCat,
        claimedIntimacyLevel: info.level,
      };
    }

    if (info.starlightCount > prevStarlight) {
      const delta = info.starlightCount - prevStarlight;
      const starlightFish = delta * STARLIGHT_MILESTONE_FISH;
      bonusFish += starlightFish;
      announcements.push(
        `✨ ${cat.name} 達成第 ${info.starlightCount} 次星辰里程碑！贈送 +${starlightFish} 🐟`,
      );
      nextDiary = prependDiary(nextDiary, {
        id: `diary-star-${cat.id}-${info.starlightCount}-${nowMs}`,
        catId: cat.id,
        catName: cat.name,
        breed: cat.breed,
        timestamp: nowMs,
        timeOfDay,
        tag: '星辰里程碑',
        content: `與${cat.name}的陪伴突破第 ${info.starlightCount} 次永恆星辰里程碑，在窗邊留下了 +${starlightFish} 條紀念小魚乾！`,
      });
      updatedCat = {
        ...updatedCat,
        claimedStarlightCount: info.starlightCount,
      };
    }

    return updatedCat;
  });

  if (!changed) {
    return { save, announcements: [] };
  }

  return {
    save: {
      ...save,
      cats: nextCats,
      fishCoins: save.fishCoins + bonusFish,
      totalFishEarned: save.totalFishEarned + bonusFish,
      unlockedAccessories: nextUnlockedAccessories,
      diary: nextDiary,
      lastUpdatedAt: Math.max(save.lastUpdatedAt, nowMs),
    },
    announcements,
  };
}

export const MAX_CAT_NAME_LENGTH = 14;

export function adoptCat(
  save: SaveData,
  breed: CatBreedId,
  name: string,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): { save: SaveData; cat: CatRecord } {
  const cleanName = name.trim().slice(0, MAX_CAT_NAME_LENGTH) || BREEDS[breed].name;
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
    appearanceOverride: 'auto',
    lastPetXpAt: 0,
    lastPetFishAt: 0,
    lastCareRewardAt: 0,
    lastPlayRewardAt: 0,
    lastFreeFeedXpAt: 0,
    claimedIntimacyLevel: 1,
    claimedStarlightCount: 0,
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
    content: `歡迎剛來到小屋的軟萌小奶貓${cleanName}（${BREEDS[breed].name}）！這段從小陪牠長大的療癒故事正式開始了。`,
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

export function renameCat(
  save: SaveData,
  catId: string,
  nextName: string,
  nowMs: number = Date.now(),
): { save: SaveData; cat: CatRecord; oldName: string } | null {
  const target = save.cats.find((c) => c.id === catId);
  const cleanName = nextName.trim().slice(0, MAX_CAT_NAME_LENGTH);
  if (!target || !cleanName || cleanName === target.name) return null;

  const updatedCat: CatRecord = {
    ...target,
    name: cleanName,
    nameUpdatedAt: nowMs,
    updatedAt: nowMs,
  };

  return {
    cat: updatedCat,
    oldName: target.name,
    save: replaceCat(save, updatedCat, nowMs),
  };
}

export function rehomeCat(
  save: SaveData,
  catId: string,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): { save: SaveData; removedCat: CatRecord } | null {
  const target = save.cats.find((c) => c.id === catId);
  if (!target) return null;

  const nextCats = save.cats.filter((c) => c.id !== catId);
  const nextActiveCatId =
    save.activeCatId === catId || !nextCats.some((c) => c.id === save.activeCatId)
      ? nextCats[0]?.id ?? null
      : save.activeCatId;

  const nextRemovedCatIds = Array.from(
    new Set([catId, ...(save.removedCatIds ?? [])]),
  ).slice(0, 100);

  const nextDiary = prependDiary(save.diary, {
    id: `diary-rehome-${catId}-${nowMs}`,
    catId: target.id,
    catName: target.name,
    breed: target.breed,
    timestamp: nowMs,
    timeOfDay,
    tag: '幸福送養',
    content: `祝福${target.name}（${BREEDS[target.breed].name}）前往充滿陽光與零食的幸福新家！感謝這段時間的溫暖陪伴，小屋永遠記得你。`,
  });

  return {
    removedCat: target,
    save: {
      ...save,
      activeCatId: nextActiveCatId,
      cats: nextCats,
      removedCatIds: nextRemovedCatIds,
      diary: nextDiary,
      lastUpdatedAt: nowMs,
    },
  };
}

export interface PetResult {
  save: SaveData;
  transient: TransientAction;
  feedbackText: string;
  zoneOutcome: 'purr' | 'relax' | 'airplane-ears' | 'belly-trust';
  unlockedGift: GiftRecord | null;
  fishBonus: number;
  milestoneAnnouncements: string[];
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
  let baseXp = 0;
  let zoneOutcome: PetResult['zoneOutcome'] = 'purr';
  let transient: TransientAction;
  let feedbackText = '';
  let fishBonus = 0;

  if (zone === 'head') {
    moodDelta = 8 * timeMult;
    baseXp = 3;
    zoneOutcome = 'purr';
    transient = { pose: 'happy', until: nowMs + 2800, reason: 'purring' };
    feedbackText = cat.breed === 'tabby' ? '大聲呼嚕♪ 親密度↑' : '最喜歡摸頭下巴了♪';
  } else if (zone === 'back') {
    moodDelta = 6 * timeMult;
    baseXp = 2;
    zoneOutcome = 'relax';
    transient = { pose: 'happy', until: nowMs + 2400, reason: 'purring' };
    feedbackText = '背背好舒服，心情放鬆了';
  } else {
    // Belly zone: Lv < 3 triggers cute airplane-ears reminder; Lv >= 3 triggers belly-trust!
    if (level < 3) {
      moodDelta = 2;
      baseXp = 1;
      zoneOutcome = 'airplane-ears';
      transient = { pose: 'idle', until: nowMs + 2600, reason: 'airplane-ears' };
      feedbackText = '飛機耳警示！親密度 Lv.3 解鎖翻肚肚';
    } else {
      moodDelta = 12 * timeMult;
      baseXp = 5;
      zoneOutcome = 'belly-trust';
      transient = { pose: 'happy', until: nowMs + 3000, reason: 'belly-trust' };
      feedbackText = '翻肚肚撒嬌！完全信任你了 ♥';
    }
  }

  const canGainXp = nowMs - (cat.lastPetXpAt ?? 0) >= PET_XP_COOLDOWN_MS;
  const xpDelta = canGainXp ? Math.max(1, Math.round(baseXp * xpMult)) : 0;

  // Gentle fish coin trickle for petting (every 60s, +15% lucky boost at Lv.9+)
  const canGainFish = nowMs - (cat.lastPetFishAt ?? 0) >= PET_FISH_COOLDOWN_MS;
  if (canGainFish) {
    fishBonus = applyLuckyFishBonus(1, level);
  }

  // Calico Lv.3+ & all breeds Lv.6+ secret gift egg
  let unlockedGift: GiftRecord | null = null;
  let nextGifts = cat.gifts;
  let nextDiary = save.diary;

  const canDropGift =
    zone !== 'belly' &&
    ((cat.breed === 'calico' && level >= 3 && giftRoll < 0.22) ||
      (cat.breed !== 'calico' && level >= 6 && giftRoll < 0.18));

  if (canDropGift) {
    const breedPool = BREED_GIFTS[cat.breed];
    const uncollected = breedPool.filter(
      (g) => !cat.gifts.some((owned) => owned.id === g.id),
    );
    const pool = uncollected.length > 0 ? uncollected : breedPool;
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
        tag: cat.breed === 'calico' ? '三花回禮' : '暖心回禮',
        content: `${cat.name}悄悄在墊子上放了一個「${picked.emoji} ${picked.name}」，尾巴開心地輕輕晃動。`,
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
    lastPetXpAt: canGainXp ? nowMs : cat.lastPetXpAt,
    lastPetFishAt: canGainFish ? nowMs : cat.lastPetFishAt,
    updatedAt: nowMs,
    gifts: nextGifts,
  };

  const baseResultSave: SaveData = {
    ...replaceCat(save, updatedCat, nowMs),
    fishCoins: save.fishCoins + fishBonus,
    totalFishEarned: save.totalFishEarned + fishBonus,
    diary: nextDiary,
  };

  const reconciled = reconcileIntimacyMilestones(baseResultSave, timeOfDay, nowMs);

  return {
    save: reconciled.save,
    transient,
    feedbackText,
    zoneOutcome,
    unlockedGift,
    fishBonus,
    milestoneAnnouncements: reconciled.announcements,
  };
}

export interface FeedResult {
  save: SaveData;
  transient: TransientAction;
  feedbackText: string;
  milestoneAnnouncements: string[];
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
  const isFreeSnack = snack.price === 0;
  const canGainFreeXp =
    !isFreeSnack || nowMs - (cat.lastFreeFeedXpAt ?? 0) >= FREE_FEED_XP_COOLDOWN_MS;
  const xpGain = canGainFreeXp ? Math.round(snack.xpGain * timeMult) : 0;

  const updatedCat: CatRecord = {
    ...cat,
    stats: {
      ...cat.stats,
      hunger: clampStat(cat.stats.hunger + hungerGain, 0, 100),
      mood: nextMood,
      energy: clampStat(cat.stats.energy + 6, 0, 100),
    },
    recentSnackBoost: clampStat(cat.recentSnackBoost + snackBoostGain, 0, 100),
    intimacyXp: cat.intimacyXp + xpGain,
    lastFedAt: nowMs,
    lastFreeFeedXpAt: isFreeSnack && canGainFreeXp ? nowMs : cat.lastFreeFeedXpAt,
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

  const baseResultSave: SaveData = {
    ...replaceCat(save, updatedCat, nowMs),
    fishCoins: save.fishCoins - snack.price,
    diary: nextDiary,
  };
  const reconciled = reconcileIntimacyMilestones(baseResultSave, timeOfDay, nowMs);

  return {
    save: reconciled.save,
    transient: { pose: 'eating', until: nowMs + 3400, reason: 'eating' },
    feedbackText:
      cat.breed === 'orange' && updatedCat.stats.hunger >= 85
        ? '大橘吃飽飽變圓滾滾麻糬了！'
        : `${cat.name}開心地吃完了${snack.name}！`,
    milestoneAnnouncements: reconciled.announcements,
  };
}

export function performCare(
  save: SaveData,
  action: CareActionType,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): {
  save: SaveData;
  transient: TransientAction;
  feedbackText: string;
  fishReward: number;
  milestoneAnnouncements: string[];
} | null {
  const cat = getActiveCat(save);
  if (!cat) return null;

  const { level } = getIntimacyInfo(cat.intimacyXp);
  const timeMult =
    cat.breed === 'black' && (timeOfDay === 'evening' || timeOfDay === 'night')
      ? BREEDS[cat.breed].nightBonusMultiplier
      : 1.0;

  let hungerDelta = 0;
  let cleanDelta = 0;
  let moodDelta = 0;
  let xpDelta = 3;
  let feedbackText = '';
  const pose: TransientAction['pose'] = 'happy';

  if (action === 'water') {
    hungerDelta = 10;
    cleanDelta = 8;
    moodDelta = 8;
    xpDelta = 3;
    feedbackText = '換上冰涼甜美的山泉清水 💧';
  } else if (action === 'litter') {
    cleanDelta = 28;
    moodDelta = 10;
    xpDelta = 4;
    feedbackText = '貓砂盆變得乾爽又香噴噴 ✨';
  } else {
    cleanDelta = 24;
    moodDelta = 14;
    xpDelta = 4;
    feedbackText =
      cat.breed === 'white'
        ? '白毛梳得像雲朵一樣蓬鬆發亮 ☁️'
        : '輕柔梳毛讓廢毛通通掰掰～';
  }

  const canGainReward = nowMs - (cat.lastCareRewardAt ?? 0) >= CARE_REWARD_COOLDOWN_MS;
  const fishReward = canGainReward ? applyLuckyFishBonus(2, level) : 0;
  const xpEarned = canGainReward ? Math.round(xpDelta * timeMult) : 0;

  const updatedCat: CatRecord = {
    ...cat,
    stats: {
      ...cat.stats,
      hunger: clampStat(cat.stats.hunger + hungerDelta, 0, 100),
      cleanliness: clampStat(cat.stats.cleanliness + cleanDelta, 0, 100),
      mood: clampStat(cat.stats.mood + moodDelta * timeMult, 0, 100),
    },
    intimacyXp: cat.intimacyXp + xpEarned,
    lastCareRewardAt: canGainReward ? nowMs : cat.lastCareRewardAt,
    updatedAt: nowMs,
  };

  const baseResultSave: SaveData = {
    ...replaceCat(save, updatedCat, nowMs),
    fishCoins: save.fishCoins + fishReward,
    totalFishEarned: save.totalFishEarned + fishReward,
  };
  const reconciled = reconcileIntimacyMilestones(baseResultSave, timeOfDay, nowMs);

  return {
    save: reconciled.save,
    transient: { pose, until: nowMs + 2500, reason: 'purring' },
    feedbackText,
    fishReward,
    milestoneAnnouncements: reconciled.announcements,
  };
}

export function buyAccessory(
  save: SaveData,
  accessoryId: string,
  nowMs: number = Date.now(),
): SaveData | null {
  const item = ACCESSORIES.find((a) => a.id === accessoryId);
  if (!item || item.exclusiveNote) return null;
  if (save.unlockedAccessories.includes(accessoryId)) return save;
  if (save.fishCoins < item.price) return null;

  const active = getActiveCat(save);
  const nextCats = active
    ? save.cats.map((c) =>
        c.id === active.id
          ? {
              ...c,
              equippedAccessories: equipSlotHelper(c.equippedAccessories, accessoryId),
              accessoriesUpdatedAt: nowMs,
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
    {
      ...active,
      equippedAccessories: nextEquipped,
      accessoriesUpdatedAt: nowMs,
      updatedAt: nowMs,
    },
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
    furnitureUpdatedAt: nowMs,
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
    furnitureUpdatedAt: nowMs,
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
  milestoneAnnouncements: string[];
} {
  const cat = getActiveCat(save);
  if (!cat) {
    return {
      save,
      fishEarned: 0,
      xpEarned: 0,
      transient: { pose: 'playful', until: nowMs + 2500, reason: 'playful' },
      milestoneAnnouncements: [],
    };
  }

  const breed = BREEDS[cat.breed];
  const { level } = getIntimacyInfo(cat.intimacyXp);
  const baseFish = Math.max(4, Math.round(hits * 0.6 + maxCombo * 0.5));
  const fishEarned = applyLuckyFishBonus(
    Math.round(baseFish * breed.minigameFishMultiplier),
    level,
  );

  const timeMult =
    cat.breed === 'black' && (timeOfDay === 'evening' || timeOfDay === 'night')
      ? breed.nightBonusMultiplier
      : 1.0;
  const xpEarned = Math.round(Math.max(5, hits * 0.6 + 3) * timeMult);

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

  const baseResultSave: SaveData = {
    ...replaceCat(save, updatedCat, nowMs),
    fishCoins: save.fishCoins + fishEarned,
    totalFishEarned: save.totalFishEarned + fishEarned,
    diary: nextDiary,
  };
  const reconciled = reconcileIntimacyMilestones(baseResultSave, timeOfDay, nowMs);

  return {
    save: reconciled.save,
    fishEarned,
    xpEarned,
    transient: { pose: 'playful', until: nowMs + 3000, reason: 'playful' },
    milestoneAnnouncements: reconciled.announcements,
  };
}

export type InteractivePlayKind =
  | 'call'
  | 'highfive'
  | 'ball-catch'
  | 'furniture'
  | 'hand-feed'
  | 'hand-brush'
  | 'cuddle-request';

export interface InteractivePlayResult {
  save: SaveData;
  transient: TransientAction;
  feedbackText: string;
  fishReward: number;
  xpReward: number;
  milestoneAnnouncements: string[];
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
  let baseXp = 2;
  let baseFish = 0;
  let snackBoostDelta = 0;
  let pose: TransientAction['pose'] = 'happy';
  let reason: TransientAction['reason'] = 'purring';
  let feedbackText = '';

  switch (kind) {
    case 'call':
      moodDelta = 5;
      baseXp = 2;
      pose = 'happy';
      reason = 'purring';
      feedbackText = `${cat.name}聽到呼喚立刻跑過來蹭你了！`;
      break;
    case 'highfive':
      moodDelta = 10;
      baseXp = 4;
      baseFish = 2;
      pose = 'playful';
      reason = 'playful';
      break;
    case 'ball-catch':
      moodDelta = 8;
      baseXp = 3;
      baseFish = 1;
      pose = 'playful';
      reason = 'playful';
      break;
    case 'furniture':
      moodDelta = 6;
      baseXp = 2;
      pose = 'playful';
      reason = 'playful';
      feedbackText = `${cat.name}開心地在家具旁玩耍！`;
      break;
    case 'hand-feed':
      hungerDelta = 28 * breed.feedBonusMultiplier;
      moodDelta = 14 * breed.feedBonusMultiplier;
      baseXp = 5;
      snackBoostDelta = 28;
      pose = 'eating';
      reason = 'eating';
      feedbackText = `親手餵肉泥成功！${cat.name}吃得超滿足 ♥`;
      break;
    case 'hand-brush':
      cleanDelta = 24;
      moodDelta = 16;
      baseXp = 5;
      baseFish = 2;
      pose = 'happy';
      reason = 'purring';
      break;
    case 'cuddle-request':
      moodDelta = 12;
      baseXp = 5;
      baseFish = 3;
      pose = 'happy';
      reason = 'purring';
      break;
  }

  const canGainReward =
    kind === 'cuddle-request' ||
    nowMs - (cat.lastPlayRewardAt ?? 0) >= PLAY_REWARD_COOLDOWN_MS;
  const fishReward = canGainReward ? applyLuckyFishBonus(baseFish, level) : 0;
  const xpReward = canGainReward ? Math.max(1, Math.round(baseXp * xpMult)) : 0;

  if (kind === 'highfive') {
    feedbackText =
      fishReward > 0
        ? `啪！和 ${cat.name} 擊掌成功！(+${fishReward} 🐟)`
        : `啪！和 ${cat.name} 擊掌成功！`;
  } else if (kind === 'ball-catch') {
    feedbackText =
      fishReward > 0
        ? `${cat.name}飛撲接住毛線球踢回來了！(+${fishReward} 🐟)`
        : `${cat.name}飛撲接住毛線球踢回來了！`;
  } else if (kind === 'hand-brush') {
    feedbackText =
      fishReward > 0
        ? `親手梳毛完成！毛髮蓬鬆發亮 (+${fishReward} 🐟)`
        : '親手梳毛完成！毛髮蓬鬆發亮 ✨';
  } else if (kind === 'cuddle-request') {
    feedbackText = `${cat.name}心滿意足地蹭進你手心！(＋${fishReward} 🐟)`;
  }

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
    lastPlayRewardAt:
      kind !== 'cuddle-request' && canGainReward ? nowMs : cat.lastPlayRewardAt,
    updatedAt: nowMs,
  };

  const baseResultSave: SaveData = {
    ...replaceCat(save, updatedCat, nowMs),
    fishCoins: save.fishCoins + fishReward,
    totalFishEarned: save.totalFishEarned + fishReward,
  };
  const reconciled = reconcileIntimacyMilestones(baseResultSave, timeOfDay, nowMs);

  return {
    save: reconciled.save,
    transient: { pose, until: nowMs + 2400, reason },
    feedbackText,
    fishReward,
    xpReward,
    milestoneAnnouncements: reconciled.announcements,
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
    furnitureUpdatedAt: nowMs,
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
    furnitureUpdatedAt: nowMs,
    lastUpdatedAt: nowMs,
  };
}

export function buyRoomTheme(
  save: SaveData,
  roomId: RoomThemeId,
  nowMs: number = Date.now(),
): SaveData | null {
  const room = ROOM_THEMES.find((r) => r.id === roomId);
  if (!room) return null;

  const owned = Array.from(new Set([DEFAULT_ROOM_ID, ...(save.unlockedRooms ?? [])]));
  if (owned.includes(roomId)) {
    return {
      ...save,
      unlockedRooms: owned,
      activeRoom: roomId,
      roomUpdatedAt: nowMs,
      lastUpdatedAt: nowMs,
    };
  }
  if (save.fishCoins < room.price) return null;

  const active = getActiveCat(save);
  const nextDiary = active
    ? prependDiary(save.diary, {
        id: `diary-room-${roomId}-${nowMs}`,
        catId: active.id,
        catName: active.name,
        breed: active.breed,
        timestamp: nowMs,
        timeOfDay: 'afternoon',
        tag: '新家裝潢',
        content: `${active.name}好奇地在「${room.emoji} ${room.name}」四處巡視，滿意地選好了新窗台位置！`,
      })
    : save.diary;

  return {
    ...save,
    fishCoins: save.fishCoins - room.price,
    unlockedRooms: [...owned, roomId],
    activeRoom: roomId,
    roomUpdatedAt: nowMs,
    diary: nextDiary,
    lastUpdatedAt: nowMs,
  };
}

export function selectRoomTheme(
  save: SaveData,
  roomId: RoomThemeId,
  nowMs: number = Date.now(),
): SaveData {
  const owned = Array.from(new Set([DEFAULT_ROOM_ID, ...(save.unlockedRooms ?? [])]));
  if (!owned.includes(roomId)) return save;
  return {
    ...save,
    unlockedRooms: owned,
    activeRoom: roomId,
    roomUpdatedAt: nowMs,
    lastUpdatedAt: nowMs,
  };
}

export function toggleCatKittenRecall(
  save: SaveData,
  catId: string,
  nowMs: number = Date.now(),
): SaveData {
  const target = save.cats.find((c) => c.id === catId);
  if (!target) return save;
  const nextOverride: 'auto' | 'kitten' =
    target.appearanceOverride === 'kitten' ? 'auto' : 'kitten';
  return replaceCat(
    save,
    {
      ...target,
      appearanceOverride: nextOverride,
      appearanceUpdatedAt: nowMs,
      updatedAt: nowMs,
    },
    nowMs,
  );
}
