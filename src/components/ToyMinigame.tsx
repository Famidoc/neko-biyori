import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Trophy } from 'lucide-react';
import { BREEDS } from '../data/breeds';
import { getCatGrowthInfo, getCatSpritePath } from '../data/growth';
import type { CatRecord } from '../data/types';
import { ModalDialog } from './ModalDialog';

interface ToyMinigameProps {
  open: boolean;
  cat: CatRecord | null;
  onClose: () => void;
  onComplete: (
    hits: number,
    maxCombo: number,
    toyMode: 'feather' | 'laser',
  ) => { fishEarned: number; xpEarned: number } | null;
  onPlayHitSound: () => void;
}

const GAME_SECONDS = 30;

export const ToyMinigame: React.FC<ToyMinigameProps> = ({
  open,
  cat,
  onClose,
  onComplete,
  onPlayHitSound,
}) => {
  const [toyMode, setToyMode] = useState<'feather' | 'laser'>('feather');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'summary'>('ready');
  const [timeLeft, setTimeLeft] = useState(GAME_SECONDS);
  const [hits, setHits] = useState(0);
  const [combo, setCombo] = useState(0);
  const [summary, setSummary] = useState<{
    hits: number;
    maxCombo: number;
    fishEarned: number;
    xpEarned: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const catImgRef = useRef<HTMLImageElement | null>(null);
  const pointerRef = useRef({ x: 260, y: 180, active: false });
  const statsRef = useRef({ hits: 0, combo: 0, maxCombo: 0, lastHitAt: 0 });
  const catPosRef = useRef({ x: 260, y: 210, vx: 0, vy: 0 });
  const sparksRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; life: number }>>([]);

  useEffect(() => {
    if (!open || !cat) return;
    setPhase('ready');
    setTimeLeft(GAME_SECONDS);
    setHits(0);
    setCombo(0);
    setSummary(null);
    const img = new Image();
    const isKitten = getCatGrowthInfo(cat).isKittenAppearance;
    img.src = getCatSpritePath(cat.breed, 'playful', isKitten);
    catImgRef.current = img;
  }, [open, cat]);

  useEffect(() => {
    if (!open || phase !== 'playing') return;

    statsRef.current = { hits: 0, combo: 0, maxCombo: 0, lastHitAt: 0 };
    catPosRef.current = { x: 260, y: 200, vx: 0, vy: 0 };
    sparksRef.current = [];

    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const remaining = Math.max(0, Math.ceil(GAME_SECONDS - elapsed));
      setTimeLeft(remaining);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Warm wooden floor gradient
          const bg = ctx.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, '#F7EBDC');
          bg.addColorStop(1, '#E6CDB0');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Subtle sunbeams
          ctx.fillStyle = 'rgba(255, 247, 224, 0.35)';
          ctx.beginPath();
          ctx.moveTo(40, 0);
          ctx.lineTo(220, 0);
          ctx.lineTo(360, h);
          ctx.lineTo(130, h);
          ctx.closePath();
          ctx.fill();

          // Cat physics chasing pointer
          const target = pointerRef.current;
          const c = catPosRef.current;
          const dx = target.x - c.x;
          const dy = target.y - c.y;
          const dist = Math.hypot(dx, dy);

          const accel = toyMode === 'laser' ? 0.14 : 0.11;
          c.vx = (c.vx + dx * accel * 0.08) * 0.88;
          c.vy = (c.vy + dy * accel * 0.08) * 0.88;
          c.x = Math.max(60, Math.min(w - 60, c.x + c.vx));
          c.y = Math.max(70, Math.min(h - 60, c.y + c.vy));

          // Hit check when cat pounces close to moving toy
          if (dist < 44 && now - statsRef.current.lastHitAt > 420) {
            statsRef.current.hits += 1;
            const withinCombo = now - statsRef.current.lastHitAt < 2200;
            statsRef.current.combo = withinCombo ? statsRef.current.combo + 1 : 1;
            statsRef.current.maxCombo = Math.max(
              statsRef.current.maxCombo,
              statsRef.current.combo,
            );
            statsRef.current.lastHitAt = now;
            setHits(statsRef.current.hits);
            setCombo(statsRef.current.combo);
            onPlayHitSound();

            // Pounce bounce away slightly so player keeps moving
            c.vx -= dx * 0.18;
            c.vy -= dy * 0.18;

            for (let i = 0; i < 10; i++) {
              const angle = (Math.PI * 2 * i) / 10;
              sparksRef.current.push({
                x: target.x,
                y: target.y,
                vx: Math.cos(angle) * (2.5 + Math.random() * 2.5),
                vy: Math.sin(angle) * (2.5 + Math.random() * 2.5),
                life: 1,
              });
            }
          }

          // Draw cat sprite
          const spriteSize = cat && getCatGrowthInfo(cat).isKittenAppearance ? 104 : 124;
          ctx.save();
          ctx.translate(c.x, c.y);
          if (c.vx > 0.6) ctx.scale(-1, 1);
          if (catImgRef.current && catImgRef.current.complete) {
            ctx.drawImage(
              catImgRef.current,
              -spriteSize / 2,
              -spriteSize / 2,
              spriteSize,
              spriteSize,
            );
          } else {
            ctx.fillStyle = '#D97B34';
            ctx.beginPath();
            ctx.arc(0, 0, 34, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Draw toy (feather wand or laser dot)
          if (toyMode === 'feather') {
            ctx.strokeStyle = '#8C6239';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(target.x + 70, target.y - 90);
            ctx.quadraticCurveTo(target.x + 25, target.y - 40, target.x, target.y);
            ctx.stroke();

            ctx.save();
            ctx.translate(target.x, target.y);
            ctx.rotate(Math.sin(now / 120) * 0.35);
            ctx.fillStyle = '#E06D53';
            ctx.beginPath();
            ctx.ellipse(-6, 4, 16, 7, -0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#F2B84B';
            ctx.beginPath();
            ctx.ellipse(6, 8, 14, 6, 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            const pulse = 8 + Math.sin(now / 80) * 2;
            const glow = ctx.createRadialGradient(
              target.x,
              target.y,
              1,
              target.x,
              target.y,
              pulse * 2.2,
            );
            glow.addColorStop(0, 'rgba(255, 70, 70, 0.95)');
            glow.addColorStop(1, 'rgba(255, 70, 70, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(target.x, target.y, pulse * 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FF2E2E';
            ctx.beginPath();
            ctx.arc(target.x, target.y, 5.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Update & draw hit sparks
          sparksRef.current = sparksRef.current.filter((s) => s.life > 0.05);
          for (const s of sparksRef.current) {
            s.x += s.vx;
            s.y += s.vy;
            s.life *= 0.9;
            ctx.fillStyle = `rgba(245, 166, 35, ${s.life})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 4 * s.life, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (elapsed >= GAME_SECONDS) {
        const res = onComplete(
          statsRef.current.hits,
          statsRef.current.maxCombo,
          toyMode,
        );
        setSummary({
          hits: statsRef.current.hits,
          maxCombo: statsRef.current.maxCombo,
          fishEarned: res?.fishEarned ?? 0,
          xpEarned: res?.xpEarned ?? 0,
        });
        setPhase('summary');
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, phase, toyMode, onComplete, onPlayHitSound]);

  if (!cat) return null;

  const updatePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    pointerRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      active: true,
    };
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="逗貓互動小遊戲"
      subtitle={`與 ${cat.name} 進行 30 秒追逐賽（${BREEDS[cat.breed].name}）`}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={phase === 'playing'}
              onClick={() => setToyMode('feather')}
              className={`rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                toyMode === 'feather'
                  ? 'bg-[#D97B34] text-white'
                  : 'bg-[#F3E7D8] text-[#6B5340]'
              } disabled:opacity-60`}
            >
              🎀 逗貓棒羽毛
            </button>
            <button
              type="button"
              disabled={phase === 'playing'}
              onClick={() => setToyMode('laser')}
              className={`rounded-xl px-3.5 py-1.5 text-sm font-bold transition ${
                toyMode === 'laser'
                  ? 'bg-[#D9534F] text-white'
                  : 'bg-[#F3E7D8] text-[#6B5340]'
              } disabled:opacity-60`}
            >
              🔴 雷射小紅點
            </button>
          </div>

          <div className="flex items-center gap-3 text-sm font-bold text-[#4A3728]">
            <span>⏱️ {timeLeft}s</span>
            <span>🐾 {hits} 撲抓</span>
            {combo > 1 && (
              <span className="rounded-full bg-[#FFE6C7] px-2.5 py-0.5 text-xs text-[#C25E1A]">
                {combo}x 連擊！
              </span>
            )}
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[#E5D3BD] bg-[#F7EBDC]">
          <canvas
            ref={canvasRef}
            width={560}
            height={340}
            onPointerDown={updatePointer}
            onPointerMove={updatePointer}
            className="block aspect-[560/340] w-full touch-none cursor-crosshair"
          />

          {phase === 'ready' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#FDF9F2]/85 p-5 text-center backdrop-blur-xs">
              <Sparkles className="mb-2 h-8 w-8 text-[#D97B34]" />
              <p className="text-base font-bold text-[#4A3728]">
                拖曳或滑動畫面讓 {cat.name} 追逐撲抓！
              </p>
              {cat.breed === 'tuxedo' && (
                <p className="mt-1 text-xs font-medium text-[#3B4856]">
                  🎩 賓士貓專屬加成：結算小魚乾 +30%！
                </p>
              )}
              <button
                type="button"
                onClick={() => setPhase('playing')}
                className="mt-4 rounded-2xl bg-[#D97B34] px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#C46824]"
              >
                開始 30 秒追逐！
              </button>
            </div>
          )}

          {phase === 'summary' && summary && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#FDF9F2]/92 p-5 text-center backdrop-blur-sm">
              <Trophy className="mb-2 h-9 w-9 text-[#D97B34]" />
              <h3 className="text-lg font-bold text-[#4A3728]">大豐收！{cat.name}玩得好開心</h3>
              <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-[#F4E8D8] px-3 py-2">
                  <div className="text-xs text-[#8A705C]">撲抓次數</div>
                  <div className="text-lg font-bold">{summary.hits}</div>
                </div>
                <div className="rounded-xl bg-[#F4E8D8] px-3 py-2">
                  <div className="text-xs text-[#8A705C]">最高連擊</div>
                  <div className="text-lg font-bold">{summary.maxCombo}x</div>
                </div>
                <div className="rounded-xl bg-[#FFE9CC] px-3 py-2">
                  <div className="text-xs text-[#A85D1F]">小魚乾</div>
                  <div className="text-lg font-bold text-[#C25E1A]">+{summary.fishEarned} 🐟</div>
                </div>
              </div>
              <p className="mt-2 text-xs text-[#7B624F]">親密度 +{summary.xpEarned} XP</p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setPhase('playing')}
                  className="rounded-xl bg-[#F3E7D8] px-4 py-2 text-sm font-bold text-[#4A3728] hover:bg-[#E7D4BE]"
                >
                  再玩一次
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-[#D97B34] px-5 py-2 text-sm font-bold text-white hover:bg-[#C46824]"
                >
                  回到房間
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </ModalDialog>
  );
};
