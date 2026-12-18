import { DEFAULT_ROOM_ID } from '../data/rooms';
import type {
  CatBreedId,
  CatRecord,
  DiaryEntry,
  GuestbookEntry,
  HouseVisitStats,
  LiveVisitorPresence,
  PublicCatSnapshot,
  PublicHouseSnapshot,
  RoomThemeId,
  SaveData,
  TimeOfDay,
  VisitLogEntry,
  VisitProgress,
  WeatherMode,
} from '../data/types';
import { getLocalDateKey } from './dailyGoals';

export const MAX_DAILY_VISIT_REWARDS = 3;
export const VISIT_GIFT_FISH = 5;
export const VISIT_COUNT_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes per house
export const LIVE_VISITOR_HEARTBEAT_MS = 25_000;
export const LIVE_VISITOR_STALE_MS = 65_000;
export const MAX_STAGE_COMPANION_CATS = 4;
export const MAX_STAGE_VISITOR_CATS = 3;

const HOUSE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const VALID_BREEDS: readonly CatBreedId[] = [
  'tabby',
  'orange',
  'calico',
  'tortoiseshell',
  'tuxedo',
  'white',
  'black',
];
const VALID_ROOMS: readonly RoomThemeId[] = [
  'warm-wood',
  'taiwan-retro',
  'cat-cafe',
  'sunlit-conservatory',
];
const VALID_WEATHERS: readonly WeatherMode[] = ['clear', 'rain', 'sakura', 'fireflies'];

export const BLESSING_PRESETS: Array<{ sticker: string; message: string }> = [
  { sticker: '🐾', message: '來串門子嚕貓囉，這裡超級療癒！' },
  { sticker: '🐟', message: '請小主子吃一顆鮮魚小點心，天天開心！' },
  { sticker: '☀️', message: '窗邊陽光好溫暖，祝你們今天也順心！' },
  { sticker: '💕', message: '貓咪好可愛又會穿搭，留下滿滿愛心！' },
  { sticker: '✨', message: '房間佈置得超溫馨，下次再來喝茶！' },
];

export const NPC_NEIGHBOR_HOUSES: PublicHouseSnapshot[] = [
  {
    houseCode: 'NEKO-TWRT',
    ownerName: '阿嬤家的阿橘',
    greeting: '花磚老宅午後有涼風，進來喝杯麥茶、摸摸小奶橘吧！',
    roomTheme: 'taiwan-retro',
    weather: 'clear',
    placedFurniture: ['cardboard-box', 'plush-cushion', 'succulent-pot'],
    activeCat: {
      id: 'npc-cat-orange',
      breed: 'orange',
      name: '碰柑',
      intimacyXp: 210, // Lv.2 kitten
      appearanceOverride: 'auto',
      equippedAccessories: ['red-bandana'],
    },
    companions: [
      {
        id: 'npc-cat-calico',
        breed: 'calico',
        name: '粉圓',
        intimacyXp: 1200,
        appearanceOverride: 'auto',
        equippedAccessories: ['sakura-clip'],
      },
    ],
    updatedAt: 1_700_000_000_000,
    isNpc: true,
  },
  {
    houseCode: 'NEKO-CAFE',
    ownerName: '街角咖啡店長',
    greeting: '剛手沖好耶加雪菲，歐蕾和雪糕正在吧台旁等你來摸摸！',
    roomTheme: 'cat-cafe',
    weather: 'rain',
    placedFurniture: ['scratch-post', 'yarn-basket', 'plush-cushion'],
    activeCat: {
      id: 'npc-cat-tuxedo',
      breed: 'tuxedo',
      name: '歐蕾',
      intimacyXp: 1950,
      appearanceOverride: 'auto',
      equippedAccessories: ['bow-tie', 'round-glasses'],
    },
    companions: [
      {
        id: 'npc-cat-tortie',
        breed: 'tortoiseshell',
        name: '焦糖瑪奇朵',
        intimacyXp: 900,
        appearanceOverride: 'auto',
        equippedAccessories: ['beret-hat'],
      },
    ],
    updatedAt: 1_700_000_000_000,
    isNpc: true,
  },
  {
    houseCode: 'NEKO-LEAF',
    ownerName: '森林花房小晴',
    greeting: '玻璃屋窗外正在飄落櫻，快來看看戴花環的小白跟小黑！',
    roomTheme: 'sunlit-conservatory',
    weather: 'sakura',
    placedFurniture: ['succulent-pot', 'plush-cushion', 'yarn-basket', 'cardboard-box'],
    activeCat: {
      id: 'npc-cat-white',
      breed: 'white',
      name: '棉花糖',
      intimacyXp: 2800, // Lv.7 starlight aura
      appearanceOverride: 'auto',
      equippedAccessories: ['flower-wreath', 'knit-scarf'],
    },
    companions: [
      {
        id: 'npc-cat-black',
        breed: 'black',
        name: '芝麻糊',
        intimacyXp: 150, // kitten!
        appearanceOverride: 'auto',
        equippedAccessories: ['gold-bell'],
      },
    ],
    updatedAt: 1_700_000_000_000,
    isNpc: true,
  },
];

export const RESERVED_NPC_HOUSE_CODES: ReadonlySet<string> = new Set(
  NPC_NEIGHBOR_HOUSES.map((h) => h.houseCode.toUpperCase()),
);

export function extractHouseCodeSuffix(houseCode?: string): string {
  if (!houseCode) return '';
  return houseCode.trim().toUpperCase().replace(/^NEKO-/, '');
}

export function normalizeCustomHouseCode(raw: string): {
  ok: boolean;
  houseCode?: string;
  suffix?: string;
  error?: string;
} {
  const cleaned = raw.trim().toUpperCase().replace(/^NEKO-/, '');
  if (!/^[A-Z0-9]{4,8}$/.test(cleaned)) {
    return {
      ok: false,
      error: '門牌代號需為 4～8 碼英文字母或數字（例如 FAMIDOC、NANA88）。',
    };
  }
  const full = `NEKO-${cleaned}`;
  if (RESERVED_NPC_HOUSE_CODES.has(full)) {
    return {
      ok: false,
      error: `「${full}」為示範鄰居的保留門牌，請換一個代號喔！`,
    };
  }
  return {
    ok: true,
    houseCode: full,
    suffix: cleaned,
  };
}

export function isOwnHouse(
  house: Pick<PublicHouseSnapshot, 'houseCode' | 'ownerUid'>,
  myHouseCode?: string,
  myUid?: string,
): boolean {
  if (myUid && house.ownerUid && house.ownerUid === myUid) {
    return true;
  }
  const normalizedTarget = house.houseCode?.trim().toUpperCase();
  const normalizedMine = myHouseCode?.trim().toUpperCase();
  if (
    normalizedMine &&
    normalizedTarget &&
    normalizedTarget !== 'NEKO-CARD' &&
    normalizedTarget === normalizedMine
  ) {
    return true;
  }
  return false;
}

export function generateHouseCode(seed?: string): string {
  const len = HOUSE_CODE_ALPHABET.length;
  if (seed) {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    let code = '';
    for (let i = 0; i < 4; i++) {
      const idx = Math.abs((hash >>> (i * 6)) ^ (hash + i * 31)) % len;
      code += HOUSE_CODE_ALPHABET[idx];
    }
    return `NEKO-${code}`;
  }
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += HOUSE_CODE_ALPHABET[Math.floor(Math.random() * len)];
  }
  return `NEKO-${code}`;
}

export function catRecordToPublicSnapshot(c: CatRecord): PublicCatSnapshot {
  return {
    id: c.id,
    breed: c.breed,
    name: c.name,
    intimacyXp: Math.max(0, Math.floor(c.intimacyXp)),
    appearanceOverride: c.appearanceOverride ?? 'auto',
    equippedAccessories: [...(c.equippedAccessories ?? [])],
  };
}

export function buildPublicHouseSnapshot(
  save: SaveData,
  ownerName?: string,
  ownerUid?: string,
): PublicHouseSnapshot | null {
  const active =
    (save.activeCatId ? save.cats.find((c) => c.id === save.activeCatId) : save.cats[0]) ??
    save.cats[0] ??
    null;
  if (!active) return null;

  const companions = (save.showCompanions ?? true)
    ? save.cats
        .filter((c) => c.id !== active.id)
        .slice(0, 2)
        .map(catRecordToPublicSnapshot)
    : [];

  return {
    houseCode: (save.houseCode || generateHouseCode(ownerUid || active.id)).toUpperCase(),
    ownerUid,
    ownerName: (ownerName || save.ownerNickname || '愛貓主人').trim().slice(0, 18) || '愛貓主人',
    greeting:
      (save.houseGreeting || '歡迎來窗邊小屋坐坐，一起摸摸貓咪放鬆吧！').trim().slice(0, 60) ||
      '歡迎來窗邊小屋坐坐！',
    roomTheme: save.activeRoom ?? DEFAULT_ROOM_ID,
    weather: save.weather ?? 'clear',
    placedFurniture: [...save.placedFurniture],
    furnitureLayout: save.furnitureLayout ? { ...save.furnitureLayout } : undefined,
    activeCat: catRecordToPublicSnapshot(active),
    companions,
    updatedAt: save.lastUpdatedAt || Date.now(),
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeHouseCard(snapshot: PublicHouseSnapshot): string {
  const clean: PublicHouseSnapshot = {
    houseCode: snapshot.houseCode,
    ownerName: snapshot.ownerName,
    greeting: snapshot.greeting,
    roomTheme: snapshot.roomTheme,
    weather: snapshot.weather,
    placedFurniture: snapshot.placedFurniture,
    furnitureLayout: snapshot.furnitureLayout,
    activeCat: snapshot.activeCat,
    companions: snapshot.companions,
    updatedAt: snapshot.updatedAt,
  };
  const json = JSON.stringify(clean);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

function sanitizeCatSnapshot(raw: unknown): PublicCatSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<PublicCatSnapshot>;
  if (!obj.breed || !VALID_BREEDS.includes(obj.breed)) return null;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return null;
  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : `visit-cat-${obj.breed}`,
    breed: obj.breed,
    name: obj.name.trim().slice(0, 16),
    intimacyXp: typeof obj.intimacyXp === 'number' && Number.isFinite(obj.intimacyXp)
      ? Math.max(0, Math.floor(obj.intimacyXp))
      : 0,
    appearanceOverride: obj.appearanceOverride === 'kitten' ? 'kitten' : 'auto',
    equippedAccessories: Array.isArray(obj.equippedAccessories)
      ? obj.equippedAccessories.filter((id): id is string => typeof id === 'string')
      : [],
  };
}

export function decodeHouseCard(encoded: string): PublicHouseSnapshot | null {
  try {
    const trimmed = encoded.trim();
    if (!trimmed) return null;
    const bytes = base64UrlToBytes(trimmed);
    const json = new TextDecoder().decode(bytes);
    const raw = JSON.parse(json) as Partial<PublicHouseSnapshot>;
    if (!raw || typeof raw !== 'object') return null;
    const activeCat = sanitizeCatSnapshot(raw.activeCat);
    if (!activeCat) return null;

    const companions = Array.isArray(raw.companions)
      ? raw.companions
          .map(sanitizeCatSnapshot)
          .filter((c): c is PublicCatSnapshot => c !== null)
          .slice(0, 2)
      : [];

    const roomTheme =
      raw.roomTheme && VALID_ROOMS.includes(raw.roomTheme) ? raw.roomTheme : DEFAULT_ROOM_ID;
    const weather =
      raw.weather && VALID_WEATHERS.includes(raw.weather) ? raw.weather : 'clear';

    return {
      houseCode:
        typeof raw.houseCode === 'string' && raw.houseCode.trim()
          ? raw.houseCode.trim().toUpperCase()
          : 'NEKO-CARD',
      ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : undefined,
      ownerName:
        typeof raw.ownerName === 'string' && raw.ownerName.trim()
          ? raw.ownerName.trim().slice(0, 18)
          : '愛貓主人',
      greeting:
        typeof raw.greeting === 'string' && raw.greeting.trim()
          ? raw.greeting.trim().slice(0, 60)
          : '歡迎來窗邊小屋坐坐！',
      roomTheme,
      weather,
      placedFurniture: Array.isArray(raw.placedFurniture)
        ? raw.placedFurniture.filter((id): id is string => typeof id === 'string')
        : [],
      furnitureLayout:
        raw.furnitureLayout && typeof raw.furnitureLayout === 'object'
          ? raw.furnitureLayout
          : undefined,
      activeCat,
      companions,
      updatedAt:
        typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
          ? raw.updatedAt
          : Date.now(),
    };
  } catch {
    return null;
  }
}

export function buildVisitShareUrl(
  baseUrl: string,
  snapshot: PublicHouseSnapshot,
  includeCloudCode: boolean,
): string {
  const url = new URL(baseUrl);
  url.search = '';
  if (includeCloudCode && snapshot.houseCode) {
    url.searchParams.set('visit', snapshot.houseCode);
  }
  url.searchParams.set('card', encodeHouseCard(snapshot));
  return url.toString();
}

/**
 * 產生適合手機掃描的邀請網址：
 * - 若已公開至雲端廣場且有門牌碼，只帶精簡的 ?visit=NEKO-XXXX（密度極低、一掃即開且永遠抓最新小屋狀態）
 * - 單機離線或僅限連結拜訪時，才附上 ?card= 免登入離線快照
 */
export function buildVisitQrUrl(
  baseUrl: string,
  snapshot: PublicHouseSnapshot,
  useCloudShortUrl: boolean,
): string {
  if (useCloudShortUrl && snapshot.houseCode) {
    const url = new URL(baseUrl);
    url.search = '';
    url.searchParams.set('visit', snapshot.houseCode.trim().toUpperCase());
    return url.toString();
  }
  return buildVisitShareUrl(baseUrl, snapshot, false);
}

export function extractVisitParams(rawInput: string): {
  houseCode?: string;
  card?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return {};

  // Bare house code: NEKO-XXXX or XXXX
  const codeMatch = trimmed.toUpperCase().match(/^(?:NEKO-)?([A-Z0-9]{4,8})$/);
  if (codeMatch) {
    return { houseCode: `NEKO-${codeMatch[1]}` };
  }

  // Full URL or query string
  if (trimmed.includes('visit=') || trimmed.includes('card=') || /^https?:\/\//i.test(trimmed)) {
    try {
      const url = /^https?:\/\//i.test(trimmed)
        ? new URL(trimmed)
        : new URL(trimmed.startsWith('?') ? `https://example.com/${trimmed}` : `https://example.com/?${trimmed}`);
      const visit = url.searchParams.get('visit')?.trim().toUpperCase();
      const card = url.searchParams.get('card')?.trim();
      return {
        houseCode: visit || undefined,
        card: card || undefined,
      };
    } catch {
      // fall through
    }
  }

  // Direct base64url card payload
  if (decodeHouseCard(trimmed)) {
    return { card: trimmed };
  }

  return {};
}

export function snapshotToCatRecord(
  snap: PublicCatSnapshot,
  nowMs: number = Date.now(),
): CatRecord {
  return {
    id: snap.id,
    breed: snap.breed,
    name: snap.name,
    adoptedAt: nowMs - 86_400_000,
    updatedAt: nowMs,
    lastSimulatedAt: nowMs,
    lastFedAt: nowMs,
    lastPettedAt: 0,
    recentSnackBoost: 0,
    stats: {
      hunger: 88,
      mood: 92,
      cleanliness: 94,
      energy: 92,
    },
    intimacyXp: snap.intimacyXp,
    appearanceOverride: snap.appearanceOverride ?? 'auto',
    equippedAccessories: [...snap.equippedAccessories],
    gifts: [],
  };
}

export function ensureVisitProgress(
  save: SaveData,
  nowMs: number = Date.now(),
): VisitProgress {
  const today = getLocalDateKey(nowMs);
  if (save.visitProgress?.dateKey === today) {
    return save.visitProgress;
  }
  return { dateKey: today, visitedKeys: [] };
}

export function recordOutgoingVisitReward(
  save: SaveData,
  targetHouseKey: string,
  targetOwnerName: string,
  targetCatName: string,
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): { save: SaveData; rewardedFish: number; remainingToday: number } {
  const current = ensureVisitProgress(save, nowMs);
  const alreadyVisited = current.visitedKeys.includes(targetHouseKey);
  const underCap = current.visitedKeys.length < MAX_DAILY_VISIT_REWARDS;

  if (alreadyVisited || !underCap) {
    return {
      save: save.visitProgress?.dateKey === current.dateKey ? save : { ...save, visitProgress: current },
      rewardedFish: 0,
      remainingToday: Math.max(0, MAX_DAILY_VISIT_REWARDS - current.visitedKeys.length),
    };
  }

  const nextVisited = [...current.visitedKeys, targetHouseKey];
  const active =
    (save.activeCatId ? save.cats.find((c) => c.id === save.activeCatId) : save.cats[0]) ??
    save.cats[0];

  const diaryEntry: DiaryEntry | null = active
    ? {
        id: `diary-visit-${targetHouseKey}-${nowMs}`,
        catId: active.id,
        catName: active.name,
        breed: active.breed,
        timestamp: nowMs,
        timeOfDay,
        tag: '出門串門子',
        content: `去拜訪了「${targetOwnerName}」的小屋，摸摸可愛的 ${targetCatName} 並留下貓掌印，開心帶回 +${VISIT_GIFT_FISH} 條小魚乾伴手禮！`,
      }
    : null;

  return {
    save: {
      ...save,
      fishCoins: save.fishCoins + VISIT_GIFT_FISH,
      totalFishEarned: save.totalFishEarned + VISIT_GIFT_FISH,
      visitProgress: {
        dateKey: current.dateKey,
        visitedKeys: nextVisited,
      },
      diary: diaryEntry ? [diaryEntry, ...save.diary].slice(0, 100) : save.diary,
      lastUpdatedAt: Math.max(save.lastUpdatedAt, nowMs),
    },
    rewardedFish: VISIT_GIFT_FISH,
    remainingToday: Math.max(0, MAX_DAILY_VISIT_REWARDS - nextVisited.length),
  };
}

export function recordIncomingVisitLog(
  save: SaveData,
  log: VisitLogEntry,
): SaveData {
  const map = new Map<string, VisitLogEntry>();
  for (const item of save.visitLogs ?? []) {
    if (item && item.id) map.set(item.id, item);
  }
  const prev = map.get(log.id);
  map.set(log.id, {
    ...prev,
    ...log,
    visitorHouseCode: log.visitorHouseCode ?? prev?.visitorHouseCode,
    message: log.message ?? prev?.message,
  });
  const nextLogs = Array.from(map.values())
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, 20);
  return {
    ...save,
    visitLogs: nextLogs,
  };
}

export function ingestIncomingGuestbook(
  save: SaveData,
  entries: GuestbookEntry[],
  timeOfDay: TimeOfDay,
  nowMs: number = Date.now(),
): { save: SaveData; newlyClaimed: GuestbookEntry[]; totalGiftFish: number } {
  const deletedSet = new Set(save.deletedGuestbookIds ?? []);
  const claimedSet = new Set(save.claimedGuestbookIds ?? []);
  const existingById = new Map<string, GuestbookEntry>();
  for (const g of save.guestbook ?? []) {
    if (!deletedSet.has(g.id)) {
      existingById.set(g.id, g);
    }
  }

  const visitLogMap = new Map<string, VisitLogEntry>();
  for (const item of save.visitLogs ?? []) {
    if (item && item.id) visitLogMap.set(item.id, item);
  }
  let visitLogsChanged = false;

  const newlyClaimed: GuestbookEntry[] = [];
  let totalGiftFish = 0;

  for (const rawEntry of entries) {
    if (!rawEntry || !rawEntry.id || deletedSet.has(rawEntry.id)) continue;
    const clampedFish = Math.max(0, Math.min(10, Math.floor(rawEntry.giftFish || 0)));
    const entry: GuestbookEntry = {
      ...rawEntry,
      giftFish: clampedFish,
    };
    existingById.set(entry.id, entry);

    if (entry.visitorCat) {
      const logId = `gb-${entry.id}`;
      if (!visitLogMap.has(logId)) {
        visitLogsChanged = true;
      }
      visitLogMap.set(logId, {
        id: logId,
        visitorName: entry.visitorName,
        visitorHouseCode: entry.visitorHouseCode,
        catName: entry.visitorCat.name,
        catBreed: entry.visitorCat.breed,
        visitedAt: entry.createdAt || nowMs,
        message: entry.message,
      });
    }

    if (!claimedSet.has(entry.id)) {
      claimedSet.add(entry.id);
      newlyClaimed.push(entry);
      totalGiftFish += clampedFish;
    }
  }

  if (
    newlyClaimed.length === 0 &&
    existingById.size === (save.guestbook ?? []).length &&
    !visitLogsChanged
  ) {
    return { save, newlyClaimed: [], totalGiftFish: 0 };
  }

  const mergedGuestbook = Array.from(existingById.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);

  const mergedVisitLogs = Array.from(visitLogMap.values())
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, 20);

  const active =
    (save.activeCatId ? save.cats.find((c) => c.id === save.activeCatId) : save.cats[0]) ??
    save.cats[0];

  const newDiaries: DiaryEntry[] = active
    ? newlyClaimed.slice(0, 3).map((g, idx) => ({
        id: `diary-guest-${g.id}-${nowMs + idx}`,
        catId: active.id,
        catName: active.name,
        breed: active.breed,
        timestamp: g.createdAt || nowMs + idx,
        timeOfDay,
        tag: '貓友串門子',
        content: `「${g.visitorName}」來小屋串門子摸了 ${active.name}！${g.sticker}「${g.message}」（留下 +${g.giftFish} 🐟 伴手禮）`,
      }))
    : [];

  return {
    save: {
      ...save,
      fishCoins: save.fishCoins + totalGiftFish,
      totalFishEarned: save.totalFishEarned + totalGiftFish,
      guestbook: mergedGuestbook,
      claimedGuestbookIds: Array.from(claimedSet),
      visitLogs: mergedVisitLogs,
      diary: [...newDiaries, ...save.diary].slice(0, 100),
      lastUpdatedAt: Math.max(save.lastUpdatedAt, nowMs),
    },
    newlyClaimed,
    totalGiftFish,
  };
}

export function removeGuestbookEntry(
  save: SaveData,
  entryId: string,
  nowMs: number = Date.now(),
): SaveData {
  const nextGuestbook = (save.guestbook ?? []).filter((g) => g.id !== entryId);
  const nextVisitLogs = (save.visitLogs ?? []).filter((v) => v.id !== `gb-${entryId}`);
  const nextDeleted = Array.from(
    new Set([entryId, ...(save.deletedGuestbookIds ?? [])]),
  ).slice(0, 100);
  const nextClaimed = Array.from(
    new Set([...(save.claimedGuestbookIds ?? []), entryId]),
  );

  return {
    ...save,
    guestbook: nextGuestbook,
    visitLogs: nextVisitLogs,
    deletedGuestbookIds: nextDeleted,
    claimedGuestbookIds: nextClaimed,
    lastUpdatedAt: Math.max(save.lastUpdatedAt, nowMs),
  };
}

export function updateHouseProfile(
  save: SaveData,
  patch: {
    ownerNickname?: string;
    houseGreeting?: string;
    housePublic?: boolean;
    houseCode?: string;
    hasCustomizedHouseCode?: boolean;
  },
  nowMs: number = Date.now(),
): SaveData {
  return {
    ...save,
    ownerNickname:
      patch.ownerNickname !== undefined
        ? patch.ownerNickname.trim().slice(0, 18) || '愛貓主人'
        : save.ownerNickname,
    houseGreeting:
      patch.houseGreeting !== undefined
        ? patch.houseGreeting.trim().slice(0, 60) || '歡迎來窗邊小屋坐坐！'
        : save.houseGreeting,
    housePublic: patch.housePublic !== undefined ? patch.housePublic : save.housePublic,
    houseCode:
      patch.houseCode !== undefined ? patch.houseCode.trim().toUpperCase() : save.houseCode,
    hasCustomizedHouseCode:
      patch.hasCustomizedHouseCode !== undefined
        ? patch.hasCustomizedHouseCode
        : save.hasCustomizedHouseCode,
    lastUpdatedAt: nowMs,
  };
}

export function hasCustomHouseCode(
  save: Pick<SaveData, 'houseCode' | 'hasCustomizedHouseCode'>,
): boolean {
  if (save.hasCustomizedHouseCode === true) return true;
  const suffix = extractHouseCodeSuffix(save.houseCode);
  // Auto-generated house codes are always 4 chars; 5-8 char suffixes indicate legacy custom codes
  return suffix.length > 4;
}

export function getReturnVisitSetupStatus(
  save: Pick<SaveData, 'cats' | 'houseCode' | 'housePublic' | 'hasCustomizedHouseCode'>,
  opts: { isFirebaseConfigured: boolean; isSignedIn: boolean },
): {
  hasCat: boolean;
  needsCloudSignIn: boolean;
  isPublic: boolean;
  hasCustomCode: boolean;
  ready: boolean;
} {
  const hasCat = save.cats.length > 0;
  const needsCloudSignIn = opts.isFirebaseConfigured && !opts.isSignedIn;
  const isPublic = save.housePublic !== false;
  const hasCustomCode = hasCustomHouseCode(save);
  return {
    hasCat,
    needsCloudSignIn,
    isPublic,
    hasCustomCode,
    ready: hasCat && !needsCloudSignIn && isPublic && hasCustomCode,
  };
}

export function shouldShowNewVisitorReminder(opts: {
  visitingHouse: Pick<PublicHouseSnapshot, 'isNpc'> | null;
  returnVisitReady: boolean;
  guideViewed: boolean;
  dismissed: boolean;
  activeSessionPrompted: boolean;
}): boolean {
  if (!opts.visitingHouse || opts.visitingHouse.isNpc) return false;
  if (opts.dismissed) return false;
  if (opts.returnVisitReady && opts.guideViewed) return false;
  if (!opts.returnVisitReady) return true;
  if (opts.activeSessionPrompted && !opts.guideViewed) return true;
  return false;
}

/**
 * Compute YYYY-MM-DD in fixed UTC+8 (Asia/Taipei) so all visitors share the same calendar day boundary.
 */
export function getTaipeiDateKey(nowMs: number = Date.now()): string {
  const shifted = new Date(nowMs + 8 * 60 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeNextHouseVisitStats(
  prev: HouseVisitStats | null,
  nowMs: number = Date.now(),
): HouseVisitStats {
  const today = getTaipeiDateKey(nowMs);
  if (!prev) {
    return {
      todayDate: today,
      todayCount: 1,
      totalCount: 1,
      updatedAt: nowMs,
    };
  }

  const prevTotal = Math.max(0, Math.floor(prev.totalCount || 0));
  const prevToday = Math.max(0, Math.floor(prev.todayCount || 0));
  const prevDate =
    typeof prev.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(prev.todayDate)
      ? prev.todayDate
      : today;

  if (today > prevDate) {
    return {
      todayDate: today,
      todayCount: 1,
      totalCount: prevTotal + 1,
      updatedAt: nowMs,
    };
  }

  return {
    todayDate: prevDate,
    todayCount: prevToday + 1,
    totalCount: prevTotal + 1,
    updatedAt: nowMs,
  };
}

export function resolveEffectiveVisitStats(
  stats: HouseVisitStats | null,
  nowMs: number = Date.now(),
): { todayCount: number; totalCount: number } {
  if (!stats) {
    return { todayCount: 0, totalCount: 0 };
  }
  const today = getTaipeiDateKey(nowMs);
  return {
    todayCount:
      stats.todayDate === today ? Math.max(0, Math.floor(stats.todayCount || 0)) : 0,
    totalCount: Math.max(0, Math.floor(stats.totalCount || 0)),
  };
}

export function shouldCountHouseVisit(
  houseCode: string,
  cooldownMap: Record<string, number>,
  nowMs: number = Date.now(),
  cooldownMs: number = VISIT_COUNT_COOLDOWN_MS,
): boolean {
  const code = houseCode.trim().toUpperCase();
  if (!code || code === 'NEKO-CARD') return false;
  const lastAt = cooldownMap[code];
  if (typeof lastAt === 'number' && nowMs - lastAt < cooldownMs) {
    return false;
  }
  return true;
}

export function markHouseVisitCounted(
  houseCode: string,
  cooldownMap: Record<string, number>,
  nowMs: number = Date.now(),
): Record<string, number> {
  const code = houseCode.trim().toUpperCase();
  const next: Record<string, number> = {};
  for (const [key, ts] of Object.entries(cooldownMap)) {
    if (typeof ts === 'number' && nowMs - ts < 24 * 60 * 60 * 1000) {
      next[key] = ts;
    }
  }
  if (code && code !== 'NEKO-CARD') {
    next[code] = nowMs;
  }
  return next;
}

export function filterActiveLiveVisitors(
  list: LiveVisitorPresence[],
  opts: {
    selfSessionId?: string;
    selfUid?: string;
    selfHouseCode?: string;
  },
  nowMs: number = Date.now(),
  staleMs: number = LIVE_VISITOR_STALE_MS,
): LiveVisitorPresence[] {
  const selfCode = opts.selfHouseCode?.trim().toUpperCase();
  const deduped = new Map<string, LiveVisitorPresence>();

  for (const v of list) {
    if (!v || !v.id || !v.cat) continue;
    if (nowMs - v.lastSeenAt > staleMs) continue;
    if (opts.selfSessionId && v.id === opts.selfSessionId) continue;
    if (opts.selfUid && v.visitorUid && v.visitorUid === opts.selfUid) continue;
    const vCode = v.visitorHouseCode?.trim().toUpperCase();
    if (selfCode && selfCode !== 'NEKO-CARD' && vCode && vCode === selfCode) continue;

    const dedupeKey = v.visitorUid
      ? `uid:${v.visitorUid}`
      : vCode && vCode !== 'NEKO-CARD'
        ? `code:${vCode}`
        : `id:${v.id}`;

    const existing = deduped.get(dedupeKey);
    if (
      !existing ||
      v.lastSeenAt > existing.lastSeenAt ||
      (v.lastSeenAt === existing.lastSeenAt && v.enteredAt > existing.enteredAt)
    ) {
      deduped.set(dedupeKey, v);
    }
  }

  return Array.from(deduped.values()).sort((a, b) => b.enteredAt - a.enteredAt);
}

export function formatLiveVisitorSummary(
  visitors: Array<Pick<LiveVisitorPresence, 'visitorName' | 'cat' | 'enteredAt'>>,
  mode: 'host' | 'peer',
): string {
  if (visitors.length === 0) return '';
  if (visitors.length === 1) {
    const v = visitors[0];
    if (mode === 'host') {
      const d = new Date(v.enteredAt);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `🐾 ${v.visitorName} 正帶著 ${v.cat.name} 來作客（${hh}:${mm}）`;
    }
    return `🐾 ${v.visitorName} 也帶著 ${v.cat.name} 在屋內作客`;
  }

  const previewNames = visitors
    .slice(0, 3)
    .map((v) => v.visitorName)
    .join('、');
  const suffix = visitors.length > 3 ? ' 等' : '';
  if (mode === 'host') {
    return `🐾 目前有 ${visitors.length} 位貓友正在作客：${previewNames}${suffix}`;
  }
  return `🐾 屋內還有 ${visitors.length} 位貓友同行：${previewNames}${suffix}`;
}

export const ANONYMOUS_VISIT_GAP_MS = 60_000;

export interface LatestVisitorBanner {
  id: string;
  kind: 'named' | 'anonymous';
  visitedAt: number;
  visitorName?: string;
  visitorHouseCode?: string;
  catName?: string;
}

/**
 * 結合本機已記名的訪客紀錄（visitLogs / guestbook）與雲端 stats/visits 最新時間戳記：
 * 即使屋主不在線上、訪客未留言或尚未領養貓咪，也能補齊最新一次光臨的時間。
 */
export function resolveLatestVisitorBanner(opts: {
  visitLogs?: VisitLogEntry[];
  guestbook?: GuestbookEntry[];
  visitStats: HouseVisitStats | null;
}): LatestVisitorBanner | null {
  const logs = opts.visitLogs ?? [];
  let named: LatestVisitorBanner | null = null;
  if (logs.length > 0) {
    const first = logs[0];
    named = {
      id: first.id,
      kind: 'named',
      visitedAt: first.visitedAt,
      visitorName: first.visitorName,
      visitorHouseCode: first.visitorHouseCode,
      catName: first.catName,
    };
  } else {
    const gbWithCat = (opts.guestbook ?? []).find((g) => g.visitorCat);
    if (gbWithCat?.visitorCat) {
      named = {
        id: `gb-${gbWithCat.id}`,
        kind: 'named',
        visitedAt: gbWithCat.createdAt,
        visitorName: gbWithCat.visitorName,
        visitorHouseCode: gbWithCat.visitorHouseCode,
        catName: gbWithCat.visitorCat.name,
      };
    }
  }

  const statsVisitAt =
    opts.visitStats &&
    opts.visitStats.totalCount > 0 &&
    typeof opts.visitStats.updatedAt === 'number' &&
    Number.isFinite(opts.visitStats.updatedAt) &&
    opts.visitStats.updatedAt > 0
      ? opts.visitStats.updatedAt
      : null;

  if (
    statsVisitAt !== null &&
    (!named || statsVisitAt > named.visitedAt + ANONYMOUS_VISIT_GAP_MS)
  ) {
    return {
      id: `stats-${statsVisitAt}`,
      kind: 'anonymous',
      visitedAt: statsVisitAt,
    };
  }

  return named;
}
