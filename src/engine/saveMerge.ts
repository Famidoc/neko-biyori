import type {
  CatRecord,
  DailyGoalId,
  DiaryEntry,
  GiftRecord,
  GuestbookEntry,
  RoomThemeId,
  SaveData,
  VisitLogEntry,
} from '../data/types';
import { DEFAULT_ROOM_ID } from '../data/rooms';

function mergeGifts(a: GiftRecord[], b: GiftRecord[]): GiftRecord[] {
  const map = new Map<string, GiftRecord>();
  for (const g of [...a, ...b]) {
    const key = `${g.fromCatId}:${g.id}`;
    const prev = map.get(key);
    if (!prev || g.receivedAt < prev.receivedAt) {
      map.set(key, g);
    }
  }
  return Array.from(map.values()).sort((x, y) => y.receivedAt - x.receivedAt);
}

function maxOptionalTimestamp(a?: number, b?: number): number | undefined {
  if (a === undefined && b === undefined) return undefined;
  return Math.max(a ?? 0, b ?? 0);
}

function pickByDomainTimestamp<T>(
  local: T,
  remote: T,
  localTs: number | undefined,
  remoteTs: number | undefined,
  fallback: T,
): T {
  const lt = localTs ?? 0;
  const rt = remoteTs ?? 0;
  if (rt > lt) return remote;
  if (lt > rt) return local;
  return fallback;
}

function mergeCatRecord(localCat: CatRecord, remoteCat: CatRecord): CatRecord {
  // Use the fresher stats snapshot, while keeping monotonic progress (max intimacyXp, union gifts)
  // and per-domain last-write-wins for accessories, appearance, and name.
  const newer = remoteCat.updatedAt > localCat.updatedAt ? remoteCat : localCat;
  const older = newer === localCat ? remoteCat : localCat;
  const maxXp = Math.max(localCat.intimacyXp, remoteCat.intimacyXp);

  const hasExplicitAccTs =
    localCat.accessoriesUpdatedAt !== undefined ||
    remoteCat.accessoriesUpdatedAt !== undefined;
  let accWinner = pickByDomainTimestamp(
    localCat,
    remoteCat,
    localCat.accessoriesUpdatedAt,
    remoteCat.accessoriesUpdatedAt,
    newer,
  );
  if (
    !hasExplicitAccTs &&
    accWinner.equippedAccessories.length === 0 &&
    older.equippedAccessories.length > 0
  ) {
    accWinner = older;
  }
  const appWinner = pickByDomainTimestamp(
    localCat,
    remoteCat,
    localCat.appearanceUpdatedAt,
    remoteCat.appearanceUpdatedAt,
    newer,
  );
  const nameWinner = pickByDomainTimestamp(
    localCat,
    remoteCat,
    localCat.nameUpdatedAt,
    remoteCat.nameUpdatedAt,
    newer,
  );

  return {
    ...newer,
    name: nameWinner.name,
    nameUpdatedAt: maxOptionalTimestamp(localCat.nameUpdatedAt, remoteCat.nameUpdatedAt),
    appearanceOverride: appWinner.appearanceOverride,
    appearanceUpdatedAt: maxOptionalTimestamp(
      localCat.appearanceUpdatedAt,
      remoteCat.appearanceUpdatedAt,
    ),
    equippedAccessories: [...accWinner.equippedAccessories],
    accessoriesUpdatedAt: maxOptionalTimestamp(
      localCat.accessoriesUpdatedAt,
      remoteCat.accessoriesUpdatedAt,
    ),
    intimacyXp: maxXp,
    lastPetXpAt: maxOptionalTimestamp(localCat.lastPetXpAt, remoteCat.lastPetXpAt),
    lastPetFishAt: maxOptionalTimestamp(localCat.lastPetFishAt, remoteCat.lastPetFishAt),
    lastCareRewardAt: maxOptionalTimestamp(localCat.lastCareRewardAt, remoteCat.lastCareRewardAt),
    lastPlayRewardAt: maxOptionalTimestamp(localCat.lastPlayRewardAt, remoteCat.lastPlayRewardAt),
    lastFreeFeedXpAt: maxOptionalTimestamp(localCat.lastFreeFeedXpAt, remoteCat.lastFreeFeedXpAt),
    claimedIntimacyLevel: maxOptionalTimestamp(
      localCat.claimedIntimacyLevel,
      remoteCat.claimedIntimacyLevel,
    ),
    claimedStarlightCount: maxOptionalTimestamp(
      localCat.claimedStarlightCount,
      remoteCat.claimedStarlightCount,
    ),
    gifts: mergeGifts(localCat.gifts, remoteCat.gifts),
    adoptedAt: Math.min(localCat.adoptedAt, remoteCat.adoptedAt),
    updatedAt: Math.max(localCat.updatedAt, remoteCat.updatedAt),
  };
}

function mergeDiary(a: DiaryEntry[], b: DiaryEntry[]): DiaryEntry[] {
  const map = new Map<string, DiaryEntry>();
  for (const entry of [...a, ...b]) {
    map.set(entry.id, entry);
  }
  return Array.from(map.values())
    .sort((x, y) => y.timestamp - x.timestamp)
    .slice(0, 100);
}

function mergeGuestbook(a: GuestbookEntry[] = [], b: GuestbookEntry[] = []): GuestbookEntry[] {
  const map = new Map<string, GuestbookEntry>();
  for (const g of [...a, ...b]) {
    if (g && g.id) map.set(g.id, g);
  }
  return Array.from(map.values())
    .sort((x, y) => y.createdAt - x.createdAt)
    .slice(0, 50);
}

function mergeVisitLogs(a: VisitLogEntry[] = [], b: VisitLogEntry[] = []): VisitLogEntry[] {
  const map = new Map<string, VisitLogEntry>();
  for (const v of [...a, ...b]) {
    if (!v || !v.id) continue;
    const prev = map.get(v.id);
    map.set(v.id, {
      ...prev,
      ...v,
      message: v.message ?? prev?.message,
    });
  }
  return Array.from(map.values())
    .sort((x, y) => y.visitedAt - x.visitedAt)
    .slice(0, 20);
}

function unionStrings(a: string[], b: string[]): string[] {
  return Array.from(new Set([...a, ...b]));
}

export function isEmptyFreshSave(s: SaveData): boolean {
  return (
    s.cats.length === 0 &&
    (s.removedCatIds?.length ?? 0) === 0 &&
    s.diary.length === 0 &&
    s.unlockedAccessories.length === 0 &&
    s.totalFishEarned <= 60
  );
}

/**
 * 跨裝置溫和合併策略：
 * - 若其中一方為尚未領養貓咪的空白初始存檔，直接沿用另一方進度（方便清空本機後還原雲端）
 * - 貓咪清單取聯集，同隻貓取最高親密度與較新的即時狀態、禮物聯集（已送養移除的貓咪會以 tombstone 排除）
 * - 總賺取小魚乾、已解鎖穿搭與傢俱皆採單調遞增聯集，不因離線切換裝置而倒退
 */
export function mergeSaveData(local: SaveData, remote: SaveData): SaveData {
  if (isEmptyFreshSave(local) && !isEmptyFreshSave(remote)) {
    return { ...remote };
  }
  if (isEmptyFreshSave(remote) && !isEmptyFreshSave(local)) {
    return { ...local };
  }

  const mergedRemovedCatIds = unionStrings(
    local.removedCatIds ?? [],
    remote.removedCatIds ?? [],
  ).slice(0, 100);
  const removedCatSet = new Set(mergedRemovedCatIds);

  const catMap = new Map<string, CatRecord>();
  for (const c of local.cats) {
    if (removedCatSet.has(c.id)) continue;
    catMap.set(c.id, c);
  }
  for (const rc of remote.cats) {
    if (removedCatSet.has(rc.id)) continue;
    const existing = catMap.get(rc.id);
    if (existing) {
      catMap.set(rc.id, mergeCatRecord(existing, rc));
    } else {
      catMap.set(rc.id, rc);
    }
  }

  const mergedCats = Array.from(catMap.values()).sort((a, b) => a.adoptedAt - b.adoptedAt);
  const newerSave = remote.lastUpdatedAt > local.lastUpdatedAt ? remote : local;

  const activeCatExists = mergedCats.some((c) => c.id === newerSave.activeCatId);
  const activeCatId = activeCatExists
    ? newerSave.activeCatId
    : mergedCats[0]?.id ?? null;

  const mergedRooms = Array.from(
    new Set<RoomThemeId>([
      DEFAULT_ROOM_ID,
      ...(local.unlockedRooms ?? []),
      ...(remote.unlockedRooms ?? []),
    ]),
  );
  const hasExplicitRoomTs =
    local.roomUpdatedAt !== undefined || remote.roomUpdatedAt !== undefined;
  let roomWinner = pickByDomainTimestamp(
    local,
    remote,
    local.roomUpdatedAt,
    remote.roomUpdatedAt,
    newerSave,
  );
  if (!hasExplicitRoomTs) {
    const olderSave = newerSave === local ? remote : local;
    const winnerRoom = roomWinner.activeRoom ?? DEFAULT_ROOM_ID;
    if (
      winnerRoom === DEFAULT_ROOM_ID &&
      olderSave.activeRoom &&
      olderSave.activeRoom !== DEFAULT_ROOM_ID &&
      mergedRooms.includes(olderSave.activeRoom)
    ) {
      roomWinner = olderSave;
    }
  }
  const candidateRoom =
    roomWinner.activeRoom ??
    newerSave.activeRoom ??
    local.activeRoom ??
    remote.activeRoom ??
    DEFAULT_ROOM_ID;
  const activeRoom = mergedRooms.includes(candidateRoom)
    ? candidateRoom
    : DEFAULT_ROOM_ID;

  const mergedUnlockedFurniture = unionStrings(
    local.unlockedFurniture,
    remote.unlockedFurniture,
  );
  const hasExplicitFurnTs =
    (local.furnitureUpdatedAt ?? 0) > 0 || (remote.furnitureUpdatedAt ?? 0) > 0;
  const furnWinner = pickByDomainTimestamp(
    local,
    remote,
    local.furnitureUpdatedAt,
    remote.furnitureUpdatedAt,
    newerSave,
  );
  const placedFurniture = hasExplicitFurnTs
    ? furnWinner.placedFurniture.filter((id) => mergedUnlockedFurniture.includes(id))
    : furnWinner.placedFurniture.length > 0
      ? furnWinner.placedFurniture
      : unionStrings(local.placedFurniture, remote.placedFurniture);
  const furnitureLayout =
    furnWinner.furnitureLayout ?? local.furnitureLayout ?? remote.furnitureLayout;

  const mergedDeletedGuestbookIds = unionStrings(
    local.deletedGuestbookIds ?? [],
    remote.deletedGuestbookIds ?? [],
  ).slice(0, 100);
  const deletedGuestbookSet = new Set(mergedDeletedGuestbookIds);
  const deletedVisitLogSet = new Set(mergedDeletedGuestbookIds.map((id) => `gb-${id}`));

  return {
    version: 1,
    fishCoins: Math.max(local.fishCoins, remote.fishCoins),
    totalFishEarned: Math.max(local.totalFishEarned, remote.totalFishEarned),
    activeCatId,
    cats: mergedCats,
    removedCatIds: mergedRemovedCatIds,
    unlockedAccessories: unionStrings(local.unlockedAccessories, remote.unlockedAccessories),
    unlockedFurniture: mergedUnlockedFurniture,
    placedFurniture,
    furnitureLayout,
    furnitureUpdatedAt: maxOptionalTimestamp(local.furnitureUpdatedAt, remote.furnitureUpdatedAt),
    unlockedRooms: mergedRooms,
    activeRoom,
    roomUpdatedAt: maxOptionalTimestamp(local.roomUpdatedAt, remote.roomUpdatedAt),
    showCompanions: newerSave.showCompanions ?? local.showCompanions ?? remote.showCompanions ?? true,
    weather: newerSave.weather ?? local.weather ?? remote.weather ?? 'clear',
    companionDays: Math.max(1, local.companionDays ?? 1, remote.companionDays ?? 1),
    lastVisitDateKey: newerSave.lastVisitDateKey ?? local.lastVisitDateKey ?? remote.lastVisitDateKey,
    dailyProgress: (() => {
      const lp = local.dailyProgress;
      const rp = remote.dailyProgress;
      if (!lp) return rp;
      if (!rp) return lp;
      if (lp.dateKey === rp.dateKey) {
        return {
          dateKey: lp.dateKey,
          completedIds: unionStrings(lp.completedIds, rp.completedIds) as DailyGoalId[],
          claimedIds: unionStrings(lp.claimedIds, rp.claimedIds) as DailyGoalId[],
        };
      }
      return rp.dateKey > lp.dateKey ? rp : lp;
    })(),
    ownerNickname: newerSave.ownerNickname ?? local.ownerNickname ?? remote.ownerNickname,
    houseCode: newerSave.houseCode ?? local.houseCode ?? remote.houseCode,
    hasCustomizedHouseCode:
      local.hasCustomizedHouseCode || remote.hasCustomizedHouseCode ? true : undefined,
    houseGreeting: newerSave.houseGreeting ?? local.houseGreeting ?? remote.houseGreeting,
    housePublic: newerSave.housePublic ?? local.housePublic ?? remote.housePublic,
    visitProgress: (() => {
      const lv = local.visitProgress;
      const rv = remote.visitProgress;
      if (!lv) return rv;
      if (!rv) return lv;
      if (lv.dateKey === rv.dateKey) {
        return {
          dateKey: lv.dateKey,
          visitedKeys: unionStrings(lv.visitedKeys, rv.visitedKeys),
        };
      }
      return rv.dateKey > lv.dateKey ? rv : lv;
    })(),
    guestbook: mergeGuestbook(local.guestbook, remote.guestbook).filter(
      (g) => !deletedGuestbookSet.has(g.id),
    ),
    claimedGuestbookIds: unionStrings(
      local.claimedGuestbookIds ?? [],
      remote.claimedGuestbookIds ?? [],
    ),
    deletedGuestbookIds: mergedDeletedGuestbookIds,
    visitLogs: mergeVisitLogs(local.visitLogs, remote.visitLogs).filter(
      (v) => !deletedVisitLogSet.has(v.id),
    ),
    diary: mergeDiary(local.diary, remote.diary),
    lampOn: newerSave.lampOn,
    lastUpdatedAt: Math.max(local.lastUpdatedAt, remote.lastUpdatedAt),
  };
}

function canonicalizeValue(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.map((item) => canonicalizeValue(item));
  }
  const obj = val as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const next = canonicalizeValue(obj[key]);
    if (next !== undefined) {
      sorted[key] = next;
    }
  }
  return sorted;
}

function normalizeSaveForDiff(s: SaveData): SaveData {
  return {
    ...s,
    removedCatIds: s.removedCatIds ?? [],
    furnitureLayout: s.furnitureLayout ?? {},
    unlockedRooms: s.unlockedRooms ?? [DEFAULT_ROOM_ID],
    activeRoom: s.activeRoom ?? DEFAULT_ROOM_ID,
    showCompanions: s.showCompanions ?? true,
    weather: s.weather ?? 'clear',
    companionDays: Math.max(1, s.companionDays ?? 1),
    hasCustomizedHouseCode: s.hasCustomizedHouseCode ? true : undefined,
    guestbook: s.guestbook ?? [],
    claimedGuestbookIds: s.claimedGuestbookIds ?? [],
    deletedGuestbookIds: s.deletedGuestbookIds ?? [],
    visitLogs: s.visitLogs ?? [],
  };
}

/**
 * 比較兩份存檔是否有實質差異（忽略鍵順序、undefined 欄位與等效預設值），
 * 用於判斷合併後是否真的需要回寫雲端，避免無謂的覆寫或同步迴圈。
 */
export function hasSaveMeaningfulDiff(a: SaveData, b: SaveData): boolean {
  return (
    JSON.stringify(canonicalizeValue(normalizeSaveForDiff(a))) !==
    JSON.stringify(canonicalizeValue(normalizeSaveForDiff(b)))
  );
}
