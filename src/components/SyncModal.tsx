import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Download,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SaveData } from '../data/types';
import type { ResetSaveResult, ResetSaveScope, SyncStatus } from '../hooks/usePetStore';
import { parseImportedSave } from '../services/localStore';
import { ModalDialog } from './ModalDialog';

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
  save: SaveData;
  user: User | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  isFirebaseConfigured: boolean;
  onGoogleLogin: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  onForceSync: () => Promise<void>;
  onImportSave: (imported: SaveData) => void;
  onResetSave: (opts: { scope: ResetSaveScope; clearPhotos: boolean }) => Promise<ResetSaveResult>;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  open,
  onClose,
  save,
  user,
  syncStatus,
  syncError,
  isFirebaseConfigured,
  onGoogleLogin,
  onGoogleLogout,
  onForceSync,
  onImportSave,
  onResetSave,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingReset, setPendingReset] = useState<ResetSaveScope | null>(null);
  const [clearPhotosChecked, setClearPhotosChecked] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    tone: 'ok' | 'warn';
    text: string;
  } | null>(null);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neko-biyori-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedSave(text);
      onImportSave(parsed);
      onClose();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : '匯入失敗');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmReset = async () => {
    if (!pendingReset || resetBusy) return;
    setResetBusy(true);
    setResetFeedback(null);
    const res = await onResetSave({
      scope: pendingReset,
      clearPhotos: clearPhotosChecked,
    });
    setResetBusy(false);
    if (!res.ok) {
      setResetFeedback({
        tone: 'warn',
        text: res.error || '清空存檔時遇到問題，請稍後再試一次。',
      });
      return;
    }
    setPendingReset(null);
    setClearPhotosChecked(false);
    setResetFeedback({
      tone: 'ok',
      text:
        res.scope === 'local-and-cloud'
          ? '✓ 已清空本機與雲端存檔，恢復為初始狀態！關閉此視窗即可領養新小奶貓。'
          : '✓ 已清空這台裝置的本機存檔（雲端資料完整保留）！現在可點上方「Google 一鍵登入同步」乾淨還原雲端進度，或關閉視窗重新領養。',
    });
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="跨裝置同步與存檔備份"
      subtitle="離線優先設計：隨時單機暢玩；綁定 Google 帳號即可跨裝置即時同步，並開啟雲端貓友廣場與互相留言送伴手禮！"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F5E9DA] text-[#9C5722]">
              {isFirebaseConfigured ? (
                <Cloud className="h-5 w-5" />
              ) : (
                <CloudOff className="h-5 w-5" />
              )}
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-[#4A3728]">
                {isFirebaseConfigured
                  ? user
                    ? `已連線：${user.displayName || user.email || 'Google 帳號'}`
                    : 'Firebase 雲端同步已就緒'
                  : '目前為 100% 離線單機模式'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#7B624F]">
                {isFirebaseConfigured
                  ? user
                    ? `同步狀態：${
                        syncStatus === 'syncing'
                          ? '同步中⋯'
                          : syncStatus === 'synced'
                            ? '已即時同步至雲端 ✓'
                            : syncStatus === 'error'
                              ? `同步遇到錯誤：${syncError}`
                              : '待命中'
                      }`
                    : '登入 Google 帳號後，電腦與手機的貓咪、親密度、小魚乾與傢俱會自動安全合併，並可將小屋公開到雲端貓友廣場、與朋友互相留下祝福與伴手禮。'
                  : '所有進度已自動安全保存在本機瀏覽器中。若想開啟電腦與手機跨裝置即時同步，請依專案內 FIREBASE_SETUP.md 填入 .env.local 設定即可。'}
              </p>

              {isFirebaseConfigured && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {user ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void onForceSync()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97B34] px-4 py-2 text-xs font-bold text-white hover:bg-[#C36823]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>立即雙向同步</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onGoogleLogout()}
                        className="rounded-xl bg-[#F3E7D8] px-4 py-2 text-xs font-bold text-[#4A3728] hover:bg-[#E7D4BE]"
                      >
                        登出雲端帳號
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void onGoogleLogin()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97B34] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#C36823]"
                    >
                      <Cloud className="h-4 w-4" />
                      <span>Google 一鍵登入同步</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EADBC8] bg-white/85 p-4">
          <h3 className="font-bold text-[#4A3728]">本機存檔匯出 / 匯入（手動轉移裝置）</h3>
          <p className="mt-1 text-xs text-[#7B624F]">
            即使不設定 Firebase，也能隨時下載 JSON 備份檔並在另一台裝置匯入合併（拍立得相片會存在各裝置相簿，可於相簿內下載留存）。
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3E7D8] px-4 py-2 text-xs font-bold text-[#4A3728] hover:bg-[#E7D4BE]"
            >
              <Download className="h-4 w-4" />
              <span>匯出備份 JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3E7D8] px-4 py-2 text-xs font-bold text-[#4A3728] hover:bg-[#E7D4BE]"
            >
              <Upload className="h-4 w-4" />
              <span>匯入合併 JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </div>
          {importError && <p className="mt-2 text-xs font-bold text-[#B84A4A]">{importError}</p>}
        </div>

        <div className="rounded-2xl border border-[#F0D5C8] bg-[#FFF9F6] p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-[#B85D43]" />
            <div>
              <h3 className="font-bold text-[#6E3B2B]">重置與清空存檔（復原初始值）</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#8B6253]">
                想重新從小奶貓開始玩，或想讓電腦／手機乾淨同步、不再與舊進度混在一起時使用。建議操作前先點上方「匯出備份 JSON」留存！
              </p>
            </div>
          </div>

          {!pendingReset ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setResetFeedback(null);
                  setPendingReset('local-only');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6C5B5] bg-white px-3.5 py-2 text-xs font-bold text-[#7A4432] transition hover:bg-[#FCEEE7]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>僅清空這台裝置（保留雲端）</span>
              </button>

              {isFirebaseConfigured && user && (
                <button
                  type="button"
                  onClick={() => {
                    setResetFeedback(null);
                    setPendingReset('local-and-cloud');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C25343] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#A94233]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>清空本機與雲端（徹底重玩）</span>
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E5B8A8] bg-white p-3.5 space-y-3">
              <div className="flex items-start gap-2 text-xs font-bold text-[#9E3D2E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {pendingReset === 'local-and-cloud'
                    ? '確定要清空本機與 Google 雲端上的所有貓咪、點數、傢俱與小屋紀錄嗎？此動作無法復原！'
                    : '確定要清空這台裝置的本機存檔並先登出雲端嗎？（你 Google 雲端上的進度會完整保留，之後重新登入就能單向同步回來）'}
                </span>
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#6B5340]">
                <input
                  type="checkbox"
                  checked={clearPhotosChecked}
                  onChange={(e) => setClearPhotosChecked(e.target.checked)}
                  className="h-4 w-4 rounded border-[#DFCBB3] accent-[#C25343]"
                />
                <span>同時清空這台裝置的「拍立得相簿」照片</span>
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={resetBusy}
                  onClick={() => void handleConfirmReset()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C25343] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#A94233] disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{resetBusy ? '清空中...' : '確認清空並復原初始值'}</span>
                </button>
                <button
                  type="button"
                  disabled={resetBusy}
                  onClick={() => {
                    setPendingReset(null);
                    setClearPhotosChecked(false);
                  }}
                  className="rounded-xl bg-[#F3E7D8] px-4 py-2 text-xs font-bold text-[#4A3728] hover:bg-[#E7D4BE]"
                >
                  取消
                </button>
              </div>
            </div>
          )}

          {resetFeedback && (
            <p
              role="status"
              className={`rounded-xl px-3 py-2 text-xs font-medium ${
                resetFeedback.tone === 'ok'
                  ? 'border border-[#CFE3CC] bg-[#EEF5ED] text-[#3F6B3B]'
                  : 'border border-[#F0D5C8] bg-[#FFF8F4] text-[#9C5722]'
              }`}
            >
              {resetFeedback.text}
            </p>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};
