import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Camera, CheckCircle2, Download, Gift, Lock, Share2, Trash2 } from 'lucide-react';
import { BREEDS } from '../data/breeds';
import { getCatGrowthInfo } from '../data/growth';
import { getIntimacyInfo, INTIMACY_LEVELS } from '../data/intimacy';
import type { CatRecord, DiaryEntry, PolaroidRecord } from '../data/types';
import { TIME_LABELS } from '../engine/timeOfDay';
import { deletePolaroid, listPolaroids } from '../services/photoDb';
import { ModalDialog } from './ModalDialog';

interface DiaryModalProps {
  open: boolean;
  initialTab?: 'diary' | 'album' | 'gifts';
  onClose: () => void;
  activeCat: CatRecord | null;
  diary: DiaryEntry[];
  photoRefreshKey: number;
  onToggleKittenRecall?: (catId: string) => void;
}

export const DiaryModal: React.FC<DiaryModalProps> = ({
  open,
  initialTab = 'diary',
  onClose,
  activeCat,
  diary,
  photoRefreshKey,
  onToggleKittenRecall,
}) => {
  const [tab, setTab] = useState<'diary' | 'album' | 'gifts'>(initialTab);
  const [photos, setPhotos] = useState<Array<PolaroidRecord & { url: string }>>([]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const createdUrls: string[] = [];

    void listPolaroids().then((rows) => {
      if (!active) return;
      const mapped = rows.map((r) => {
        const url = URL.createObjectURL(r.blob);
        createdUrls.push(url);
        return { ...r, url };
      });
      setPhotos(mapped);
    });

    return () => {
      active = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [open, photoRefreshKey]);

  const intimacy = useMemo(
    () => (activeCat ? getIntimacyInfo(activeCat.intimacyXp) : null),
    [activeCat],
  );
  const growth = useMemo(
    () => (activeCat ? getCatGrowthInfo(activeCat) : null),
    [activeCat],
  );

  const [shareHint, setShareHint] = useState<string | null>(null);

  const handleDownload = (photo: PolaroidRecord & { url: string }) => {
    const a = document.createElement('a');
    a.href = photo.url;
    a.download = `neko-biyori-${photo.catName}-${photo.createdAt}.png`;
    a.click();
  };

  const handleShare = async (photo: PolaroidRecord & { url: string }) => {
    const filename = `neko-biyori-${photo.catName}-${photo.createdAt}.png`;
    const file = new File([photo.blob], filename, { type: 'image/png' });
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: `寵貓的日子 · ${photo.catName}`,
          text: photo.caption,
          files: [file],
        });
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
    handleDownload(photo);
    setShareHint('已將拍立得圖卡下載至裝置，可直接傳送給親友 ✨');
    window.setTimeout(() => setShareHint(null), 2600);
  };

  const handleDelete = async (id: string) => {
    await deletePolaroid(id);
    setPhotos((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="貓咪生活手札與相簿"
      subtitle="記錄你與貓咪的溫暖點滴、拍立得回憶與回禮小寶物"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[#F5E9DA] p-1.5">
          <button
            type="button"
            onClick={() => setTab('diary')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
              tab === 'diary'
                ? 'bg-[#D97B34] text-white shadow-xs'
                : 'text-[#6B5340] hover:bg-white/70'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>生活手札</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('album')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
              tab === 'album'
                ? 'bg-[#D97B34] text-white shadow-xs'
                : 'text-[#6B5340] hover:bg-white/70'
            }`}
          >
            <Camera className="h-4 w-4" />
            <span>拍立得相簿 ({photos.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('gifts')}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
              tab === 'gifts'
                ? 'bg-[#D97B34] text-white shadow-xs'
                : 'text-[#6B5340] hover:bg-white/70'
            }`}
          >
            <Gift className="h-4 w-4" />
            <span>羈絆與禮物</span>
          </button>
        </div>

        {tab === 'diary' && (
          <div className="space-y-2.5">
            {diary.length === 0 ? (
              <p className="rounded-2xl bg-[#FAF2E7] p-6 text-center text-sm text-[#8A705C]">
                領養貓咪後，每天的生活足跡與離線小故事都會寫在這裡喔。
              </p>
            ) : (
              diary.map((entry) => {
                const d = new Date(entry.timestamp);
                const timeStr = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                const tInfo = TIME_LABELS[entry.timeOfDay];
                return (
                  <article
                    key={entry.id}
                    className="rounded-2xl border border-[#EADBC8] bg-white/85 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#F5E6D3] px-2.5 py-0.5 text-[11px] font-bold text-[#9C5722]">
                          {entry.tag}
                        </span>
                        <span className="text-xs font-bold text-[#4A3728]">
                          {entry.catName}（{BREEDS[entry.breed].name}）
                        </span>
                      </div>
                      <span className="text-[11px] text-[#9A806A]">
                        {tInfo.emoji} {timeStr}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5C4433]">{entry.content}</p>
                  </article>
                );
              })
            )}
          </div>
        )}

        {tab === 'album' && (
          <div>
            {shareHint && (
              <div className="mb-3 rounded-xl border border-[#EADBC8] bg-[#FFF8EB] px-3 py-2 text-center text-xs font-bold text-[#9C5722]">
                {shareHint}
              </div>
            )}
            {photos.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF2E7] p-8 text-center">
                <Camera className="mx-auto mb-2 h-8 w-8 text-[#B59B84]" />
                <p className="text-sm font-medium text-[#7B624F]">
                  相簿裡還沒有拍立得照片，回到房間按下右上角相機按鈕就能拍一張喔！
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="overflow-hidden rounded-2xl border border-[#EADBC8] bg-white p-2.5 shadow-xs"
                  >
                    <img
                      src={photo.url}
                      alt={`${photo.catName} 拍立得`}
                      className="w-full rounded-xl object-contain"
                    />
                    <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
                      <span className="truncate text-xs font-medium text-[#7B624F]">
                        {photo.catName} · {new Date(photo.createdAt).toLocaleDateString()}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleShare(photo)}
                          aria-label="分享拍立得圖卡"
                          title="分享圖卡"
                          className="rounded-lg bg-[#FFF3DC] p-1.5 text-[#9C5722] hover:bg-[#FCE4BE]"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(photo)}
                          aria-label="下載拍立得"
                          title="下載圖檔"
                          className="rounded-lg bg-[#F3E7D8] p-1.5 text-[#4A3728] hover:bg-[#E7D4BE]"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(photo.id)}
                          aria-label="刪除拍立得"
                          className="rounded-lg bg-[#FCE8E8] p-1.5 text-[#B84A4A] hover:bg-[#F7D2D2]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'gifts' && (
          <div className="space-y-4">
            {activeCat && intimacy ? (
              <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-[#9C5722]">
                      目前親密度 Lv.{intimacy.level}
                    </span>
                    <h3 className="text-lg font-bold text-[#4A3728]">
                      {activeCat.name} · {intimacy.title}
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-[#7B624F]">
                      {activeCat.intimacyXp}
                      {intimacy.nextXp
                        ? ` / ${intimacy.nextXp} XP`
                        : ` / ${intimacy.nextMilestoneXp} XP ⭐`}
                    </span>
                    {intimacy.isMaxLevel && (
                      <div className="text-[10px] font-bold text-[#B85E18]">
                        星辰里程碑 ×{intimacy.starlightCount}
                      </div>
                    )}
                  </div>
                </div>
                {growth && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF2E7] px-3 py-2">
                    <div className="text-xs font-bold text-[#5C4433]">
                      <span>
                        成長階段：{growth.emoji} {growth.label}
                      </span>
                      {growth.nextStageNote && (
                        <span className="ml-2 font-medium text-[#8A705C]">
                          （{growth.nextStageNote}）
                        </span>
                      )}
                    </div>
                    {growth.naturalStage !== 'kitten' && onToggleKittenRecall && (
                      <button
                        type="button"
                        onClick={() => onToggleKittenRecall(activeCat.id)}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          growth.isRecallingKitten
                            ? 'bg-[#D97B34] text-white shadow-xs'
                            : 'bg-[#FFF3DC] text-[#9C5722] hover:bg-[#FCE6BE]'
                        }`}
                      >
                        {growth.isRecallingKitten ? '👑 恢復原本模樣' : '🍼 回憶小奶貓'}
                      </button>
                    )}
                  </div>
                )}
                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-[#F1E3D2]">
                  <div
                    className="h-full rounded-full bg-[#D97B34] transition-all"
                    style={{ width: `${Math.round(intimacy.progress * 100)}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-[#7B624F]">{intimacy.unlockNote}</p>
              </div>
            ) : null}

            {activeCat && intimacy ? (
              <div>
                <h3 className="mb-2 text-sm font-bold text-[#5C4433]">
                  親密度解鎖里程碑（Lv.1 ～ Lv.10+）
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {INTIMACY_LEVELS.map((lvl) => {
                    const unlocked = intimacy.level >= lvl.level;
                    return (
                      <div
                        key={lvl.level}
                        className={`rounded-2xl border p-3 transition ${
                          unlocked
                            ? 'border-[#DFC4A2] bg-white/90'
                            : 'border-[#EDE2D4] bg-[#FAF4EC]/75 opacity-80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#4A3728]">
                            Lv.{lvl.level} · {lvl.title}
                          </span>
                          {unlocked ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#EEF5ED] px-2 py-0.5 text-[10px] font-bold text-[#4D7748]">
                              <CheckCircle2 className="h-3 w-3" /> 已達成
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#F2E6D7] px-2 py-0.5 text-[10px] font-bold text-[#8A705C]">
                              <Lock className="h-2.5 w-2.5" /> {lvl.minXp} XP
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#7B624F]">
                          {lvl.unlockNote}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div>
              <h3 className="mb-2 text-sm font-bold text-[#5C4433]">
                收到的回禮小禮物收藏櫃
              </h3>
              {!activeCat || activeCat.gifts.length === 0 ? (
                <p className="rounded-2xl bg-[#FAF2E7] p-5 text-center text-xs text-[#8A705C] sm:text-sm">
                  尚未收到小禮物。三花貓在 Lv.3 起、其他花色貓咪在 Lv.6 起，溫柔互動時都會偷偷留下專屬小寶物喔！
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {activeCat.gifts.map((gift) => (
                    <div
                      key={`${gift.fromCatId}-${gift.id}`}
                      className="flex items-start gap-3 rounded-2xl border border-[#EADBC8] bg-white/85 p-3.5"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FDF2E4] text-2xl">
                        {gift.emoji}
                      </span>
                      <div>
                        <h4 className="font-bold text-[#4A3728]">{gift.name}</h4>
                        <p className="mt-0.5 text-xs text-[#7B624F]">{gift.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
};
