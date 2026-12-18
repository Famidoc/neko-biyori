import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  CareActionType,
  CatBreedId,
  DailyGoalId,
  FurniturePlacement,
  GiftRecord,
  GuestbookEntry,
  HouseVisitStats,
  LiveVisitorPresence,
  PetZone,
  PublicHouseSnapshot,
  RoomThemeId,
  SaveData,
  TimeOfDay,
  TransientAction,
  WeatherMode,
} from '../data/types';
import { getRoomTheme } from '../data/rooms';
import { getCatGrowthInfo } from '../data/growth';
import {
  adoptCat,
  buyAccessory,
  buyFurniture,
  buyRoomTheme,
  completeMinigame,
  createInitialSave,
  feedCat,
  getActiveCat,
  performCare,
  petCat,
  reconcileIntimacyMilestones,
  rehomeCat,
  renameCat,
  resetFurnitureLayout,
  rewardInteractivePlay,
  selectRoomTheme,
  switchActiveCat,
  toggleAccessory,
  toggleCatKittenRecall,
  toggleFurniture,
  updateFurniturePosition,
  type InteractivePlayKind,
} from '../engine/actions';
import {
  claimDailyGoalReward,
  ensureDailyVisit,
  markDailyGoalCompleted,
} from '../engine/dailyGoals';
import { generateOfflineDiary } from '../engine/diary';
import { hasSaveMeaningfulDiff, isEmptyFreshSave, mergeSaveData } from '../engine/saveMerge';
import { resolveCatDisplayState, simulateElapsedTime } from '../engine/simulation';
import {
  buildPublicHouseSnapshot,
  catRecordToPublicSnapshot,
  decodeHouseCard,
  extractVisitParams,
  filterActiveLiveVisitors,
  generateHouseCode,
  ingestIncomingGuestbook,
  isOwnHouse,
  LIVE_VISITOR_HEARTBEAT_MS,
  LIVE_VISITOR_STALE_MS,
  markHouseVisitCounted,
  normalizeCustomHouseCode,
  NPC_NEIGHBOR_HOUSES,
  recordIncomingVisitLog,
  recordOutgoingVisitReward,
  removeGuestbookEntry,
  resolveEffectiveVisitStats,
  shouldCountHouseVisit,
  updateHouseProfile,
  VISIT_GIFT_FISH,
} from '../engine/social';
import { clearLocalSave, loadLocalSave, saveLocalSave } from '../services/localStore';
import { clearAllPolaroids } from '../services/photoDb';
import {
  deleteGuestbookEntry,
  deletePublicHouse,
  fetchIncomingGuestbook,
  fetchPublicHouseByCode,
  isFirebaseConfigured,
  listRecentPublicHouses,
  migrateHouseVisitStats,
  publishPublicHouse,
  pullSaveFromCloud,
  pushSaveToCloud,
  recordHouseVisit,
  removeLiveVisitor,
  sendGuestbookBlessing,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
  subscribeCloudSave,
  subscribeHouseVisitStats,
  subscribeIncomingGuestbook,
  subscribeLiveVisitors,
  upsertLiveVisitor,
} from '../services/firebaseSync';
import { formatFriendlyAuthError } from '../utils/inAppBrowser';

export type SyncStatus = 'offline-only' | 'idle' | 'syncing' | 'synced' | 'error';

export interface UpdateHouseProfileResult {
  saved: boolean;
  cloudStatus: 'published' | 'private' | 'local-only' | 'error' | 'conflict' | 'invalid';
  houseCode?: string;
  error?: string;
}

export interface RefreshGuestbookResult {
  ok: boolean;
  newCount: number;
  totalGiftFish: number;
  error?: string;
}

export type ResetSaveScope = 'local-only' | 'local-and-cloud';

export interface ResetSaveResult {
  ok: boolean;
  scope: ResetSaveScope;
  clearedPhotos: boolean;
  error?: string;
}

export interface ForceSyncResult {
  ok: boolean;
  catCount: number;
  activeCatName?: string;
  error?: string;
}

const VISIT_COOLDOWN_STORAGE_KEY = 'neko_biyori_visit_cooldown_v1';
let memoryVisitCooldownMap: Record<string, number> = {};

function loadVisitCooldownMap(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(VISIT_COOLDOWN_STORAGE_KEY);
    if (!raw) return memoryVisitCooldownMap;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return memoryVisitCooldownMap;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        clean[k] = v;
      }
    }
    memoryVisitCooldownMap = clean;
    return clean;
  } catch {
    return memoryVisitCooldownMap;
  }
}

function saveVisitCooldownMap(map: Record<string, number>): void {
  memoryVisitCooldownMap = map;
  try {
    window.localStorage.setItem(VISIT_COOLDOWN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Fallback to memory map when storage is blocked
  }
}

export function usePetStore(timeOfDay: TimeOfDay) {
  const [save, setSave] = useState<SaveData>(() => ensureDailyVisit(loadLocalSave()));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [transient, setTransient] = useState<TransientAction | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [visitorAlertNonce, setVisitorAlertNonce] = useState(0);
  const [unlockedGiftPopup, setUnlockedGiftPopup] = useState<GiftRecord | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authResolved, setAuthResolved] = useState(!isFirebaseConfigured);
  const [cloudHydratedUid, setCloudHydratedUid] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseConfigured ? 'idle' : 'offline-only',
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [visitingHouse, setVisitingHouse] = useState<PublicHouseSnapshot | null>(null);
  const [myHouseVisitStats, setMyHouseVisitStats] = useState<HouseVisitStats | null>(null);
  const [visitingHouseVisitStats, setVisitingHouseVisitStats] =
    useState<HouseVisitStats | null>(null);
  const [pendingUrlVisit, setPendingUrlVisit] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('visit')?.trim() || params.get('card')?.trim());
  });
  const [rawLiveVisitors, setRawLiveVisitors] = useState<LiveVisitorPresence[]>([]);
  const [rawVisitingLiveVisitors, setRawVisitingLiveVisitors] = useState<LiveVisitorPresence[]>(
    [],
  );
  const [visitorPruneNow, setVisitorPruneNow] = useState(() => Date.now());
  const [publicPlaza, setPublicPlaza] = useState<PublicHouseSnapshot[]>([]);
  const [plazaLoading, setPlazaLoading] = useState(false);
  const [cloudSocialError, setCloudSocialError] = useState<string | null>(null);
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  timeOfDayRef.current = timeOfDay;
  const lastPushedTsRef = useRef<number>(0);
  const recentPushedTsRef = useRef<Set<number>>(new Set());
  const pushSeqRef = useRef<number>(0);
  const cloudHydratedUidRef = useRef<string | null>(null);
  cloudHydratedUidRef.current = cloudHydratedUid;
  const hasPendingLocalEditRef = useRef<boolean>(false);
  const lastForegroundSyncAtRef = useRef<number>(0);
  const isForegroundSyncingRef = useRef<boolean>(false);
  const hasSimulatedStartupRef = useRef(false);
  const hasCheckedUrlVisitRef = useRef(false);
  const clientSessionIdRef = useRef<string>(
    `sess-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
  );
  const seenVisitorLogIdsRef = useRef<Set<string>>(new Set());
  const countingHouseRef = useRef<Set<string>>(new Set());
  const lastVisitorAlertAtRef = useRef<number>(0);
  const prevMyVisitStatsRef = useRef<{ houseCode: string; totalCount: number } | null>(null);
  const peerVisitorSeededHouseRef = useRef<string | null>(null);
  const seenPeerVisitorIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const triggerVisitorAlert = useCallback(() => {
    const now = Date.now();
    if (now - lastVisitorAlertAtRef.current < 3000) return;
    lastVisitorAlertAtRef.current = now;
    setVisitorAlertNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const readyForStartupSim =
    authResolved && (!user || cloudHydratedUid === user.uid || syncStatus === 'error');

  // Periodic tick & initial offline time evolution + diary generation + milestone reconciliation
  // Wait for initial cloud hydration so passive offline simulation never stamps stale local data over cloud state
  useEffect(() => {
    if (!readyForStartupSim) return;

    let startupAnnouncement: string | null = null;
    const runSimulation = (isStartup: boolean) => {
      const now = Date.now();
      setNowMs(now);
      setSave((prev) => {
        if (prev.cats.length === 0) return prev;
        let changed = false;
        const newDiaryEntries = [...prev.diary];
        const nextCats = prev.cats.map((cat, idx) => {
          const { cat: simulated, elapsedHours } = simulateElapsedTime(
            cat,
            now,
            timeOfDay,
            prev.lampOn,
          );
          if (simulated !== cat) {
            changed = true;
          }
          if (isStartup && elapsedHours >= 0.5 && cat.id === prev.activeCatId) {
            const entries = generateOfflineDiary(cat, elapsedHours, timeOfDay, now, idx);
            if (entries.length > 0) {
              newDiaryEntries.unshift(...entries);
              changed = true;
            }
          }
          return simulated;
        });

        let candidate: SaveData = changed
          ? {
              ...prev,
              cats: nextCats,
              diary: newDiaryEntries.slice(0, 100),
            }
          : prev;

        const reconciled = reconcileIntimacyMilestones(candidate, timeOfDay, now);
        if (reconciled.announcements.length > 0) {
          candidate = reconciled.save;
          changed = true;
          if (isStartup) {
            startupAnnouncement = reconciled.announcements[0];
          }
        }

        if (!changed) return prev;
        saveRef.current = candidate;
        saveLocalSave(candidate);
        return candidate;
      });
    };

    if (!hasSimulatedStartupRef.current) {
      hasSimulatedStartupRef.current = true;
      runSimulation(true);
      if (startupAnnouncement) {
        showToast(startupAnnouncement);
      }
    }

    const timer = window.setInterval(() => runSimulation(false), 30_000);
    return () => window.clearInterval(timer);
  }, [readyForStartupSim, timeOfDay, showToast]);

  // Expire transient poses accurately
  useEffect(() => {
    if (!transient) return;
    const wait = Math.max(0, transient.until - Date.now()) + 30;
    const id = window.setTimeout(() => {
      setNowMs(Date.now());
      setTransient(null);
    }, wait);
    return () => window.clearTimeout(id);
  }, [transient]);

  const recordPushedTs = useCallback((ts: number) => {
    lastPushedTsRef.current = ts;
    recentPushedTsRef.current.add(ts);
    if (recentPushedTsRef.current.size > 20) {
      const oldest = recentPushedTsRef.current.values().next().value;
      if (typeof oldest === 'number') {
        recentPushedTsRef.current.delete(oldest);
      }
    }
  }, []);

  const pushWithTracking = useCallback(
    async (uid: string, data: SaveData) => {
      const seq = ++pushSeqRef.current;
      recordPushedTs(data.lastUpdatedAt);
      setSyncStatus('syncing');
      try {
        await pushSaveToCloud(uid, data);
        if (pushSeqRef.current === seq) {
          setSyncStatus('synced');
          setSyncError(null);
        }
      } catch (err: unknown) {
        if (pushSeqRef.current === seq) {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : '雲端同步失敗');
        }
        throw err;
      }
    },
    [recordPushedTs],
  );

  const pullAndMergeFromCloud = useCallback(
    async (uid: string): Promise<SaveData> => {
      const remote = await pullSaveFromCloud(uid);
      const localNow = saveRef.current;
      const now = Date.now();

      if (remote) {
        const merged = reconcileIntimacyMilestones(
          mergeSaveData(localNow, remote),
          timeOfDayRef.current,
          now,
        ).save;

        const needsPush =
          !isEmptyFreshSave(merged) &&
          (hasPendingLocalEditRef.current || hasSaveMeaningfulDiff(remote, merged));

        const finalSave: SaveData =
          needsPush && merged.lastUpdatedAt <= remote.lastUpdatedAt
            ? { ...merged, lastUpdatedAt: remote.lastUpdatedAt + 1 }
            : merged;

        if (hasSaveMeaningfulDiff(localNow, finalSave)) {
          saveRef.current = finalSave;
          saveLocalSave(finalSave);
          setSave(finalSave);
        }

        if (needsPush) {
          hasPendingLocalEditRef.current = false;
          await pushWithTracking(uid, finalSave);
        } else {
          hasPendingLocalEditRef.current = false;
          setSyncStatus('synced');
          setSyncError(null);
        }
        return finalSave;
      }

      hasPendingLocalEditRef.current = false;
      if (!isEmptyFreshSave(localNow)) {
        await pushWithTracking(uid, localNow);
      } else {
        setSyncStatus('synced');
        setSyncError(null);
      }
      return localNow;
    },
    [pushWithTracking],
  );

  // Persist save locally whenever it changes, and push to Firestore ONLY after cloud hydration completes
  // Never overwrite cloud with an empty un-adopted save during automatic/background commits
  const commitSave = useCallback(
    (updater: (prev: SaveData) => SaveData) => {
      const prev = saveRef.current;
      const rawNext = updater(prev);
      if (rawNext === prev) return;
      const next: SaveData = {
        ...rawNext,
        lastUpdatedAt: Math.max(rawNext.lastUpdatedAt, prev.lastUpdatedAt + 1),
      };
      saveRef.current = next;
      saveLocalSave(next);
      setSave(next);

      if (user && isFirebaseConfigured && !isEmptyFreshSave(next)) {
        if (cloudHydratedUidRef.current === user.uid) {
          void pushWithTracking(user.uid, next).catch(() => {
            // Error state already set inside pushWithTracking
          });
        } else {
          hasPendingLocalEditRef.current = true;
        }
      }
    },
    [user, pushWithTracking],
  );

  // Firebase Auth + sequential cloud hydration before realtime Firestore listener
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return subscribeAuth((u) => {
      setUser(u);
      setAuthResolved(true);
      if (!u) {
        cloudHydratedUidRef.current = null;
        setCloudHydratedUid(null);
        hasPendingLocalEditRef.current = false;
        setSyncStatus('idle');
      }
    });
  }, []);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid || !isFirebaseConfigured) {
      cloudHydratedUidRef.current = null;
      setCloudHydratedUid(null);
      return;
    }

    let cancelled = false;
    let unsub: (() => void) | undefined;
    cloudHydratedUidRef.current = null;
    setCloudHydratedUid(null);
    setSyncStatus('syncing');

    void (async () => {
      try {
        await pullAndMergeFromCloud(uid);
        if (cancelled) return;

        cloudHydratedUidRef.current = uid;
        setCloudHydratedUid(uid);
        setSyncStatus('synced');
        setSyncError(null);

        unsub = subscribeCloudSave(
          uid,
          (remoteSnap, meta) => {
            if (meta.hasPendingWrites || meta.fromCache) {
              return;
            }
            if (
              remoteSnap.lastUpdatedAt === lastPushedTsRef.current ||
              recentPushedTsRef.current.has(remoteSnap.lastUpdatedAt)
            ) {
              setSyncStatus('synced');
              setSyncError(null);
              return;
            }
            const localNow = saveRef.current;
            const merged = reconcileIntimacyMilestones(
              mergeSaveData(localNow, remoteSnap),
              timeOfDayRef.current,
              Date.now(),
            ).save;

            if (hasSaveMeaningfulDiff(localNow, merged)) {
              saveRef.current = merged;
              saveLocalSave(merged);
              setSave(merged);
            }

            if (!isEmptyFreshSave(merged) && hasSaveMeaningfulDiff(remoteSnap, merged)) {
              const bumpedTs = Math.max(merged.lastUpdatedAt, remoteSnap.lastUpdatedAt + 1);
              const toPush: SaveData =
                bumpedTs === merged.lastUpdatedAt
                  ? merged
                  : { ...merged, lastUpdatedAt: bumpedTs };
              if (toPush !== merged) {
                saveRef.current = toPush;
                saveLocalSave(toPush);
                setSave(toPush);
              }
              void pushWithTracking(uid, toPush).catch(() => {
                // Error state handled inside pushWithTracking
              });
            } else {
              setSyncStatus('synced');
              setSyncError(null);
            }
          },
          (err) => {
            setSyncStatus('error');
            setSyncError(err.message);
          },
        );
      } catch (err) {
        if (!cancelled) {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : '雲端同步失敗');
        }
      }
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [user?.uid, pullAndMergeFromCloud, pushWithTracking]);

  // Re-pull from server when returning to foreground or reconnecting online (mobile Safari / PWA)
  useEffect(() => {
    const uid = user?.uid;
    if (!uid || !isFirebaseConfigured || cloudHydratedUid !== uid) return;

    const triggerResumeSync = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (isForegroundSyncingRef.current || now - lastForegroundSyncAtRef.current < 3000) {
        return;
      }
      isForegroundSyncingRef.current = true;
      lastForegroundSyncAtRef.current = now;
      void pullAndMergeFromCloud(uid)
        .catch((err: unknown) => {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : '雲端同步失敗');
        })
        .finally(() => {
          isForegroundSyncingRef.current = false;
        });
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerResumeSync();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', triggerResumeSync);
    window.addEventListener('online', triggerResumeSync);
    window.addEventListener('focus', triggerResumeSync);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', triggerResumeSync);
      window.removeEventListener('online', triggerResumeSync);
      window.removeEventListener('focus', triggerResumeSync);
    };
  }, [user?.uid, cloudHydratedUid, pullAndMergeFromCloud]);

  const activeCat = useMemo(() => getActiveCat(save), [save]);

  const displayState = useMemo(() => {
    if (!activeCat) return null;
    const hasBoxPlaced = save.placedFurniture.includes('cardboard-box');
    return resolveCatDisplayState(
      activeCat,
      timeOfDay,
      save.lampOn,
      transient,
      nowMs,
      hasBoxPlaced,
    );
  }, [activeCat, timeOfDay, save.lampOn, save.placedFurniture, transient, nowMs]);

  const handleAdopt = useCallback(
    (breed: CatBreedId, name: string) => {
      const now = Date.now();
      setNowMs(now);
      commitSave((prev) => adoptCat(prev, breed, name, timeOfDay, now).save);
      showToast(`歡迎新夥伴回家！`);
    },
    [commitSave, timeOfDay, showToast],
  );

  const handleSwitchCat = useCallback(
    (catId: string) => {
      const now = Date.now();
      setNowMs(now);
      setTransient(null);
      commitSave((prev) => switchActiveCat(prev, catId, now));
    },
    [commitSave],
  );

  const handleRenameCat = useCallback(
    (catId: string, nextName: string): boolean => {
      const now = Date.now();
      const res = renameCat(saveRef.current, catId, nextName, now);
      if (!res) return false;
      setNowMs(now);
      commitSave(() => res.save);
      showToast(`已將「${res.oldName}」改名為「${res.cat.name}」✨`);
      return true;
    },
    [commitSave, showToast],
  );

  const handleRehomeCat = useCallback(
    (catId: string): boolean => {
      const now = Date.now();
      const res = rehomeCat(saveRef.current, catId, timeOfDay, now);
      if (!res) return false;
      const wasActive = saveRef.current.activeCatId === catId;
      setNowMs(now);
      if (wasActive) {
        setTransient(null);
      }
      commitSave(() => res.save);
      if (res.save.cats.length === 0 && user && isFirebaseConfigured && res.save.houseCode) {
        void deletePublicHouse(res.save.houseCode);
      }
      showToast(`祝福「${res.removedCat.name}」前往幸福新家，永遠快樂健康 🌷`);
      return true;
    },
    [commitSave, timeOfDay, user, showToast],
  );

  const handlePet = useCallback(
    (zone: PetZone) => {
      const now = Date.now();
      setNowMs(now);
      const res = petCat(saveRef.current, zone, timeOfDay, now);
      if (!res) return null;
      commitSave(() => markDailyGoalCompleted(res.save, 'interact', now));
      setTransient(res.transient);
      if (res.unlockedGift) {
        setUnlockedGiftPopup(res.unlockedGift);
      }
      if (res.milestoneAnnouncements.length > 0) {
        showToast(res.milestoneAnnouncements[0]);
      }
      return res;
    },
    [commitSave, timeOfDay, showToast],
  );

  const handleFeed = useCallback(
    (snackId: string) => {
      const now = Date.now();
      setNowMs(now);
      const res = feedCat(saveRef.current, snackId, timeOfDay, now);
      if (!res) {
        showToast('小魚乾不夠囉，快來玩逗貓棒賺取吧！');
        return false;
      }
      commitSave(() => markDailyGoalCompleted(res.save, 'care', now));
      setTransient(res.transient);
      showToast(res.milestoneAnnouncements[0] ?? res.feedbackText);
      return true;
    },
    [commitSave, timeOfDay, showToast],
  );

  const handleCare = useCallback(
    (action: CareActionType) => {
      const now = Date.now();
      setNowMs(now);
      const res = performCare(saveRef.current, action, timeOfDay, now);
      if (!res) return false;
      commitSave(() => markDailyGoalCompleted(res.save, 'care', now));
      setTransient(res.transient);
      if (res.milestoneAnnouncements.length > 0) {
        showToast(res.milestoneAnnouncements[0]);
      } else {
        showToast(
          res.fishReward > 0
            ? `${res.feedbackText} (+${res.fishReward} 🐟)`
            : res.feedbackText,
        );
      }
      return true;
    },
    [commitSave, timeOfDay, showToast],
  );

  const handleToggleLamp = useCallback(() => {
    const now = Date.now();
    const nextLampOn = !saveRef.current.lampOn;
    const active = getActiveCat(saveRef.current);
    setNowMs(now);
    setTransient(null);
    commitSave((prev) => ({
      ...prev,
      lampOn: nextLampOn,
      lastUpdatedAt: now,
    }));
    if (!nextLampOn) {
      if (active?.breed === 'black' && timeOfDay === 'night') {
        showToast('已關燈睡覺 ✨ 純黑貓露出夜光大眼陪你入眠！');
      } else {
        showToast('已關燈休息，貓咪開始安穩打盹（元氣加速恢復 💤）');
      }
    } else {
      showToast('已打開房間燈光，貓咪醒來陪你玩囉 ☀️');
    }
  }, [commitSave, timeOfDay, showToast]);

  const handleBuyAccessory = useCallback(
    (id: string) => {
      const now = Date.now();
      const next = buyAccessory(saveRef.current, id, now);
      if (!next || next === saveRef.current) return false;
      commitSave(() => next);
      showToast('已購入並穿戴新配件！');
      return true;
    },
    [commitSave, showToast],
  );

  const handleToggleAccessory = useCallback(
    (id: string) => {
      commitSave((prev) => toggleAccessory(prev, id, Date.now()));
    },
    [commitSave],
  );

  const handleBuyFurniture = useCallback(
    (id: string) => {
      const now = Date.now();
      const next = buyFurniture(saveRef.current, id, now);
      if (!next || next === saveRef.current) return false;
      commitSave(() => next);
      showToast('新傢俱已擺進房間裡囉！');
      return true;
    },
    [commitSave, showToast],
  );

  const handleToggleFurniture = useCallback(
    (id: string) => {
      commitSave((prev) => toggleFurniture(prev, id, Date.now()));
    },
    [commitSave],
  );

  const handleMoveFurniture = useCallback(
    (id: string, placement: FurniturePlacement) => {
      commitSave((prev) => updateFurniturePosition(prev, id, placement, Date.now()));
    },
    [commitSave],
  );

  const handleResetFurnitureLayout = useCallback(() => {
    commitSave((prev) => resetFurnitureLayout(prev, Date.now()));
    showToast('已將傢俱恢復為預設擺設 ✨');
  }, [commitSave, showToast]);

  const handleBuyRoom = useCallback(
    (roomId: RoomThemeId) => {
      const now = Date.now();
      const next = buyRoomTheme(saveRef.current, roomId, now);
      if (!next) return false;
      commitSave(() => next);
      const theme = getRoomTheme(roomId);
      showToast(`已解鎖並切換至「${theme.name}」${theme.emoji}`);
      return true;
    },
    [commitSave, showToast],
  );

  const handleSelectRoom = useCallback(
    (roomId: RoomThemeId) => {
      const now = Date.now();
      commitSave((prev) => selectRoomTheme(prev, roomId, now));
      const theme = getRoomTheme(roomId);
      showToast(`房間場景已切換為「${theme.name}」✨`);
    },
    [commitSave, showToast],
  );

  const handleToggleKittenRecall = useCallback(
    (catId: string) => {
      const target = saveRef.current.cats.find((c) => c.id === catId);
      if (!target) return;
      const now = Date.now();
      const nextSave = toggleCatKittenRecall(saveRef.current, catId, now);
      commitSave(() => nextSave);
      const updated = nextSave.cats.find((c) => c.id === catId);
      if (updated) {
        const info = getCatGrowthInfo(updated);
        showToast(
          info.isRecallingKitten
            ? `已切換為「🍼 回憶 ${updated.name} 小奶貓時光」`
            : `已恢復 ${updated.name} 原本的「${info.emoji} ${info.label}」模樣 ✨`,
        );
      }
    },
    [commitSave, showToast],
  );

  const handleCompleteMinigame = useCallback(
    (hits: number, maxCombo: number, toyMode: 'feather' | 'laser') => {
      const now = Date.now();
      setNowMs(now);
      const res = completeMinigame(saveRef.current, hits, maxCombo, toyMode, timeOfDay, now);
      commitSave(() => markDailyGoalCompleted(res.save, 'interact', now));
      setTransient(res.transient);
      showToast(
        res.milestoneAnnouncements[0] ?? `逗貓大成功！獲得 ${res.fishEarned} 條小魚乾 🐟`,
      );
      return res;
    },
    [commitSave, timeOfDay, showToast],
  );

  const handleInteractivePlay = useCallback(
    (kind: InteractivePlayKind) => {
      const now = Date.now();
      setNowMs(now);
      const res = rewardInteractivePlay(saveRef.current, kind, timeOfDay, now);
      if (!res) return null;
      const goal: DailyGoalId = kind === 'hand-feed' || kind === 'hand-brush' ? 'care' : 'interact';
      commitSave(() => markDailyGoalCompleted(res.save, goal, now));
      setTransient(res.transient);
      if (res.milestoneAnnouncements.length > 0) {
        showToast(res.milestoneAnnouncements[0]);
      } else if (kind !== 'call' && kind !== 'furniture') {
        showToast(res.feedbackText);
      }
      return res;
    },
    [commitSave, timeOfDay, showToast],
  );

  const handleRecordPhotoGoal = useCallback(() => {
    const now = Date.now();
    commitSave((prev) => markDailyGoalCompleted(prev, 'photo', now));
  }, [commitSave]);

  const handleClaimDailyGoal = useCallback(
    (goalId: DailyGoalId) => {
      const now = Date.now();
      const res = claimDailyGoalReward(saveRef.current, goalId, now);
      if (!res) return false;
      commitSave(() => res.save);
      showToast(`領取暖心小目標獎勵 +${res.rewardFish} 🐟`);
      return true;
    },
    [commitSave, showToast],
  );

  const handleToggleShowCompanions = useCallback(() => {
    commitSave((prev) => ({
      ...prev,
      showCompanions: !(prev.showCompanions ?? true),
      lastUpdatedAt: Date.now(),
    }));
  }, [commitSave]);

  const handleCycleWeather = useCallback(() => {
    const order: WeatherMode[] = ['clear', 'rain', 'sakura', 'fireflies'];
    const labels: Record<WeatherMode, string> = {
      clear: '晴朗微風 ☀️',
      rain: '窗邊細雨 🌧️',
      sakura: '春日落櫻 🌸',
      fireflies: '仲夏流螢 ✨',
    };
    const cur = saveRef.current.weather ?? 'clear';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    commitSave((prev) => ({
      ...prev,
      weather: next,
      lastUpdatedAt: Date.now(),
    }));
    showToast(`窗外氛圍切換為：${labels[next]}`);
    return next;
  }, [commitSave, showToast]);

  const handleImportSave = useCallback(
    (imported: SaveData) => {
      const now = Date.now();
      commitSave((prev) => {
        const merged = reconcileIntimacyMilestones(
          mergeSaveData(prev, { ...imported, lastUpdatedAt: now }),
          timeOfDay,
          now,
        ).save;
        return merged;
      });
      showToast('已成功匯入並合併存檔！');
    },
    [commitSave, showToast, timeOfDay],
  );

  const handleGoogleLogin = useCallback(async () => {
    try {
      setSyncStatus('syncing');
      setSyncError(null);
      const u = await signInWithGoogle();
      if (u) {
        setUser(u);
        showToast('Google 雲端同步已連線！');
      }
    } catch (err) {
      const friendly = formatFriendlyAuthError(err);
      setSyncStatus('error');
      setSyncError(friendly);
      showToast(friendly);
    }
  }, [showToast]);

  const handleGoogleLogout = useCallback(async () => {
    await signOutGoogle();
    setUser(null);
    cloudHydratedUidRef.current = null;
    setCloudHydratedUid(null);
    hasPendingLocalEditRef.current = false;
    recentPushedTsRef.current.clear();
    setSyncStatus('idle');
    showToast('已登出雲端帳號，仍完整保留本機存檔');
  }, [showToast]);

  const handleForceSync = useCallback(async (): Promise<ForceSyncResult> => {
    if (!user) {
      return {
        ok: false,
        catCount: saveRef.current.cats.length,
        error: '尚未登入 Google 帳號',
      };
    }
    try {
      setSyncStatus('syncing');
      const merged = await pullAndMergeFromCloud(user.uid);
      cloudHydratedUidRef.current = user.uid;
      setCloudHydratedUid(user.uid);
      setSyncStatus('synced');
      setSyncError(null);
      showToast('已完成跨裝置雲端雙向同步！');
      return {
        ok: true,
        catCount: merged.cats.length,
        activeCatName: getActiveCat(merged)?.name,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '同步失敗';
      setSyncStatus('error');
      setSyncError(msg);
      return {
        ok: false,
        catCount: saveRef.current.cats.length,
        error: msg,
      };
    }
  }, [user, pullAndMergeFromCloud, showToast]);

  // Ensure local houseCode exists even offline, and sync cloud social profile & incoming guestbook AFTER cloud hydration
  useEffect(() => {
    if (!save.houseCode) {
      const generated = generateHouseCode(user?.uid || save.activeCatId || undefined);
      setSave((prev) => {
        if (prev.houseCode) return prev;
        const next = updateHouseProfile(prev, { houseCode: generated }, Date.now());
        saveLocalSave(next);
        return next;
      });
    }
  }, [save.houseCode, save.activeCatId, user?.uid]);

  const publicHouseCatSig = useMemo(
    () =>
      [
        save.activeCatId ?? '',
        save.activeRoom ?? '',
        save.weather ?? '',
        save.placedFurniture.join(','),
        save.cats
          .map(
            (c) =>
              `${c.id}:${c.name}:${c.appearanceOverride ?? 'auto'}:${c.equippedAccessories.join('+')}`,
          )
          .join(','),
      ].join('|'),
    [save.activeCatId, save.activeRoom, save.weather, save.placedFurniture, save.cats],
  );

  useEffect(() => {
    if (!user || !isFirebaseConfigured) return;
    if (cloudHydratedUid !== user.uid) return;
    if (saveRef.current.cats.length === 0) return;

    let cancelled = false;
    const desiredCode = saveRef.current.houseCode || generateHouseCode(user.uid);
    const desiredName =
      saveRef.current.ownerNickname || user.displayName || '愛貓主人';

    if (!saveRef.current.houseCode || !saveRef.current.ownerNickname) {
      commitSave((prev) =>
        updateHouseProfile(
          prev,
          {
            houseCode: prev.houseCode || desiredCode,
            ownerNickname: prev.ownerNickname || desiredName,
          },
          Date.now(),
        ),
      );
    }

    const snap = buildPublicHouseSnapshot(
      { ...saveRef.current, houseCode: desiredCode, ownerNickname: desiredName },
      desiredName,
      user.uid,
    );
    if (snap && saveRef.current.housePublic !== false) {
      void publishPublicHouse(snap).then((res) => {
        if (!cancelled && !res.ok && res.error) {
          setCloudSocialError(res.error);
        } else if (!cancelled && res.ok) {
          setCloudSocialError(null);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [
    user,
    cloudHydratedUid,
    save.cats.length,
    save.houseCode,
    save.housePublic,
    save.showCompanions,
    publicHouseCatSig,
    commitSave,
  ]);

  // Real-time incoming guestbook & live visitor listeners for my house (wait for cloud hydration when signed in)
  useEffect(() => {
    const myCode = save.houseCode?.trim().toUpperCase();
    if (!isFirebaseConfigured || !myCode) {
      setRawLiveVisitors([]);
      return;
    }
    if (user && cloudHydratedUid !== user.uid) {
      return;
    }

    const unsubGuestbook = subscribeIncomingGuestbook(
      myCode,
      (entries) => {
        if (entries.length === 0) return;
        const preview = ingestIncomingGuestbook(
          saveRef.current,
          entries,
          timeOfDayRef.current,
          Date.now(),
        );
        if (preview.newlyClaimed.length === 0 && preview.save === saveRef.current) return;
        commitSave((prev) =>
          ingestIncomingGuestbook(prev, entries, timeOfDayRef.current, Date.now()).save,
        );
        if (preview.newlyClaimed.length > 0) {
          triggerVisitorAlert();
          showToast(
            `🏠 收到 ${preview.newlyClaimed.length} 則新貓友留言，領取 +${preview.totalGiftFish} 🐟！`,
          );
        }
      },
      (err) => {
        setCloudSocialError(err.message);
      },
    );

    const unsubVisitors = subscribeLiveVisitors(myCode, (list) => {
      const now = Date.now();
      const others = filterActiveLiveVisitors(
        list,
        {
          selfSessionId: clientSessionIdRef.current,
          selfUid: user?.uid,
          selfHouseCode: saveRef.current.houseCode,
        },
        now,
        LIVE_VISITOR_STALE_MS,
      );
      setRawLiveVisitors(others);
      let hasNewLiveVisitor = false;
      for (const v of others) {
        const logKey = `live-${v.id}-${v.enteredAt}`;
        if (!seenVisitorLogIdsRef.current.has(logKey)) {
          seenVisitorLogIdsRef.current.add(logKey);
          hasNewLiveVisitor = true;
          commitSave((prev) =>
            recordIncomingVisitLog(prev, {
              id: logKey,
              visitorName: v.visitorName,
              visitorHouseCode: v.visitorHouseCode,
              catName: v.cat.name,
              catBreed: v.cat.breed,
              visitedAt: v.enteredAt || now,
            }),
          );
          showToast(`🐾 ${v.visitorName} 帶著 ${v.cat.name} 來你家串門子囉！`);
        }
      }
      if (hasNewLiveVisitor) {
        triggerVisitorAlert();
      }
    });

    return () => {
      unsubGuestbook();
      unsubVisitors();
    };
  }, [save.houseCode, user?.uid, cloudHydratedUid, commitSave, showToast, triggerVisitorAlert]);

  // Only run stale-visitor prune timer while at least one live visitor is tracked
  useEffect(() => {
    if (rawLiveVisitors.length === 0 && rawVisitingLiveVisitors.length === 0) return;
    const pruneTimer = window.setInterval(() => {
      setVisitorPruneNow(Date.now());
    }, 10_000);
    return () => window.clearInterval(pruneTimer);
  }, [rawLiveVisitors.length, rawVisitingLiveVisitors.length]);

  const liveVisitors = useMemo(
    () =>
      filterActiveLiveVisitors(
        rawLiveVisitors,
        {
          selfSessionId: clientSessionIdRef.current,
          selfUid: user?.uid,
          selfHouseCode: save.houseCode,
        },
        visitorPruneNow,
        LIVE_VISITOR_STALE_MS,
      ),
    [rawLiveVisitors, user?.uid, save.houseCode, visitorPruneNow],
  );

  // Visiting side: also observe peer visitors currently inside the same neighbor house
  useEffect(() => {
    const targetCode = visitingHouse?.houseCode?.trim().toUpperCase();
    peerVisitorSeededHouseRef.current = null;
    seenPeerVisitorIdsRef.current.clear();
    if (
      !isFirebaseConfigured ||
      !visitingHouse ||
      visitingHouse.isNpc ||
      !targetCode ||
      targetCode === 'NEKO-CARD'
    ) {
      setRawVisitingLiveVisitors([]);
      return;
    }
    const unsub = subscribeLiveVisitors(targetCode, (list) => {
      setRawVisitingLiveVisitors(list);
      const activePeers = filterActiveLiveVisitors(
        list,
        {
          selfSessionId: clientSessionIdRef.current,
          selfUid: user?.uid,
          selfHouseCode: saveRef.current.houseCode,
        },
        Date.now(),
        LIVE_VISITOR_STALE_MS,
      );
      if (peerVisitorSeededHouseRef.current !== targetCode) {
        peerVisitorSeededHouseRef.current = targetCode;
        for (const p of activePeers) {
          seenPeerVisitorIdsRef.current.add(p.id);
        }
        return;
      }
      let hasNewPeer = false;
      for (const p of activePeers) {
        if (!seenPeerVisitorIdsRef.current.has(p.id)) {
          seenPeerVisitorIdsRef.current.add(p.id);
          hasNewPeer = true;
        }
      }
      if (hasNewPeer) {
        triggerVisitorAlert();
      }
    });
    return () => {
      unsub();
      peerVisitorSeededHouseRef.current = null;
      seenPeerVisitorIdsRef.current.clear();
      setRawVisitingLiveVisitors([]);
    };
  }, [visitingHouse, user?.uid, triggerVisitorAlert]);

  const visitingLiveVisitors = useMemo(
    () =>
      filterActiveLiveVisitors(
        rawVisitingLiveVisitors,
        {
          selfSessionId: clientSessionIdRef.current,
          selfUid: user?.uid,
          selfHouseCode: save.houseCode,
        },
        visitorPruneNow,
        LIVE_VISITOR_STALE_MS,
      ),
    [rawVisitingLiveVisitors, user?.uid, save.houseCode, visitorPruneNow],
  );

  // Real-time house visitor stats listeners (my house & currently visited cloud house)
  useEffect(() => {
    const myCode = save.houseCode?.trim().toUpperCase();
    prevMyVisitStatsRef.current = null;
    if (!isFirebaseConfigured || !myCode || myCode === 'NEKO-CARD') {
      setMyHouseVisitStats(null);
      return;
    }
    return subscribeHouseVisitStats(myCode, (stats) => {
      setMyHouseVisitStats(stats);
      const nextTotal = stats?.totalCount ?? 0;
      const prev = prevMyVisitStatsRef.current;
      if (prev && prev.houseCode === myCode && nextTotal > prev.totalCount) {
        triggerVisitorAlert();
      }
      prevMyVisitStatsRef.current = { houseCode: myCode, totalCount: nextTotal };
    });
  }, [save.houseCode, triggerVisitorAlert]);

  useEffect(() => {
    const targetCode = visitingHouse?.houseCode?.trim().toUpperCase();
    if (
      !isFirebaseConfigured ||
      !visitingHouse ||
      visitingHouse.isNpc ||
      !targetCode ||
      targetCode === 'NEKO-CARD'
    ) {
      setVisitingHouseVisitStats(null);
      return;
    }
    return subscribeHouseVisitStats(targetCode, setVisitingHouseVisitStats);
  }, [visitingHouse]);

  // Record a house visit once per 10-min cooldown when visiting another player's cloud house (works even without login or adopted cat)
  useEffect(() => {
    if (!isFirebaseConfigured || !authResolved || !visitingHouse) return;
    if (visitingHouse.isNpc || !visitingHouse.houseCode || visitingHouse.houseCode === 'NEKO-CARD') {
      return;
    }
    if (isOwnHouse(visitingHouse, save.houseCode, user?.uid)) return;

    const targetCode = visitingHouse.houseCode.trim().toUpperCase();
    const now = Date.now();
    const cooldownMap = loadVisitCooldownMap();
    if (
      countingHouseRef.current.has(targetCode) ||
      !shouldCountHouseVisit(targetCode, cooldownMap, now)
    ) {
      return;
    }

    let cancelled = false;
    countingHouseRef.current.add(targetCode);
    void recordHouseVisit(targetCode)
      .then((res) => {
        if (res.ok) {
          saveVisitCooldownMap(markHouseVisitCounted(targetCode, loadVisitCooldownMap(), Date.now()));
          if (!cancelled && res.stats) {
            setVisitingHouseVisitStats(res.stats);
          }
        }
      })
      .finally(() => {
        countingHouseRef.current.delete(targetCode);
      });

    return () => {
      cancelled = true;
    };
  }, [authResolved, visitingHouse, save.houseCode, user?.uid]);

  const myVisitCounts = useMemo(
    () => resolveEffectiveVisitStats(myHouseVisitStats, nowMs),
    [myHouseVisitStats, nowMs],
  );

  const visitingVisitCounts = useMemo(
    () => resolveEffectiveVisitStats(visitingHouseVisitStats, nowMs),
    [visitingHouseVisitStats, nowMs],
  );

  // Visitor side: broadcast real-time presence while visiting an online neighbor's house, remove immediately on leave
  useEffect(() => {
    if (
      !isFirebaseConfigured ||
      !visitingHouse ||
      visitingHouse.isNpc ||
      !visitingHouse.houseCode ||
      visitingHouse.houseCode === 'NEKO-CARD' ||
      !activeCat
    ) {
      return;
    }

    const targetCode = visitingHouse.houseCode.trim().toUpperCase();
    const visitorId = clientSessionIdRef.current;
    const enteredAt = Date.now();
    const catSnap = catRecordToPublicSnapshot(activeCat);

    const sendHeartbeat = () => {
      const visitorName =
        (saveRef.current.ownerNickname || user?.displayName || '來訪貓友')
          .trim()
          .slice(0, 18) || '來訪貓友';
      void upsertLiveVisitor(targetCode, {
        id: visitorId,
        visitorUid: user?.uid,
        visitorName,
        visitorHouseCode: saveRef.current.houseCode,
        cat: catSnap,
        enteredAt,
        lastSeenAt: Date.now(),
      });
    };

    sendHeartbeat();
    const hb = window.setInterval(sendHeartbeat, LIVE_VISITOR_HEARTBEAT_MS);
    const handlePageHide = () => {
      void removeLiveVisitor(targetCode, visitorId);
    };
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(hb);
      window.removeEventListener('pagehide', handlePageHide);
      void removeLiveVisitor(targetCode, visitorId);
    };
  }, [visitingHouse, activeCat, user?.uid, user?.displayName]);

  // Check URL ?visit= / ?card= invite on initial load
  useEffect(() => {
    if (hasCheckedUrlVisitRef.current || typeof window === 'undefined') return;
    hasCheckedUrlVisitRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const visitCode = params.get('visit')?.trim().toUpperCase();
    const cardRaw = params.get('card')?.trim();
    if (!visitCode && !cardRaw) {
      setPendingUrlVisit(false);
      return;
    }

    const cleanUrl = `${window.location.pathname}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    void (async () => {
      try {
        const myHouseCode = saveRef.current.houseCode?.trim().toUpperCase();
        if (visitCode && myHouseCode && visitCode === myHouseCode) {
          showToast('🏡 這是你自己的小屋連結喔！已經直接幫你回到家了');
          return;
        }
        if (visitCode && isFirebaseConfigured) {
          const cloud = await fetchPublicHouseByCode(visitCode);
          if (cloud) {
            if (isOwnHouse(cloud, saveRef.current.houseCode, user?.uid)) {
              showToast('🏡 這是你自己的小屋連結喔！已經直接幫你回到家了');
              return;
            }
            setVisitingHouse(cloud);
            showToast(`🚪 歡迎來到「${cloud.ownerName}」的小屋！`);
            return;
          }
        }
        if (cardRaw) {
          const decoded = decodeHouseCard(cardRaw);
          if (decoded) {
            if (isOwnHouse(decoded, saveRef.current.houseCode, user?.uid)) {
              showToast('🏡 這是你自己的小屋連結喔！已經直接幫你回到家了');
              return;
            }
            setVisitingHouse(decoded);
            showToast(`🚪 歡迎來到「${decoded.ownerName}」的小屋！`);
            return;
          }
        }
        if (visitCode) {
          const npc = NPC_NEIGHBOR_HOUSES.find((h) => h.houseCode === visitCode);
          if (npc) {
            setVisitingHouse(npc);
            showToast(`🚪 歡迎來到「${npc.ownerName}」的小屋！`);
          }
        }
      } finally {
        setPendingUrlVisit(false);
      }
    })();
  }, [showToast]);

  // If Firebase Auth or cloud save hydration later reveals the visited house is our own, exit visit mode cleanly
  useEffect(() => {
    if (visitingHouse && isOwnHouse(visitingHouse, save.houseCode, user?.uid)) {
      setVisitingHouse(null);
      showToast('🏡 這是你自己的小屋喔！已直接切回自家模式');
    }
  }, [visitingHouse, save.houseCode, user?.uid, showToast]);

  const enterVisitHouse = useCallback(
    (house: PublicHouseSnapshot) => {
      if (isOwnHouse(house, saveRef.current.houseCode, user?.uid)) {
        showToast('🏡 這是你自己的小屋喔！不用敲門，直接在家陪貓咪吧');
        return;
      }
      setVisitingHouse(house);
      showToast(`🚪 進入「${house.ownerName}」的小屋串門子！`);
    },
    [showToast, user?.uid],
  );

  const leaveVisitHouse = useCallback(() => {
    setVisitingHouse(null);
    showToast('🏡 已經回到自己的溫馨小屋啦！');
  }, [showToast]);

  const handleVisitByInput = useCallback(
    async (rawInput: string): Promise<{ ok: boolean; error?: string }> => {
      const { houseCode, card } = extractVisitParams(rawInput);
      if (!houseCode && !card) {
        return { ok: false, error: '請輸入門牌碼（例如 NEKO-XXXX）或貼上邀請連結。' };
      }
      const myHouseCode = saveRef.current.houseCode?.trim().toUpperCase();
      if (houseCode) {
        if (myHouseCode && houseCode === myHouseCode) {
          return {
            ok: false,
            error: '這是你自己的小屋門牌喔！請輸入朋友的門牌或邀請連結。',
          };
        }
        const npc = NPC_NEIGHBOR_HOUSES.find((h) => h.houseCode === houseCode);
        if (npc) {
          enterVisitHouse(npc);
          return { ok: true };
        }
        if (isFirebaseConfigured) {
          const cloud = await fetchPublicHouseByCode(houseCode);
          if (cloud) {
            if (isOwnHouse(cloud, saveRef.current.houseCode, user?.uid)) {
              return {
                ok: false,
                error: '這是你自己的小屋喔！不用敲門，直接在家陪貓咪吧 🏡',
              };
            }
            enterVisitHouse(cloud);
            return { ok: true };
          }
        }
      }
      if (card) {
        const decoded = decodeHouseCard(card);
        if (decoded) {
          if (isOwnHouse(decoded, saveRef.current.houseCode, user?.uid)) {
            return {
              ok: false,
              error: '這是你自己的小屋喔！不用敲門，直接在家陪貓咪吧 🏡',
            };
          }
          enterVisitHouse(decoded);
          return { ok: true };
        }
      }
      return {
        ok: false,
        error: isFirebaseConfigured
          ? '找不到這個門牌碼對應的小屋，請確認對方是否已開啟公開名片，或請對方分享串門子連結！'
          : '目前為單機模式，請貼上對方分享的完整「串門子邀請連結」，或拜訪下方鄰居小屋！',
      };
    },
    [enterVisitHouse, user?.uid],
  );

  const handleSendVisitBlessing = useCallback(
    async (
      message: string,
      sticker: string,
    ): Promise<{ rewardedFish: number; remainingToday: number; cloudSent: boolean }> => {
      if (!visitingHouse) {
        return { rewardedFish: 0, remainingToday: 0, cloudSent: false };
      }
      const now = Date.now();
      const targetKey = visitingHouse.houseCode.toUpperCase();
      const outgoing = recordOutgoingVisitReward(
        saveRef.current,
        targetKey,
        visitingHouse.ownerName,
        visitingHouse.activeCat.name,
        timeOfDay,
        now,
      );
      commitSave(() => outgoing.save);

      let cloudSent = false;
      let cloudSendError: string | undefined;
      if (isFirebaseConfigured && !visitingHouse.isNpc && visitingHouse.houseCode !== 'NEKO-CARD') {
        const visitorName =
          saveRef.current.ownerNickname || user?.displayName || '熱心貓友';
        const entry: GuestbookEntry = {
          id: `visit-${now}-${Math.random().toString(36).slice(2, 7)}`,
          visitorName,
          visitorHouseCode: saveRef.current.houseCode,
          visitorCat: activeCat ? catRecordToPublicSnapshot(activeCat) : undefined,
          message: message.trim().slice(0, 60) || '來串門子摸摸貓咪啦！',
          sticker: sticker || '🐾',
          giftFish: VISIT_GIFT_FISH,
          createdAt: now,
        };
        const sent = await sendGuestbookBlessing(visitingHouse.houseCode, entry);
        cloudSent = sent.ok;
        if (!sent.ok && sent.error) {
          cloudSendError = sent.error;
          setCloudSocialError(sent.error);
        }
      }

      if (cloudSendError) {
        showToast(`⚠️ 留言寫入雲端失敗：${cloudSendError}`);
      } else if (outgoing.rewardedFish > 0) {
        showToast(
          `🐾 已送出祝福並留下貓掌印！帶回 +${outgoing.rewardedFish} 🐟 伴手禮`,
        );
      } else {
        showToast('🐾 已把溫暖祝福送給小主人！');
      }

      return {
        rewardedFish: outgoing.rewardedFish,
        remainingToday: outgoing.remainingToday,
        cloudSent,
      };
    },
    [visitingHouse, timeOfDay, commitSave, user, showToast],
  );

  const handleRefreshPlaza = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    setPlazaLoading(true);
    const { houses, error } = await listRecentPublicHouses(saveRef.current.houseCode, 12);
    setPlazaLoading(false);
    if (error) {
      setCloudSocialError(error);
      return;
    }
    setCloudSocialError(null);
    setPublicPlaza(houses);
  }, []);

  const handleRefreshGuestbook = useCallback(async (): Promise<RefreshGuestbookResult> => {
    if (!isFirebaseConfigured || !saveRef.current.houseCode) {
      return {
        ok: false,
        newCount: 0,
        totalGiftFish: 0,
        error: '尚未啟用雲端留言同步',
      };
    }
    const { entries, error } = await fetchIncomingGuestbook(saveRef.current.houseCode);
    if (error) {
      setCloudSocialError(error);
      showToast('讀取雲端留言時遇到權限或連線問題');
      return {
        ok: false,
        newCount: 0,
        totalGiftFish: 0,
        error,
      };
    }
    setCloudSocialError(null);
    const preview = ingestIncomingGuestbook(saveRef.current, entries, timeOfDay, Date.now());
    if (preview.newlyClaimed.length > 0 || preview.save !== saveRef.current) {
      commitSave((prev) => ingestIncomingGuestbook(prev, entries, timeOfDay, Date.now()).save);
    }
    if (preview.newlyClaimed.length > 0) {
      showToast(
        `🎉 收到 ${preview.newlyClaimed.length} 則新貓友留言，領取 +${preview.totalGiftFish} 🐟！`,
      );
    } else {
      showToast('目前沒有新的訪客留言喔～');
    }
    return {
      ok: true,
      newCount: preview.newlyClaimed.length,
      totalGiftFish: preview.totalGiftFish,
    };
  }, [timeOfDay, commitSave, showToast]);

  const handleDeleteGuestbookEntry = useCallback(
    async (entryId: string): Promise<{ ok: boolean; error?: string }> => {
      const now = Date.now();
      commitSave((prev) => removeGuestbookEntry(prev, entryId, now));
      const myCode = saveRef.current.houseCode?.trim().toUpperCase();
      if (isFirebaseConfigured && user && myCode) {
        const res = await deleteGuestbookEntry(myCode, entryId);
        if (!res.ok) {
          showToast('已從這台裝置移除留言（雲端同步刪除稍後重試）');
          return res;
        }
      }
      showToast('已移除該則訪客留言 🧹');
      return { ok: true };
    },
    [commitSave, user, showToast],
  );

  const handleUpdateHouseProfile = useCallback(
    async (patch: {
      ownerNickname?: string;
      houseGreeting?: string;
      housePublic?: boolean;
      houseCode?: string;
    }): Promise<UpdateHouseProfileResult> => {
      const prevHouseCode = saveRef.current.houseCode?.trim().toUpperCase();
      let nextHouseCode = prevHouseCode;

      if (patch.houseCode !== undefined) {
        const normalized = normalizeCustomHouseCode(patch.houseCode);
        if (!normalized.ok || !normalized.houseCode) {
          return {
            saved: false,
            cloudStatus: 'invalid',
            error: normalized.error || '門牌格式不正確',
          };
        }
        nextHouseCode = normalized.houseCode;
      }

      if (nextHouseCode && nextHouseCode !== prevHouseCode && user && isFirebaseConfigured) {
        const existing = await fetchPublicHouseByCode(nextHouseCode);
        if (existing && existing.ownerUid && existing.ownerUid !== user.uid) {
          return {
            saved: false,
            cloudStatus: 'conflict',
            error: `門牌「${nextHouseCode}」已被其他貓友使用，請換一個代號喔！`,
          };
        }
        if (existing && !existing.ownerUid) {
          return {
            saved: false,
            cloudStatus: 'conflict',
            error: `門牌「${nextHouseCode}」已被使用，請換一個代號喔！`,
          };
        }
      }

      const now = Date.now();
      const updatedSave = updateHouseProfile(
        saveRef.current,
        {
          ...patch,
          houseCode: nextHouseCode,
          hasCustomizedHouseCode:
            patch.houseCode !== undefined ? true : saveRef.current.hasCustomizedHouseCode,
        },
        now,
      );
      commitSave(() => updatedSave);

      let cloudStatus: UpdateHouseProfileResult['cloudStatus'] = 'local-only';
      let cloudError: string | undefined;

      if (user && isFirebaseConfigured) {
        if (updatedSave.housePublic !== false) {
          const snap = buildPublicHouseSnapshot(
            updatedSave,
            updatedSave.ownerNickname,
            user.uid,
          );
          if (snap) {
            const res = await publishPublicHouse(snap);
            if (!res.ok) {
              cloudStatus = 'error';
              cloudError = res.error;
              if (res.error) setCloudSocialError(res.error);
            } else {
              cloudStatus = 'published';
              setCloudSocialError(null);
              if (prevHouseCode && nextHouseCode && prevHouseCode !== nextHouseCode) {
                await migrateHouseVisitStats(prevHouseCode, nextHouseCode);
                void deletePublicHouse(prevHouseCode);
              }
            }
          }
        } else {
          cloudStatus = 'private';
          if (updatedSave.houseCode) {
            void deletePublicHouse(updatedSave.houseCode);
          }
          if (prevHouseCode && prevHouseCode !== updatedSave.houseCode) {
            void deletePublicHouse(prevHouseCode);
          }
        }
      }

      showToast('已更新你的小屋名片與門牌 ✨');
      return {
        saved: true,
        cloudStatus,
        houseCode: updatedSave.houseCode,
        error: cloudError,
      };
    },
    [commitSave, user, showToast],
  );

  const handleResetSave = useCallback(
    async ({
      scope,
      clearPhotos,
    }: {
      scope: ResetSaveScope;
      clearPhotos: boolean;
    }): Promise<ResetSaveResult> => {
      try {
        const now = Date.now();
        const prevHouseCode = saveRef.current.houseCode?.trim().toUpperCase();
        const fresh = ensureDailyVisit(createInitialSave(now), now);

        if (scope === 'local-and-cloud' && user && isFirebaseConfigured) {
          setSyncStatus('syncing');
          if (prevHouseCode) {
            await deletePublicHouse(prevHouseCode);
          }
          hasPendingLocalEditRef.current = false;
          await pushWithTracking(user.uid, fresh);
        } else if (scope === 'local-only' && user && isFirebaseConfigured) {
          await signOutGoogle();
          setUser(null);
          cloudHydratedUidRef.current = null;
          setCloudHydratedUid(null);
          hasPendingLocalEditRef.current = false;
          recentPushedTsRef.current.clear();
          setSyncStatus('idle');
          setSyncError(null);
        }

        clearLocalSave();
        saveLocalSave(fresh);
        saveRef.current = fresh;
        setSave(fresh);
        setVisitingHouse(null);
        setTransient(null);
        setCloudSocialError(null);

        if (clearPhotos) {
          await clearAllPolaroids();
        }

        showToast(
          scope === 'local-and-cloud'
            ? '已清空本機與雲端存檔，歡迎重新領養小奶貓 🌱'
            : '已清空本機存檔，現在可以重新開始或重新登入同步 🌱',
        );
        return {
          ok: true,
          scope,
          clearedPhotos: clearPhotos,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : '清空存檔失敗';
        setSyncStatus('error');
        setSyncError(msg);
        return {
          ok: false,
          scope,
          clearedPhotos: false,
          error: msg,
        };
      }
    },
    [user, showToast],
  );

  return {
    save,
    activeCat,
    displayState,
    toast,
    visitorAlertNonce,
    unlockedGiftPopup,
    clearGiftPopup: () => setUnlockedGiftPopup(null),
    user,
    syncStatus,
    syncError,
    isFirebaseConfigured,
    visitingHouse,
    pendingUrlVisit,
    liveVisitors,
    visitingLiveVisitors,
    myHouseVisitStats,
    myVisitCounts,
    visitingVisitCounts,
    publicPlaza,
    plazaLoading,
    cloudSocialError,
    enterVisitHouse,
    leaveVisitHouse,
    handleVisitByInput,
    handleSendVisitBlessing,
    handleRefreshPlaza,
    handleRefreshGuestbook,
    handleDeleteGuestbookEntry,
    handleUpdateHouseProfile,
    handleResetSave,
    handleAdopt,
    handleSwitchCat,
    handleRenameCat,
    handleRehomeCat,
    handlePet,
    handleFeed,
    handleCare,
    handleToggleLamp,
    handleBuyAccessory,
    handleToggleAccessory,
    handleBuyFurniture,
    handleToggleFurniture,
    handleMoveFurniture,
    handleResetFurnitureLayout,
    handleBuyRoom,
    handleSelectRoom,
    handleToggleKittenRecall,
    handleCompleteMinigame,
    handleInteractivePlay,
    handleRecordPhotoGoal,
    handleClaimDailyGoal,
    handleToggleShowCompanions,
    handleCycleWeather,
    handleImportSave,
    handleGoogleLogin,
    handleGoogleLogout,
    handleForceSync,
    showToast,
  };
}
