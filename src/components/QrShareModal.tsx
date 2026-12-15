import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Share2 } from 'lucide-react';
import QRCode from 'qrcode';
import { ModalDialog } from './ModalDialog';

export const CANONICAL_APP_URL = 'https://famidoc.github.io/neko-biyori/';

export function getShareableAppUrl(): string {
  if (typeof window === 'undefined') return CANONICAL_APP_URL;
  const { protocol, hostname, origin, pathname } = window.location;
  if (
    protocol === 'https:' &&
    hostname !== 'localhost' &&
    hostname !== '127.0.0.1'
  ) {
    return `${origin}${pathname}`;
  }
  return CANONICAL_APP_URL;
}

interface QrShareModalProps {
  open: boolean;
  onClose: () => void;
}

export const QrShareModal: React.FC<QrShareModalProps> = ({ open, onClose }) => {
  const appUrl = useMemo(() => getShareableAppUrl(), []);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const canWebShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!open) return;
    let active = true;
    void QRCode.toDataURL(appUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#4A3728',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err: unknown) => {
        console.warn('QR generation failed:', err);
      });

    return () => {
      active = false;
    };
  }, [open, appUrl]);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(id);
  }, [copied]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      return;
    } catch {
      // Fallback for restricted clipboard environments
    }
    try {
      const input = document.createElement('input');
      input.value = appUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
      setCopied(true);
    } catch {
      // ignore
    }
  };

  const handleDownloadCard = async () => {
    if (!qrDataUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FDF9F2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#E5D3BD';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    ctx.fillStyle = '#4A3728';
    ctx.textAlign = 'center';
    ctx.font = '700 32px "Zen Maru Gothic", "Noto Sans TC", sans-serif';
    ctx.fillText('寵貓的日子 Neko Biyori', canvas.width / 2, 76);

    ctx.fillStyle = '#8A705C';
    ctx.font = '500 20px "Zen Maru Gothic", "Noto Sans TC", sans-serif';
    ctx.fillText('手機掃描開啟窗邊療癒小屋', canvas.width / 2, 114);

    // Rounded white card behind QR code
    const tileX = 110;
    const tileY = 152;
    const tileSize = 380;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#EADBC8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(tileX, tileY, tileSize, tileSize, 24);
    ctx.fill();
    ctx.stroke();

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('QR image load failed'));
      img.src = qrDataUrl;
    });
    ctx.drawImage(img, tileX + 26, tileY + 26, tileSize - 52, tileSize - 52);

    ctx.fillStyle = '#6B5340';
    ctx.font = '600 18px "Zen Maru Gothic", "Noto Sans TC", sans-serif';
    ctx.fillText(appUrl, canvas.width / 2, 588);

    ctx.fillStyle = '#B59B84';
    ctx.font = '500 15px "Zen Maru Gothic", "Noto Sans TC", sans-serif';
    ctx.fillText('@2026 by Famidoc Chang & Antigravity', canvas.width / 2, 650);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'neko-biyori-qrcode.png';
    a.click();
  };

  const handleNativeShare = async () => {
    if (!canWebShare) return;
    try {
      await navigator.share({
        title: '寵貓的日子 Neko Biyori',
        text: '來窗邊小屋陪療癒小貓咪一起發呆吧！',
        url: appUrl,
      });
    } catch {
      // User cancelled share
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title="網址連結 QR Code"
      subtitle="手機相機掃描即可立即開啟《寵貓的日子》，也可以分享給親友一起養貓"
    >
      <div className="flex flex-col items-center space-y-4">
        <div className="rounded-3xl border border-[#EADBC8] bg-white p-4 shadow-sm">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="寵貓的日子網址 QR Code"
              className="h-56 w-56 rounded-xl object-contain"
            />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center rounded-xl bg-[#FAF2E7] text-xs font-medium text-[#8A705C]">
              正在產生 QR Code...
            </div>
          )}
        </div>

        <div className="w-full select-all rounded-2xl border border-[#EADBC8] bg-[#FAF2E7]/90 px-3.5 py-2.5 text-center font-mono text-xs font-semibold break-all text-[#5C4433]">
          {appUrl}
        </div>

        <div className="flex w-full flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopyUrl()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#D97B34] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#C36823] sm:text-sm"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? '已複製！' : '複製網址'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadCard()}
            disabled={!qrDataUrl}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#DFCBB3] bg-white px-4 py-2.5 text-xs font-bold text-[#4A3728] transition hover:bg-[#FAF2E7] disabled:opacity-50 sm:text-sm"
          >
            <Download className="h-4 w-4 text-[#D97B34]" />
            <span>下載 QR 圖卡</span>
          </button>

          {canWebShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#DFCBB3] bg-[#FFF8EB] px-4 py-2.5 text-xs font-bold text-[#9C5722] transition hover:bg-[#FCEFD9] sm:text-sm"
            >
              <Share2 className="h-4 w-4" />
              <span>分享連結給親友</span>
            </button>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};
