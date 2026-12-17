import React, { useEffect, useState } from 'react';
import { Check, HeartHandshake, Home, Pencil, Plus, Users, X } from 'lucide-react';
import { BREED_LIST, BREEDS } from '../data/breeds';
import { getCatGrowthInfo, getCatSpritePath } from '../data/growth';
import { getIntimacyInfo } from '../data/intimacy';
import type { CatBreedId, CatRecord } from '../data/types';
import { MAX_CAT_NAME_LENGTH } from '../engine/actions';
import { ModalDialog } from './ModalDialog';

interface AdoptionModalProps {
  open: boolean;
  onClose: () => void;
  cats: CatRecord[];
  activeCatId: string | null;
  initialEditCatId?: string | null;
  showCompanions?: boolean;
  onToggleShowCompanions?: () => void;
  onAdopt: (breed: CatBreedId, name: string) => void;
  onSwitchCat: (catId: string) => void;
  onRenameCat?: (catId: string, nextName: string) => boolean;
  onRehomeCat?: (catId: string) => boolean;
}

export const AdoptionModal: React.FC<AdoptionModalProps> = ({
  open,
  onClose,
  cats,
  activeCatId,
  initialEditCatId = null,
  showCompanions = true,
  onToggleShowCompanions,
  onAdopt,
  onSwitchCat,
  onRenameCat,
  onRehomeCat,
}) => {
  const [selectedBreed, setSelectedBreed] = useState<CatBreedId>('tabby');
  const [nameInput, setNameInput] = useState('');
  const [showAdoptForm, setShowAdoptForm] = useState(cats.length === 0);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmRehomeCatId, setConfirmRehomeCatId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setEditingCatId(null);
      setEditingName('');
      setConfirmRehomeCatId(null);
      return;
    }
    if (initialEditCatId) {
      const target = cats.find((c) => c.id === initialEditCatId);
      if (target) {
        setEditingCatId(target.id);
        setEditingName(target.name);
        setConfirmRehomeCatId(null);
        setShowAdoptForm(false);
      }
    }
  }, [open, initialEditCatId, cats]);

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
          : '自由切換房間裡的主角貓、替貓咪改名，或領養新花色的夥伴'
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
                const isEditing = editingCatId === cat.id;
                const isConfirmingRehome = confirmRehomeCatId === cat.id;
                const info = getIntimacyInfo(cat.intimacyXp);
                const growth = getCatGrowthInfo(cat);
                const trimmedEditName = editingName.trim();
                const canSaveRename =
                  trimmedEditName.length > 0 && trimmedEditName !== cat.name;

                return (
                  <div
                    key={cat.id}
                    className={`flex flex-col gap-2.5 rounded-2xl border p-3 transition ${
                      isActive
                        ? 'border-[#D97B34] bg-[#FFF4E6] shadow-sm'
                        : 'border-[#EADBC8] bg-white/80 hover:bg-[#FDF6EC]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSwitchCat(cat.id);
                          onClose();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <img
                          src={getCatSpritePath(cat.breed, 'idle', growth.isKittenAppearance)}
                          alt={cat.name}
                          loading="lazy"
                          fetchPriority="low"
                          className="h-14 w-14 shrink-0 rounded-xl bg-[#F7EFE5] object-contain"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-bold text-[#4A3728]">{cat.name}</span>
                            {isActive && (
                              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#D97B34] px-2 py-0.5 text-[10px] font-bold text-white">
                                <Check className="h-3 w-3" /> 陪伴中
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-[#8A705C]">
                            {BREEDS[cat.breed].name} · {growth.emoji} {growth.label} · Lv.{info.level}{' '}
                            {info.title}
                          </p>
                        </div>
                      </button>

                      {!isEditing && (onRenameCat || onRehomeCat) && (
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {onRenameCat && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmRehomeCatId(null);
                                setEditingCatId(cat.id);
                                setEditingName(cat.name);
                              }}
                              aria-label={`替 ${cat.name} 改名字`}
                              title="幫貓咪改名字"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D3BD] bg-white/90 px-2 py-1 text-[11px] font-bold text-[#5C4433] transition hover:bg-[#F5E8D8]"
                            >
                              <Pencil className="h-3 w-3 text-[#D97B34]" />
                              <span>改名</span>
                            </button>
                          )}
                          {onRehomeCat && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatId(null);
                                setConfirmRehomeCatId((prev) =>
                                  prev === cat.id ? null : cat.id,
                                );
                              }}
                              aria-label={`將 ${cat.name} 送往幸福新家`}
                              title="送往幸福新家（移出小屋）"
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                                isConfirmingRehome
                                  ? 'border-[#C25343] bg-[#C25343] text-white'
                                  : 'border-[#EBD2C8] bg-[#FFF8F5] text-[#9E4937] hover:bg-[#FBEAE3]'
                              }`}
                            >
                              <Home className="h-3 w-3" />
                              <span>送往新家</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isEditing && onRenameCat && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!canSaveRename) return;
                          if (onRenameCat(cat.id, editingName)) {
                            setEditingCatId(null);
                            setEditingName('');
                          }
                        }}
                        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E5D3BD] bg-white p-2"
                      >
                        <label className="sr-only" htmlFor={`rename-cat-${cat.id}`}>
                          修改 {cat.name} 的名字
                        </label>
                        <input
                          id={`rename-cat-${cat.id}`}
                          type="text"
                          autoFocus
                          maxLength={MAX_CAT_NAME_LENGTH}
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              setEditingCatId(null);
                              setEditingName('');
                            }
                          }}
                          placeholder={`輸入新名字（最多 ${MAX_CAT_NAME_LENGTH} 字）`}
                          className="min-w-0 flex-1 rounded-lg border border-[#DFCBB3] bg-[#FFFDF9] px-2.5 py-1 text-xs text-[#4A3728] focus:border-[#D97B34] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!canSaveRename}
                          className="rounded-lg bg-[#D97B34] px-2.5 py-1 text-xs font-bold text-white transition hover:bg-[#C36823] disabled:opacity-45"
                        >
                          儲存
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(null);
                            setEditingName('');
                          }}
                          aria-label="取消改名"
                          className="inline-flex items-center justify-center rounded-lg bg-[#F3E7D8] p-1 text-[#5C4433] hover:bg-[#E7D4BE]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    )}

                    {isConfirmingRehome && onRehomeCat && (
                      <div className="space-y-2.5 rounded-xl border border-[#E5B8A8] bg-[#FFF8F5] p-3">
                        <p className="text-xs font-bold text-[#9E3D2E]">
                          確定要送「{cat.name}」（{BREEDS[cat.breed].name} · Lv.{info.level}）前往幸福新家嗎？
                        </p>
                        <p className="text-[11px] leading-relaxed text-[#7B5648]">
                          移出小屋後，這隻貓咪的親密度與專屬回禮紀錄將無法復原；您已擁有的小魚乾、傢俱、服飾與相簿照片都會完整保留，手札也會留下一篇祝福紀念。
                          {cats.length === 1 && ' 這目前是小屋裡唯一的貓咪，送養後可以馬上再領養新的小奶貓。'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const willBeEmpty = cats.length <= 1;
                              if (onRehomeCat(cat.id)) {
                                setConfirmRehomeCatId(null);
                                if (willBeEmpty) {
                                  setShowAdoptForm(true);
                                }
                              }
                            }}
                            className="rounded-xl bg-[#C25343] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#A94233]"
                          >
                            確認送往幸福新家
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRehomeCatId(null)}
                            className="rounded-xl bg-[#F3E7D8] px-3 py-1.5 text-xs font-bold text-[#4A3728] transition hover:bg-[#E7D4BE]"
                          >
                            先留下陪伴
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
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
                  maxLength={MAX_CAT_NAME_LENGTH}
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
