import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Cloud, CloudOff, Download, RefreshCw, Upload } from 'lucide-react';
import type { SaveData } from '../data/types';
import type { SyncStatus } from '../hooks/usePetStore';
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
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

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

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="跨裝置同步與存檔備份"
      subtitle="離線優先設計：隨時單機暢玩，亦可綁定 Google 帳號即時同步電腦與手機"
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
                    : '登入 Google 帳號後，電腦與手機的貓咪、親密度、小魚乾與傢俱會自動安全合併。'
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
      </div>
    </ModalDialog>
  );
};
