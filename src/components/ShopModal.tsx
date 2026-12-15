import React, { useMemo, useState } from 'react';
import { Check, Eye, Fish, Lock, RotateCcw, ShoppingBag } from 'lucide-react';
import { getCatGrowthInfo, getCatSpritePath } from '../data/growth';
import { DEFAULT_ROOM_ID, getRoomImagePath, ROOM_THEMES } from '../data/rooms';
import { ACCESSORIES, FURNITURE, SNACKS, type AccessoryItem } from '../data/shop';
import type { CatRecord, RoomThemeId, SaveData, TimeOfDay } from '../data/types';
import { AccessoryOverlay, AccessoryPreview } from './AccessoryOverlay';
import { ModalDialog } from './ModalDialog';

interface ShopModalProps {
  open: boolean;
  onClose: () => void;
  save: SaveData;
  activeCat: CatRecord | null;
  timeOfDay: TimeOfDay;
  onFeedSnack: (snackId: string) => boolean;
  onBuyAccessory: (id: string) => boolean;
  onToggleAccessory: (id: string) => void;
  onBuyFurniture: (id: string) => boolean;
  onToggleFurniture: (id: string) => void;
  onBuyRoom: (id: RoomThemeId) => boolean;
  onSelectRoom: (id: RoomThemeId) => void;
}

type ShopTab = 'snacks' | 'accessories' | 'furniture' | 'rooms';
type SlotFilter = 'all' | 'head' | 'neck' | 'face';

const SLOT_LABELS: Record<AccessoryItem['slot'], string> = {
  head: '頭飾',
  neck: '頸飾',
  face: '臉飾',
};

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  onClose,
  save,
  activeCat,
  timeOfDay,
  onFeedSnack,
  onBuyAccessory,
  onToggleAccessory,
  onBuyFurniture,
  onToggleFurniture,
  onBuyRoom,
  onSelectRoom,
}) => {
  const [tab, setTab] = useState<ShopTab>('snacks');
  const [slotFilter, setSlotFilter] = useState<SlotFilter>('all');
  const [previewMap, setPreviewMap] = useState<Partial<Record<AccessoryItem['slot'], string>>>({});

  const filteredAccessories = useMemo(
    () =>
      slotFilter === 'all'
        ? ACCESSORIES
        : ACCESSORIES.filter((a) => a.slot === slotFilter),
    [slotFilter],
  );

  const slotCounts = useMemo(
    () => ({
      head: ACCESSORIES.filter((a) => a.slot === 'head').length,
      neck: ACCESSORIES.filter((a) => a.slot === 'neck').length,
      face: ACCESSORIES.filter((a) => a.slot === 'face').length,
    }),
    [],
  );

  // Merge active cat's equipped accessories with temporary fitting-room preview slots
  const previewEquipped = useMemo(() => {
    const base = activeCat?.equippedAccessories ?? [];
    const next = base.filter((id) => {
      const item = ACCESSORIES.find((a) => a.id === id);
      return item ? !previewMap[item.slot] : true;
    });
    for (const val of Object.values(previewMap)) {
      if (val) next.push(val);
    }
    return next;
  }, [activeCat, previewMap]);

  const hasPreview = Object.keys(previewMap).length > 0;

  const handleTogglePreview = (acc: AccessoryItem) => {
    setPreviewMap((prev) => {
      const next = { ...prev };
      if (next[acc.slot] === acc.id) {
        delete next[acc.slot];
      } else {
        next[acc.slot] = acc.id;
      }
      return next;
    });
  };

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        setPreviewMap({});
        onClose();
      }}
      title="小魚乾商店與精品衣櫥"
      subtitle="幫貓咪準備美味點心、混搭頭／頸／臉精品穿搭與溫馨傢俱"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5E9DA] px-4 py-2.5">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['snacks', '🥫 零食櫃'],
                ['accessories', '🎀 時尚穿搭'],
                ['furniture', '🌿 溫馨傢俱'],
                ['rooms', '🏡 房間場景'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition sm:text-sm ${
                  tab === key
                    ? 'bg-[#D97B34] text-white shadow-xs'
                    : 'bg-white/60 text-[#6B5340] hover:bg-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-[#B85E18] shadow-xs">
            <Fish className="h-4 w-4" />
            <span>{save.fishCoins}</span>
          </div>
        </div>

        {tab === 'snacks' && (
          <div className="grid gap-3">
            {SNACKS.map((snack) => {
              const canAfford = save.fishCoins >= snack.price;
              return (
                <div
                  key={snack.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EADBC8] bg-white/80 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FDF2E4] text-2xl">
                      {snack.emoji}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-[#4A3728]">{snack.name}</h3>
                        {snack.calmsSulking && (
                          <span className="rounded-full bg-[#FFE6E6] px-2 py-0.5 text-[11px] font-bold text-[#B84A4A]">
                            秒哄小脾氣
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#7B624F]">{snack.description}</p>
                      <p className="mt-1 text-[11px] font-medium text-[#9A7A61]">
                        飽足 +{snack.hungerGain} · 心情 +{snack.moodGain} · 親密度 +{snack.xpGain}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!activeCat || !canAfford}
                    onClick={() => {
                      if (onFeedSnack(snack.id)) {
                        onClose();
                      }
                    }}
                    className="shrink-0 rounded-xl bg-[#D97B34] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#C36823] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {snack.price === 0 ? '免費餵食' : `🐟 ${snack.price} 餵食`}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'accessories' && (
          <div className="space-y-4">
            {/* Live Fitting Room Preview */}
            {activeCat && (
              <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#EADBC8] bg-gradient-to-r from-[#FFF8EE] to-[#FDF2E2] p-3.5 sm:flex-row">
                <div className="flex items-center gap-3">
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[#E5D3BD] bg-[#F7EFE5]">
                    {(() => {
                      const isKitten = getCatGrowthInfo(activeCat).isKittenAppearance;
                      return (
                        <>
                          <img
                            src={getCatSpritePath(activeCat.breed, 'idle', isKitten)}
                            alt={activeCat.name}
                            className="h-full w-full object-contain"
                          />
                          <AccessoryOverlay
                            breed={activeCat.breed}
                            pose="idle"
                            equipped={previewEquipped}
                            hasNightEyes={false}
                            isKitten={isKitten}
                          />
                        </>
                      );
                    })()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#4A3728]">
                        {activeCat.name} 的即時試衣鏡
                      </span>
                      {hasPreview && (
                        <span className="rounded-full bg-[#FFE3C2] px-2 py-0.5 text-[10px] font-bold text-[#A85619]">
                          試戴預覽中
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#7B624F]">
                      可同時混搭 <strong>頭飾 ＋ 頸飾 ＋ 臉飾</strong> 三種部位！點「試戴」即可在左側即時看效果。
                    </p>
                  </div>
                </div>
                {hasPreview && (
                  <button
                    type="button"
                    onClick={() => setPreviewMap({})}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#5C4433] shadow-xs hover:bg-[#F3E7D8]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>清除試戴</span>
                  </button>
                )}
              </div>
            )}

            {/* Slot filter pills */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `全部 (${ACCESSORIES.length})`],
                  ['head', `👒 頭飾 (${slotCounts.head})`],
                  ['neck', `🧣 頸飾 (${slotCounts.neck})`],
                  ['face', `👓 臉飾 (${slotCounts.face})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSlotFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                    slotFilter === key
                      ? 'bg-[#5C4433] text-white'
                      : 'bg-[#F3E7D8] text-[#6B5340] hover:bg-[#E7D4BE]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {filteredAccessories.map((acc) => {
                const owned = save.unlockedAccessories.includes(acc.id);
                const equipped = activeCat?.equippedAccessories.includes(acc.id) ?? false;
                const isPreviewing = previewMap[acc.slot] === acc.id;
                const canAfford = save.fishCoins >= acc.price;

                return (
                  <div
                    key={acc.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                      isPreviewing
                        ? 'border-[#D97B34] bg-[#FFF8EE]'
                        : 'border-[#EADBC8] bg-white/85'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#EFE2D1] bg-[#FDF4E7] p-1">
                        <AccessoryPreview id={acc.id} className="h-14 w-14" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="truncate font-bold text-[#4A3728]">{acc.name}</h3>
                          <span className="shrink-0 rounded-full bg-[#F5E9DA] px-2 py-0.5 text-[11px] font-bold text-[#7B624F]">
                            {SLOT_LABELS[acc.slot]}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#7B624F]">
                          {acc.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 flex gap-2">
                      {owned ? (
                        <button
                          type="button"
                          disabled={!activeCat}
                          onClick={() => {
                            onToggleAccessory(acc.id);
                            setPreviewMap((prev) => {
                              const next = { ...prev };
                              delete next[acc.slot];
                              return next;
                            });
                          }}
                          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
                            equipped
                              ? 'bg-[#7A9B76] text-white'
                              : 'bg-[#F3E7D8] text-[#4A3728] hover:bg-[#E7D4BE]'
                          }`}
                        >
                          {equipped && <Check className="h-4 w-4" />}
                          <span>{equipped ? '已穿戴（點擊脫下）' : '立即穿戴'}</span>
                        </button>
                      ) : (
                        <>
                          {activeCat && (
                            <button
                              type="button"
                              onClick={() => handleTogglePreview(acc)}
                              className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition ${
                                isPreviewing
                                  ? 'bg-[#5C4433] text-white'
                                  : 'bg-[#F3E7D8] text-[#5C4433] hover:bg-[#E7D4BE]'
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>{isPreviewing ? '取消試戴' : '試戴'}</span>
                            </button>
                          )}
                          {acc.exclusiveNote ? (
                            <span className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#E7C68E] bg-[#FFF4DC] px-3 py-2 text-xs font-bold text-[#9C5722]">
                              <Lock className="h-3.5 w-3.5 shrink-0" />
                              <span>{acc.exclusiveNote}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => {
                                if (onBuyAccessory(acc.id)) {
                                  setPreviewMap((prev) => {
                                    const next = { ...prev };
                                    delete next[acc.slot];
                                    return next;
                                  });
                                }
                              }}
                              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#D97B34] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#C36823] disabled:opacity-45"
                            >
                              <ShoppingBag className="h-4 w-4" />
                              <span>🐟 {acc.price} 購買</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'furniture' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {FURNITURE.map((item) => {
              const owned = save.unlockedFurniture.includes(item.id);
              const placed = save.placedFurniture.includes(item.id);
              const canAfford = save.fishCoins >= item.price;

              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#EADBC8] bg-white/80 p-4"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={item.image}
                      alt={item.name}
                      loading="lazy"
                      fetchPriority="low"
                      className="h-16 w-16 shrink-0 rounded-xl bg-[#FDF4E7] object-contain p-1"
                    />
                    <div>
                      <h3 className="font-bold text-[#4A3728]">{item.name}</h3>
                      <p className="mt-1 text-xs text-[#7B624F]">{item.description}</p>
                    </div>
                  </div>

                  <div className="mt-4">
                    {owned ? (
                      <button
                        type="button"
                        onClick={() => onToggleFurniture(item.id)}
                        className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
                          placed
                            ? 'bg-[#7A9B76] text-white'
                            : 'bg-[#F3E7D8] text-[#4A3728] hover:bg-[#E7D4BE]'
                        }`}
                      >
                        {placed && <Check className="h-4 w-4" />}
                        <span>{placed ? '已擺放於房間（點擊收起）' : '擺放至房間'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyFurniture(item.id)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D97B34] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#C36823] disabled:opacity-45"
                      >
                        <ShoppingBag className="h-4 w-4" />
                        <span>🐟 {item.price} 購買</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'rooms' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {ROOM_THEMES.map((room) => {
              const unlockedRooms = save.unlockedRooms ?? [DEFAULT_ROOM_ID];
              const activeRoom = save.activeRoom ?? DEFAULT_ROOM_ID;
              const owned = room.id === DEFAULT_ROOM_ID || unlockedRooms.includes(room.id);
              const isActive = activeRoom === room.id;
              const canAfford = save.fishCoins >= room.price;

              return (
                <div
                  key={room.id}
                  className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white/85 transition ${
                    isActive
                      ? 'border-[#7A9B76] ring-2 ring-[#7A9B76]/25'
                      : 'border-[#EADBC8]'
                  }`}
                >
                  <div>
                    <div className="relative aspect-video w-full overflow-hidden bg-[#EFE3D3]">
                      <img
                        src={getRoomImagePath(room.id, timeOfDay)}
                        alt={room.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute top-2 left-2 rounded-full bg-[#FDF9F2]/92 px-2.5 py-0.5 text-[11px] font-bold text-[#5C4433] shadow-xs backdrop-blur-xs">
                        {room.emoji} {room.tag}
                      </span>
                      {isActive && (
                        <span className="absolute top-2 right-2 rounded-full bg-[#7A9B76] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                          使用中
                        </span>
                      )}
                    </div>
                    <div className="p-3.5 pb-2">
                      <h3 className="font-bold text-[#4A3728]">{room.name}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#7B624F]">
                        {room.description}
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 pt-2">
                    {owned ? (
                      <button
                        type="button"
                        disabled={isActive}
                        onClick={() => onSelectRoom(room.id)}
                        className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
                          isActive
                            ? 'bg-[#7A9B76] text-white'
                            : 'bg-[#F3E7D8] text-[#4A3728] hover:bg-[#E7D4BE]'
                        }`}
                      >
                        {isActive && <Check className="h-4 w-4" />}
                        <span>{isActive ? '目前使用中' : '切換至此場景'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyRoom(room.id)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D97B34] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#C36823] disabled:opacity-45"
                      >
                        <ShoppingBag className="h-4 w-4" />
                        <span>🐟 {room.price} 解鎖並搬入</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalDialog>
  );
};
