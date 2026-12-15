import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  CareActionType,
  CatBreedId,
  DailyGoalId,
  FurniturePlacement,
  GiftRecord,
  PetZone,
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
  feedCat,
  getActiveCat,
  performCare,
  petCat,
  reconcileIntimacyMilestones,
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
import { mergeSaveData } from '../engine/saveMerge';
import { resolveCatDisplayState, simulateElapsedTime } from '../engine/simulation';
import { loadLocalSave, saveLocalSave } from '../services/localStore';
import {
  isFirebaseConfigured,
  pullSaveFromCloud,
  pushSaveToCloud,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
  subscribeCloudSave,
} from '../services/firebaseSync';

export type SyncStatus = 'offline-only' | 'idle' | 'syncing' | 'synced' | 'error';

export function usePetStore(timeOfDay: TimeOfDay) {
  const [save, setSave] = useState<SaveData>(() => ensureDailyVisit(loadLocalSave()));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [transient, setTransient] = useState<TransientAction | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [unlockedGiftPopup, setUnlockedGiftPopup] = useState<GiftRecord | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    isFirebaseConfigured ? 'idle' : 'offline-only',
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;
  const lastPushedTsRef = useRef<number>(0);
  const hasSimulatedStartupRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Periodic tick & initial offline time evolution + diary generation + milestone reconciliation
  useEffect(() => {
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
              lastUpdatedAt: now,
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
  }, [timeOfDay, showToast]);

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

  // Persist save locally whenever it changes, and push to Firestore if signed in
  const commitSave = useCallback(
    (updater: (prev: SaveData) => SaveData) => {
      setSave((prev) => {
        const next = updater(prev);
        saveRef.current = next;
        saveLocalSave(next);
        if (user && isFirebaseConfigured) {
          setSyncStatus('syncing');
          lastPushedTsRef.current = next.lastUpdatedAt;
          void pushSaveToCloud(user.uid, next)
            .then(() => {
              setSyncStatus('synced');
              setSyncError(null);
            })
            .catch((err: unknown) => {
              setSyncStatus('error');
              setSyncError(err instanceof Error ? err.message : '雲端同步失敗');
            });
        }
        return next;
      });
    },
    [user],
  );

  // Firebase Auth + Realtime Firestore listener
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return subscribeAuth((u) => {
      setUser(u);
      if (!u) {
        setSyncStatus('idle');
      }
    });
  }, []);

  useEffect(() => {
    if (!user || !isFirebaseConfigured) return;
    setSyncStatus('syncing');

    const unsub = subscribeCloudSave(
      user.uid,
      (remote) => {
        if (remote.lastUpdatedAt === lastPushedTsRef.current) {
          setSyncStatus('synced');
          return;
        }
        setSave((local) => {
          const merged = reconcileIntimacyMilestones(
            mergeSaveData(local, remote),
            timeOfDay,
            Date.now(),
          ).save;
          saveLocalSave(merged);
          return merged;
        });
        setSyncStatus('synced');
        setSyncError(null);
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(err.message);
      },
    );

    return unsub;
  }, [user]);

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
      const u = await signInWithGoogle();
      if (u) {
        const remote = await pullSaveFromCloud(u.uid);
        if (remote) {
          commitSave((local) => mergeSaveData(local, remote));
        } else {
          await pushSaveToCloud(u.uid, save);
        }
        setSyncStatus('synced');
        showToast('Google 雲端同步已連線！');
      }
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : '登入失敗');
    }
  }, [commitSave, save, showToast]);

  const handleGoogleLogout = useCallback(async () => {
    await signOutGoogle();
    setUser(null);
    setSyncStatus('idle');
    showToast('已登出雲端帳號，仍完整保留本機存檔');
  }, [showToast]);

  const handleForceSync = useCallback(async () => {
    if (!user) return;
    try {
      setSyncStatus('syncing');
      const remote = await pullSaveFromCloud(user.uid);
      const merged = remote ? mergeSaveData(save, remote) : save;
      await pushSaveToCloud(user.uid, merged);
      setSave(merged);
      saveLocalSave(merged);
      setSyncStatus('synced');
      setSyncError(null);
      showToast('已完成跨裝置雲端雙向同步！');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : '同步失敗');
    }
  }, [user, save, showToast]);

  return {
    save,
    activeCat,
    displayState,
    toast,
    unlockedGiftPopup,
    clearGiftPopup: () => setUnlockedGiftPopup(null),
    user,
    syncStatus,
    syncError,
    isFirebaseConfigured,
    handleAdopt,
    handleSwitchCat,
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
