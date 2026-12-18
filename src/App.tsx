import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Camera,
  Cat,
  CheckCircle2,
  Cloud,
  CloudRain,
  Download,
  Droplets,
  Fish,
  Flower2,
  Gamepad2,
  HelpCircle,
  Lamp,
  Music,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  QrCode,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Sun,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { BREEDS } from './data/breeds';
import { getCatGrowthInfo } from './data/growth';
import { getIntimacyInfo } from './data/intimacy';
import type {
  AmbientAudioMode,
  LiveSceneSnapshot,
  PetZone,
  TimeOverride,
  WeatherMode,
} from './data/types';
import { countUnclaimedGoals, DAILY_GOALS } from './engine/dailyGoals';
import { renderPolaroidBlob } from './engine/polaroid';
import { resolveCatDisplayState } from './engine/simulation';
import {
  BLESSING_PRESETS,
  formatLiveVisitorSummary,
  getReturnVisitSetupStatus,
  MAX_STAGE_COMPANION_CATS,
  MAX_STAGE_VISITOR_CATS,
  resolveLatestVisitorBanner,
  shouldShowNewVisitorReminder,
  snapshotToCatRecord,
} from './engine/social';
import { TIME_LABELS } from './engine/timeOfDay';
import { useAudio } from './hooks/useAudio';
import { usePetStore } from './hooks/usePetStore';
import { useTimeOfDay } from './hooks/useTimeOfDay';
import { savePolaroid } from './services/photoDb';
import { ModalDialog } from './components/ModalDialog';
import { type IncomingVisitorMeta, RoomStage } from './components/RoomStage';

const AdoptionModal = lazy(() =>
  import('./components/AdoptionModal').then((m) => ({ default: m.AdoptionModal })),
);
const DiaryModal = lazy(() =>
  import('./components/DiaryModal').then((m) => ({ default: m.DiaryModal })),
);
const FriendsModal = lazy(() =>
  import('./components/FriendsModal').then((m) => ({ default: m.FriendsModal })),
);
const GuideModal = lazy(() =>
  import('./components/GuideModal').then((m) => ({ default: m.GuideModal })),
);
const QrShareModal = lazy(() =>
  import('./components/QrShareModal').then((m) => ({ default: m.QrShareModal })),
);
const ShopModal = lazy(() =>
  import('./components/ShopModal').then((m) => ({ default: m.ShopModal })),
);
const SyncModal = lazy(() =>
  import('./components/SyncModal').then((m) => ({ default: m.SyncModal })),
);
const ToyMinigame = lazy(() =>
  import('./components/ToyMinigame').then((m) => ({ default: m.ToyMinigame })),
);

type ActiveModal =
  | null
  | 'adopt'
  | 'shop'
  | 'diary'
  | 'album'
  | 'gifts'
  | 'friends'
  | 'friends-invite'
  | 'friends-guestbook'
  | 'minigame'
  | 'sync'
  | 'qr'
  | 'guide'
  | 'care'
  | 'goals';

const GUIDE_VIEWED_STORAGE_KEY = 'neko_biyori_guide_viewed_v1';
const VISITOR_WELCOME_DISMISSED_KEY = 'neko_biyori_visitor_welcome_dismissed_v1';

function readBoolFlag(key: string): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeBoolFlag(key: string, value: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    if (value) {
      window.localStorage.setItem(key, '1');
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage block
  }
}

const WEATHER_META: Record<WeatherMode, { label: string }> = {
  clear: { label: '晴朗' },
  rain: { label: '細雨' },
  sakura: { label: '落櫻' },
  fireflies: { label: '流螢' },
};

const AMBIENT_LABELS: Record<AmbientAudioMode, string> = {
  off: '環境白噪音：關閉',
  musicbox: '背景音樂：日式八音盒 ♪',
  rain: '背景白噪音：窗邊細雨 🌧️',
  both: '八音盒＋窗邊細雨 ♪',
};

const STAT_META = [
  { key: 'hunger', label: '飽足感', color: '#E28A42', emoji: '🍖' },
  { key: 'mood', label: '好心情', color: '#E06B7D', emoji: '💖' },
  { key: 'cleanliness', label: '潔淨度', color: '#5E9AC7', emoji: '💧' },
  { key: 'energy', label: '元氣值', color: '#78A36D', emoji: '⚡' },
] as const;

export function App() {
  const { timeOfDay, override, setOverride } = useTimeOfDay();
  const { muted, ambientMode, toggleMute, cycleAmbientMode, sound } = useAudio();
  const store = usePetStore(timeOfDay);
  const swCheckAtRef = useRef(0);
  const swRegRef = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const swReloadingRef = useRef(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      swRegRef.current = registration;
      if (registration) {
        swCheckAtRef.current = Date.now();
        void registration.update().catch(() => {});
      }
    },
  });

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (!hadController || swReloadingRef.current) return;
      swReloadingRef.current = true;
      window.location.reload();
    };

    const checkSwUpdate = () => {
      if (document.visibilityState === 'hidden') return;
      const reg = swRegRef.current;
      const now = Date.now();
      if (!reg || now - swCheckAtRef.current < 60_000) return;
      swCheckAtRef.current = now;
      void reg.update().catch(() => {});
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', checkSwUpdate);
    window.addEventListener('pageshow', checkSwUpdate);

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', checkSwUpdate);
      window.removeEventListener('pageshow', checkSwUpdate);
    };
  }, []);

  const handleRefreshApp = useCallback(async () => {
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await Promise.race([
          navigator.serviceWorker.getRegistrations(),
          new Promise<readonly ServiceWorkerRegistration[]>((resolve) =>
            window.setTimeout(() => resolve([]), 2500),
          ),
        ]);
        const targets = regs.length > 0 ? regs : swRegRef.current ? [swRegRef.current] : [];
        await Promise.race([
          Promise.all(targets.map((reg) => reg.update().catch(() => {}))),
          new Promise<void>((resolve) => window.setTimeout(resolve, 2500)),
        ]);
        const waitingReg = targets.find((reg) => Boolean(reg.waiting));
        if (waitingReg) {
          swReloadingRef.current = true;
          await updateServiceWorker(true);
          return;
        }
      }
    } catch {
      // Proceed with standard reload even if SW check fails or offline
    }
    swReloadingRef.current = true;
    window.location.reload();
  }, [updateServiceWorker]);

  const [modal, setModal] = useState<ActiveModal>(null);
  const [adoptInitialEditCatId, setAdoptInitialEditCatId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [photoRefreshKey, setPhotoRefreshKey] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [isCapturingPolaroid, setIsCapturingPolaroid] = useState(false);
  const [visitBlessingOpen, setVisitBlessingOpen] = useState(false);
  const [customBlessing, setCustomBlessing] = useState('');
  const [blessedHouseKey, setBlessedHouseKey] = useState<string | null>(null);
  const [dismissedVisitLogId, setDismissedVisitLogId] = useState<string | null>(null);
  const [guideViewed, setGuideViewed] = useState<boolean>(() =>
    readBoolFlag(GUIDE_VIEWED_STORAGE_KEY),
  );
  const [visitorWelcomeDismissed, setVisitorWelcomeDismissed] = useState<boolean>(() =>
    readBoolFlag(VISITOR_WELCOME_DISMISSED_KEY),
  );
  const [visitorWelcomeActiveSession, setVisitorWelcomeActiveSession] = useState(false);
  const returnToFriendsInviteRef = useRef(false);
  const completedAdoptionForInviteRef = useRef(false);
  const [latestPolaroidPreview, setLatestPolaroidPreview] = useState<{
    url: string;
    caption: string;
    catName: string;
    createdAt: number;
    savedToAlbum: boolean;
  } | null>(null);
  const sceneSnapshotRef = useRef<(() => LiveSceneSnapshot) | null>(null);

  useEffect(() => {
    if (!latestPolaroidPreview) return;
    const prevUrl = latestPolaroidPreview.url;
    const timer = window.setTimeout(() => {
      setLatestPolaroidPreview(null);
    }, 6500);
    return () => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(prevUrl);
    };
  }, [latestPolaroidPreview]);

  // Play gentle Japanese doorway chime when a visitor arrives
  useEffect(() => {
    if (store.visitorAlertNonce === 0) return;
    sound.playDoorbell();
  }, [store.visitorAlertNonce, sound]);

  // Prompt first-time adoption gently if no cat yet (wait if entering via a ?visit= / ?card= invite link)
  useEffect(() => {
    if (store.save.cats.length === 0 && !store.visitingHouse && !store.pendingUrlVisit) {
      setModal('adopt');
    }
  }, [store.save.cats.length, store.visitingHouse, store.pendingUrlVisit]);

  const intimacy = useMemo(
    () => (store.activeCat ? getIntimacyInfo(store.activeCat.intimacyXp) : null),
    [store.activeCat],
  );
  const activeGrowth = useMemo(
    () => (store.activeCat ? getCatGrowthInfo(store.activeCat) : null),
    [store.activeCat],
  );

  const visitingHouse = store.visitingHouse;
  const visitedActiveCat = useMemo(
    () => (visitingHouse ? snapshotToCatRecord(visitingHouse.activeCat) : null),
    [visitingHouse],
  );
  const visitingGuestCatId =
    visitingHouse && store.activeCat ? `guest-${store.activeCat.id}` : undefined;
  const visitingPeerVisitors = useMemo(
    () => store.visitingLiveVisitors.slice(0, store.activeCat ? 2 : MAX_STAGE_VISITOR_CATS),
    [store.visitingLiveVisitors, store.activeCat],
  );
  const visitedCompanions = useMemo(() => {
    if (!visitingHouse) return [];
    const hostCompanions = visitingHouse.companions.map((c) => snapshotToCatRecord(c));
    const peerCats = visitingPeerVisitors.map((v) => ({
      ...snapshotToCatRecord(v.cat),
      id: `peer-${v.id}`,
    }));
    const list = store.activeCat
      ? [
          {
            ...store.activeCat,
            id: `guest-${store.activeCat.id}`,
          },
          ...peerCats,
          ...hostCompanions,
        ]
      : [...peerCats, ...hostCompanions];
    return list.slice(0, MAX_STAGE_COMPANION_CATS);
  }, [visitingHouse, store.activeCat, visitingPeerVisitors]);
  const visitedDisplayState = useMemo(() => {
    if (!visitedActiveCat || !visitingHouse) return null;
    return resolveCatDisplayState(
      visitedActiveCat,
      timeOfDay,
      true,
      null,
      Date.now(),
      visitingHouse.placedFurniture.includes('cardboard-box'),
    );
  }, [visitedActiveCat, visitingHouse, timeOfDay]);

  useEffect(() => {
    setVisitBlessingOpen(false);
    setCustomBlessing('');
    setBlessedHouseKey(null);
  }, [visitingHouse?.houseCode]);

  const returnVisitSetup = useMemo(
    () =>
      getReturnVisitSetupStatus(store.save, {
        isFirebaseConfigured: store.isFirebaseConfigured,
        isSignedIn: Boolean(store.user),
      }),
    [store.save, store.isFirebaseConfigured, store.user],
  );

  useEffect(() => {
    if (modal === 'guide' && !guideViewed) {
      setGuideViewed(true);
      writeBoolFlag(GUIDE_VIEWED_STORAGE_KEY, true);
    }
  }, [modal, guideViewed]);

  useEffect(() => {
    if (!visitingHouse) {
      setVisitorWelcomeActiveSession(false);
      return;
    }
    if (!visitingHouse.isNpc && !visitorWelcomeDismissed && !returnVisitSetup.ready) {
      setVisitorWelcomeActiveSession(true);
    }
  }, [visitingHouse, visitorWelcomeDismissed, returnVisitSetup.ready]);

  useEffect(() => {
    if (visitorWelcomeActiveSession && visitingHouse && guideViewed && returnVisitSetup.ready) {
      setVisitorWelcomeActiveSession(false);
      store.showToast(
        `🎉 太棒了！已完成使用說明與專屬門牌 ${store.save.houseCode}，${visitingHouse.ownerName} 隨時可以回訪你囉！`,
      );
    }
  }, [
    visitorWelcomeActiveSession,
    visitingHouse,
    guideViewed,
    returnVisitSetup.ready,
    store.save.houseCode,
    store.showToast,
  ]);

  const showVisitorWelcome = shouldShowNewVisitorReminder({
    visitingHouse,
    returnVisitReady: returnVisitSetup.ready,
    guideViewed,
    dismissed: visitorWelcomeDismissed,
    activeSessionPrompted: visitorWelcomeActiveSession,
  });

  const handlePetZone = useCallback(
    (zone: PetZone) => {
      if (visitingHouse && visitedActiveCat) {
        const pitchMult = getCatGrowthInfo(visitedActiveCat).meowPitchMult;
        sound.playPurr(visitedActiveCat.breed === 'tabby');
        if (Math.random() < 0.45) {
          window.setTimeout(() => sound.playMeow(1.06 * pitchMult), 60);
        }
        return {
          feedbackText: `「來串門子的朋友手好溫柔喔～呼嚕呼嚕♥」`,
          zoneOutcome: zone === 'belly' ? ('belly-trust' as const) : ('purr' as const),
        };
      }
      const res = store.handlePet(zone);
      if (!res) return null;
      const pitchMult = activeGrowth?.meowPitchMult ?? 1;
      if (res.zoneOutcome === 'airplane-ears') {
        sound.playMeow(1.15 * pitchMult);
      } else {
        sound.playPurr(store.activeCat?.breed === 'tabby');
        if (Math.random() < 0.3) {
          window.setTimeout(() => sound.playMeow(1.05 * pitchMult), 60);
        }
      }
      return { feedbackText: res.feedbackText, zoneOutcome: res.zoneOutcome };
    },
    [store, sound, activeGrowth, visitingHouse, visitedActiveCat],
  );

  const handleFeedSnack = useCallback(
    (snackId: string) => {
      const ok = store.handleFeed(snackId);
      if (ok) sound.playEat();
      return ok;
    },
    [store, sound],
  );

  const handleQuickFeed = useCallback(() => {
    const ok = store.handleFeed('basic-kibble');
    if (ok) sound.playEat();
  }, [store, sound]);

  const handleTakePolaroid = useCallback(async () => {
    const isVisitShot = Boolean(visitingHouse && visitedActiveCat && visitedDisplayState);
    const targetCat = isVisitShot ? visitedActiveCat : store.activeCat;
    const targetDisplay = isVisitShot ? visitedDisplayState : store.displayState;
    if (!targetCat || !targetDisplay || isCapturingPolaroid) return;

    setIsCapturingPolaroid(true);
    try {
      sound.playShutter();
    } catch {
      // ignore Web Audio block
    }
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 260);

    try {
      const now = Date.now();
      const liveScene = sceneSnapshotRef.current?.() ?? null;
      const photoWeather = visitingHouse ? visitingHouse.weather : (store.save.weather ?? 'clear');
      const photoRoomTheme = visitingHouse
        ? visitingHouse.roomTheme
        : (store.save.activeRoom ?? 'warm-wood');
      const photoFurniture = visitingHouse
        ? visitingHouse.placedFurniture
        : store.save.placedFurniture;
      const photoLayout = visitingHouse
        ? visitingHouse.furnitureLayout
        : store.save.furnitureLayout;
      const photoLampOn = visitingHouse ? true : store.save.lampOn;
      const visitCaption = visitingHouse
        ? store.activeCat
          ? `帶 ${store.activeCat.name} 到「${visitingHouse.ownerName}」小屋跟 ${targetCat.name} 串門子合照！`
          : `到「${visitingHouse.ownerName}」小屋跟 ${targetCat.name} 串門子！`
        : undefined;
      const albumCatName =
        visitingHouse && store.activeCat
          ? `${store.activeCat.name}×${targetCat.name}`
          : targetCat.name;
      const albumCatId = visitingHouse ? (store.activeCat?.id ?? targetCat.id) : targetCat.id;
      const albumBreed = visitingHouse ? (store.activeCat?.breed ?? targetCat.breed) : targetCat.breed;

      const { blob, caption } = await renderPolaroidBlob({
        cat: targetCat,
        pose: liveScene?.active?.pose ?? targetDisplay.pose,
        timeOfDay,
        placedFurniture: photoFurniture,
        furnitureLayout: photoLayout,
        liveScene,
        weather: photoWeather,
        roomTheme: photoRoomTheme,
        lampOn: photoLampOn,
        isChubbyOrange: targetDisplay.isChubbyOrange,
        hasNightEyes: targetDisplay.hasNightEyes,
        caption: visitCaption,
        nowMs: now,
      });

      let savedToAlbum = true;
      try {
        await savePolaroid({
          id: `polaroid-${now}`,
          catId: albumCatId,
          catName: albumCatName,
          breed: albumBreed,
          caption,
          timeOfDay,
          createdAt: now,
          blob,
        });
      } catch (dbErr) {
        savedToAlbum = false;
        console.warn('Polaroid IndexedDB save failed, falling back to instant preview:', dbErr);
      }

      const previewUrl = URL.createObjectURL(blob);
      setLatestPolaroidPreview({
        url: previewUrl,
        caption,
        catName: albumCatName,
        createdAt: now,
        savedToAlbum,
      });

      if (savedToAlbum) {
        setPhotoRefreshKey((k) => k + 1);
        store.handleRecordPhotoGoal();
        store.showToast(
          visitingHouse
            ? '咔嚓！已捕捉兩家貓咪串門子合照收進相簿 📸'
            : '咔嚓！已捕捉此刻實景收進相簿 📸',
        );
      } else {
        store.handleRecordPhotoGoal();
        store.showToast('咔嚓！已拍好實景拍立得，請點右下預覽卡直接下載 📸');
      }
    } catch (err) {
      console.error('Polaroid capture failed:', err);
      store.showToast('拍照失敗，請稍後再試');
    } finally {
      setIsCapturingPolaroid(false);
    }
  }, [
    store,
    timeOfDay,
    sound,
    isCapturingPolaroid,
    visitingHouse,
    visitedActiveCat,
    visitedDisplayState,
  ]);

  const hostStageVisitors = useMemo(
    () => (!visitingHouse ? store.liveVisitors.slice(0, MAX_STAGE_VISITOR_CATS) : []),
    [visitingHouse, store.liveVisitors],
  );

  const incomingVisitorsMeta = useMemo<IncomingVisitorMeta[]>(() => {
    if (visitingHouse) {
      return visitingPeerVisitors.map((v) => ({
        catId: `peer-${v.id}`,
        visitorName: v.visitorName,
        catName: v.cat.name,
        enteredAt: v.enteredAt,
        isPeer: true,
      }));
    }
    return hostStageVisitors.map((v) => ({
      catId: `incoming-${v.id}`,
      visitorName: v.visitorName,
      catName: v.cat.name,
      enteredAt: v.enteredAt,
      isPeer: false,
    }));
  }, [visitingHouse, visitingPeerVisitors, hostStageVisitors]);

  const latestVisitBanner = useMemo(
    () =>
      resolveLatestVisitorBanner({
        visitLogs: store.save.visitLogs,
        guestbook: store.save.guestbook,
        visitStats: store.myHouseVisitStats,
      }),
    [store.save.visitLogs, store.save.guestbook, store.myHouseVisitStats],
  );

  const companionCats = useMemo(() => {
    const myCompanions =
      store.save.showCompanions ?? true
        ? store.save.cats.filter((c) => c.id !== store.activeCat?.id)
        : [];
    if (hostStageVisitors.length > 0) {
      const visitorCats = hostStageVisitors.map((v) => ({
        ...snapshotToCatRecord(v.cat),
        id: `incoming-${v.id}`,
      }));
      return [...visitorCats, ...myCompanions].slice(0, MAX_STAGE_COMPANION_CATS);
    }
    return myCompanions.slice(0, MAX_STAGE_COMPANION_CATS);
  }, [hostStageVisitors, store.save.showCompanions, store.save.cats, store.activeCat?.id]);

  const weather: WeatherMode = store.save.weather ?? 'clear';
  const companionDays = Math.max(1, store.save.companionDays ?? 1);
  const unclaimedGoalsCount = useMemo(() => countUnclaimedGoals(store.save), [store.save]);

  const cycleTimeOverride = () => {
    const order: TimeOverride[] = ['auto', 'morning', 'afternoon', 'evening', 'night'];
    const next = order[(order.indexOf(override) + 1) % order.length];
    setOverride(next);
    sound.playPop();
  };

  const handleToggleAmbient = () => {
    if (muted && ambientMode === 'off') {
      toggleMute();
    }
    const next = cycleAmbientMode();
    sound.playPop();
    store.showToast(AMBIENT_LABELS[next]);
  };

  const tInfo = TIME_LABELS[timeOfDay];

  return (
    <div className="nb-app-shell flex flex-col overflow-hidden bg-[#F7EFE5] text-[#4A3728] lg:flex-row">
      {/* Main Cozy Room Viewport */}
      <main className="relative flex-1 overflow-hidden">
        <RoomStage
          cat={visitingHouse ? visitedActiveCat : store.activeCat}
          companionCats={visitingHouse ? visitedCompanions : companionCats}
          displayState={visitingHouse ? visitedDisplayState : store.displayState}
          timeOfDay={timeOfDay}
          weather={visitingHouse ? visitingHouse.weather : weather}
          roomTheme={
            visitingHouse ? visitingHouse.roomTheme : (store.save.activeRoom ?? 'warm-wood')
          }
          lampOn={visitingHouse ? true : store.save.lampOn}
          isVisiting={Boolean(visitingHouse)}
          guestCatId={visitingGuestCatId}
          incomingVisitors={incomingVisitorsMeta}
          placedFurniture={
            visitingHouse ? visitingHouse.placedFurniture : store.save.placedFurniture
          }
          furnitureLayout={
            visitingHouse ? visitingHouse.furnitureLayout : store.save.furnitureLayout
          }
          sound={sound}
          sidebarOpen={sidebarOpen}
          unclaimedGoalsCount={visitingHouse ? 0 : unclaimedGoalsCount}
          onOpenGoals={() => setModal('goals')}
          onSwitchCat={(id) => {
            if (!visitingHouse) store.handleSwitchCat(id);
          }}
          sceneSnapshotRef={sceneSnapshotRef}
          mobileDockActions={{
            onQuickFeed: handleQuickFeed,
            onOpenCare: () => setModal('care'),
            onOpenMinigame: () => setModal('minigame'),
            onOpenShop: () => setModal('shop'),
            onOpenDiary: () => setModal('diary'),
          }}
          onMoveFurniture={store.handleMoveFurniture}
          onResetFurnitureLayout={store.handleResetFurnitureLayout}
          onPetZone={handlePetZone}
          onInteractivePlay={(kind) => {
            if (visitingHouse) {
              return { feedbackText: '來串門子玩得超開心！', fishReward: 0 };
            }
            return store.handleInteractivePlay(kind);
          }}
          onOpenAdopt={() => setModal('adopt')}
        />

        {/* Gentle PWA Update Prompt */}
        {needRefresh && (
          <button
            type="button"
            onClick={() => void updateServiceWorker(true)}
            className="fixed top-16 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#D97B34] bg-[#4A3728]/95 px-4 py-1.5 text-xs font-bold text-[#FFFDF9] shadow-xl backdrop-blur-md transition hover:scale-105 lg:top-16"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#FFD27D]" />
            <span>小屋有新裝飾與更新，點此立即套用 ✨</span>
          </button>
        )}

        {/* Shutter Flash Overlay */}
        {shutterFlash && (
          <div className="pointer-events-none absolute inset-0 z-40 bg-white/80 transition-opacity" />
        )}

        {/* Top Safe-Area HUD + Mobile Stat Stack (prevents any overlap on narrow screens) */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-2 p-2.5 sm:p-4"
          style={{ paddingTop: 'max(0.65rem, env(safe-area-inset-top))' }}
        >
          <header className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            {/* Left Pill Row: Cat identity + fish coins + mobile intimacy progress bar */}
            <div className="pointer-events-auto flex w-full items-center gap-1.5 sm:gap-2 lg:w-auto">
              <button
                type="button"
                onClick={() => setModal('adopt')}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 px-2.5 py-1 text-xs shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:gap-2 sm:px-3.5 sm:py-1.5 sm:text-sm"
              >
                <Cat className="h-3.5 w-3.5 shrink-0 text-[#D97B34] sm:h-4 sm:w-4" />
                <span className="font-bold">
                  {store.activeCat ? store.activeCat.name : '領養貓咪'}
                </span>
                {intimacy && (
                  <span className="hidden rounded-full bg-[#FFE9CC] px-1.5 py-0.5 text-[10px] font-bold text-[#B35A17] sm:px-2 sm:text-[11px] lg:inline-flex">
                    Lv.{intimacy.level}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setModal('shop')}
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 px-2.5 py-1 text-xs font-bold text-[#B85E18] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm"
                title="打開小魚乾商店"
              >
                <Fish className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span>{store.save.fishCoins}</span>
              </button>

              {/* Mobile Intimacy Progress Pill (fills right space on cat capsule row) */}
              {store.activeCat && intimacy && (
                <button
                  type="button"
                  onClick={() => setModal('gifts')}
                  aria-label={`親密度 Lv.${intimacy.level} ${intimacy.title}，點擊查看羈絆與解鎖進度`}
                  title="點擊查看親密度等級解鎖與回禮收藏"
                  className="flex min-w-0 flex-1 flex-col justify-center rounded-2xl border border-[#E5D3BD] bg-[#FDF9F2]/92 px-2.5 py-1 text-left shadow-md backdrop-blur-md transition active:scale-[0.99] lg:hidden"
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] leading-tight font-bold">
                    <span className="truncate text-[#A85D1F]">
                      Lv.{intimacy.level} {intimacy.title}
                    </span>
                    <span className="shrink-0 text-[#8A705C]">
                      {store.activeCat.intimacyXp}
                      {intimacy.nextXp
                        ? `/${intimacy.nextXp}`
                        : `/${intimacy.nextMilestoneXp}⭐`}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EADBC8]">
                    <div
                      className="h-full rounded-full bg-[#D97B34] transition-all duration-300"
                      style={{ width: `${Math.round(intimacy.progress * 100)}%` }}
                    />
                  </div>
                </button>
              )}
            </div>

            {/* Right Pill Controls: Time, Weather, Lamp, Polaroid, Sound, Ambient, Sync, Sidebar */}
            <div className="pointer-events-auto flex w-full flex-wrap items-center justify-end gap-1 sm:gap-1.5 lg:w-auto">
              <button
                type="button"
                onClick={cycleTimeOverride}
                title="切換真實時間／預覽時段光影"
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 px-2 py-1 text-[11px] font-bold text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <Sun className="h-3.5 w-3.5 shrink-0 text-[#D97B34]" />
                <span className="sm:hidden">{tInfo.label}</span>
                <span className="hidden sm:inline">
                  {override === 'auto' ? `同步·${tInfo.label}` : `預覽·${tInfo.label}`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  store.handleCycleWeather();
                  sound.playPop();
                }}
                aria-label={`切換窗外微天氣（目前：${WEATHER_META[weather].label}）`}
                title={`窗外天氣：${WEATHER_META[weather].label}（點擊切換）`}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition sm:h-9 sm:w-9 ${
                  weather === 'clear'
                    ? 'border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] hover:bg-[#FDF9F2]'
                    : 'border-[#B6C7D8] bg-[#EEF5FC]/95 text-[#3B6B94]'
                }`}
              >
                {weather === 'rain' ? (
                  <CloudRain className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : weather === 'sakura' ? (
                  <Flower2 className="h-3.5 w-3.5 text-[#D26787] sm:h-4 sm:w-4" />
                ) : weather === 'fireflies' ? (
                  <Sparkles className="h-3.5 w-3.5 text-[#C58C18] sm:h-4 sm:w-4" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-[#D97B34] sm:h-4 sm:w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  store.handleToggleLamp();
                  sound.playPop();
                }}
                aria-label={store.save.lampOn ? '關燈睡覺' : '打開房間燈光'}
                title={
                  store.save.lampOn
                    ? '關燈讓貓咪休息補元氣（深夜關燈還有黑貓夜眼彩蛋！）'
                    : '開燈叫醒貓咪'
                }
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition sm:h-9 sm:w-9 ${
                  store.save.lampOn
                    ? 'border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#D97B34] hover:bg-[#FDF9F2]'
                    : 'border-[#576285] bg-[#242B42]/90 text-[#FFE066]'
                }`}
              >
                <Lamp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={() => void handleTakePolaroid()}
                disabled={(!store.activeCat && !visitingHouse) || isCapturingPolaroid}
                aria-label="拍一張拍立得"
                title="實景拍立得拍照"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] disabled:opacity-45 sm:h-9 sm:w-9"
              >
                <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleAmbient}
                aria-label="切換背景療癒音樂與雨聲白噪音"
                title={AMBIENT_LABELS[ambientMode]}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition sm:h-9 sm:w-9 ${
                  ambientMode === 'off'
                    ? 'border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] hover:bg-[#FDF9F2]'
                    : 'border-[#D97B34]/60 bg-[#FFF3DF]/95 text-[#B85E18]'
                }`}
              >
                <Music className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? '開啟音效' : '靜音'}
                title={muted ? '開啟療癒音效' : '靜音'}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:h-9 sm:w-9"
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setModal('friends');
                }}
                aria-label="貓友串門子"
                title="貓友串門子（拜訪鄰居／門牌邀請／訪客簿）"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:h-9 sm:w-9"
              >
                <Users className="h-3.5 w-3.5 text-[#D97B34] sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={() => setModal('sync')}
                aria-label="雲端同步與備份"
                title="跨裝置同步"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:h-9 sm:w-9"
              >
                <Cloud
                  className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                    store.syncStatus === 'synced' ? 'text-[#5A8F5E]' : 'text-[#5C4433]'
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setModal('qr');
                }}
                aria-label="顯示網址 QR Code"
                title="網址連結 QR Code（手機掃碼／分享）"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:h-9 sm:w-9"
              >
                <QrCode className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setModal('guide');
                }}
                aria-label="使用說明：玩法介紹與隱藏彩蛋指南"
                title="使用說明：玩法介紹與隱藏彩蛋指南"
                className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:h-9 sm:w-9 ${
                  showVisitorWelcome && !guideViewed
                    ? 'border-[#D97B34] ring-2 ring-[#D97B34]/65'
                    : 'border-[#E5D3BD]'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#D97B34] sm:h-4 sm:w-4" />
                {showVisitorWelcome && !guideViewed && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 animate-pulse rounded-full border border-white bg-[#D97B34]"
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label={sidebarOpen ? '收合側邊資訊欄' : '展開側邊資訊欄'}
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] lg:flex"
              >
                {sidebarOpen ? (
                  <PanelRightClose className="h-4 w-4" />
                ) : (
                  <PanelRightOpen className="h-4 w-4" />
                )}
              </button>
            </div>
          </header>

          {/* Mobile Compact Stat Bars (visible < lg, flows cleanly below header) */}
          {store.activeCat && !visitingHouse && (
            <div className="flex justify-center lg:hidden">
              <div className="grid w-full max-w-md grid-cols-4 gap-1.5 rounded-2xl border border-[#E5D3BD]/80 bg-[#FDF9F2]/88 px-3 py-1.5 shadow-sm backdrop-blur-md">
                {STAT_META.map((m) => {
                  const val = Math.round(store.activeCat!.stats[m.key]);
                  return (
                    <div key={m.key} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-[#6B5340]">
                        <span>
                          {m.emoji} {m.label}
                        </span>
                        <span>{val}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#EADBC8]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${val}%`, backgroundColor: m.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {/* Live Visitor / Recent Visit Reminder Pill or Visiting Banner (flows cleanly below header & stat bars) */}
          {!visitingHouse &&
            (store.liveVisitors.length > 0 ? (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setModal('friends-guestbook');
                  }}
                  className="pointer-events-auto flex w-max max-w-[92vw] items-center gap-1.5 rounded-full border border-[#E8B4BC] bg-[#FFF2F4]/95 px-3.5 py-1.5 text-xs font-bold text-[#9B3D52] shadow-md backdrop-blur-md transition hover:bg-[#FFE6EA]"
                >
                  <span className="truncate">
                    {formatLiveVisitorSummary(store.liveVisitors, 'host')}
                  </span>
                </button>
              </div>
            ) : (
              latestVisitBanner &&
              dismissedVisitLogId !== latestVisitBanner.id && (
                <div className="flex justify-center">
                  <div className="pointer-events-auto flex w-max max-w-[92vw] items-center gap-1.5 rounded-full border border-[#E5D3BD] bg-[#FFFDF9]/92 py-1 pr-1.5 pl-3 text-[11px] font-bold text-[#6B5340] shadow-md backdrop-blur-md">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setModal('friends-guestbook');
                      }}
                      className="truncate text-left hover:text-[#9C5722]"
                    >
                      {(() => {
                        const d = new Date(latestVisitBanner.visitedAt);
                        const timeText = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                        if (latestVisitBanner.kind === 'named') {
                          return `🐾 ${latestVisitBanner.visitorName} 帶著 ${latestVisitBanner.catName} 於 ${timeText} 來訪過`;
                        }
                        return `🐾 有訪客於 ${timeText} 來訪過`;
                      })()}
                    </button>
                    {latestVisitBanner.kind === 'named' &&
                      (() => {
                        const code = latestVisitBanner.visitorHouseCode?.trim().toUpperCase();
                        const myCode = store.save.houseCode?.trim().toUpperCase();
                        if (!code || code === 'NEKO-CARD' || (myCode && code === myCode)) {
                          return null;
                        }
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              sound.playPop();
                              void store.handleVisitByInput(code).then((res) => {
                                if (!res.ok && res.error) store.showToast(res.error);
                              });
                            }}
                            title={`回訪 ${latestVisitBanner.visitorName} 的小屋（${code}）`}
                            className="shrink-0 rounded-full bg-[#D97B34] px-2 py-0.5 text-[10px] font-bold text-white transition hover:bg-[#C36823]"
                          >
                            🚪 回訪
                          </button>
                        );
                      })()}
                    <button
                      type="button"
                      onClick={() => setDismissedVisitLogId(latestVisitBanner.id)}
                      aria-label="隱藏來訪提醒"
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F3E7D8] text-[#6B5340] hover:bg-[#E7D4BE]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )
            ))}

          {visitingHouse && (
            <div className="flex flex-col items-center gap-1.5">
              <div className="pointer-events-auto flex w-max max-w-[92vw] items-center gap-2 rounded-full border border-[#D97B34]/60 bg-[#FFFDF9]/95 px-3.5 py-1.5 text-xs font-bold text-[#4A3728] shadow-xl backdrop-blur-md">
                <span>
                  🏠 {store.activeCat ? `帶 ${store.activeCat.name} 串門子` : '正在串門子'}：
                  {visitingHouse.ownerName} 的小屋
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    store.leaveVisitHouse();
                  }}
                  className="rounded-full bg-[#D97B34] px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:bg-[#C36823]"
                >
                  {store.save.cats.length === 0 ? '🐱 我也要領養貓咪！' : '回自己家'}
                </button>
              </div>
              {((store.isFirebaseConfigured &&
                !visitingHouse.isNpc &&
                visitingHouse.houseCode &&
                visitingHouse.houseCode !== 'NEKO-CARD') ||
                store.visitingLiveVisitors.length > 0) && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {store.isFirebaseConfigured &&
                    !visitingHouse.isNpc &&
                    visitingHouse.houseCode &&
                    visitingHouse.houseCode !== 'NEKO-CARD' && (
                      <div className="pointer-events-none flex w-max items-center gap-1.5 rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 px-3 py-1 text-[11px] font-bold text-[#6B5340] shadow-md backdrop-blur-md">
                        <span>🐾 光臨人次：</span>
                        <span>
                          今日{' '}
                          <strong className="text-[#B85E18]">
                            {store.visitingVisitCounts.todayCount}
                          </strong>{' '}
                          / 累計{' '}
                          <strong className="text-[#4A3728]">
                            {store.visitingVisitCounts.totalCount}
                          </strong>
                        </span>
                      </div>
                    )}
                  {store.visitingLiveVisitors.length > 0 && (
                    <div className="pointer-events-none flex w-max max-w-[92vw] items-center gap-1.5 rounded-full border border-[#E8B4BC] bg-[#FFF2F4]/95 px-3 py-1 text-[11px] font-bold text-[#9B3D52] shadow-md backdrop-blur-md">
                      <span className="truncate">
                        {formatLiveVisitorSummary(store.visitingLiveVisitors, 'peer')}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Home Corner Visitor Counter Capsule Badge */}
        {!visitingHouse && store.isFirebaseConfigured && store.save.houseCode && (
          <button
            type="button"
            onClick={() => {
              sound.playPop();
              setModal('friends-guestbook');
            }}
            title="小屋光臨人次（今日 / 累計，點擊查看訪客簿）"
            aria-label={`小屋光臨人次：今日 ${store.myVisitCounts.todayCount} 人次，累計 ${store.myVisitCounts.totalCount} 人次，點擊查看訪客簿`}
            className="pointer-events-auto absolute bottom-[calc(1.9rem+env(safe-area-inset-bottom))] left-3 z-25 flex items-center gap-1 rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/92 px-3 py-1.5 text-[11px] font-bold text-[#6B5340] shadow-md backdrop-blur-md transition hover:bg-[#FFFDF9] active:scale-95 lg:top-[64px] lg:bottom-auto lg:left-4 lg:text-xs"
          >
            <span>🐾</span>
            <span className="hidden sm:inline">光臨人次：</span>
            <span>
              今日 <strong className="text-[#B85E18]">{store.myVisitCounts.todayCount}</strong> /
              累計 <strong className="text-[#4A3728]">{store.myVisitCounts.totalCount}</strong>
            </span>
          </button>
        )}

        {/* Visiting Neighbor Mode Blessing Dock */}
        {visitingHouse && (
          <>

            <div
              className="pointer-events-auto absolute inset-x-3 z-35 mx-auto flex max-w-lg flex-col items-center gap-2"
              style={{ bottom: 'calc(1.9rem + env(safe-area-inset-bottom))' }}
            >
              {visitBlessingOpen && (
                <div className="w-full rounded-3xl border border-[#E5D3BD] bg-[#FFFDF9]/96 p-3.5 shadow-2xl backdrop-blur-md">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#9C5722]">
                      🐾 選一個貓掌印祝福或寫句話（今日可領伴手禮 +5 🐟）
                    </span>
                    <button
                      type="button"
                      onClick={() => setVisitBlessingOpen(false)}
                      className="rounded-full bg-[#F3E7D8] p-1 text-[#5C4433]"
                      aria-label="關閉祝福面板"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {!visitingHouse.isNpc &&
                    visitingHouse.houseCode !== 'NEKO-CARD' &&
                    !returnVisitSetup.ready && (
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6C399] bg-[#FFF8EB] px-3 py-2 text-[11px] text-[#7D4B16]">
                        <span className="font-medium">
                          💌 還沒建立自訂門牌碼？設定後 {visitingHouse.ownerName} 就能從訪客簿一鍵回訪你！
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            sound.playPop();
                            setVisitBlessingOpen(false);
                            setModal('friends-invite');
                          }}
                          className="shrink-0 rounded-lg bg-[#D97B34] px-2.5 py-1 font-bold text-white transition hover:bg-[#C36823]"
                        >
                          去設定門牌 →
                        </button>
                      </div>
                    )}
                  <div className="flex flex-wrap gap-1.5">
                    {BLESSING_PRESETS.map((preset) => (
                      <button
                        key={preset.message}
                        type="button"
                        onClick={() => {
                          void store
                            .handleSendVisitBlessing(preset.message, preset.sticker)
                            .then(() => {
                              sound.playPurr(true);
                              sound.playCoin();
                              setBlessedHouseKey(visitingHouse.houseCode);
                              setVisitBlessingOpen(false);
                            });
                        }}
                        className="rounded-xl border border-[#EADBC8] bg-[#FAF2E7] px-2.5 py-1.5 text-left text-xs font-medium text-[#4A3728] transition hover:bg-[#F5E4CE]"
                      >
                        {preset.sticker} {preset.message}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!customBlessing.trim()) return;
                      void store
                        .handleSendVisitBlessing(customBlessing, '🐾')
                        .then(() => {
                          sound.playPurr(true);
                          sound.playCoin();
                          setBlessedHouseKey(visitingHouse.houseCode);
                          setCustomBlessing('');
                          setVisitBlessingOpen(false);
                        });
                    }}
                    className="mt-2.5 flex gap-2"
                  >
                    <input
                      type="text"
                      maxLength={60}
                      value={customBlessing}
                      onChange={(e) => setCustomBlessing(e.target.value)}
                      placeholder="也可以寫一句想對小主人說的話..."
                      className="flex-1 rounded-xl border border-[#DFCBB3] bg-white px-3 py-1.5 text-xs text-[#4A3728] focus:border-[#D97B34] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!customBlessing.trim()}
                      className="rounded-xl bg-[#D97B34] px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-45"
                    >
                      送出
                    </button>
                  </form>
                </div>
              )}

              {showVisitorWelcome && !visitBlessingOpen && (
                <div
                  role="region"
                  aria-label="新貓友到訪提醒"
                  className="w-full rounded-2xl border border-[#E6C399] bg-[#FFFDF9]/95 p-3 shadow-xl backdrop-blur-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#9C5722]">
                        🐾 歡迎新貓友來到 {visitingHouse.ownerName} 的小屋！
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#6B5340]">
                        初次到訪建議先看 <span className="font-bold text-[#9C5722]">[? 使用說明]</span>，並建立自訂門牌碼讓 {visitingHouse.ownerName} 能回訪你：
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setVisitorWelcomeDismissed(true);
                        writeBoolFlag(VISITOR_WELCOME_DISMISSED_KEY, true);
                      }}
                      aria-label="關閉新貓友提醒"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F3E7D8] text-[#5C4433] hover:bg-[#E7D4BE]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setModal('guide');
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        guideViewed
                          ? 'border border-[#CFE3CC] bg-[#EEF5ED] text-[#3F6B3B]'
                          : 'border border-[#E5D3BD] bg-[#FAF2E7] text-[#5C4433] hover:bg-[#F3E4D1]'
                      }`}
                    >
                      {guideViewed
                        ? '✓ 已看過「? 使用說明」'
                        : '❓ 查看「? 使用說明」'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setModal('friends-invite');
                      }}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        returnVisitSetup.ready
                          ? 'border border-[#CFE3CC] bg-[#EEF5ED] text-[#3F6B3B]'
                          : 'bg-[#D97B34] text-white shadow-xs hover:bg-[#C36823]'
                      }`}
                    >
                      {returnVisitSetup.ready
                        ? `✓ 已建立 ${store.save.houseCode}`
                        : '💌 建立自訂門牌碼（讓主人回訪）'}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/95 px-3 py-1.5 shadow-xl backdrop-blur-md">
                <button
                  type="button"
                  disabled={blessedHouseKey === visitingHouse.houseCode}
                  onClick={() => {
                    sound.playPop();
                    setVisitBlessingOpen((v) => !v);
                  }}
                  className="rounded-full bg-[#D97B34] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#C36823] disabled:bg-[#7A9B76]"
                >
                  {blessedHouseKey === visitingHouse.houseCode
                    ? '🐾 已留下貓掌印祝福 ✓'
                    : '🐾 送零食留貓掌印 (+5 🐟)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    store.leaveVisitHouse();
                  }}
                  className="rounded-full bg-[#F3E7D8] px-3.5 py-1.5 text-xs font-bold text-[#4A3728] transition hover:bg-[#E7D4BE]"
                >
                  {store.save.cats.length === 0 ? '🐱 領養我的第一隻貓' : '🏡 回到我的小屋'}
                </button>
              </div>
            </div>
          </>
        )}

        {/* Instant Floating Mini Polaroid Preview Card */}
        {latestPolaroidPreview && (
          <div
            role="status"
            aria-label="剛拍攝的拍立得預覽"
            className="pointer-events-auto absolute right-3 bottom-24 z-40 flex w-[184px] flex-col gap-1.5 rounded-2xl border border-[#E5D3BD] bg-[#FFFDF9]/96 p-2 shadow-2xl backdrop-blur-md sm:right-4 sm:bottom-20 sm:w-[208px]"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-[11px] font-bold text-[#9C5722]">
                📸 剛剛拍下的實景
              </span>
              <button
                type="button"
                onClick={() => setLatestPolaroidPreview(null)}
                aria-label="關閉拍立得預覽"
                className="flex h-5 w-5 items-center justify-center rounded-full bg-[#F3E7D8] text-[#5C4433] hover:bg-[#E7D4BE]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            <img
              src={latestPolaroidPreview.url}
              alt={latestPolaroidPreview.caption}
              className="aspect-[900/1080] w-full rounded-xl border border-[#EFE3D3] object-contain bg-[#FDF9F2]"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setLatestPolaroidPreview(null);
                  setModal('album');
                }}
                className="flex-1 rounded-xl bg-[#D97B34] px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs transition hover:bg-[#C36823]"
              >
                查看相簿
              </button>
              <a
                href={latestPolaroidPreview.url}
                download={`neko-biyori-${latestPolaroidPreview.catName}-${latestPolaroidPreview.createdAt}.png`}
                aria-label="下載剛拍攝的拍立得"
                title="下載圖檔"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#F3E7D8] text-[#4A3728] hover:bg-[#E7D4BE]"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}

        {/* Toast Feedback (positioned cleanly above bottom controls) */}
        {store.toast && (
          <div className="pointer-events-none absolute bottom-20 left-1/2 z-40 w-max max-w-[90vw] -translate-x-1/2">
            <div className="rounded-full border border-[#E5D3BD] bg-[#4A3728]/92 px-4 py-2 text-center text-xs font-bold text-[#FDF9F2] shadow-lg backdrop-blur-sm sm:text-sm">
              {store.toast}
            </div>
          </div>
        )}

        {/* Customary Footer on Mobile & Collapsed-Sidebar Desktop */}
        <footer
          aria-label="版權與製作資訊"
          className={`pointer-events-none absolute inset-x-0 bottom-1 z-20 flex justify-center ${
            sidebarOpen ? 'lg:hidden' : ''
          }`}
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        >
          <span className="rounded-full bg-[#FDF9F2]/75 px-2.5 py-0.5 text-[10px] font-medium tracking-wider text-[#6B5340]/90 backdrop-blur-[2px]">
            @2026 by Famidoc Chang &amp; Antigravity
          </span>
        </footer>
      </main>

      {/* Desktop Companion Sidebar (>= lg) */}
      {sidebarOpen && (
        <aside className="hidden h-full w-[350px] shrink-0 flex-col border-l border-[#E6D5C1] bg-[#FDF9F2]/95 p-5 shadow-xl lg:flex">
          <div className="flex items-center justify-between border-b border-[#EFE3D3] pb-3.5">
            <div>
              <h1 className="text-lg font-black tracking-wide text-[#4A3728]">
                寵貓的日子 Neko Biyori
              </h1>
              <p className="text-xs text-[#8A705C]">{tInfo.greeting}</p>
            </div>
          </div>

          <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
            {store.activeCat && store.displayState && intimacy ? (
              <>
                {/* Cat Summary Card */}
                <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="text-lg font-bold">{store.activeCat.name}</h2>
                        <button
                          type="button"
                          onClick={() => {
                            sound.playPop();
                            setAdoptInitialEditCatId(store.activeCat!.id);
                            setModal('adopt');
                          }}
                          title="替貓咪改名字"
                          aria-label={`替 ${store.activeCat.name} 改名字`}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FAF2E7] text-[#8A705C] transition hover:bg-[#F3E5D3] hover:text-[#D97B34]"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-bold text-[#5C4433]"
                          style={{
                            backgroundColor: BREEDS[store.activeCat.breed].badgeColor,
                          }}
                        >
                          {BREEDS[store.activeCat.breed].name}
                        </span>
                        {activeGrowth && (
                          <span className="rounded-full bg-[#FFF3DC] px-2 py-0.5 text-[11px] font-bold text-[#9C5722]">
                            {activeGrowth.emoji} {activeGrowth.label}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#8A705C]">
                        {store.displayState.statusLabel}
                      </p>
                      {activeGrowth?.nextStageNote && (
                        <p className="mt-0.5 text-[10px] font-medium text-[#A68971]">
                          🌱 {activeGrowth.nextStageNote}
                        </p>
                      )}
                    </div>
                    {activeGrowth && activeGrowth.naturalStage !== 'kitten' && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.playPop();
                          store.handleToggleKittenRecall(store.activeCat!.id);
                        }}
                        title={
                          activeGrowth.isRecallingKitten
                            ? '恢復成原本成長模樣'
                            : '切換成軟萌小奶貓外觀'
                        }
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                          activeGrowth.isRecallingKitten
                            ? 'bg-[#D97B34] text-white shadow-xs'
                            : 'bg-[#FAF2E7] text-[#9C5722] hover:bg-[#F3E5D3]'
                        }`}
                      >
                        {activeGrowth.isRecallingKitten ? '👑 恢復' : '🍼 回憶幼貓'}
                      </button>
                    )}
                  </div>

                  {/* Intimacy bar (clickable to open bond roadmap & gifts) */}
                  <button
                    type="button"
                    onClick={() => setModal('gifts')}
                    title="點擊查看親密度 Lv.1~Lv.10 解鎖清單與回禮"
                    className="mt-3 block w-full rounded-xl bg-[#FAF2E7] p-2.5 text-left transition hover:bg-[#F5E8D8]"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[#A85D1F]">
                        Lv.{intimacy.level} · {intimacy.title}
                      </span>
                      <span className="text-[#8A705C]">
                        {store.activeCat.intimacyXp}
                        {intimacy.nextXp
                          ? ` / ${intimacy.nextXp}`
                          : ` / ${intimacy.nextMilestoneXp} ⭐`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EADBC8]">
                      <div
                        className="h-full rounded-full bg-[#D97B34] transition-all"
                        style={{ width: `${Math.round(intimacy.progress * 100)}%` }}
                      />
                    </div>
                    {intimacy.starlightCount > 0 && (
                      <div className="mt-1 text-[10px] font-bold text-[#9C5722]">
                        ✨ 已達成 {intimacy.starlightCount} 次星辰里程碑（點此看詳情）
                      </div>
                    )}
                  </button>

                  {/* Four Healing Stats */}
                  <div className="mt-3 space-y-2.5">
                    {STAT_META.map((m) => {
                      const val = Math.round(store.activeCat!.stats[m.key]);
                      return (
                        <div key={m.key}>
                          <div className="flex justify-between text-xs font-bold text-[#5C4433]">
                            <span>
                              {m.emoji} {m.label}
                            </span>
                            <span>{val} / 100</span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#F1E3D2]">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${val}%`, backgroundColor: m.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Care Actions */}
                <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-4 shadow-xs">
                  <h3 className="text-xs font-bold tracking-wider text-[#8A705C]">
                    日常照護互動（點擊房間內貓咪也可分區嚕貓喔）
                  </h3>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleQuickFeed}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FCEADB] px-3 py-2.5 text-xs font-bold text-[#9C4E16] transition hover:bg-[#F8DEC6]"
                    >
                      <Utensils className="h-4 w-4" />
                      <span>餵免費乾乾</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        store.handleCare('water');
                        sound.playCoin();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#E9F2FA] px-3 py-2.5 text-xs font-bold text-[#3C6C94] transition hover:bg-[#D9EAF7]"
                    >
                      <Droplets className="h-4 w-4" />
                      <span>換山泉水</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        store.handleCare('litter');
                        sound.playCoin();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#EDF5EC] px-3 py-2.5 text-xs font-bold text-[#4A7546] transition hover:bg-[#DFEFE0]"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>清理貓砂</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        store.handleCare('brush');
                        sound.playPurr();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-[#FCE9EE] px-3 py-2.5 text-xs font-bold text-[#A14B62] transition hover:bg-[#F9D8E1]"
                    >
                      <Cat className="h-4 w-4" />
                      <span>溫柔梳毛</span>
                    </button>
                  </div>
                </div>

                {/* Feature Navigation Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setModal('minigame')}
                    className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#D97B34] px-3 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#C36823]"
                  >
                    <Gamepad2 className="h-4 w-4" />
                    <span>逗貓棒遊戲</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal('shop')}
                    className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#5C4433] px-3 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#4A3728]"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>小魚乾商店</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal('diary')}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border border-[#DFCBB3] bg-white px-3 py-2.5 text-xs font-bold text-[#4A3728] transition hover:bg-[#FAF2E7]"
                  >
                    <BookOpen className="h-4 w-4 text-[#7A9B76]" />
                    <span>生活手札</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal('album')}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border border-[#DFCBB3] bg-white px-3 py-2.5 text-xs font-bold text-[#4A3728] transition hover:bg-[#FAF2E7]"
                  >
                    <Camera className="h-4 w-4 text-[#D97B34]" />
                    <span>拍立得相簿</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal('friends')}
                    className="col-span-2 flex items-center justify-center gap-1.5 rounded-2xl border border-[#E5C9A8] bg-[#FFF5E7] px-3 py-2.5 text-xs font-bold text-[#9C5722] transition hover:bg-[#FCEAD2]"
                  >
                    <Users className="h-4 w-4 text-[#D97B34]" />
                    <span>貓友串門子・門牌與訪客簿</span>
                  </button>
                </div>

                {/* Daily Cozy Goals & Companion Days Card */}
                <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-3.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9C5722]">
                      <Award className="h-3.5 w-3.5 text-[#D97B34]" />
                      <span>今日暖心小目標</span>
                    </span>
                    <span className="rounded-full bg-[#FFF3DC] px-2 py-0.5 text-[10px] font-bold text-[#9C5722]">
                      相伴第 {companionDays} 天
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-1.5">
                    {DAILY_GOALS.map((goal) => {
                      const done = Boolean(store.save.dailyProgress?.completedIds.includes(goal.id));
                      const claimed = Boolean(store.save.dailyProgress?.claimedIds.includes(goal.id));
                      return (
                        <div
                          key={goal.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF2E7]/85 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <CheckCircle2
                              className={`h-3.5 w-3.5 shrink-0 ${
                                done ? 'text-[#6F8F6B]' : 'text-[#CCB9A3]'
                              }`}
                            />
                            <span
                              className={`truncate font-medium ${
                                claimed ? 'text-[#9A816C] line-through' : 'text-[#4A3728]'
                              }`}
                            >
                              {goal.label}
                            </span>
                          </div>
                          {claimed ? (
                            <span className="shrink-0 text-[10px] font-bold text-[#6F8F6B]">已領取</span>
                          ) : done ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (store.handleClaimDailyGoal(goal.id)) sound.playCoin();
                              }}
                              className="shrink-0 rounded-full bg-[#D97B34] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs transition hover:bg-[#C36823]"
                            >
                              領取 +{goal.rewardFish}🐟
                            </button>
                          ) : (
                            <span className="shrink-0 text-[10px] font-bold text-[#B86A22]">
                              +{goal.rewardFish}🐟
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Latest Diary Preview */}
                {store.save.diary[0] && (
                  <div className="rounded-2xl border border-[#EADBC8] bg-[#FAF2E7]/80 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#9C5722]">
                      <span>📝 最新手札 · {store.save.diary[0].tag}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#5C4433]">
                      {store.save.diary[0].content}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-5 text-center">
                <p className="text-sm font-medium text-[#7B624F]">尚未領養貓咪</p>
                <button
                  type="button"
                  onClick={() => setModal('adopt')}
                  className="mt-3 w-full rounded-xl bg-[#D97B34] py-2.5 text-sm font-bold text-white"
                >
                  前往領養
                </button>
              </div>
            )}
          </div>

          <footer
            aria-label="版權與製作資訊"
            className="mt-3 shrink-0 border-t border-[#EFE3D3] pt-2.5 text-center text-[11px] font-medium tracking-wider text-[#9A816C]"
          >
            @2026 by Famidoc Chang &amp; Antigravity
          </footer>
        </aside>
      )}

      {/* Mobile Daily Care Drawer Modal */}
      <ModalDialog
        open={modal === 'care'}
        onClose={() => setModal(null)}
        title="日常溫柔照護"
        subtitle="每次照料都會增加親密度並獲得小魚乾"
      >
        <div className="grid gap-3">
          <button
            type="button"
            onClick={() => {
              store.handleCare('water');
              sound.playCoin();
              setModal(null);
            }}
            className="flex items-center justify-between rounded-2xl border border-[#D4E6F5] bg-[#F2F8FD] p-4 text-left"
          >
            <div>
              <div className="font-bold text-[#355F82]">💧 換上新鮮山泉水</div>
              <div className="text-xs text-[#5E7E9B]">飽足 +10 · 潔淨 +8 · 心情 +8</div>
            </div>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#355F82]">
              +2 🐟
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              store.handleCare('litter');
              sound.playCoin();
              setModal(null);
            }}
            className="flex items-center justify-between rounded-2xl border border-[#D6E8D4] bg-[#F3FAF2] p-4 text-left"
          >
            <div>
              <div className="font-bold text-[#3F6B3B]">✨ 清理貓砂盆</div>
              <div className="text-xs text-[#5F845C]">潔淨 +28 · 心情 +10</div>
            </div>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#3F6B3B]">
              +2 🐟
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              store.handleCare('brush');
              sound.playPurr();
              setModal(null);
            }}
            className="flex items-center justify-between rounded-2xl border border-[#F5D6DF] bg-[#FEF4F7] p-4 text-left"
          >
            <div>
              <div className="font-bold text-[#944158]">🐾 輕柔梳毛理毛</div>
              <div className="text-xs text-[#AC6679]">潔淨 +24 · 心情 +14</div>
            </div>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#944158]">
              +2 🐟
            </span>
          </button>
        </div>
      </ModalDialog>

      {/* Secret Breed Gift Celebration Modal */}
      <ModalDialog
        open={store.unlockedGiftPopup !== null}
        onClose={store.clearGiftPopup}
        title={`收到 ${store.unlockedGiftPopup?.fromCatName ?? '貓咪'} 的秘密小禮物！`}
      >
        {store.unlockedGiftPopup && (
          <div className="space-y-3 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-[#FFF2DF] text-5xl shadow-inner">
              {store.unlockedGiftPopup.emoji}
            </div>
            <h3 className="text-lg font-bold text-[#4A3728]">{store.unlockedGiftPopup.name}</h3>
            <p className="text-sm text-[#7B624F]">{store.unlockedGiftPopup.description}</p>
            <button
              type="button"
              onClick={store.clearGiftPopup}
              className="mt-2 rounded-2xl bg-[#D97B34] px-6 py-2.5 text-sm font-bold text-white"
            >
              收進禮物收藏櫃
            </button>
          </div>
        )}
      </ModalDialog>

      {/* Mobile Daily Cozy Goals Modal */}
      <ModalDialog
        open={modal === 'goals'}
        onClose={() => setModal(null)}
        title="今日暖心小目標"
        subtitle={`已經與貓咪相伴度過第 ${companionDays} 天（零壓力純累積，未完成也不扣分）`}
      >
        <div className="space-y-2.5">
          {DAILY_GOALS.map((goal) => {
            const done = Boolean(store.save.dailyProgress?.completedIds.includes(goal.id));
            const claimed = Boolean(store.save.dailyProgress?.claimedIds.includes(goal.id));
            return (
              <div
                key={goal.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#EADBC8] bg-white/90 p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      done ? 'text-[#6F8F6B]' : 'text-[#CCB9A3]'
                    }`}
                  />
                  <div>
                    <div className="text-sm font-bold text-[#4A3728]">{goal.label}</div>
                    <div className="text-xs text-[#8A705C]">{goal.hint}</div>
                  </div>
                </div>
                {claimed ? (
                  <span className="shrink-0 rounded-full bg-[#EEF5ED] px-3 py-1 text-xs font-bold text-[#5E7D5A]">
                    已領取 ✓
                  </span>
                ) : done ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (store.handleClaimDailyGoal(goal.id)) sound.playCoin();
                    }}
                    className="shrink-0 rounded-full bg-[#D97B34] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition active:scale-95"
                  >
                    領取 +{goal.rewardFish} 🐟
                  </button>
                ) : (
                  <span className="shrink-0 rounded-full bg-[#FFF3DC] px-3 py-1 text-xs font-bold text-[#9C5722]">
                    +{goal.rewardFish} 🐟
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </ModalDialog>

      <Suspense fallback={null}>
        <AdoptionModal
          open={modal === 'adopt'}
          onClose={() => {
            setAdoptInitialEditCatId(null);
            const shouldReturn = completedAdoptionForInviteRef.current;
            returnToFriendsInviteRef.current = false;
            completedAdoptionForInviteRef.current = false;
            setModal(shouldReturn ? 'friends-invite' : null);
          }}
          cats={store.save.cats}
          activeCatId={store.save.activeCatId}
          initialEditCatId={adoptInitialEditCatId}
          showCompanions={store.save.showCompanions ?? true}
          onToggleShowCompanions={store.handleToggleShowCompanions}
          onAdopt={(breed, name) => {
            if (returnToFriendsInviteRef.current) {
              completedAdoptionForInviteRef.current = true;
            }
            store.handleAdopt(breed, name);
            sound.playMeow(1.32);
          }}
          onSwitchCat={(id) => {
            store.handleSwitchCat(id);
            sound.playPop();
          }}
          onRenameCat={(id, nextName) => {
            const ok = store.handleRenameCat(id, nextName);
            if (ok) sound.playPop();
            return ok;
          }}
          onRehomeCat={(id) => {
            const ok = store.handleRehomeCat(id);
            if (ok) sound.playPop();
            return ok;
          }}
        />

        <ShopModal
          open={modal === 'shop'}
          onClose={() => setModal(null)}
          save={store.save}
          activeCat={store.activeCat}
          timeOfDay={timeOfDay}
          onFeedSnack={handleFeedSnack}
          onBuyAccessory={(id) => {
            const ok = store.handleBuyAccessory(id);
            if (ok) sound.playCoin();
            return ok;
          }}
          onToggleAccessory={(id) => {
            store.handleToggleAccessory(id);
            sound.playPop();
          }}
          onBuyFurniture={(id) => {
            const ok = store.handleBuyFurniture(id);
            if (ok) sound.playCoin();
            return ok;
          }}
          onToggleFurniture={(id) => {
            store.handleToggleFurniture(id);
            sound.playPop();
          }}
          onBuyRoom={(id) => {
            const ok = store.handleBuyRoom(id);
            if (ok) sound.playCoin();
            return ok;
          }}
          onSelectRoom={(id) => {
            store.handleSelectRoom(id);
            sound.playPop();
          }}
        />

        <ToyMinigame
          open={modal === 'minigame'}
          cat={store.activeCat}
          onClose={() => setModal(null)}
          onComplete={(hits, maxCombo, toyMode) => {
            sound.playCoin();
            return store.handleCompleteMinigame(hits, maxCombo, toyMode);
          }}
          onPlayHitSound={() => sound.playMeow(1.2 * (activeGrowth?.meowPitchMult ?? 1))}
        />

        <DiaryModal
          open={modal === 'diary' || modal === 'album' || modal === 'gifts'}
          initialTab={
            modal === 'album' ? 'album' : modal === 'gifts' ? 'gifts' : 'diary'
          }
          onClose={() => setModal(null)}
          activeCat={store.activeCat}
          diary={store.save.diary}
          photoRefreshKey={photoRefreshKey}
          onToggleKittenRecall={store.handleToggleKittenRecall}
        />

        <SyncModal
          open={modal === 'sync'}
          onClose={() => {
            const shouldReturn = returnToFriendsInviteRef.current && Boolean(store.user);
            returnToFriendsInviteRef.current = false;
            completedAdoptionForInviteRef.current = false;
            setModal(shouldReturn ? 'friends-invite' : null);
          }}
          save={store.save}
          user={store.user}
          syncStatus={store.syncStatus}
          syncError={store.syncError}
          isFirebaseConfigured={store.isFirebaseConfigured}
          onGoogleLogin={store.handleGoogleLogin}
          onGoogleLogout={store.handleGoogleLogout}
          onForceSync={store.handleForceSync}
          onRefreshApp={handleRefreshApp}
          onImportSave={store.handleImportSave}
          onResetSave={async (opts) => {
            sound.playPop();
            const res = await store.handleResetSave(opts);
            if (res.ok && opts.clearPhotos) {
              setLatestPolaroidPreview(null);
              setPhotoRefreshKey((k) => k + 1);
            }
            return res;
          }}
        />

        <QrShareModal open={modal === 'qr'} onClose={() => setModal(null)} />

        <GuideModal
          open={modal === 'guide'}
          onClose={() => setModal(null)}
          showSetupHouseCta={!returnVisitSetup.ready}
          onOpenHouseSetup={() => {
            sound.playPop();
            setModal('friends-invite');
          }}
        />

        <FriendsModal
          open={
            modal === 'friends' ||
            modal === 'friends-invite' ||
            modal === 'friends-guestbook'
          }
          initialTab={
            modal === 'friends-guestbook'
              ? 'guestbook'
              : modal === 'friends-invite'
                ? 'invite'
                : 'visit'
          }
          onClose={() => setModal(null)}
          save={store.save}
          timeOfDay={timeOfDay}
          isFirebaseConfigured={store.isFirebaseConfigured}
          isSignedIn={Boolean(store.user)}
          ownerUid={store.user?.uid}
          publicPlaza={store.publicPlaza}
          plazaLoading={store.plazaLoading}
          cloudSocialError={store.cloudSocialError}
          onEnterVisit={store.enterVisitHouse}
          onVisitByInput={store.handleVisitByInput}
          onRefreshPlaza={store.handleRefreshPlaza}
          onRefreshGuestbook={store.handleRefreshGuestbook}
          onDeleteGuestbookEntry={store.handleDeleteGuestbookEntry}
          myVisitCounts={store.myVisitCounts}
          onOpenAdopt={() => {
            sound.playPop();
            returnToFriendsInviteRef.current = true;
            completedAdoptionForInviteRef.current = false;
            setModal('adopt');
          }}
          onOpenSync={() => {
            sound.playPop();
            returnToFriendsInviteRef.current = true;
            completedAdoptionForInviteRef.current = false;
            setModal('sync');
          }}
          onUpdateHouseProfile={async (patch) => {
            sound.playPop();
            return store.handleUpdateHouseProfile(patch);
          }}
        />
      </Suspense>
    </div>
  );
}

export default App;
