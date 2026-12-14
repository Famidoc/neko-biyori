import React, { useState } from 'react';
import { Check, Fish, ShoppingBag } from 'lucide-react';
import { ACCESSORIES, FURNITURE, SNACKS } from '../data/shop';
import type { CatRecord, SaveData } from '../data/types';
import { ModalDialog } from './ModalDialog';

interface ShopModalProps {
  open: boolean;
  onClose: () => void;
  save: SaveData;
  activeCat: CatRecord | null;
  onFeedSnack: (snackId: string) => boolean;
  onBuyAccessory: (id: string) => boolean;
  onToggleAccessory: (id: string) => void;
  onBuyFurniture: (id: string) => boolean;
  onToggleFurniture: (id: string) => void;
}

type ShopTab = 'snacks' | 'accessories' | 'furniture';

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  onClose,
  save,
  activeCat,
  onFeedSnack,
  onBuyAccessory,
  onToggleAccessory,
  onBuyFurniture,
  onToggleFurniture,
}) => {
  const [tab, setTab] = useState<ShopTab>('snacks');

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="小魚乾商店與零食櫃"
      subtitle="幫貓咪準備美味點心、可愛穿搭與溫馨房間擺飾"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F5E9DA] px-4 py-2.5">
          <div className="flex gap-1.5">
            {(
              [
                ['snacks', '🥫 零食櫃'],
                ['accessories', '🎀 時尚穿搭'],
                ['furniture', '🌿 溫馨傢俱'],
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
          <div className="grid gap-3 sm:grid-cols-2">
            {ACCESSORIES.map((acc) => {
              const owned = save.unlockedAccessories.includes(acc.id);
              const equipped = activeCat?.equippedAccessories.includes(acc.id) ?? false;
              const canAfford = save.fishCoins >= acc.price;

              return (
                <div
                  key={acc.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#EADBC8] bg-white/80 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-2xl">{acc.emoji}</span>
                      <span className="rounded-full bg-[#F5E9DA] px-2 py-0.5 text-[11px] font-bold text-[#7B624F]">
                        {acc.slot === 'head' ? '頭飾' : '頸飾'}
                      </span>
                    </div>
                    <h3 className="mt-2 font-bold text-[#4A3728]">{acc.name}</h3>
                    <p className="mt-1 text-xs text-[#7B624F]">{acc.description}</p>
                  </div>

                  <div className="mt-4">
                    {owned ? (
                      <button
                        type="button"
                        disabled={!activeCat}
                        onClick={() => onToggleAccessory(acc.id)}
                        className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
                          equipped
                            ? 'bg-[#7A9B76] text-white'
                            : 'bg-[#F3E7D8] text-[#4A3728] hover:bg-[#E7D4BE]'
                        }`}
                      >
                        {equipped && <Check className="h-4 w-4" />}
                        <span>{equipped ? '已穿戴（點擊脫下）' : '立即穿戴'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyAccessory(acc.id)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D97B34] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#C36823] disabled:opacity-45"
                      >
                        <ShoppingBag className="h-4 w-4" />
                        <span>🐟 {acc.price} 購買</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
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
      </div>
    </ModalDialog>
  );
};
