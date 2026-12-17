import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  DoorOpen,
  Gift,
  HeartHandshake,
  MessageSquareHeart,
  QrCode,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import QRCode from 'qrcode';
import { BREEDS } from '../data/breeds';
import { getCatGrowthInfo, getCatSpritePath } from '../data/growth';
import { getRoomImagePath, getRoomTheme } from '../data/rooms';
import type { PublicHouseSnapshot, SaveData, TimeOfDay } from '../data/types';
import {
  buildPublicHouseSnapshot,
  buildVisitQrUrl,
  ensureVisitProgress,
  extractHouseCodeSuffix,
  getReturnVisitSetupStatus,
  MAX_DAILY_VISIT_REWARDS,
  normalizeCustomHouseCode,
  NPC_NEIGHBOR_HOUSES,
  VISIT_GIFT_FISH,
} from '../engine/social';
import { ModalDialog } from './ModalDialog';
import { getShareableAppUrl } from './QrShareModal';
import type {
  RefreshGuestbookResult,
  UpdateHouseProfileResult,
} from '../hooks/usePetStore';

interface FriendsModalProps {
  open: boolean;
  initialTab?: FriendsTab;
  onClose: () => void;
  save: SaveData;
  timeOfDay: TimeOfDay;
  isFirebaseConfigured: boolean;
  isSignedIn: boolean;
  ownerUid?: string;
  publicPlaza: PublicHouseSnapshot[];
  plazaLoading: boolean;
  cloudSocialError: string | null;
  onEnterVisit: (house: PublicHouseSnapshot) => void;
  onVisitByInput: (rawInput: string) => Promise<{ ok: boolean; error?: string }>;
  onRefreshPlaza: () => Promise<void>;
  onRefreshGuestbook: () => Promise<RefreshGuestbookResult>;
  onDeleteGuestbookEntry?: (entryId: string) => Promise<{ ok: boolean; error?: string }>;
  myVisitCounts?: { todayCount: number; totalCount: number };
  onOpenAdopt?: () => void;
  onOpenSync?: () => void;
  onUpdateHouseProfile: (patch: {
    ownerNickname?: string;
    houseGreeting?: string;
    housePublic?: boolean;
    houseCode?: string;
  }) => Promise<UpdateHouseProfileResult>;
}

type FriendsTab = 'visit' | 'invite' | 'guestbook';

export const FriendsModal: React.FC<FriendsModalProps> = ({
  open,
  initialTab = 'visit',
  onClose,
  save,
  timeOfDay,
  isFirebaseConfigured,
  isSignedIn,
  ownerUid,
  publicPlaza,
  plazaLoading,
  cloudSocialError,
  onEnterVisit,
  onVisitByInput,
  onRefreshPlaza,
  onRefreshGuestbook,
  onDeleteGuestbookEntry,
  myVisitCounts,
  onOpenAdopt,
  onOpenSync,
  onUpdateHouseProfile,
}) => {
  const [tab, setTab] = useState<FriendsTab>(initialTab);
  const [visitInput, setVisitInput] = useState('');
  const [visitError, setVisitError] = useState<string | null>(null);
  const [visitingBusy, setVisitingBusy] = useState(false);

  const [nicknameDraft, setNicknameDraft] = useState(save.ownerNickname || '愛貓主人');
  const [greetingDraft, setGreetingDraft] = useState(
    save.houseGreeting || '歡迎來窗邊小屋坐坐，一起摸摸貓咪放鬆吧！',
  );
  const [houseCodeSuffixDraft, setHouseCodeSuffixDraft] = useState(
    extractHouseCodeSuffix(save.houseCode),
  );
  const [publicDraft, setPublicDraft] = useState(save.housePublic ?? true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [inviteQrUrl, setInviteQrUrl] = useState('');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savedJustNow, setSavedJustNow] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{
    tone: 'ok' | 'warn';
    text: string;
  } | null>(null);
  const [checkingGuestbook, setCheckingGuestbook] = useState(false);
  const [visitingGuestCode, setVisitingGuestCode] = useState<string | null>(null);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null);
  const [guestbookStatus, setGuestbookStatus] = useState<{
    tone: 'ok' | 'info' | 'warn';
    text: string;
  } | null>(null);

  const wasOpenRef = useRef(false);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      setVisitingGuestCode(null);
      return;
    }
    setTab(initialTab);
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setNicknameDraft(save.ownerNickname || '愛貓主人');
      setGreetingDraft(
        save.houseGreeting || '歡迎來窗邊小屋坐坐，一起摸摸貓咪放鬆吧！',
      );
      setHouseCodeSuffixDraft(extractHouseCodeSuffix(save.houseCode));
      setPublicDraft(save.housePublic ?? true);
      setVisitError(null);
      setProfileStatus(null);
      setSavedJustNow(false);
      setGuestbookStatus(null);
      setVisitingGuestCode(null);
      setConfirmDeleteEntryId(null);
    }
  }, [open, initialTab, save.ownerNickname, save.houseGreeting, save.housePublic, save.houseCode]);

  useEffect(() => {
    if (!open || !isFirebaseConfigured) return;
    if (tab === 'visit') {
      void onRefreshPlaza();
    } else if (tab === 'guestbook' && save.houseCode) {
      void onRefreshGuestbook();
    }
  }, [open, isFirebaseConfigured, tab, save.houseCode, onRefreshPlaza, onRefreshGuestbook]);

  const effectiveDraftHouseCode = useMemo(() => {
    const check = normalizeCustomHouseCode(houseCodeSuffixDraft);
    return check.ok && check.houseCode ? check.houseCode : save.houseCode;
  }, [houseCodeSuffixDraft, save.houseCode]);

  const mySnapshot = useMemo(
    () =>
      buildPublicHouseSnapshot(
        {
          ...save,
          houseCode: effectiveDraftHouseCode,
          ownerNickname: nicknameDraft,
          houseGreeting: greetingDraft,
          housePublic: publicDraft,
        },
        nicknameDraft,
        ownerUid,
      ),
    [save, effectiveDraftHouseCode, nicknameDraft, greetingDraft, publicDraft, ownerUid],
  );

  const useCloudShortLink = isFirebaseConfigured && isSignedIn && publicDraft;

  const inviteUrl = useMemo(() => {
    if (!mySnapshot) return '';
    return buildVisitQrUrl(getShareableAppUrl(), mySnapshot, useCloudShortLink);
  }, [mySnapshot, useCloudShortLink]);

  useEffect(() => {
    if (!open || tab !== 'invite' || !inviteUrl) return;
    let active = true;
    void QRCode.toDataURL(inviteUrl, {
      width: 512,
      margin: 3,
      errorCorrectionLevel: inviteUrl.length > 140 ? 'L' : 'M',
      color: { dark: '#1F1A17', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setInviteQrUrl(url);
      })
      .catch(() => {
        if (active) setInviteQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [open, tab, inviteUrl]);

  const visitProgress = useMemo(() => ensureVisitProgress(save), [save]);
  const rewardedCountToday = visitProgress.visitedKeys.length;
  const guestbookList = save.guestbook ?? [];
  const returnVisitSetup = useMemo(
    () =>
      getReturnVisitSetupStatus(save, {
        isFirebaseConfigured,
        isSignedIn,
      }),
    [save, isFirebaseConfigured, isSignedIn],
  );

  const copyText = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
      return;
    } catch {
      // fallback
    }
    try {
      const input = document.createElement('input');
      input.value = text;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
      onSuccess();
    } catch {
      // ignore
    }
  };

  const handleSubmitVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVisitError(null);
    setVisitingBusy(true);
    const res = await onVisitByInput(visitInput);
    setVisitingBusy(false);
    if (res.ok) {
      setVisitInput('');
      onClose();
    } else {
      setVisitError(res.error || '無法拜訪此小屋');
    }
  };

  const handleSaveProfile = async () => {
    if (savingProfile) return;
    setSavingProfile(true);
    setProfileStatus(null);

    const normalizedNickname = nicknameDraft.trim().slice(0, 18) || '愛貓主人';
    const normalizedGreeting = greetingDraft.trim().slice(0, 60) || '歡迎來窗邊小屋坐坐！';
    setNicknameDraft(normalizedNickname);
    setGreetingDraft(normalizedGreeting);

    try {
      const prevCode = save.houseCode?.trim().toUpperCase();
      const res = await onUpdateHouseProfile({
        houseCode: houseCodeSuffixDraft,
        ownerNickname: normalizedNickname,
        houseGreeting: normalizedGreeting,
        housePublic: publicDraft,
      });

      if (!res.saved) {
        setSavedJustNow(false);
        setProfileStatus({
          tone: 'warn',
          text: res.error || '門牌格式不正確或已被使用，請換一個代號再試一次。',
        });
        return;
      }

      if (res.houseCode) {
        setHouseCodeSuffixDraft(extractHouseCodeSuffix(res.houseCode));
      }

      setSavedJustNow(true);
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      savedTimerRef.current = window.setTimeout(() => {
        setSavedJustNow(false);
      }, 2800);

      const codeChangedNote =
        res.houseCode && prevCode && res.houseCode !== prevCode
          ? `門牌已更新為 ${res.houseCode}！`
          : '';

      if (res.cloudStatus === 'published') {
        setProfileStatus({
          tone: 'ok',
          text: `✓ ${codeChangedNote}已儲存並同步至雲端名片！下方的邀請連結與 QR Code 也已即時更新。`,
        });
      } else if (res.cloudStatus === 'private') {
        setProfileStatus({
          tone: 'ok',
          text: `✓ ${codeChangedNote}已儲存名片（設為僅限門牌／連結拜訪），下方邀請連結與 QR Code 已更新。`,
        });
      } else if (res.cloudStatus === 'error') {
        setProfileStatus({
          tone: 'warn',
          text: `✓ ${codeChangedNote}已儲存至本機與邀請連結，但雲端廣場寫入受限（請確認登入或 Firestore 規則）。`,
        });
      } else {
        setProfileStatus({
          tone: 'ok',
          text: `✓ ${codeChangedNote}已儲存名片並更新下方邀請連結與 QR Code！（登入 Google 同步後即可公開到鄰居廣場）`,
        });
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCheckGuestbook = async () => {
    if (checkingGuestbook) return;
    setCheckingGuestbook(true);
    setGuestbookStatus(null);
    try {
      const res = await onRefreshGuestbook();
      if (!res.ok) {
        setGuestbookStatus({
          tone: 'warn',
          text: res.error
            ? `讀取雲端留言時遇到問題：${res.error}`
            : '讀取雲端留言時遇到權限或連線問題。',
        });
      } else if (res.newCount > 0) {
        setGuestbookStatus({
          tone: 'ok',
          text: `🎉 收到 ${res.newCount} 則新貓友留言，已自動領取 +${res.totalGiftFish} 🐟！`,
        });
      } else {
        setGuestbookStatus({
          tone: 'info',
          text: '目前沒有新的訪客留言喔～快把門牌分享給朋友來踩踩吧！',
        });
      }
    } finally {
      setCheckingGuestbook(false);
    }
  };

  const handleConfirmDeleteEntry = async (entryId: string) => {
    if (!onDeleteGuestbookEntry || deletingEntryId) return;
    setDeletingEntryId(entryId);
    try {
      const res = await onDeleteGuestbookEntry(entryId);
      setConfirmDeleteEntryId(null);
      if (!res.ok) {
        setGuestbookStatus({
          tone: 'warn',
          text: res.error || '刪除雲端留言失敗，已先從這台裝置隱藏。',
        });
      }
    } finally {
      setDeletingEntryId(null);
    }
  };

  const handleReturnVisit = async (rawCode: string) => {
    if (visitingBusy || visitingGuestCode !== null) return;
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    if (save.houseCode && code === save.houseCode.trim().toUpperCase()) {
      setGuestbookStatus({
        tone: 'info',
        text: '這是你自己的小屋門牌喔！',
      });
      return;
    }
    setVisitingGuestCode(code);
    setGuestbookStatus(null);
    try {
      const res = await onVisitByInput(code);
      if (res.ok) {
        onClose();
      } else {
        setGuestbookStatus({
          tone: 'warn',
          text:
            res.error ||
            `無法回訪 ${code}，對方可能尚未公開雲端名片或已更換門牌。`,
        });
      }
    } finally {
      setVisitingGuestCode(null);
    }
  };

  const renderHouseCard = (house: PublicHouseSnapshot) => {
    const room = getRoomTheme(house.roomTheme);
    const catGrowth = getCatGrowthInfo({
      intimacyXp: house.activeCat.intimacyXp,
      appearanceOverride: house.activeCat.appearanceOverride,
    });
    const visitedToday = visitProgress.visitedKeys.includes(house.houseCode.toUpperCase());

    return (
      <div
        key={house.houseCode}
        className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#EADBC8] bg-white/90 shadow-xs"
      >
        <div>
          <div className="relative aspect-video w-full overflow-hidden bg-[#EFE3D3]">
            <img
              src={getRoomImagePath(house.roomTheme, timeOfDay)}
              alt={room.name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <img
              src={getCatSpritePath(
                house.activeCat.breed,
                'idle',
                catGrowth.isKittenAppearance,
              )}
              alt={house.activeCat.name}
              loading="lazy"
              className="absolute bottom-1 left-1/2 h-20 w-20 -translate-x-1/2 object-contain drop-shadow-md"
            />
            <span className="absolute top-2 left-2 rounded-full bg-[#FDF9F2]/92 px-2 py-0.5 text-[10px] font-bold text-[#5C4433] shadow-xs">
              {room.emoji} {room.name}
            </span>
            <span className="absolute top-2 right-2 rounded-full bg-[#4A3728]/80 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FFFDF9]">
              {house.houseCode}
            </span>
          </div>

          <div className="p-3 pb-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="truncate font-bold text-[#4A3728]">{house.ownerName}</h4>
              <span className="shrink-0 rounded-full bg-[#FFF3DC] px-2 py-0.5 text-[10px] font-bold text-[#9C5722]">
                {catGrowth.emoji} {house.activeCat.name}（{BREEDS[house.activeCat.breed].name}）
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-[#7B624F]">{house.greeting}</p>
          </div>
        </div>

        <div className="p-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onEnterVisit(house);
              onClose();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D97B34] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#C36823]"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            <span>
              {visitedToday
                ? '再去摸摸看（今日已領伴手禮）'
                : `進去串門子（贈 +${VISIT_GIFT_FISH} 🐟）`}
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="貓友串門子與小屋名片"
      subtitle="零壓力拜訪朋友的小屋摸摸貓咪、留貓掌印祝福，互相帶回小魚乾伴手禮！"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[#F5E9DA] p-1.5">
          {(
            [
              ['visit', '🚪 拜訪鄰居'],
              ['invite', '💌 我的門牌與邀請'],
              ['guestbook', `🐾 訪客留言簿 (${guestbookList.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition sm:text-sm ${
                tab === key
                  ? 'bg-[#D97B34] text-white shadow-xs'
                  : 'text-[#6B5340] hover:bg-white/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'visit' && (
          <div className="space-y-4">
            {/* Search by code or invite link */}
            <form
              onSubmit={(e) => void handleSubmitVisit(e)}
              className="rounded-2xl border border-[#EADBC8] bg-white/85 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="visit-code-input"
                  className="text-xs font-bold text-[#5C4433]"
                >
                  輸入朋友的小屋門牌碼或貼上邀請連結
                </label>
                <span className="rounded-full bg-[#FFF3DC] px-2.5 py-0.5 text-[11px] font-bold text-[#9C5722]">
                  今日伴手禮：{rewardedCountToday} / {MAX_DAILY_VISIT_REWARDS} 次（每次 +
                  {VISIT_GIFT_FISH} 🐟）
                </span>
              </div>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="visit-code-input"
                  type="text"
                  value={visitInput}
                  onChange={(e) => setVisitInput(e.target.value)}
                  placeholder="輸入門牌碼（如 NEKO-7K3A）或貼上完整邀請連結"
                  className="flex-1 rounded-xl border border-[#DFCBB3] bg-white px-3.5 py-2 text-sm text-[#4A3728] placeholder:text-[#B39B84] focus:border-[#D97B34] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={visitingBusy || !visitInput.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#D97B34] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#C36823] disabled:opacity-45"
                >
                  <DoorOpen className="h-4 w-4" />
                  <span>{visitingBusy ? '敲門中...' : '前往拜訪'}</span>
                </button>
              </div>
              {visitError && (
                <p className="mt-2 text-xs font-bold text-[#B84A4A]">{visitError}</p>
              )}
            </form>

            {/* Cloud Plaza (when Firebase configured) */}
            {isFirebaseConfigured && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#5C4433]">
                    <Users className="h-4 w-4 text-[#D97B34]" />
                    <span>雲端貓友廣場</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => void onRefreshPlaza()}
                    disabled={plazaLoading}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#F3E7D8] px-3 py-1 text-xs font-bold text-[#5C4433] hover:bg-[#E7D4BE]"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${plazaLoading ? 'animate-spin' : ''}`}
                    />
                    <span>重新整理</span>
                  </button>
                </div>

                {cloudSocialError ? (
                  <p className="rounded-2xl border border-[#F0D5C8] bg-[#FFF8F4] p-3 text-xs text-[#9C5722]">
                    雲端廣場尚未啟用權限（請依專案內 <code>FIREBASE_SETUP.md</code> 更新
                    Firestore 公開小屋規則），但你仍可使用「邀請連結」與下方示範鄰居串門子！
                  </p>
                ) : publicPlaza.length === 0 ? (
                  <p className="rounded-2xl bg-[#FAF2E7] p-4 text-center text-xs text-[#8A705C]">
                    目前廣場還沒有其他公開小屋，快把自己的門牌分享給親友，或先拜訪下方精選鄰居小屋吧！
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {publicPlaza.map((h) => renderHouseCard(h))}
                  </div>
                )}
              </div>
            )}

            {/* Built-in Cozy Neighbor Houses */}
            <div className="space-y-2.5">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-[#5C4433]">
                <Sparkles className="h-4 w-4 text-[#D97B34]" />
                <span>暖心示範鄰居小屋（隨時可串門子）</span>
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {NPC_NEIGHBOR_HOUSES.map((h) => renderHouseCard(h))}
              </div>
            </div>
          </div>
        )}

        {tab === 'invite' && (
          <div className="space-y-4">
            {!returnVisitSetup.ready && (
              <div className="rounded-2xl border border-[#E6C399] bg-[#FFF8EB] p-3.5 space-y-2">
                <div className="text-xs font-bold text-[#9C5722]">
                  💌 讓貓友能一鍵回訪你的快速設定
                </div>
                <div className="space-y-1.5 text-xs text-[#5C4433]">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-1.5">
                    <span>
                      {returnVisitSetup.hasCat ? (
                        <span className="font-bold text-[#4D7748]">✓ 已領養貓咪</span>
                      ) : (
                        <span>步驟 1｜領養第一隻貓咪（建立你的小屋）</span>
                      )}
                    </span>
                    {!returnVisitSetup.hasCat && onOpenAdopt && (
                      <button
                        type="button"
                        onClick={onOpenAdopt}
                        className="rounded-lg bg-[#D97B34] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#C36823]"
                      >
                        🐱 立即領養
                      </button>
                    )}
                  </div>

                  {isFirebaseConfigured && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-1.5">
                      <span>
                        {!returnVisitSetup.needsCloudSignIn ? (
                          <span className="font-bold text-[#4D7748]">✓ 已登入 Google 同步</span>
                        ) : (
                          <span>步驟 2｜Google 登入同步雲端名片</span>
                        )}
                      </span>
                      {returnVisitSetup.needsCloudSignIn && onOpenSync && (
                        <button
                          type="button"
                          onClick={onOpenSync}
                          className="rounded-lg bg-[#D97B34] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#C36823]"
                        >
                          ☁️ 前往登入
                        </button>
                      )}
                    </div>
                  )}

                  <div className="rounded-xl bg-white/80 px-3 py-1.5">
                    {returnVisitSetup.hasCustomCode && returnVisitSetup.isPublic ? (
                      <span className="font-bold text-[#4D7748]">
                        ✓ 已建立專屬門牌 {save.houseCode}
                      </span>
                    ) : returnVisitSetup.hasCustomCode && !returnVisitSetup.isPublic ? (
                      <span className="text-[#9C5722]">
                        步驟 {isFirebaseConfigured ? '3' : '2'}｜請在下方開啟「已公開至鄰居廣場」並按「儲存並更新名片」
                      </span>
                    ) : (
                      <span>
                        步驟 {isFirebaseConfigured ? '3' : '2'}｜在下方輸入 4～8 碼英數自訂門牌碼並按「儲存並更新名片」
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#9C5722]">我的小屋門牌碼</span>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="font-mono text-xl font-black tracking-wider text-[#4A3728]">
                      {save.houseCode || 'NEKO-HOME'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(save.houseCode || '', () => {
                          setCopiedCode(true);
                          window.setTimeout(() => setCopiedCode(false), 2000);
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#F3E7D8] px-2.5 py-1 text-xs font-bold text-[#5C4433] hover:bg-[#E7D4BE]"
                    >
                      {copiedCode ? (
                        <Check className="h-3.5 w-3.5 text-[#5A8F5E]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedCode ? '已複製' : '複製門牌'}</span>
                    </button>
                  </div>
                </div>

                {isFirebaseConfigured && isSignedIn && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={publicDraft}
                    onClick={() => {
                      setPublicDraft((v) => !v);
                      setSavedJustNow(false);
                    }}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      publicDraft
                        ? 'bg-[#6F8F6B] text-white'
                        : 'bg-[#E5D3BD] text-[#5C4433]'
                    }`}
                  >
                    {publicDraft ? '已公開至鄰居廣場 ✓' : '僅限門牌／連結拜訪'}
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="custom-house-code-input"
                  className="block text-xs font-bold text-[#5C4433]"
                >
                  自訂小屋門牌碼（4～8 碼英數字）
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <div className="flex flex-1 items-center overflow-hidden rounded-xl border border-[#DFCBB3] bg-white focus-within:border-[#D97B34]">
                    <span className="select-none bg-[#FAF2E7] px-3 py-2 font-mono text-sm font-black tracking-wider text-[#9C5722] border-r border-[#EFE3D3]">
                      NEKO-
                    </span>
                    <input
                      id="custom-house-code-input"
                      type="text"
                      maxLength={8}
                      value={houseCodeSuffixDraft}
                      onChange={(e) => {
                        const sanitized = e.target.value
                          .toUpperCase()
                          .replace(/^NEKO-/, '')
                          .replace(/[^A-Z0-9]/g, '')
                          .slice(0, 8);
                        setHouseCodeSuffixDraft(sanitized);
                        setSavedJustNow(false);
                      }}
                      placeholder="例如 FAMIDOC"
                      className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-sm font-bold tracking-wider text-[#4A3728] focus:outline-none"
                    />
                  </div>
                </div>
                <p className="mt-1 text-[11px] text-[#8A705C]">
                  可改成好記的英數代號（如 FAMIDOC、NANA88），按下方儲存會自動檢查雲端是否撞名。
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="owner-nickname-input"
                    className="block text-xs font-bold text-[#5C4433]"
                  >
                    主人暱稱
                  </label>
                  <input
                    id="owner-nickname-input"
                    type="text"
                    maxLength={18}
                    value={nicknameDraft}
                    onChange={(e) => {
                      setNicknameDraft(e.target.value);
                      setSavedJustNow(false);
                    }}
                    className="mt-1 w-full rounded-xl border border-[#DFCBB3] bg-white px-3 py-2 text-sm text-[#4A3728] focus:border-[#D97B34] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="house-greeting-input"
                    className="block text-xs font-bold text-[#5C4433]"
                  >
                    門口歡迎語
                  </label>
                  <input
                    id="house-greeting-input"
                    type="text"
                    maxLength={60}
                    value={greetingDraft}
                    onChange={(e) => {
                      setGreetingDraft(e.target.value);
                      setSavedJustNow(false);
                    }}
                    className="mt-1 w-full rounded-xl border border-[#DFCBB3] bg-white px-3 py-2 text-sm text-[#4A3728] focus:border-[#D97B34] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <div className="min-w-0 flex-1">
                  {profileStatus && (
                    <p
                      role="status"
                      className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                        profileStatus.tone === 'ok'
                          ? 'border border-[#CFE3CC] bg-[#EEF5ED] text-[#3F6B3B]'
                          : 'border border-[#F0D5C8] bg-[#FFF8F4] text-[#9C5722]'
                      }`}
                    >
                      {profileStatus.text}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={savingProfile}
                  onClick={() => void handleSaveProfile()}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition active:scale-95 disabled:opacity-60 ${
                    savedJustNow
                      ? 'bg-[#5A8F5E] hover:bg-[#4D7D51]'
                      : 'bg-[#D97B34] hover:bg-[#C36823]'
                  }`}
                >
                  {savingProfile ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>儲存中...</span>
                    </>
                  ) : savedJustNow ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>已儲存名片 ✓</span>
                    </>
                  ) : (
                    <>
                      <HeartHandshake className="h-3.5 w-3.5" />
                      <span>儲存並更新名片</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {mySnapshot ? (
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#EADBC8] bg-white/85 p-4 sm:flex-row">
                <div className="flex h-48 w-48 shrink-0 items-center justify-center rounded-2xl border border-[#EADBC8] bg-white p-2.5 shadow-xs sm:h-52 sm:w-52">
                  {inviteQrUrl ? (
                    <img
                      src={inviteQrUrl}
                      alt="串門子邀請 QR Code"
                      className="h-full w-full object-contain [image-rendering:pixelated]"
                    />
                  ) : (
                    <QrCode className="h-10 w-10 text-[#B59B84]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
                  <h4 className="font-bold text-[#4A3728]">專屬串門子邀請連結</h4>
                  <p className="text-xs leading-relaxed text-[#7B624F]">
                    親友掃描 QR Code 或點開連結，就能立刻參觀你的房間場景、傢俱擺設與愛貓穿搭
                    {isSignedIn
                      ? '，還能直接留下祝福寫進你的訪客簿！'
                      : '（單機免登入也能透過連結參觀喔）！'}
                  </p>
                  {useCloudShortLink ? (
                    <p className="truncate rounded-xl bg-[#FAF2E7] px-2.5 py-1 font-mono text-[11px] font-bold text-[#9C5722]">
                      {inviteUrl}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#9A816C]">
                      提示：此為離線快照連結，若已登入並開啟「公開至鄰居廣場」，QR Code 會自動切換成超好掃的雲端短網址！
                    </p>
                  )}
                  <div className="flex flex-wrap justify-center gap-2 pt-1 sm:justify-start">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(inviteUrl, () => {
                          setCopiedLink(true);
                          window.setTimeout(() => setCopiedLink(false), 2000);
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97B34] px-4 py-2 text-xs font-bold text-white hover:bg-[#C36823]"
                    >
                      {copiedLink ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedLink ? '已複製邀請連結 ✓' : '複製串門子連結'}</span>
                    </button>

                    {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                      <button
                        type="button"
                        onClick={() =>
                          void navigator
                            .share({
                              title: `${nicknameDraft} 的《寵貓的日子》小屋`,
                              text: `來我的小屋跟 ${mySnapshot.activeCat.name} 玩吧！`,
                              url: inviteUrl,
                            })
                            .catch(() => undefined)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3E7D8] px-4 py-2 text-xs font-bold text-[#5C4433] hover:bg-[#E7D4BE]"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>分享給朋友</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl bg-[#FAF2E7] p-4 text-center text-xs text-[#8A705C]">
                請先領養一隻貓咪，就能製作專屬串門子邀請卡喔！
              </p>
            )}
          </div>
        )}

        {tab === 'guestbook' && (
          <div className="space-y-3">
            {isFirebaseConfigured && save.houseCode && myVisitCounts && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#EADBC8] bg-[#FAF2E7] px-3 py-1 text-xs font-bold text-[#6B5340]">
                <span>🐾 本小屋光臨人次：</span>
                <span>
                  今日 <strong className="text-[#B85E18]">{myVisitCounts.todayCount}</strong> / 累計{' '}
                  <strong className="text-[#4A3728]">{myVisitCounts.totalCount}</strong>
                </span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#7B624F]">
                朋友透過雲端門牌拜訪並留下貓掌印時，會自動收錄在這裡並領取伴手禮小魚乾，點擊門牌碼即可直接回訪喔！
              </p>
              {isFirebaseConfigured && save.houseCode && (
                <button
                  type="button"
                  disabled={checkingGuestbook}
                  onClick={() => void handleCheckGuestbook()}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F3E7D8] px-3 py-1.5 text-xs font-bold text-[#5C4433] transition hover:bg-[#E7D4BE] active:scale-95 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${checkingGuestbook ? 'animate-spin' : ''}`}
                  />
                  <span>{checkingGuestbook ? '檢查中...' : '檢查新訪客'}</span>
                </button>
              )}
            </div>

            {guestbookStatus && (
              <p
                role="status"
                className={`rounded-xl px-3 py-2 text-xs font-medium ${
                  guestbookStatus.tone === 'ok'
                    ? 'border border-[#CFE3CC] bg-[#EEF5ED] text-[#3F6B3B]'
                    : guestbookStatus.tone === 'warn'
                      ? 'border border-[#F0D5C8] bg-[#FFF8F4] text-[#9C5722]'
                      : 'border border-[#EADBC8] bg-[#FAF2E7] text-[#6B5340]'
                }`}
              >
                {guestbookStatus.text}
              </p>
            )}

            {guestbookList.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF2E7] p-6 text-center">
                <MessageSquareHeart className="mx-auto mb-2 h-8 w-8 text-[#C59B76]" />
                <p className="text-xs text-[#8A705C] sm:text-sm">
                  目前還沒有訪客貓掌印。快到「我的門牌與邀請」把小屋分享給親友吧！
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {guestbookList.map((entry) => {
                  const d = new Date(entry.createdAt);
                  const timeStr = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                  const normalizedVisitorCode = entry.visitorHouseCode?.trim().toUpperCase();
                  const isSelfCode = Boolean(
                    normalizedVisitorCode &&
                      save.houseCode &&
                      normalizedVisitorCode === save.houseCode.trim().toUpperCase(),
                  );
                  const canReturnVisit = Boolean(
                    normalizedVisitorCode && normalizedVisitorCode !== 'NEKO-CARD' && !isSelfCode,
                  );
                  const isKnockingThis = visitingGuestCode === normalizedVisitorCode;
                  const isConfirmingDelete = confirmDeleteEntryId === entry.id;
                  const isDeletingThis = deletingEntryId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-[#EADBC8] bg-white/85 p-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3DC] text-xl">
                          {entry.sticker}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#4A3728]">
                              {entry.visitorName}
                            </span>
                            {entry.visitorCat && (
                              <span className="rounded-full bg-[#FFF2F4] px-2 py-0.5 text-[10px] font-bold text-[#9B3D52]">
                                🐾 帶 {entry.visitorCat.name}（{BREEDS[entry.visitorCat.breed].name}）來訪
                              </span>
                            )}
                            {canReturnVisit && normalizedVisitorCode ? (
                              <button
                                type="button"
                                disabled={visitingBusy || visitingGuestCode !== null}
                                onClick={() => void handleReturnVisit(normalizedVisitorCode)}
                                title={`點擊門牌回訪 ${entry.visitorName} 的小屋`}
                                aria-label={`點擊門牌 ${normalizedVisitorCode} 回訪 ${entry.visitorName} 的小屋`}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E6C399] bg-[#FFF3DC] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#9C5722] transition hover:border-[#D97B34] hover:bg-[#D97B34] hover:text-white active:scale-95 disabled:opacity-60"
                              >
                                {isKnockingThis ? (
                                  <RefreshCw className="h-3 w-3 animate-spin" />
                                ) : (
                                  <DoorOpen className="h-3 w-3" />
                                )}
                                <span>{normalizedVisitorCode}</span>
                                <span>{isKnockingThis ? '敲門中...' : '回訪'}</span>
                              </button>
                            ) : (
                              normalizedVisitorCode && (
                                <span className="rounded-full bg-[#F3E7D8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#7B624F]">
                                  {normalizedVisitorCode}
                                  {isSelfCode ? '（我的小屋）' : ''}
                                </span>
                              )
                            )}
                            <span className="text-[11px] text-[#9A816C]">{timeStr}</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed break-words text-[#5C4433]">
                            {entry.message}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        {entry.giftFish > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF5ED] px-2.5 py-1 text-xs font-bold text-[#4D7748]">
                            <Gift className="h-3 w-3" />+{entry.giftFish} 🐟
                          </span>
                        )}
                        {onDeleteGuestbookEntry && (
                          isConfirmingDelete ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isDeletingThis}
                                onClick={() => void handleConfirmDeleteEntry(entry.id)}
                                className="rounded-lg bg-[#C25343] px-2 py-1 text-[10px] font-bold text-white transition hover:bg-[#A94233] disabled:opacity-60"
                              >
                                {isDeletingThis ? '刪除中...' : '確定刪除'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeletingThis}
                                onClick={() => setConfirmDeleteEntryId(null)}
                                className="rounded-lg bg-[#F3E7D8] px-2 py-1 text-[10px] font-bold text-[#5C4433] hover:bg-[#E7D4BE]"
                              >
                                取消
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEntryId(entry.id)}
                              title="移除這則訪客留言"
                              aria-label={`移除 ${entry.visitorName} 的訪客留言`}
                              className="rounded-lg p-1.5 text-[#B59B84] transition hover:bg-[#FCEEE7] hover:text-[#B85D43]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </ModalDialog>
  );
};
