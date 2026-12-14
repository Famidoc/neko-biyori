import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Sparkles } from 'lucide-react';
import type { CatRecord, PetZone, TimeOfDay } from '../data/types';
import type { CatDisplayState } from '../engine/simulation';
import { AccessoryOverlay } from './AccessoryOverlay';

interface FloatingParticle {
  id: number;
  x: number;
  y: number;
  text: string;
  drift: number;
  tone: 'rose' | 'amber' | 'sky';
}

interface RoomStageProps {
  cat: CatRecord | null;
  displayState: CatDisplayState | null;
  timeOfDay: TimeOfDay;
  lampOn: boolean;
  placedFurniture: string[];
  onPetZone: (zone: PetZone) => {
    feedbackText: string;
    zoneOutcome: 'purr' | 'relax' | 'airplane-ears' | 'belly-trust';
  } | null;
  onOpenAdopt: () => void;
}

const DUST_SPECKS = [
  { left: '18%', top: '28%', dur: '8.5s', delay: '0s', size: 5 },
  { left: '32%', top: '42%', dur: '10s', delay: '1.2s', size: 4 },
  { left: '44%', top: '25%', dur: '9.2s', delay: '2.4s', size: 6 },
  { left: '58%', top: '38%', dur: '11s', delay: '0.6s', size: 4 },
  { left: '26%', top: '56%', dur: '9.8s', delay: '3.1s', size: 5 },
  { left: '49%', top: '52%', dur: '8.8s', delay: '1.8s', size: 4 },
];

export const RoomStage: React.FC<RoomStageProps> = ({
  cat,
  displayState,
  timeOfDay,
  lampOn,
  placedFurniture,
  onPetZone,
  onOpenAdopt,
}) => {
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [petFeedback, setPetFeedback] = useState<string | null>(null);
  const [particlesPaused, setParticlesPaused] = useState(false);
  const isPointerDownRef = useRef(false);
  const lastPetTickRef = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!petFeedback) return;
    const id = window.setTimeout(() => setPetFeedback(null), 2600);
    return () => window.clearTimeout(id);
  }, [petFeedback]);

  const spawnParticle = useCallback(
    (clientX: number, clientY: number, zone: PetZone, outcome: string) => {
      const rect = stageRef.current?.getBoundingClientRect();
      const x = rect ? clientX - rect.left : 180;
      const y = rect ? clientY - rect.top : 220;

      let text = '♥';
      let tone: FloatingParticle['tone'] = 'rose';
      if (outcome === 'airplane-ears') {
        text = '✈️ 害羞';
        tone = 'sky';
      } else if (outcome === 'belly-trust') {
        text = '💖 翻肚';
        tone = 'rose';
      } else if (zone === 'head') {
        text = Math.random() > 0.45 ? '♥' : '♪ 呼嚕';
        tone = 'rose';
      } else {
        text = '✨ 舒服';
        tone = 'amber';
      }

      const particle: FloatingParticle = {
        id: Date.now() + Math.random(),
        x,
        y,
        text,
        drift: Math.round((Math.random() - 0.5) * 34),
        tone,
      };
      setParticles((prev) => [...prev.slice(-10), particle]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => p.id !== particle.id));
      }, 1300);
    },
    [],
  );

  const triggerZone = useCallback(
    (zone: PetZone, clientX: number, clientY: number, isDrag = false) => {
      const now = Date.now();
      if (isDrag && now - lastPetTickRef.current < 560) return;
      if (!isDrag && now - lastPetTickRef.current < 180) return;
      lastPetTickRef.current = now;

      const res = onPetZone(zone);
      if (!res) return;
      setPetFeedback(res.feedbackText);
      spawnParticle(clientX, clientY, zone, res.zoneOutcome);
    },
    [onPetZone, spawnParticle],
  );

  const catBreatheClass = !displayState
    ? ''
    : displayState.pose === 'sleeping'
      ? 'nb-cat-breathe-sleep'
      : displayState.pose === 'playful'
        ? 'nb-cat-breathe-playful'
        : 'nb-cat-breathe-idle';

  return (
    <div
      ref={stageRef}
      className="relative h-full w-full select-none overflow-hidden bg-[#E7D8C5]"
      onPointerUp={() => {
        isPointerDownRef.current = false;
      }}
      onPointerCancel={() => {
        isPointerDownRef.current = false;
      }}
    >
      {/* Room background with high-priority LCP image */}
      <img
        src={`./assets/rooms/${timeOfDay}.webp`}
        alt="溫馨日式窗邊房間"
        fetchPriority="high"
        className="h-full w-full object-cover object-center transition-opacity duration-700"
      />

      {/* Night lamp-off cozy darkness */}
      {timeOfDay === 'night' && !lampOn && (
        <div
          className="pointer-events-none absolute inset-0 bg-[#0B1024]/45 transition-opacity duration-500"
          aria-hidden="true"
        />
      )}

      {/* Ambient sunlit dust particles */}
      {!particlesPaused && timeOfDay !== 'night' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {DUST_SPECKS.map((d, i) => (
            <span
              key={i}
              className="nb-dust-particle absolute rounded-full bg-[#FFF7E2]/70 blur-[0.5px]"
              style={
                {
                  left: d.left,
                  top: d.top,
                  width: d.size,
                  height: d.size,
                  '--dur': d.dur,
                  '--delay': d.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Motion pause toggle (WCAG 2.2.2) */}
      <button
        type="button"
        onClick={() => setParticlesPaused((v) => !v)}
        aria-label={particlesPaused ? '開啟房間光塵動態' : '暫停房間光塵動態'}
        title={particlesPaused ? '開啟動態光塵' : '暫停動態光塵'}
        className="absolute right-3 bottom-3 z-20 hidden items-center gap-1 rounded-full bg-[#FDF9F2]/75 px-2.5 py-1 text-[11px] font-medium text-[#6B5340] shadow-sm backdrop-blur-sm transition hover:bg-[#FDF9F2] lg:inline-flex"
      >
        {particlesPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        <span>{particlesPaused ? '開啟動態' : '暫停光塵'}</span>
      </button>

      {/* Placed Furniture Layer */}
      {placedFurniture.includes('succulent-pot') && (
        <img
          src="./assets/items/succulent-pot.webp"
          alt="窗台多肉盆栽"
          className="pointer-events-none absolute top-[41%] left-[12%] z-10 w-[16%] max-w-[118px] drop-shadow-md sm:left-[15%]"
        />
      )}

      {placedFurniture.includes('scratch-post') && (
        <img
          src="./assets/items/scratch-post.webp"
          alt="原木麻繩貓抓柱"
          className="pointer-events-none absolute right-[6%] bottom-[17%] z-10 w-[26%] max-w-[188px] drop-shadow-md sm:right-[12%]"
        />
      )}

      {placedFurniture.includes('yarn-basket') && (
        <img
          src="./assets/items/yarn-basket.webp"
          alt="暖色毛線球籃"
          className="pointer-events-none absolute bottom-[12%] left-[5%] z-10 w-[24%] max-w-[164px] drop-shadow-md sm:left-[13%]"
        />
      )}

      {placedFurniture.includes('cardboard-box') && (
        <img
          src="./assets/items/cardboard-box.webp"
          alt="秘密瓦楞紙箱"
          className={`pointer-events-none absolute z-10 drop-shadow-md transition-all duration-500 ${
            displayState?.isHidingInBox
              ? 'bottom-[11%] left-1/2 w-[48%] max-w-[260px] -translate-x-1/2'
              : 'right-[4%] bottom-[10%] w-[27%] max-w-[190px] sm:right-[21%]'
          }`}
        />
      )}

      {placedFurniture.includes('plush-cushion') && (
        <img
          src="./assets/items/plush-cushion.webp"
          alt="日系軟綿坐墊"
          className="pointer-events-none absolute bottom-[6%] left-1/2 z-10 w-[56%] max-w-[310px] -translate-x-1/2 drop-shadow-md sm:bottom-[7%]"
        />
      )}

      {/* Active Cat Stage */}
      {cat && displayState ? (
        <div
          className={`absolute left-1/2 z-20 -translate-x-1/2 transition-all duration-500 ${
            displayState.isHidingInBox
              ? 'bottom-[19%] w-[44%] max-w-[235px]'
              : 'bottom-[10%] w-[64%] max-w-[340px] sm:bottom-[11%] sm:w-[42%] lg:w-[34%] lg:max-w-[330px]'
          }`}
        >
          {/* Speech / feedback bubble */}
          <div className="pointer-events-none absolute -top-11 left-1/2 z-30 w-max max-w-[260px] -translate-x-1/2 sm:-top-12 sm:max-w-[320px]">
            <div className="rounded-2xl border border-[#E6D4BF] bg-[#FFFDF9]/92 px-3.5 py-2 text-center text-xs font-medium text-[#4A3728] shadow-md backdrop-blur-sm sm:text-sm">
              {petFeedback ?? displayState.quote}
            </div>
          </div>

          {/* Cat Sprite Container with touch-none for smooth mobile rubbing */}
          <div
            className={`relative aspect-square w-full touch-none ${
              particlesPaused ? '' : catBreatheClass
            }`}
            style={{
              transform: displayState.isChubbyOrange
                ? 'scaleX(1.10) scaleY(0.97)'
                : undefined,
              filter: displayState.hasSunlitAura
                ? 'drop-shadow(0 0 22px rgba(255, 248, 212, 0.92))'
                : 'drop-shadow(0 12px 14px rgba(58, 38, 22, 0.24))',
            }}
          >
            <img
              src={`./assets/cats/${cat.breed}/${displayState.pose}.webp`}
              alt={`${cat.name}`}
              fetchPriority="high"
              draggable={false}
              className="pointer-events-none h-full w-full object-contain"
            />

            <AccessoryOverlay
              breed={cat.breed}
              pose={displayState.pose}
              equipped={cat.equippedAccessories}
              hasNightEyes={displayState.hasNightEyes}
            />

            {/* Three interactive petting zones: head/chin, back, belly */}
            <button
              type="button"
              aria-label="摸摸貓咪頭頂與下巴"
              className="absolute top-[12%] left-[24%] h-[28%] w-[44%] cursor-grab rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-[#D97B34] active:cursor-grabbing"
              onPointerDown={(e) => {
                isPointerDownRef.current = true;
                triggerZone('head', e.clientX, e.clientY, false);
              }}
              onPointerMove={(e) => {
                if (isPointerDownRef.current) {
                  triggerZone('head', e.clientX, e.clientY, true);
                }
              }}
            />

            <button
              type="button"
              aria-label="輕撫貓咪背部"
              className="absolute top-[38%] left-[44%] h-[34%] w-[36%] cursor-grab rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-[#D97B34] active:cursor-grabbing"
              onPointerDown={(e) => {
                isPointerDownRef.current = true;
                triggerZone('back', e.clientX, e.clientY, false);
              }}
              onPointerMove={(e) => {
                if (isPointerDownRef.current) {
                  triggerZone('back', e.clientX, e.clientY, true);
                }
              }}
            />

            <button
              type="button"
              aria-label="摸摸貓咪肚子"
              className="absolute top-[46%] left-[24%] h-[30%] w-[26%] cursor-grab rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-[#D97B34] active:cursor-grabbing"
              onPointerDown={(e) => {
                isPointerDownRef.current = true;
                triggerZone('belly', e.clientX, e.clientY, false);
              }}
              onPointerMove={(e) => {
                if (isPointerDownRef.current) {
                  triggerZone('belly', e.clientX, e.clientY, true);
                }
              }}
            />
          </div>
        </div>
      ) : (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-6">
          <div className="max-w-sm rounded-3xl border border-[#E5D3BD] bg-[#FDF9F2]/92 p-6 text-center shadow-xl backdrop-blur-md">
            <Sparkles className="mx-auto mb-3 h-9 w-9 text-[#D97B34]" />
            <h2 className="text-xl font-bold text-[#4A3728]">窗邊小屋已經準備好了</h2>
            <p className="mt-2 text-sm text-[#7B624F]">
              挑選一隻與你有緣的米克斯小貓咪，開啟零壓力的療癒陪伴吧。
            </p>
            <button
              type="button"
              onClick={onOpenAdopt}
              className="mt-4 w-full rounded-2xl bg-[#D97B34] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#C56A26]"
            >
              前往領養貓咪
            </button>
          </div>
        </div>
      )}

      {/* Petting Heart / Purr Floating Particles */}
      {particles.map((p) => (
        <span
          key={p.id}
          aria-hidden="true"
          className={`nb-pet-particle pointer-events-none absolute z-30 rounded-full px-2.5 py-0.5 text-sm font-bold shadow-sm ${
            p.tone === 'rose'
              ? 'bg-[#FFE8E8]/90 text-[#C84B5A]'
              : p.tone === 'sky'
                ? 'bg-[#E9F2FA]/90 text-[#46729A]'
                : 'bg-[#FFF3DC]/90 text-[#B86A22]'
          }`}
          style={
            {
              left: p.x,
              top: p.y,
              '--drift': `${p.drift}px`,
            } as React.CSSProperties
          }
        >
          {p.text}
        </span>
      ))}
    </div>
  );
};
