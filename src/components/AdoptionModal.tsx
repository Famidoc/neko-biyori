import React, { useState } from 'react';
import { Check, HeartHandshake, Plus, Users } from 'lucide-react';
import { BREED_LIST, BREEDS } from '../data/breeds';
import { getCatGrowthInfo, getCatSpritePath } from '../data/growth';
import { getIntimacyInfo } from '../data/intimacy';
import type { CatBreedId, CatRecord } from '../data/types';
import { ModalDialog } from './ModalDialog';

interface AdoptionModalProps {
  open: boolean;
  onClose: () => void;
  cats: CatRecord[];
  activeCatId: string | null;
  showCompanions?: boolean;
  onToggleShowCompanions?: () => void;
  onAdopt: (breed: CatBreedId, name: string) => void;
  onSwitchCat: (catId: string) => void;
}

export const AdoptionModal: React.FC<AdoptionModalProps> = ({
  open,
  onClose,
  cats,
  activeCatId,
  showCompanions = true,
  onToggleShowCompanions,
  onAdopt,
  onSwitchCat,
}) => {
  const [selectedBreed, setSelectedBreed] = useState<CatBreedId>('tabby');
  const [nameInput, setNameInput] = useState('');
  const [showAdoptForm, setShowAdoptForm] = useState(cats.length === 0);

  const isFirstTime = cats.length === 0;
  const currentBreed = BREEDS[selectedBreed];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdopt(selectedBreed, nameInput.trim() || currentBreed.name);
    setNameInput('');
    setShowAdoptForm(false);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={isFirstTime ? '歡迎來到《寵貓的日子》領養小屋' : '貓咪夥伴與再領養'}
      subtitle={
        isFirstTime
          ? '挑選一隻喜歡的米克斯貓咪，開始零壓力的窗邊陪伴日常'
          : '自由切換房間裡的主角貓，或領養新花色的夥伴'
      }
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-5">
        {cats.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#5C4433]">已領養的貓咪（{cats.length} 隻）</h3>
              <button
                type="button"
                onClick={() => setShowAdoptForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#F3E7D8] px-3 py-1.5 text-xs font-bold text-[#4A3728] hover:bg-[#E7D4BE]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showAdoptForm ? '收起領養清單' : '領養新夥伴'}</span>
              </button>
            </div>

            {cats.length > 1 && onToggleShowCompanions && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#EADBC8] bg-[#FAF2E7] px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#5C4433]">
                  <Users className="h-4 w-4 text-[#D97B34]" />
                  <span>多貓同框模式（讓夥伴一起在房間裡自由走動、互蹭）</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showCompanions}
                  onClick={onToggleShowCompanions}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    showCompanions
                      ? 'bg-[#6F8F6B] text-white'
                      : 'bg-[#E5D3BD] text-[#5C4433]'
                  }`}
                >
                  {showCompanions ? '已開啟' : '僅顯示主角'}
                </button>
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2">
              {cats.map((cat) => {
                const isActive = cat.id === activeCatId;
                const info = getIntimacyInfo(cat.intimacyXp);
                const growth = getCatGrowthInfo(cat);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onSwitchCat(cat.id);
                      onClose();
                    }}
                    className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                      isActive
                        ? 'border-[#D97B34] bg-[#FFF4E6] shadow-sm'
                        : 'border-[#EADBC8] bg-white/80 hover:bg-[#FDF6EC]'
                    }`}
                  >
                    <img
                      src={getCatSpritePath(cat.breed, 'idle', growth.isKittenAppearance)}
                      alt={cat.name}
                      loading="lazy"
                      fetchPriority="low"
                      className="h-14 w-14 shrink-0 rounded-xl bg-[#F7EFE5] object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-bold text-[#4A3728]">{cat.name}</span>
                        {isActive && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#D97B34] px-2 py-0.5 text-[10px] font-bold text-white">
                            <Check className="h-3 w-3" /> 陪伴中
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#8A705C]">
                        {BREEDS[cat.breed].name} · {growth.emoji} {growth.label} · Lv.{info.level}{' '}
                        {info.title}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {(showAdoptForm || isFirstTime) && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <h3 className="text-sm font-bold text-[#5C4433]">
              選擇花色與個性（🍼 從小奶貓開始陪伴長大）
            </h3>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {BREED_LIST.map((b) => {
                const selected = b.id === selectedBreed;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBreed(b.id)}
                    className={`flex flex-col items-center rounded-2xl border p-2.5 text-center transition ${
                      selected
                        ? 'border-[#D97B34] bg-[#FFF3E3] ring-2 ring-[#D97B34]/30'
                        : 'border-[#EADBC8] bg-white/80 hover:bg-[#FAF2E7]'
                    }`}
                  >
                    <img
                      src={getCatSpritePath(b.id, 'idle', true)}
                      alt={`${b.name}小奶貓`}
                      loading="lazy"
                      fetchPriority="low"
                      className="h-20 w-20 object-contain"
                    />
                    <span className="mt-1 text-sm font-bold text-[#4A3728]">{b.name}</span>
                    <span
                      className="mt-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-[#5C4433]"
                      style={{ backgroundColor: b.badgeColor }}
                    >
                      {b.tagline}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl border border-[#EADBC8] bg-[#FFFDF9] p-4">
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-[#4A3728]">
                  {currentBreed.name} · {currentBreed.traitTitle}
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-bold text-[#4A3728]"
                  style={{ backgroundColor: currentBreed.badgeColor }}
                >
                  {currentBreed.tagline}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#7B624F] sm:text-sm">
                {currentBreed.traitDescription}
              </p>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <label className="sr-only" htmlFor="cat-name-input">
                  替貓咪取名字
                </label>
                <input
                  id="cat-name-input"
                  type="text"
                  maxLength={14}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={`替牠取個名字（預設：${currentBreed.name}）`}
                  className="flex-1 rounded-xl border border-[#DFCBB3] bg-white px-4 py-2.5 text-sm text-[#4A3728] placeholder:text-[#B39B84] focus:border-[#D97B34] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#D97B34] px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#C36823]"
                >
                  <HeartHandshake className="h-4 w-4" />
                  <span>帶牠回家</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </ModalDialog>
  );
};
