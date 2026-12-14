import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Camera,
  Cat,
  Cloud,
  Droplets,
  Fish,
  Gamepad2,
  Lamp,
  PanelRightClose,
  PanelRightOpen,
  ShoppingBag,
  Sparkles,
  Sun,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BREEDS } from './data/breeds';
import { getIntimacyInfo } from './data/intimacy';
import type { PetZone, TimeOverride } from './data/types';
import { renderPolaroidBlob } from './engine/polaroid';
import { TIME_LABELS } from './engine/timeOfDay';
import { useAudio } from './hooks/useAudio';
import { usePetStore } from './hooks/usePetStore';
import { useTimeOfDay } from './hooks/useTimeOfDay';
import { savePolaroid } from './services/photoDb';
import { AdoptionModal } from './components/AdoptionModal';
import { DiaryModal } from './components/DiaryModal';
import { ModalDialog } from './components/ModalDialog';
import { RoomStage } from './components/RoomStage';
import { ShopModal } from './components/ShopModal';
import { SyncModal } from './components/SyncModal';
import { ToyMinigame } from './components/ToyMinigame';

type ActiveModal =
  | null
  | 'adopt'
  | 'shop'
  | 'diary'
  | 'album'
  | 'minigame'
  | 'sync'
  | 'care';

const STAT_META = [
  { key: 'hunger', label: '飽足感', color: '#E28A42', emoji: '🍖' },
  { key: 'mood', label: '好心情', color: '#E06B7D', emoji: '💖' },
  { key: 'cleanliness', label: '潔淨度', color: '#5E9AC7', emoji: '💧' },
  { key: 'energy', label: '元氣值', color: '#78A36D', emoji: '⚡' },
] as const;

export function App() {
  const { timeOfDay, override, setOverride } = useTimeOfDay();
  const { muted, toggleMute, sound } = useAudio();
  const store = usePetStore(timeOfDay);

  const [modal, setModal] = useState<ActiveModal>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [photoRefreshKey, setPhotoRefreshKey] = useState(0);
  const [shutterFlash, setShutterFlash] = useState(false);

  // Prompt first-time adoption gently if no cat yet
  useEffect(() => {
    if (store.save.cats.length === 0) {
      setModal('adopt');
    }
  }, [store.save.cats.length]);

  const intimacy = useMemo(
    () => (store.activeCat ? getIntimacyInfo(store.activeCat.intimacyXp) : null),
    [store.activeCat],
  );

  const handlePetZone = useCallback(
    (zone: PetZone) => {
      const res = store.handlePet(zone);
      if (!res) return null;
      if (res.zoneOutcome === 'airplane-ears') {
        sound.playMeow(1.15);
      } else {
        sound.playPurr(store.activeCat?.breed === 'tabby');
      }
      return { feedbackText: res.feedbackText, zoneOutcome: res.zoneOutcome };
    },
    [store, sound],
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
    if (!store.activeCat || !store.displayState) return;
    sound.playShutter();
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 260);

    try {
      const now = Date.now();
      const { blob, caption } = await renderPolaroidBlob({
        cat: store.activeCat,
        pose: store.displayState.pose,
        timeOfDay,
        placedFurniture: store.save.placedFurniture,
        lampOn: store.save.lampOn,
        isChubbyOrange: store.displayState.isChubbyOrange,
        hasNightEyes: store.displayState.hasNightEyes,
        nowMs: now,
      });
      await savePolaroid({
        id: `polaroid-${now}`,
        catId: store.activeCat.id,
        catName: store.activeCat.name,
        breed: store.activeCat.breed,
        caption,
        timeOfDay,
        createdAt: now,
        blob,
      });
      setPhotoRefreshKey((k) => k + 1);
      store.showToast('咔嚓！已將拍立得收進相簿 📸');
    } catch {
      store.showToast('拍照失敗，請稍後再試');
    }
  }, [store, timeOfDay, sound]);

  const cycleTimeOverride = () => {
    const order: TimeOverride[] = ['auto', 'morning', 'afternoon', 'evening', 'night'];
    const next = order[(order.indexOf(override) + 1) % order.length];
    setOverride(next);
    sound.playPop();
  };

  const tInfo = TIME_LABELS[timeOfDay];

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#F7EFE5] text-[#4A3728] lg:flex-row">
      {/* Main Cozy Room Viewport */}
      <main className="relative flex-1 overflow-hidden">
        <RoomStage
          cat={store.activeCat}
          displayState={store.displayState}
          timeOfDay={timeOfDay}
          lampOn={store.save.lampOn}
          placedFurniture={store.save.placedFurniture}
          sound={sound}
          onPetZone={handlePetZone}
          onInteractivePlay={store.handleInteractivePlay}
          onOpenAdopt={() => setModal('adopt')}
        />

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
            {/* Left Pill: Cat identity + fish coins */}
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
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
                  <span className="rounded-full bg-[#FFE9CC] px-1.5 py-0.5 text-[10px] font-bold text-[#B35A17] sm:px-2 sm:text-[11px]">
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
            </div>

            {/* Right Pill Controls: Time Preview, Lamp, Polaroid, Sound, Sync, Desktop Sidebar */}
            <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={cycleTimeOverride}
                title="切換真實時間／預覽時段光影"
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 px-2.5 py-1 text-[11px] font-bold text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:px-3 sm:py-1.5 sm:text-xs"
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
                  store.handleToggleLamp();
                  sound.playPop();
                }}
                aria-label={store.save.lampOn ? '關燈睡覺' : '打開房間燈光'}
                title={
                  store.save.lampOn
                    ? '關燈讓貓咪休息補元氣（深夜關燈還有黑貓夜眼彩蛋！）'
                    : '開燈叫醒貓咪'
                }
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition sm:h-9 sm:w-9 ${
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
                disabled={!store.activeCat}
                aria-label="拍一張拍立得"
                title="一鍵拍立得拍照"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] disabled:opacity-45 sm:h-9 sm:w-9"
              >
                <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? '開啟音效' : '靜音'}
                title={muted ? '開啟療癒音效' : '靜音'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:h-9 sm:w-9"
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setModal('sync')}
                aria-label="雲端同步與備份"
                title="跨裝置同步"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/90 text-[#5C4433] shadow-md backdrop-blur-md transition hover:bg-[#FDF9F2] sm:h-9 sm:w-9"
              >
                <Cloud
                  className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                    store.syncStatus === 'synced' ? 'text-[#5A8F5E]' : 'text-[#5C4433]'
                  }`}
                />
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
          {store.activeCat && (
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
        </div>

        {/* Toast Feedback (positioned cleanly above interactive toolbar) */}
        {store.toast && (
          <div className="pointer-events-none fixed bottom-[136px] left-1/2 z-40 w-max max-w-[90vw] -translate-x-1/2 lg:bottom-20">
            <div className="rounded-full border border-[#E5D3BD] bg-[#4A3728]/92 px-4 py-2 text-center text-xs font-bold text-[#FDF9F2] shadow-lg backdrop-blur-sm sm:text-sm">
              {store.toast}
            </div>
          </div>
        )}

        {/* Mobile Bottom Glass Dock (< lg) */}
        <nav
          aria-label="日常照護操作列"
          className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-3 lg:hidden"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <div className="grid w-full max-w-md grid-cols-5 gap-1.5 rounded-3xl border border-[#E5D3BD] bg-[#FDF9F2]/92 p-2 shadow-xl backdrop-blur-md">
            <button
              type="button"
              disabled={!store.activeCat}
              onClick={handleQuickFeed}
              className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition active:scale-95 hover:bg-[#F5E7D6] disabled:opacity-45"
            >
              <Utensils className="h-5 w-5 text-[#D97B34]" />
              <span>餵乾乾</span>
            </button>
            <button
              type="button"
              disabled={!store.activeCat}
              onClick={() => setModal('care')}
              className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition active:scale-95 hover:bg-[#F5E7D6] disabled:opacity-45"
            >
              <Droplets className="h-5 w-5 text-[#5E9AC7]" />
              <span>日常照護</span>
            </button>
            <button
              type="button"
              disabled={!store.activeCat}
              onClick={() => setModal('minigame')}
              className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition active:scale-95 hover:bg-[#F5E7D6] disabled:opacity-45"
            >
              <Gamepad2 className="h-5 w-5 text-[#E06B7D]" />
              <span>逗貓玩</span>
            </button>
            <button
              type="button"
              onClick={() => setModal('shop')}
              className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition active:scale-95 hover:bg-[#F5E7D6]"
            >
              <ShoppingBag className="h-5 w-5 text-[#B86A22]" />
              <span>商店</span>
            </button>
            <button
              type="button"
              onClick={() => setModal('diary')}
              className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition active:scale-95 hover:bg-[#F5E7D6]"
            >
              <BookOpen className="h-5 w-5 text-[#7A9B76]" />
              <span>手札相簿</span>
            </button>
          </div>
        </nav>
      </main>

      {/* Desktop Companion Sidebar (>= lg) */}
      {sidebarOpen && (
        <aside className="hidden h-full w-[350px] shrink-0 flex-col border-l border-[#E6D5C1] bg-[#FDF9F2]/95 p-5 shadow-xl lg:flex">
          <div className="flex items-center justify-between border-b border-[#EFE3D3] pb-3.5">
            <div>
              <h1 className="text-lg font-black tracking-wide text-[#4A3728]">
                貓咪日和 Neko Biyori
              </h1>
              <p className="text-xs text-[#8A705C]">{tInfo.greeting}</p>
            </div>
          </div>

          <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
            {store.activeCat && store.displayState && intimacy ? (
              <>
                {/* Cat Summary Card */}
                <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold">{store.activeCat.name}</h2>
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-bold text-[#5C4433]"
                          style={{
                            backgroundColor: BREEDS[store.activeCat.breed].badgeColor,
                          }}
                        >
                          {BREEDS[store.activeCat.breed].name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-[#8A705C]">
                        {store.displayState.statusLabel}
                      </p>
                    </div>
                  </div>

                  {/* Intimacy bar */}
                  <div className="mt-3 rounded-xl bg-[#FAF2E7] p-2.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[#A85D1F]">
                        Lv.{intimacy.level} · {intimacy.title}
                      </span>
                      <span className="text-[#8A705C]">
                        {store.activeCat.intimacyXp}
                        {intimacy.nextXp ? ` / ${intimacy.nextXp}` : ' MAX'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EADBC8]">
                      <div
                        className="h-full rounded-full bg-[#D97B34] transition-all"
                        style={{ width: `${Math.round(intimacy.progress * 100)}%` }}
                      />
                    </div>
                  </div>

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
              +4 🐟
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
              +4 🐟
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
              +4 🐟
            </span>
          </button>
        </div>
      </ModalDialog>

      {/* Secret Calico Gift Celebration Modal */}
      <ModalDialog
        open={store.unlockedGiftPopup !== null}
        onClose={store.clearGiftPopup}
        title="收到三花貓的秘密小禮物！"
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

      <AdoptionModal
        open={modal === 'adopt'}
        onClose={() => setModal(null)}
        cats={store.save.cats}
        activeCatId={store.save.activeCatId}
        onAdopt={(breed, name) => {
          store.handleAdopt(breed, name);
          sound.playMeow();
        }}
        onSwitchCat={(id) => {
          store.handleSwitchCat(id);
          sound.playPop();
        }}
      />

      <ShopModal
        open={modal === 'shop'}
        onClose={() => setModal(null)}
        save={store.save}
        activeCat={store.activeCat}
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
      />

      <ToyMinigame
        open={modal === 'minigame'}
        cat={store.activeCat}
        onClose={() => setModal(null)}
        onComplete={(hits, maxCombo, toyMode) => {
          sound.playCoin();
          return store.handleCompleteMinigame(hits, maxCombo, toyMode);
        }}
        onPlayHitSound={() => sound.playMeow(1.2)}
      />

      <DiaryModal
        open={modal === 'diary' || modal === 'album'}
        initialTab={modal === 'album' ? 'album' : 'diary'}
        onClose={() => setModal(null)}
        activeCat={store.activeCat}
        diary={store.save.diary}
        photoRefreshKey={photoRefreshKey}
      />

      <SyncModal
        open={modal === 'sync'}
        onClose={() => setModal(null)}
        save={store.save}
        user={store.user}
        syncStatus={store.syncStatus}
        syncError={store.syncError}
        isFirebaseConfigured={store.isFirebaseConfigured}
        onGoogleLogin={store.handleGoogleLogin}
        onGoogleLogout={store.handleGoogleLogout}
        onForceSync={store.handleForceSync}
        onImportSave={store.handleImportSave}
      />
    </div>
  );
}

export default App;
