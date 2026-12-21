import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Brush,
  Check,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Droplets,
  Gamepad2,
  Hand,
  Megaphone,
  Move,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { getCatAnchor } from '../data/catAnchors';
import { evaluateJumpArc, hasLocomotionSheets } from '../data/catAnimations';
import {
  MICRO_ACTION_META,
  ROOM_SPOTS,
  type CatMicroAction,
} from '../data/catBehaviors';
import { getCatGrowthInfo } from '../data/growth';
import {
  AFFECTION_BUBBLE_QUOTES,
  getIntimacyInfo,
  SOULMATE_QUOTES,
} from '../data/intimacy';
import { DEFAULT_ROOM_ID, getRoomImagePath, getRoomTheme } from '../data/rooms';
import type {
  CatPose,
  CatRecord,
  FurniturePlacement,
  LiveCatSnapshot,
  LiveSceneSnapshot,
  PetZone,
  RoomThemeId,
  TimeOfDay,
  WeatherMode,
} from '../data/types';
import type { InteractivePlayKind } from '../engine/actions';
import { MAX_STAGE_COMPANION_CATS } from '../engine/social';
import {
  ACTIVE_WINDOWSILL_SCALE,
  clampFloorBottomPctForStage,
  clampWindowsillImgX,
  DEFAULT_CAT_SILL_IMG_X,
  getCatWidthPx,
  getCompanionBaseScale,
  getCoverTransform,
  getWindowsillSpritePlacement,
  isPointOnWindowsill,
  resolveSmartFloorPlacement,
  stageToRoomImg,
  SUCCULENT_POT_IMG_X,
} from '../engine/roomProjection';
import type { CatDisplayState } from '../engine/simulation';
import type { soundEngine } from '../engine/sound';
import { AccessoryOverlay } from './AccessoryOverlay';
import { AnimatedCat } from './AnimatedCat';
import { BoxPeekOverlay } from './BoxPeekOverlay';
import { WindowWeatherOverlay } from './WindowWeatherOverlay';

interface FloatingParticle {
  id: number;
  x: number;
  y: number;
  text: string;
  drift: number;
  tone: 'rose' | 'amber' | 'sky';
}

interface PawRipple {
  id: number;
  xPct: number;
  bottomPct: number;
}

interface YarnBallState {
  active: boolean;
  xPct: number;
  bottomPct: number;
  vx: number;
  vy: number;
  spin: number;
}

type InteractionTool = 'pet' | 'ball' | 'brush' | 'treat';

interface MobileDockActions {
  onQuickFeed: () => void;
  onOpenCare: () => void;
  onOpenMinigame: () => void;
  onOpenShop: () => void;
  onOpenDiary: () => void;
}

export interface IncomingVisitorMeta {
  catId: string;
  visitorName: string;
  catName: string;
  enteredAt: number;
  isPeer?: boolean;
}

interface RoomStageProps {
  cat: CatRecord | null;
  companionCats?: CatRecord[];
  displayState: CatDisplayState | null;
  timeOfDay: TimeOfDay;
  weather?: WeatherMode;
  roomTheme?: RoomThemeId;
  lampOn: boolean;
  isVisiting?: boolean;
  guestCatId?: string;
  incomingVisitors?: IncomingVisitorMeta[];
  placedFurniture: string[];
  furnitureLayout?: Record<string, FurniturePlacement>;
  sound: typeof soundEngine;
  sidebarOpen?: boolean;
  mobileDockActions?: MobileDockActions;
  unclaimedGoalsCount?: number;
  onOpenGoals?: () => void;
  onSwitchCat?: (catId: string) => void;
  sceneSnapshotRef?: React.MutableRefObject<(() => LiveSceneSnapshot) | null>;
  onMoveFurniture?: (itemId: string, placement: FurniturePlacement) => void;
  onResetFurnitureLayout?: () => void;
  onPetZone: (zone: PetZone) => {
    feedbackText: string;
    zoneOutcome: 'purr' | 'relax' | 'airplane-ears' | 'belly-trust';
  } | null;
  onInteractivePlay: (kind: InteractivePlayKind) => {
    feedbackText: string;
    fishReward: number;
  } | null;
  onOpenAdopt: () => void;
}

const DEFAULT_FLOOR_ITEMS: Record<
  'yarn-basket' | 'plush-cushion' | 'cardboard-box' | 'scratch-post',
  {
    mobile: FurniturePlacement;
    desktop: FurniturePlacement;
    mobileWidthPct: number;
    desktopWidthPct: number;
    maxPx: number;
  }
> = {
  'yarn-basket': {
    mobile: { x: 12.5, y: 13 },
    desktop: { x: 17.5, y: 10 },
    mobileWidthPct: 0.21,
    desktopWidthPct: 0.17,
    maxPx: 156,
  },
  'plush-cushion': {
    mobile: { x: 50, y: 6 },
    desktop: { x: 50, y: 6 },
    mobileWidthPct: 0.44,
    desktopWidthPct: 0.34,
    maxPx: 290,
  },
  'cardboard-box': {
    mobile: { x: 68.5, y: 19 },
    desktop: { x: 64.5, y: 15 },
    mobileWidthPct: 0.19,
    desktopWidthPct: 0.15,
    maxPx: 175,
  },
  'scratch-post': {
    mobile: { x: 88.5, y: 14 },
    desktop: { x: 88, y: 15 },
    mobileWidthPct: 0.21,
    desktopWidthPct: 0.17,
    maxPx: 175,
  },
};

const DUST_SPECKS = [
  { left: '18%', top: '28%', dur: '8.5s', delay: '0s', size: 5 },
  { left: '32%', top: '42%', dur: '10s', delay: '1.2s', size: 4 },
  { left: '44%', top: '25%', dur: '9.2s', delay: '2.4s', size: 6 },
  { left: '58%', top: '38%', dur: '11s', delay: '0.6s', size: 4 },
  { left: '26%', top: '56%', dur: '9.8s', delay: '3.1s', size: 5 },
  { left: '49%', top: '52%', dur: '8.8s', delay: '1.8s', size: 4 },
];

const COMPANION_SLOT_PRESETS: Array<{
  surface: 'floor' | 'windowsill';
  xPct: number;
  bottomPct: number;
  sillImgX: number;
  facingRight: boolean;
}> = [
  { surface: 'windowsill', xPct: 72, bottomPct: 36, sillImgX: 840, facingRight: false },
  { surface: 'floor', xPct: 76, bottomPct: 10, sillImgX: 830, facingRight: false },
  { surface: 'floor', xPct: 24, bottomPct: 11, sillImgX: 520, facingRight: true },
  { surface: 'windowsill', xPct: 32, bottomPct: 36, sillImgX: 460, facingRight: true },
];

export const RoomStage: React.FC<RoomStageProps> = ({
  cat,
  companionCats = [],
  displayState,
  timeOfDay,
  weather = 'clear',
  roomTheme = DEFAULT_ROOM_ID,
  lampOn,
  isVisiting = false,
  guestCatId,
  incomingVisitors = [],
  placedFurniture,
  furnitureLayout,
  sound,
  sidebarOpen = true,
  mobileDockActions,
  unclaimedGoalsCount = 0,
  onOpenGoals,
  onSwitchCat,
  sceneSnapshotRef,
  onMoveFurniture,
  onResetFurnitureLayout,
  onPetZone,
  onInteractivePlay,
  onOpenAdopt,
}) => {
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [ripples, setRipples] = useState<PawRipple[]>([]);
  const [petFeedback, setPetFeedback] = useState<string | null>(null);
  const [particlesPaused, setParticlesPaused] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [arrangeMode, setArrangeMode] = useState(false);
  const [companionStates, setCompanionStates] = useState<
    Record<
      string,
      {
        surface: 'floor' | 'windowsill';
        xPct: number;
        bottomPct: number;
        sillImgX: number;
        facingRight: boolean;
        pose: CatPose;
        isMoving?: boolean;
      }
    >
  >({});
  const [draggingItem, setDraggingItem] = useState<{
    id: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    moved: boolean;
    preview: FurniturePlacement;
  } | null>(null);

  // Live stage geometry for room-image perspective projection
  const [stageSize, setStageSize] = useState({ width: 920, height: 800, viewportW: 1280 });

  // Spatial position & autonomous micro-actions
  const [catPos, setCatPos] = useState<{
    surface: 'floor' | 'windowsill';
    xPct: number;
    bottomPct: number;
    scale: number;
    sillImgX: number;
  }>({
    surface: 'floor',
    xPct: 50,
    bottomPct: 10,
    scale: 1.0,
    sillImgX: DEFAULT_CAT_SILL_IMG_X,
  });
  const [facingRight, setFacingRight] = useState(false);
  const [microAction, setMicroAction] = useState<CatMicroAction>('none');
  const [actionNonce, setActionNonce] = useState(0);
  const [cursorTiltDeg, setCursorTiltDeg] = useState(0);
  const [tailExcitedUntil, setTailExcitedUntil] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [travelVisual, setTravelVisual] = useState<{
    active: boolean;
    kind: 'walking' | 'running' | 'jumping';
    xPct: number;
    bottomPct: number;
    scale: number;
    airborneFactor: number;
    liftPct: number;
  }>({
    active: false,
    kind: 'walking',
    xPct: 50,
    bottomPct: 10,
    scale: 1.0,
    airborneFactor: 0,
    liftPct: 0,
  });

  // Interactive tool mode & progress
  const [tool, setTool] = useState<InteractionTool>('pet');
  const [toolProgress, setToolProgress] = useState(0);
  const [pointerPreview, setPointerPreview] = useState<{
    x: number;
    y: number;
    visible: boolean;
  }>({ x: 0, y: 0, visible: false });
  const [highFiveReady, setHighFiveReady] = useState(false);
  const [cuddleReady, setCuddleReady] = useState(false);
  const [cuddleQuote, setCuddleQuote] = useState(AFFECTION_BUBBLE_QUOTES[0]);
  const [ball, setBall] = useState<YarnBallState>({
    active: false,
    xPct: 50,
    bottomPct: 35,
    vx: 0,
    vy: 0,
    spin: 0,
  });

  const isPointerDownRef = useRef(false);
  const lastPetTickRef = useRef(0);
  const lastToolTickRef = useRef(0);
  const lastBallCatchRef = useRef(0);
  const lastDragEndAtRef = useRef(0);
  const lastMutualNuzzleRef = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const locomotionProgressRef = useRef(0);
  const travelAnimRef = useRef<{ rafId: number }>({ rafId: 0 });
  const travelVisualRef = useRef(travelVisual);
  travelVisualRef.current = travelVisual;
  const catSurfaceRef = useRef(catPos.surface);
  catSurfaceRef.current = catPos.surface;

  const activeGrowth = useMemo(
    () => (cat ? getCatGrowthInfo(cat) : null),
    [cat],
  );
  const isKitten = activeGrowth?.isKittenAppearance ?? false;
  const activeAnchor = cat ? getCatAnchor(cat.breed, isKitten) : null;
  const activeSizeScale = activeGrowth?.sizeScale ?? 1;
  const activeMeowPitchMult = activeGrowth?.meowPitchMult ?? 1;

  const resolvedCatWidthPx = useMemo(
    () =>
      getCatWidthPx(
        stageSize.viewportW,
        (travelVisual.active ? travelVisual.scale : catPos.scale) * activeSizeScale,
      ),
    [stageSize.viewportW, travelVisual.active, travelVisual.scale, catPos.scale, activeSizeScale],
  );

  const renderCatPos = useMemo(() => {
    if (travelVisual.active) {
      return {
        xPct: travelVisual.xPct,
        bottomPct: travelVisual.bottomPct,
        scale: travelVisual.scale,
      };
    }
    if (catPos.surface === 'windowsill' && !displayState?.isHidingInBox) {
      const clampedImgX = clampWindowsillImgX(
        catPos.sillImgX,
        stageSize.width,
        stageSize.height,
        20,
      );
      const placed = getWindowsillSpritePlacement({
        imgX: clampedImgX,
        stageW: stageSize.width,
        stageH: stageSize.height,
        spriteHeightPx: resolvedCatWidthPx,
        kind: 'cat',
      });
      return {
        xPct: placed.xPct,
        bottomPct: placed.bottomPct,
        scale: catPos.scale,
      };
    }
    return {
      xPct: catPos.xPct,
      bottomPct: catPos.bottomPct,
      scale: catPos.scale,
    };
  }, [
    travelVisual.active,
    travelVisual.xPct,
    travelVisual.bottomPct,
    travelVisual.scale,
    catPos,
    displayState?.isHidingInBox,
    stageSize.width,
    stageSize.height,
    resolvedCatWidthPx,
  ]);

  const catPosRef = useRef(renderCatPos);
  catPosRef.current = renderCatPos;
  const ballRef = useRef(ball);
  ballRef.current = ball;

  // Measure stage dimensions synchronously on mount & whenever stage or viewport resizes
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({
          width: rect.width,
          height: rect.height,
          viewportW: window.innerWidth,
        });
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const cancelTravelAnimation = useCallback(() => {
    if (travelAnimRef.current.rafId) {
      cancelAnimationFrame(travelAnimRef.current.rafId);
      travelAnimRef.current.rafId = 0;
    }
    locomotionProgressRef.current = 0;
    setTravelVisual((prev) =>
      prev.active ? { ...prev, active: false, airborneFactor: 0, liftPct: 0 } : prev,
    );
  }, []);

  useEffect(() => () => cancelTravelAnimation(), [cancelTravelAnimation]);

  // Clear transient micro-action & stale feedback when lamp state or cat changes
  useEffect(() => {
    cancelTravelAnimation();
    setMicroAction('none');
    setPetFeedback(null);
    setHighFiveReady(false);
    setBall((b) => ({ ...b, active: false }));
  }, [lampOn, cat?.id, cancelTravelAnimation]);

  // Clear feedback bubble after timeout
  useEffect(() => {
    if (!petFeedback) return;
    const id = window.setTimeout(() => setPetFeedback(null), 2600);
    return () => window.clearTimeout(id);
  }, [petFeedback]);

  // Clear micro-action after its natural duration (RAF travel completion ends its own locomotion)
  useEffect(() => {
    if (microAction === 'none') return;
    if (travelVisual.active && (microAction === 'walking' || microAction === 'running' || microAction === 'jumping')) {
      return;
    }
    const meta = MICRO_ACTION_META[microAction];
    const id = window.setTimeout(() => {
      setMicroAction('none');
    }, meta.durationMs);
    return () => window.clearTimeout(id);
  }, [microAction, actionNonce, travelVisual.active]);

  // Reset cat position cleanly when hiding in cardboard box
  useEffect(() => {
    if (displayState?.isHidingInBox) {
      cancelTravelAnimation();
      setCatPos({
        surface: 'floor',
        xPct: 50,
        bottomPct: stageSize.width < 640 ? 22.5 : 17.5,
        scale: 0.78,
        sillImgX: DEFAULT_CAT_SILL_IMG_X,
      });
      setFacingRight(false);
      setMicroAction('none');
    }
  }, [displayState?.isHidingInBox, stageSize.width, cancelTravelAnimation]);

  // Initialize and gently animate companion / visitor cats (up to MAX_STAGE_COMPANION_CATS)
  useEffect(() => {
    setCompanionStates((prev) => {
      const next: typeof prev = {};
      companionCats.slice(0, MAX_STAGE_COMPANION_CATS).forEach((comp, idx) => {
        if (prev[comp.id]) {
          next[comp.id] = prev[comp.id];
        } else {
          const slot = COMPANION_SLOT_PRESETS[idx % COMPANION_SLOT_PRESETS.length];
          next[comp.id] = {
            ...slot,
            pose: lampOn ? 'idle' : 'sleeping',
          };
        }
      });
      return next;
    });
  }, [companionCats, lampOn]);

  useEffect(() => {
    if (companionCats.length === 0 || particlesPaused || !lampOn) return;
    const id = window.setInterval(() => {
      const visible = companionCats.slice(0, MAX_STAGE_COMPANION_CATS);
      const picked = visible[Math.floor(Math.random() * visible.length)];
      if (!picked) return;
      setCompanionStates((prev) => {
        const cur = prev[picked.id];
        if (!cur) return prev;
        const roll = Math.random();
        if (roll < 0.45) {
          const poses: CatPose[] = ['idle', 'happy', 'sleeping'];
          return {
            ...prev,
            [picked.id]: { ...cur, pose: poses[Math.floor(Math.random() * poses.length)] },
          };
        }
        if (cur.surface === 'windowsill') {
          const nextImgX = 440 + Math.round(Math.random() * 440);
          window.setTimeout(() => {
            setCompanionStates((p) =>
              p[picked.id] ? { ...p, [picked.id]: { ...p[picked.id], isMoving: false } } : p,
            );
          }, 1100);
          return {
            ...prev,
            [picked.id]: {
              ...cur,
              sillImgX: nextImgX,
              facingRight: nextImgX > cur.sillImgX,
              pose: 'idle',
              isMoving: true,
            },
          };
        }
        const nextX = 20 + Math.round(Math.random() * 58);
        window.setTimeout(() => {
          setCompanionStates((p) =>
            p[picked.id] ? { ...p, [picked.id]: { ...p[picked.id], isMoving: false } } : p,
          );
        }, 1100);
        return {
          ...prev,
          [picked.id]: {
            ...cur,
            xPct: nextX,
            bottomPct: 9 + Math.round(Math.random() * 4),
            facingRight: nextX > cur.xPct,
            pose: 'idle',
            isMoving: true,
          },
        };
      });
    }, 11500);
    return () => window.clearInterval(id);
  }, [companionCats, particlesPaused, lampOn]);

  const catIntimacyLevel = useMemo(
    () => (cat ? getIntimacyInfo(cat.intimacyXp).level : 1),
    [cat],
  );

  // High-five timeout if owner doesn't tap within 4.5s
  useEffect(() => {
    if (!highFiveReady) return;
    const id = window.setTimeout(() => setHighFiveReady(false), 4500);
    return () => window.clearTimeout(id);
  }, [highFiveReady]);

  // Lv.8+ active cuddle solicitation bubble (gentle periodic affection prompt)
  useEffect(() => {
    if (
      isVisiting ||
      !cat ||
      catIntimacyLevel < 8 ||
      !lampOn ||
      !displayState ||
      displayState.pose === 'sleeping' ||
      displayState.isHidingInBox ||
      highFiveReady ||
      tool !== 'pet' ||
      particlesPaused
    ) {
      setCuddleReady(false);
      return;
    }

    let dismissId = 0;
    let intervalId = 0;
    const triggerCuddle = () => {
      setCuddleQuote(
        AFFECTION_BUBBLE_QUOTES[Math.floor(Math.random() * AFFECTION_BUBBLE_QUOTES.length)],
      );
      setCuddleReady(true);
      window.clearTimeout(dismissId);
      dismissId = window.setTimeout(() => setCuddleReady(false), 14_000);
    };

    const initialDelay = window.setTimeout(() => {
      triggerCuddle();
      intervalId = window.setInterval(triggerCuddle, 45_000);
    }, 20_000);

    return () => {
      window.clearTimeout(initialDelay);
      window.clearInterval(intervalId);
      window.clearTimeout(dismissId);
    };
  }, [
    cat,
    catIntimacyLevel,
    lampOn,
    displayState,
    highFiveReady,
    tool,
    particlesPaused,
  ]);

  // Expire excited tail wagging cleanly
  useEffect(() => {
    if (tailExcitedUntil <= Date.now()) return;
    const wait = tailExcitedUntil - Date.now() + 20;
    const id = window.setTimeout(() => setNowTick(Date.now()), wait);
    return () => window.clearTimeout(id);
  }, [tailExcitedUntil]);

  const spawnParticle = useCallback(
    (clientX: number, clientY: number, text: string, tone: FloatingParticle['tone']) => {
      const rect = stageRef.current?.getBoundingClientRect();
      const x = rect ? clientX - rect.left : 180;
      const y = rect ? clientY - rect.top : 220;

      const particle: FloatingParticle = {
        id: Date.now() + Math.random(),
        x,
        y,
        text,
        drift: Math.round((Math.random() - 0.5) * 38),
        tone,
      };
      setParticles((prev) => [...prev.slice(-12), particle]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => p.id !== particle.id));
      }, 1300);
    },
    [],
  );

  const spawnParticleAtStagePct = useCallback(
    (xPct: number, bottomPct: number, text: string, tone: FloatingParticle['tone']) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + (rect.width * xPct) / 100;
      const cy = rect.bottom - (rect.height * bottomPct) / 100 - 80;
      spawnParticle(cx, cy, text, tone);
    },
    [spawnParticle],
  );

  const triggerMicroAction = useCallback((action: CatMicroAction, quoteOverride?: string) => {
    setMicroAction(action);
    setActionNonce((n) => n + 1);
    if (action !== 'none') {
      setPetFeedback(quoteOverride ?? MICRO_ACTION_META[action].quote);
    }
  }, []);

  const startTravelAnimation = useCallback(
    ({
      kind,
      startX,
      startBottom,
      startScale,
      endX,
      endBottom,
      endScale,
      durationMs,
      arcHeightPct,
      arrivalAction = 'none',
      quoteOverride,
      facingRightOverride,
    }: {
      kind: 'walking' | 'running' | 'jumping';
      startX: number;
      startBottom: number;
      startScale: number;
      endX: number;
      endBottom: number;
      endScale: number;
      durationMs: number;
      arcHeightPct?: number;
      arrivalAction?: CatMicroAction;
      quoteOverride?: string;
      facingRightOverride?: boolean;
    }) => {
      cancelTravelAnimation();
      if (particlesPaused) {
        if (facingRightOverride !== undefined) {
          setFacingRight(facingRightOverride);
        }
        if (arrivalAction !== 'none') {
          triggerMicroAction(arrivalAction, quoteOverride);
        } else {
          setMicroAction('none');
        }
        return;
      }

      const startAt = performance.now();
      locomotionProgressRef.current = 0;
      setTravelVisual({
        active: true,
        kind,
        xPct: startX,
        bottomPct: startBottom,
        scale: startScale,
        airborneFactor: 0,
        liftPct: 0,
      });

      const tick = (now: number) => {
        const elapsed = now - startAt;
        const p = Math.max(0, Math.min(1, elapsed / Math.max(1, durationMs)));
        locomotionProgressRef.current = p;

        if (kind === 'jumping') {
          const pt = evaluateJumpArc({
            startX,
            startBottom,
            startScale,
            endX,
            endBottom,
            endScale,
            progress: p,
            arcHeightPct,
          });
          setTravelVisual({
            active: true,
            kind,
            xPct: pt.xPct,
            bottomPct: pt.bottomPct,
            scale: pt.scale,
            airborneFactor: pt.airborneFactor,
            liftPct: pt.liftPct,
          });
        } else {
          const eased =
            kind === 'running'
              ? 1 - Math.pow(1 - p, 2.1)
              : p < 0.5
                ? 2 * p * p
                : 1 - Math.pow(-2 * p + 2, 2) / 2;
          setTravelVisual({
            active: true,
            kind,
            xPct: startX + (endX - startX) * eased,
            bottomPct: startBottom + (endBottom - startBottom) * eased,
            scale: startScale + (endScale - startScale) * eased,
            airborneFactor: 0,
            liftPct: 0,
          });
        }

        if (p < 1) {
          travelAnimRef.current.rafId = requestAnimationFrame(tick);
        } else {
          travelAnimRef.current.rafId = 0;
          locomotionProgressRef.current = 0;
          setTravelVisual((prev) => ({
            ...prev,
            active: false,
            xPct: endX,
            bottomPct: endBottom,
            scale: endScale,
            airborneFactor: 0,
            liftPct: 0,
          }));
          if (facingRightOverride !== undefined) {
            setFacingRight(facingRightOverride);
          }
          if (arrivalAction !== 'none') {
            triggerMicroAction(arrivalAction, quoteOverride);
          } else {
            setMicroAction('none');
          }
        }
      };

      travelAnimRef.current.rafId = requestAnimationFrame(tick);
    },
    [cancelTravelAnimation, particlesPaused, triggerMicroAction],
  );

  const moveCatTo = useCallback(
    (
      target: { xPct: number; bottomPct: number; scale: number },
      arrivalAction: CatMicroAction = 'none',
      jumpOrMode: boolean | 'walk' | 'run' | 'jump' = false,
      quoteOverride?: string,
      facingRightOverride?: boolean,
    ) => {
      const cur = catPosRef.current;
      const wasOnWindowsill = catSurfaceRef.current === 'windowsill';
      const clampedX = Math.max(10, Math.min(90, target.xPct));
      const dx = clampedX - cur.xPct;
      const distPct = Math.hypot(dx, target.bottomPct - cur.bottomPct);

      if (facingRightOverride !== undefined) {
        setFacingRight(facingRightOverride);
      } else if (Math.abs(dx) > 3) {
        setFacingRight(dx > 0);
      }

      const kind: 'walking' | 'running' | 'jumping' =
        jumpOrMode === true || jumpOrMode === 'jump' || wasOnWindowsill
          ? 'jumping'
          : jumpOrMode === 'run' || Math.abs(dx) >= 30
            ? 'running'
            : 'walking';

      setCatPos((prev) => ({
        ...prev,
        surface: 'floor',
        xPct: clampedX,
        bottomPct: target.bottomPct,
        scale: target.scale,
      }));

      const durationMs =
        kind === 'jumping'
          ? 780
          : kind === 'running'
            ? Math.round(Math.max(420, Math.min(820, distPct * 14)))
            : Math.round(Math.max(520, Math.min(1350, distPct * 24)));

      triggerMicroAction(kind, quoteOverride);
      startTravelAnimation({
        kind,
        startX: cur.xPct,
        startBottom: cur.bottomPct,
        startScale: cur.scale,
        endX: clampedX,
        endBottom: target.bottomPct,
        endScale: target.scale,
        durationMs,
        arrivalAction,
        quoteOverride,
        facingRightOverride,
      });
    },
    [startTravelAnimation, triggerMicroAction],
  );

  const moveCatToWindowsill = useCallback(
    (
      targetImgX: number,
      arrivalAction: CatMicroAction = 'none',
      quoteOverride?: string,
      facingRightOverride?: boolean,
    ) => {
      const cur = catPosRef.current;
      const sillScale = ACTIVE_WINDOWSILL_SCALE;
      const clampedImgX = clampWindowsillImgX(targetImgX, stageSize.width, stageSize.height, 20);
      const sillWidthPx = getCatWidthPx(stageSize.viewportW, sillScale * activeSizeScale);
      const placed = getWindowsillSpritePlacement({
        imgX: clampedImgX,
        stageW: stageSize.width,
        stageH: stageSize.height,
        spriteHeightPx: sillWidthPx,
        kind: 'cat',
      });
      const dx = placed.xPct - cur.xPct;
      if (facingRightOverride !== undefined) {
        setFacingRight(facingRightOverride);
      } else if (Math.abs(dx) > 3) {
        setFacingRight(dx > 0);
      }
      setCatPos({
        surface: 'windowsill',
        xPct: placed.xPct,
        bottomPct: placed.bottomPct,
        scale: sillScale,
        sillImgX: clampedImgX,
      });

      triggerMicroAction('jumping', quoteOverride);
      startTravelAnimation({
        kind: 'jumping',
        startX: cur.xPct,
        startBottom: cur.bottomPct,
        startScale: cur.scale,
        endX: placed.xPct,
        endBottom: placed.bottomPct,
        endScale: sillScale,
        durationMs: 780,
        arrivalAction,
        quoteOverride,
        facingRightOverride,
      });
    },
    [stageSize.width, stageSize.height, stageSize.viewportW, activeSizeScale, startTravelAnimation, triggerMicroAction],
  );

  // Autonomous life loop: stroll, jump to windowsill, knead cushion, scratch post, stretch, groom, yawn
  useEffect(() => {
    if (!cat || !displayState) return;
    if (
      displayState.pose === 'sleeping' ||
      displayState.isHidingInBox ||
      tool !== 'pet' ||
      ball.active ||
      highFiveReady
    ) {
      return;
    }

    const scheduleNext = () => {
      const delay = 8500 + Math.random() * 5500;
      return window.setTimeout(() => {
        if (isPointerDownRef.current || ballRef.current.active) return;

        const roll = Math.random();
        if (roll < 0.22) {
          triggerMicroAction('stretch');
        } else if (roll < 0.42) {
          triggerMicroAction('groom');
        } else if (roll < 0.56) {
          triggerMicroAction('yawn');
        } else if (roll < 0.72) {
          const spotIds = ['center', 'left-sun', 'right-floor'] as const;
          const pick = ROOM_SPOTS[spotIds[Math.floor(Math.random() * spotIds.length)]];
          moveCatTo(pick, 'none', false);
        } else if (roll < 0.84) {
          const sillImgX = 770 + Math.round(Math.random() * 80);
          moveCatToWindowsill(sillImgX, 'none', '「跳上窗台看看外面的雲朵和樹葉♪」');
        } else if (placedFurniture.includes('plush-cushion') && roll < 0.92) {
          const cushionPos = getFloorPlacement('plush-cushion');
          moveCatTo(
            { xPct: cushionPos.x, bottomPct: Math.max(8, cushionPos.y + 3), scale: 1.0 },
            'knead',
            false,
          );
        } else if (placedFurniture.includes('scratch-post')) {
          const scratchTarget = getScratchPostCatTarget();
          moveCatTo(
            scratchTarget,
            'scratch-post',
            false,
            undefined,
            scratchTarget.facingRight,
          );
          sound.playScratch();
        } else {
          triggerMicroAction('knead');
        }
      }, delay);
    };

    const timerId = scheduleNext();
    return () => window.clearTimeout(timerId);
  }, [
    cat,
    displayState,
    tool,
    ball.active,
    highFiveReady,
    placedFurniture,
    moveCatTo,
    moveCatToWindowsill,
    stageSize.width,
    triggerMicroAction,
    sound,
    actionNonce,
  ]);

  // 2D Physics loop for Yarn Ball chasing
  useEffect(() => {
    if (!ball.active || !cat) return;

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const b = { ...ballRef.current };
      if (!b.active) return;

      // Gravity & motion in percentage space
      b.vy -= 145 * dt;
      b.xPct += b.vx * dt;
      b.bottomPct += b.vy * dt;
      b.spin += b.vx * dt * 8;

      if (b.xPct < 8) {
        b.xPct = 8;
        b.vx = Math.abs(b.vx) * 0.82;
      } else if (b.xPct > 92) {
        b.xPct = 92;
        b.vx = -Math.abs(b.vx) * 0.82;
      }

      if (b.bottomPct < 10) {
        b.bottomPct = 10;
        if (Math.abs(b.vy) > 18) {
          b.vy = Math.abs(b.vy) * 0.64;
          b.vx *= 0.88;
        } else {
          b.vy = 0;
          b.vx *= 0.94;
        }
      }

      // Cat chases the ball horizontally (pause horizontal push while mid-catch jump arc plays)
      const c = catPosRef.current;
      const isJumpCatching = travelVisualRef.current.active && travelVisualRef.current.kind === 'jumping';
      const dx = b.xPct - c.xPct;
      if (!isJumpCatching && Math.abs(dx) > 2.2) {
        const dir = Math.sign(dx);
        const speed = 46; // % per sec
        const nextX = Math.max(16, Math.min(84, c.xPct + dir * speed * dt));
        setFacingRight(dir > 0);
        setCatPos((prev) => ({
          ...prev,
          surface: 'floor',
          xPct: nextX,
          bottomPct: 11,
          scale: 1.0,
        }));
        if (microAction !== 'running' && microAction !== 'jumping') {
          setMicroAction('running');
        }
      }

      // Catch & bat back check
      const distX = Math.abs(b.xPct - catPosRef.current.xPct);
      if (distX < 9.5 && b.bottomPct < 27 && now - lastBallCatchRef.current > 1500) {
        lastBallCatchRef.current = now;
        b.vy = 62 + Math.random() * 20;
        b.vx = (Math.random() > 0.5 ? 1 : -1) * (24 + Math.random() * 26);
        sound.playBounce();
        sound.playMeow(1.18 * activeMeowPitchMult);
        triggerMicroAction('jumping', '「喵哈哈！接到毛線球拍回去給你！」');
        startTravelAnimation({
          kind: 'jumping',
          startX: c.xPct,
          startBottom: 11,
          startScale: 1.0,
          endX: c.xPct,
          endBottom: 11,
          endScale: 1.0,
          durationMs: 680,
          arcHeightPct: 15,
        });
        const res = onInteractivePlay('ball-catch');
        const fishText = res && res.fishReward > 0 ? ` +${res.fishReward}🐟` : '';
        spawnParticleAtStagePct(b.xPct, b.bottomPct + 8, `🧶 撲抓！${fishText}`, 'amber');
      }

      // Gently settle ball if stationary for long
      if (b.bottomPct <= 10.5 && Math.abs(b.vx) < 1.8 && Math.abs(b.vy) < 1.8) {
        b.vx = 0;
        b.vy = 0;
      }

      ballRef.current = b;
      setBall(b);
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [ball.active, cat, microAction, sound, triggerMicroAction, spawnParticleAtStagePct, onInteractivePlay, activeMeowPitchMult]);

  const launchBall = useCallback(
    (xPct: number, bottomPct: number) => {
      const clampedX = Math.max(14, Math.min(86, xPct));
      const clampedBottom = Math.max(18, Math.min(72, bottomPct));
      const vx = (clampedX < 50 ? 1 : -1) * (22 + Math.random() * 24);
      const next: YarnBallState = {
        active: true,
        xPct: clampedX,
        bottomPct: clampedBottom,
        vx,
        vy: 28,
        spin: 0,
      };
      ballRef.current = next;
      setBall(next);
      sound.playBounce();
      setPetFeedback('「喔喔！有會彈跳的毛線球！」');
    },
    [sound],
  );

  const triggerZone = useCallback(
    (zone: PetZone, clientX: number, clientY: number, isDrag = false) => {
      const now = Date.now();
      if (isDrag && now - lastPetTickRef.current < 560) return;
      if (!isDrag && now - lastPetTickRef.current < 180) return;
      lastPetTickRef.current = now;

      const res = onPetZone(zone);
      if (!res) return;
      const soulmateText =
        catIntimacyLevel >= 5 && res.zoneOutcome !== 'airplane-ears' && Math.random() < 0.32
          ? SOULMATE_QUOTES[Math.floor(Math.random() * SOULMATE_QUOTES.length)]
          : res.feedbackText;
      setPetFeedback(soulmateText);

      if (res.zoneOutcome === 'airplane-ears') {
        triggerMicroAction('startle', res.feedbackText);
        spawnParticle(clientX, clientY, '✈️ 害羞', 'sky');
      } else if (res.zoneOutcome === 'belly-trust') {
        triggerMicroAction('nuzzle', soulmateText);
        spawnParticle(clientX, clientY, '💖 翻肚', 'rose');
      } else if (zone === 'head') {
        triggerMicroAction('nuzzle', soulmateText);
        spawnParticle(clientX, clientY, Math.random() > 0.45 ? '♥' : '♪ 呼嚕', 'rose');
      } else {
        triggerMicroAction('nuzzle', soulmateText);
        spawnParticle(clientX, clientY, '✨ 舒服', 'amber');
      }

      if (catIntimacyLevel >= 5 && res.zoneOutcome !== 'airplane-ears') {
        spawnParticle(
          clientX + (Math.random() > 0.5 ? 24 : -24),
          clientY - 14,
          Math.random() > 0.5 ? '💕' : '✨',
          'rose',
        );
      }
    },
    [catIntimacyLevel, onPetZone, spawnParticle, triggerMicroAction],
  );

  const handleInteractiveToolOverCat = useCallback(
    (clientX: number, clientY: number) => {
      if (tool !== 'brush' && tool !== 'treat') return;
      const now = Date.now();
      if (now - lastToolTickRef.current < 150) return;
      lastToolTickRef.current = now;

      if (tool === 'treat') {
        if (microAction !== 'chomp') {
          setMicroAction('chomp');
          setActionNonce((n) => n + 1);
          setPetFeedback('「啊姆啊姆⋯⋯好好吃的肉泥！」');
        }
      } else if (microAction !== 'nuzzle') {
        setMicroAction('nuzzle');
        setActionNonce((n) => n + 1);
        setPetFeedback('「呼嚕嚕⋯⋯梳毛好舒服喔♪」');
      }

      setToolProgress((prev) => {
        const next = Math.min(100, prev + 22);
        if (next >= 100) {
          if (tool === 'brush') {
            sound.playPurr(true);
            const res = onInteractivePlay('hand-brush');
            const fishText = res && res.fishReward > 0 ? ` +${res.fishReward}🐟` : '';
            spawnParticle(clientX, clientY, `✨ 蓬鬆亮晶晶${fishText}`, 'sky');
            if (res) setPetFeedback(res.feedbackText);
          } else {
            sound.playEat();
            spawnParticle(clientX, clientY, '🍤 幸福完食！', 'amber');
            const res = onInteractivePlay('hand-feed');
            if (res) setPetFeedback(res.feedbackText);
          }
          return 0;
        }
        spawnParticle(
          clientX,
          clientY,
          tool === 'brush' ? '✨' : '🍤',
          tool === 'brush' ? 'sky' : 'amber',
        );
        return next;
      });
    },
    [tool, microAction, sound, spawnParticle, onInteractivePlay],
  );

  const handleStageBackgroundClick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!cat || !displayState || displayState.isHidingInBox) return;
    // Ignore clicks originating on interactive buttons
    if ((e.target as HTMLElement).closest('button')) return;

    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;

    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const bottomPct = ((rect.bottom - e.clientY) / rect.height) * 100;

    if (tool === 'ball') {
      launchBall(xPct, bottomPct);
      return;
    }

    if (tool !== 'pet') return;

    // Spawn paw ripple at tap spot
    const ripple: PawRipple = {
      id: Date.now() + Math.random(),
      xPct,
      bottomPct,
    };
    setRipples((prev) => [...prev.slice(-4), ripple]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== ripple.id));
    }, 950);

    // Windowsill band vs wooden floor (projected from 1600x900 room perspective)
    if (isPointOnWindowsill(xPct, bottomPct, stageSize.width, stageSize.height)) {
      const { imgX } = stageToRoomImg(xPct, bottomPct, stageSize.width, stageSize.height);
      sound.playBounce();
      moveCatToWindowsill(imgX, 'none', '「咻！穩穩跳上窗台陪你看風景～」');
    } else {
      const floorScale = bottomPct > 13 ? 0.92 : 1.0;
      const targetBottom = clampFloorBottomPctForStage(
        xPct,
        bottomPct,
        stageSize.width,
        stageSize.height,
        getCatWidthPx(stageSize.viewportW, floorScale * activeSizeScale),
      );
      moveCatTo(
        { xPct, bottomPct: targetBottom, scale: floorScale },
        'nuzzle',
        false,
        '「噠噠噠！主人叫我嗎？」',
      );
      sound.playPop();
    }
  };

  const handleCallCat = () => {
    if (!cat) return;
    setBall((b) => ({ ...b, active: false }));
    setTool('pet');
    sound.playCall();
    sound.playMeow(activeMeowPitchMult);
    const wasHigh = catPosRef.current.bottomPct > 25 || catSurfaceRef.current === 'windowsill';
    moveCatTo(
      ROOM_SPOTS.center,
      'call-wave',
      wasHigh ? 'jump' : 'run',
      `「喵！${cat.name}跑過來跟你揮手打招呼♪」`,
    );
    onInteractivePlay('call');
  };

  const handleStartHighFive = () => {
    if (!cat) return;
    setBall((b) => ({ ...b, active: false }));
    setTool('pet');
    moveCatTo(ROOM_SPOTS.center, 'none', catPosRef.current.bottomPct > 25);
    setHighFiveReady(true);
    sound.playMeow(1.1 * activeMeowPitchMult);
    setPetFeedback('「來擊掌吧！快點擊我的肉球手手 🐾」');
  };

  const handleConfirmHighFive = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setHighFiveReady(false);
    sound.playHighFive();
    triggerMicroAction('highfive');
    const res = onInteractivePlay('highfive');
    const fishText = res && res.fishReward > 0 ? ` +${res.fishReward}🐟` : '';
    spawnParticle(e.clientX, e.clientY, `✋ 擊掌成功！${fishText}`, 'amber');
    if (res) setPetFeedback(res.feedbackText);
  };

  const handleConfirmCuddle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setCuddleReady(false);
    sound.playPurr(true);
    sound.playCoin();
    triggerMicroAction('nuzzle', cuddleQuote);
    const res = onInteractivePlay('cuddle-request');
    const fishText = res && res.fishReward > 0 ? ` +${res.fishReward}🐟` : '';
    spawnParticle(e.clientX, e.clientY, `💖 貼貼撒嬌！${fishText}`, 'rose');
    if (res) setPetFeedback(res.feedbackText);
  };

  // Resolve effective pose & body animation class
  const isInsideBox = Boolean(
    displayState &&
      (displayState.isHidingInBox || microAction === 'box-peek') &&
      placedFurniture.includes('cardboard-box'),
  );

  const isUsingLocomotionSheet = Boolean(
    cat &&
      (microAction === 'walking' || microAction === 'running' || microAction === 'jumping') &&
      hasLocomotionSheets(cat.breed, isKitten),
  );

  const effectivePose: CatPose = useMemo(() => {
    if (!displayState) return 'idle';
    if (microAction === 'box-peek') return 'idle';
    if (microAction === 'sniff') return 'idle';
    if (
      microAction === 'jumping' ||
      microAction === 'running' ||
      microAction === 'highfive' ||
      microAction === 'scratch-post'
    ) {
      return 'playful';
    }
    if (microAction === 'chomp') return 'eating';
    if (
      microAction === 'groom' ||
      microAction === 'knead' ||
      microAction === 'nuzzle' ||
      microAction === 'stretch'
    ) {
      return 'happy';
    }
    if (microAction === 'yawn') return 'happy';
    return displayState.pose;
  }, [displayState, microAction]);

  const catAnimClass = useMemo(() => {
    if (particlesPaused || !displayState) return '';
    if (isUsingLocomotionSheet) return '';
    switch (microAction) {
      case 'box-peek':
        return 'nb-cat-box-peek';
      case 'walking':
        return 'nb-cat-walk-bob';
      case 'running':
        return 'nb-cat-run-bob';
      case 'jumping':
        return 'nb-cat-jump';
      case 'stretch':
        return 'nb-cat-stretch';
      case 'groom':
        return 'nb-cat-groom';
      case 'knead':
        return 'nb-cat-knead';
      case 'yawn':
        return 'nb-cat-yawn';
      case 'nuzzle':
        return 'nb-cat-nuzzle';
      case 'sniff':
        return 'nb-cat-sniff';
      case 'startle':
        return 'nb-cat-startle';
      case 'chomp':
        return 'nb-cat-chomp';
      case 'highfive':
        return 'nb-cat-highfive';
      case 'scratch-post':
        return 'nb-cat-scratch';
      case 'call-wave':
        return 'nb-cat-nuzzle';
      default:
        return displayState.pose === 'sleeping'
          ? 'nb-cat-breathe-sleep'
          : displayState.pose === 'playful'
            ? 'nb-cat-breathe-playful'
            : 'nb-cat-breathe-idle';
    }
  }, [particlesPaused, displayState, microAction]);

  const incomingVisitorMap = useMemo(
    () => new Map(incomingVisitors.map((v) => [v.catId, v])),
    [incomingVisitors],
  );

  const resolvedCompanions = useMemo(() => {
    return companionCats.slice(0, MAX_STAGE_COMPANION_CATS).map((comp, idx) => {
      const fallbackSlot = COMPANION_SLOT_PRESETS[idx % COMPANION_SLOT_PRESETS.length];
      const st = companionStates[comp.id] ?? {
        ...fallbackSlot,
        pose: lampOn ? 'idle' : 'sleeping',
      };
      const growth = getCatGrowthInfo(comp);
      const baseScale = getCompanionBaseScale(st.surface);
      const scale = baseScale * growth.sizeScale;
      const widthPx = getCatWidthPx(stageSize.viewportW, scale);
      let xPct = st.xPct;
      let bottomPct = st.bottomPct;
      let sillImgX: number | undefined;
      if (st.surface === 'windowsill') {
        const clampedX = clampWindowsillImgX(st.sillImgX, stageSize.width, stageSize.height, 14);
        sillImgX = clampedX;
        const placed = getWindowsillSpritePlacement({
          imgX: clampedX,
          stageW: stageSize.width,
          stageH: stageSize.height,
          spriteHeightPx: widthPx,
          kind: 'cat',
        });
        xPct = placed.xPct;
        bottomPct = placed.bottomPct;
      }
      const effectiveCompPose: CatPose = !lampOn ? 'sleeping' : st.pose;
      return {
        cat: comp,
        surface: st.surface,
        sillImgX,
        xPct,
        bottomPct,
        scale,
        widthPx,
        isKitten: growth.isKittenAppearance,
        meowPitchMult: growth.meowPitchMult,
        facingRight: st.facingRight,
        pose: effectiveCompPose,
        isMoving: Boolean(st.isMoving) && lampOn,
        hasNightEyes: comp.breed === 'black' && timeOfDay === 'night' && !lampOn,
      };
    });
  }, [companionCats, companionStates, stageSize.width, stageSize.height, stageSize.viewportW, lampOn, timeOfDay]);

  // Mutual nuzzle heart spark when active cat approaches a companion on the same surface
  useEffect(() => {
    if (!cat || !displayState || !lampOn || displayState.pose === 'sleeping' || isInsideBox) return;
    const now = Date.now();
    if (now - lastMutualNuzzleRef.current < 14_000) return;
    const nearby = resolvedCompanions.find(
      (c) =>
        c.surface === catPos.surface && Math.abs(c.xPct - renderCatPos.xPct) < 13,
    );
    if (nearby) {
      lastMutualNuzzleRef.current = now;
      sound.playPurr();
      const isGuestPlaydate =
        (isVisiting && guestCatId && nearby.cat.id === guestCatId) ||
        incomingVisitorMap.has(nearby.cat.id);
      spawnParticleAtStagePct(
        (nearby.xPct + renderCatPos.xPct) / 2,
        renderCatPos.bottomPct + 12,
        isGuestPlaydate ? '💕 兩家貓咪交朋友' : '💕 互蹭打招呼',
        'rose',
      );
      setPetFeedback(
        isGuestPlaydate
          ? `「${cat.name}和來作客的 ${nearby.cat.name} 輕輕碰鼻子交朋友💕」`
          : `「${cat.name}和 ${nearby.cat.name} 輕輕碰鼻子打招呼💕」`,
      );
    }
  }, [
    cat,
    displayState,
    lampOn,
    isInsideBox,
    isVisiting,
    guestCatId,
    incomingVisitorMap,
    resolvedCompanions,
    catPos.surface,
    renderCatPos.xPct,
    renderCatPos.bottomPct,
    sound,
    spawnParticleAtStagePct,
  ]);

  const moodBadge = useMemo(() => {
    if (microAction !== 'none') return MICRO_ACTION_META[microAction].badge;
    if (displayState?.pose === 'sleeping') return 'Zzz';
    return null;
  }, [microAction, displayState?.pose]);

  // Live floor & windowsill furniture placement resolver + pixel-calibrated cat targets
  const getFloorItemSizePx = useCallback(
    (id: keyof typeof DEFAULT_FLOOR_ITEMS) => {
      const spec = DEFAULT_FLOOR_ITEMS[id];
      const pct = stageSize.width < 640 ? spec.mobileWidthPct : spec.desktopWidthPct;
      return Math.min(spec.maxPx, stageSize.width * pct);
    },
    [stageSize.width],
  );

  const getFloorPlacement = useCallback(
    (id: keyof typeof DEFAULT_FLOOR_ITEMS): FurniturePlacement => {
      if (draggingItem && draggingItem.id === id) {
        return draggingItem.preview;
      }
      const base = resolveSmartFloorPlacement(
        id,
        placedFurniture,
        furnitureLayout,
        stageSize.width < 640,
      );
      const clampedX = Math.max(8, Math.min(92, base.x));
      const maxFloor = clampFloorBottomPctForStage(
        clampedX,
        40,
        stageSize.width,
        stageSize.height,
        getFloorItemSizePx(id),
      );
      return {
        x: clampedX,
        y: Math.max(4, Math.min(maxFloor, base.y)),
      };
    },
    [
      draggingItem,
      placedFurniture,
      furnitureLayout,
      stageSize.width,
      stageSize.height,
      getFloorItemSizePx,
    ],
  );

  const livePotImgX = useMemo(() => {
    if (draggingItem?.id === 'succulent-pot') {
      return draggingItem.preview.x;
    }
    const rawX = furnitureLayout?.['succulent-pot']?.x ?? SUCCULENT_POT_IMG_X;
    return clampWindowsillImgX(rawX, stageSize.width, stageSize.height, 8);
  }, [draggingItem, furnitureLayout, stageSize.width, stageSize.height]);

  const getScratchPostCatTarget = useCallback(() => {
    const postPos = getFloorPlacement('scratch-post');
    const postWpx = getFloorItemSizePx('scratch-post');
    const catScale = 0.88;
    const catWpx = getCatWidthPx(stageSize.viewportW, catScale * activeSizeScale);
    // Exact pixel reach: cat paws extend ~24% of cat sprite width toward the rope column
    const offsetPct =
      ((catWpx * 0.24 + postWpx * 0.12) / Math.max(1, stageSize.width)) * 100;
    const standOnLeft = postPos.x >= 28;
    return {
      xPct: standOnLeft ? postPos.x - offsetPct : postPos.x + offsetPct,
      bottomPct: Math.max(8, Math.min(20, postPos.y - 1)),
      scale: catScale,
      facingRight: standOnLeft,
    };
  }, [getFloorPlacement, getFloorItemSizePx, stageSize.viewportW, stageSize.width, activeSizeScale]);

  const getSniffPotCatTarget = useCallback(() => {
    const standRight = livePotImgX <= 740;
    return {
      imgX: standRight ? livePotImgX + 115 : livePotImgX - 115,
      facingRight: !standRight,
    };
  }, [livePotImgX]);

  const startFurnitureDrag = (
    id: string,
    currentPlacement: FurniturePlacement,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    e.stopPropagation();
    if (isVisiting) return;
    if (displayState?.isHidingInBox && id === 'cardboard-box') return;
    if (tool !== 'pet' && !arrangeMode) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    setDraggingItem({
      id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      preview: currentPlacement,
    });
  };

  const moveFurnitureDrag = (
    id: string,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (!draggingItem || draggingItem.id !== id || draggingItem.pointerId !== e.pointerId) {
      return;
    }
    const dist = Math.hypot(
      e.clientX - draggingItem.startClientX,
      e.clientY - draggingItem.startClientY,
    );
    if (!draggingItem.moved && dist < 6) return;

    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const bottomPct = ((rect.bottom - e.clientY) / rect.height) * 100;

    let preview: FurniturePlacement;
    if (id === 'succulent-pot') {
      const rawImgX = stageToRoomImg(xPct, bottomPct, stageSize.width, stageSize.height).imgX;
      const clampedImgX = clampWindowsillImgX(rawImgX, stageSize.width, stageSize.height, 8);
      preview = { x: Math.round(clampedImgX), y: 0 };
    } else {
      const itemH = getFloorItemSizePx(id as keyof typeof DEFAULT_FLOOR_ITEMS);
      const maxFloor = clampFloorBottomPctForStage(
        xPct,
        40,
        stageSize.width,
        stageSize.height,
        itemH,
      );
      preview = {
        x: Math.max(8, Math.min(92, Number(xPct.toFixed(1)))),
        y: Math.max(4, Math.min(maxFloor, Number(bottomPct.toFixed(1)))),
      };
    }

    setDraggingItem((prev) =>
      prev && prev.id === id ? { ...prev, moved: true, preview } : prev,
    );
  };

  const endFurnitureDrag = (
    id: string,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (!draggingItem || draggingItem.id !== id || draggingItem.pointerId !== e.pointerId) {
      return;
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (draggingItem.moved) {
      lastDragEndAtRef.current = Date.now();
      onMoveFurniture?.(id, draggingItem.preview);
      sound.playPop();
    }
    setDraggingItem(null);
  };

  const { potSizePx, potPlacement } = useMemo(() => {
    const coverScale = getCoverTransform(stageSize.width, stageSize.height).scale;
    const sizePx = Math.round(Math.max(58, Math.min(stageSize.width * 0.165, 96 * coverScale)));
    const placement = getWindowsillSpritePlacement({
      imgX: livePotImgX,
      stageW: stageSize.width,
      stageH: stageSize.height,
      spriteHeightPx: sizePx,
      kind: 'pot',
    });
    return { potSizePx: sizePx, potPlacement: placement };
  }, [livePotImgX, stageSize.width, stageSize.height]);

  const yarnPos = getFloorPlacement('yarn-basket');
  const postPos = getFloorPlacement('scratch-post');
  const boxPos = getFloorPlacement('cardboard-box');
  const cushionPos = getFloorPlacement('plush-cushion');

  const activeBoxSizePx = displayState?.isHidingInBox
    ? Math.min(260, stageSize.width * 0.48)
    : getFloorItemSizePx('cardboard-box');
  const activeBoxLeftPct = displayState?.isHidingInBox ? 50 : boxPos.x;
  const activeBoxBottomPct = displayState?.isHidingInBox
    ? stageSize.width < 640
      ? 19
      : 14
    : boxPos.y;
  const peekCatWidthPx = Math.round(activeBoxSizePx * 1.15);
  const peekCatBottomPct =
    activeBoxBottomPct +
    ((activeBoxSizePx * 0.44 - peekCatWidthPx * 0.44) / Math.max(1, stageSize.height)) * 100;

  // Keep live scene snapshot updated for accurate Polaroid capture
  useEffect(() => {
    if (!sceneSnapshotRef) return;
    const baseCatWidthPx = Math.max(1, getCatWidthPx(stageSize.viewportW, 1));
    const activeSillImgX =
      !isInsideBox && catPos.surface === 'windowsill'
        ? clampWindowsillImgX(catPos.sillImgX, stageSize.width, stageSize.height, 20)
        : undefined;
    sceneSnapshotRef.current = () => ({
      stageWidth: stageSize.width,
      stageHeight: stageSize.height,
      viewportWidth: stageSize.viewportW,
      weather,
      roomTheme,
      active:
        cat && displayState
          ? {
              cat,
              pose: effectivePose,
              xPct: isInsideBox ? activeBoxLeftPct : renderCatPos.xPct,
              bottomPct: isInsideBox ? peekCatBottomPct : renderCatPos.bottomPct,
              scale: isInsideBox
                ? peekCatWidthPx / baseCatWidthPx
                : renderCatPos.scale * activeSizeScale,
              surface: isInsideBox ? 'floor' : catPos.surface,
              sillImgX: activeSillImgX,
              facingRight,
              isInsideBox,
              isKitten,
              hasSunlitAura: displayState.hasSunlitAura,
              hasStarlightAura: displayState.hasStarlightAura,
              isChubbyOrange: displayState.isChubbyOrange,
              hasNightEyes: displayState.hasNightEyes,
            }
          : null,
      companions: resolvedCompanions.map((c): LiveCatSnapshot => ({
        cat: c.cat,
        pose: c.pose,
        xPct: c.xPct,
        bottomPct: c.bottomPct,
        scale: c.scale,
        surface: c.surface,
        sillImgX: c.sillImgX,
        facingRight: c.facingRight,
        isInsideBox: false,
        isKitten: c.isKitten,
        hasSunlitAura: false,
        isChubbyOrange: false,
        hasNightEyes: c.hasNightEyes,
      })),
    });
  }, [
    sceneSnapshotRef,
    stageSize.width,
    stageSize.height,
    stageSize.viewportW,
    weather,
    roomTheme,
    cat,
    displayState,
    effectivePose,
    catPos.surface,
    catPos.sillImgX,
    renderCatPos.xPct,
    renderCatPos.bottomPct,
    renderCatPos.scale,
    activeSizeScale,
    isKitten,
    activeBoxLeftPct,
    peekCatBottomPct,
    peekCatWidthPx,
    facingRight,
    isInsideBox,
    resolvedCompanions,
  ]);

  return (
    <div
      ref={stageRef}
      className={`relative h-full w-full select-none overflow-hidden bg-[#E7D8C5] ${
        tool === 'ball'
          ? 'cursor-crosshair'
          : tool === 'brush' || tool === 'treat'
            ? 'cursor-none'
            : ''
      }`}
      onPointerDown={handleStageBackgroundClick}
      onPointerMove={(e) => {
        const rect = stageRef.current?.getBoundingClientRect();
        if (!rect) return;
        const xPct = ((e.clientX - rect.left) / rect.width) * 100;
        const offset = (xPct - catPosRef.current.xPct) / 50;
        setCursorTiltDeg(Math.max(-3.5, Math.min(3.5, offset * 3.5)));

        if (tool === 'brush' || tool === 'treat') {
          setPointerPreview({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            visible: true,
          });
        }
      }}
      onPointerLeave={() => {
        setCursorTiltDeg(0);
        setPointerPreview((p) => ({ ...p, visible: false }));
      }}
      onPointerUp={() => {
        isPointerDownRef.current = false;
      }}
      onPointerCancel={() => {
        isPointerDownRef.current = false;
      }}
    >
      {/* Room background with high-priority LCP image */}
      <img
        src={getRoomImagePath(roomTheme, timeOfDay)}
        alt={getRoomTheme(roomTheme).name}
        fetchPriority="high"
        draggable={false}
        className="pointer-events-none h-full w-full object-cover object-center transition-opacity duration-700"
      />

      {/* Micro-weather particles (rain, sakura, fireflies) clipped strictly to window glass */}
      <WindowWeatherOverlay
        weather={weather}
        paused={particlesPaused}
        stageWidth={stageSize.width}
        stageHeight={stageSize.height}
      />

      {/* Lamp-off cozy resting atmosphere (deep night indigo at night, soft drawn-curtain nap shade by day) */}
      {!lampOn && (
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            timeOfDay === 'night' ? 'bg-[#0B1024]/48' : 'bg-[#2B1F16]/34'
          }`}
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

      {/* Paw Ripples when clicking floor/windowsill */}
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="nb-paw-ripple pointer-events-none absolute z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#FFF8EE]/85 bg-[#D97B34]/20 text-sm shadow-sm"
          style={{ left: `${r.xPct}%`, bottom: `${r.bottomPct}%` }}
        >
          🐾
        </span>
      ))}

      {/* Motion pause toggle (WCAG 2.2.2) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setParticlesPaused((v) => !v);
        }}
        aria-label={particlesPaused ? '開啟房間光塵動態' : '暫停房間光塵動態'}
        title={particlesPaused ? '開啟動態光塵' : '暫停動態光塵'}
        className="absolute right-3 bottom-3 z-20 hidden items-center gap-1 rounded-full bg-[#FDF9F2]/75 px-2.5 py-1 text-[11px] font-medium text-[#6B5340] shadow-sm backdrop-blur-sm transition hover:bg-[#FDF9F2] lg:inline-flex"
      >
        {particlesPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        <span>{particlesPaused ? '開啟動態' : '暫停光塵'}</span>
      </button>

      {/* Interactive Furniture Layer (draggable anytime >= 6px or in arrangeMode) */}
      {placedFurniture.includes('succulent-pot') && (
        <button
          type="button"
          title={arrangeMode ? '拖曳沿窗台移動多肉盆栽' : '點擊聞聞多肉盆栽（也可拖曳移動位置）'}
          aria-label="窗台多肉盆栽互動"
          onPointerDown={(e) => startFurnitureDrag('succulent-pot', { x: livePotImgX, y: 0 }, e)}
          onPointerMove={(e) => moveFurnitureDrag('succulent-pot', e)}
          onPointerUp={(e) => endFurnitureDrag('succulent-pot', e)}
          onPointerCancel={(e) => endFurnitureDrag('succulent-pot', e)}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastDragEndAtRef.current < 250 || arrangeMode || !cat) return;
            const sniffTarget = getSniffPotCatTarget();
            sound.playBounce();
            moveCatToWindowsill(
              sniffTarget.imgX,
              'sniff',
              '「嗅嗅⋯⋯窗台的多肉植物長得胖嘟嘟的！」',
              sniffTarget.facingRight,
            );
            onInteractivePlay('furniture');
          }}
          style={{
            left: `${potPlacement.xPct}%`,
            bottom: `${potPlacement.bottomPct}%`,
            width: `${potSizePx}px`,
            height: `${potSizePx}px`,
          }}
          className={`absolute touch-none -translate-x-1/2 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97B34] ${
            draggingItem?.id === 'succulent-pot'
              ? 'z-30 scale-105 cursor-grabbing ring-2 ring-[#D97B34]'
              : arrangeMode
                ? 'z-25 cursor-grab ring-2 ring-dashed ring-[#D97B34]/80 bg-[#FFFDF9]/25'
                : 'z-10 cursor-pointer transition-transform hover:scale-105 active:scale-95'
          }`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[5%] left-1/2 h-2.5 w-[64%] -translate-x-1/2 rounded-full bg-[#4A321F]/35 blur-[2.5px]"
          />
          <img
            src="./assets/items/succulent-pot.webp"
            alt="窗台多肉盆栽"
            draggable={false}
            className={`relative h-full w-full drop-shadow-sm ${
              microAction === 'sniff' && !particlesPaused ? 'nb-pot-rustle' : ''
            }`}
          />
        </button>
      )}

      {/* Flat floor cushion renders underneath upright props (z-[9]) */}
      {placedFurniture.includes('plush-cushion') && (
        <button
          type="button"
          title={arrangeMode ? '拖曳移動軟綿坐墊' : '點擊讓貓咪走上坐墊踩奶（也可拖曳移動位置）'}
          aria-label="日系軟綿坐墊互動"
          onPointerDown={(e) => startFurnitureDrag('plush-cushion', cushionPos, e)}
          onPointerMove={(e) => moveFurnitureDrag('plush-cushion', e)}
          onPointerUp={(e) => endFurnitureDrag('plush-cushion', e)}
          onPointerCancel={(e) => endFurnitureDrag('plush-cushion', e)}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastDragEndAtRef.current < 250 || arrangeMode || !cat) return;
            sound.playPurr();
            moveCatTo(
              {
                xPct: cushionPos.x,
                bottomPct: Math.max(8, cushionPos.y + 3),
                scale: 1.0,
              },
              'knead',
              false,
            );
            onInteractivePlay('furniture');
          }}
          style={{
            left: `${cushionPos.x}%`,
            bottom: `${cushionPos.y}%`,
          }}
          className={`absolute touch-none w-[44%] max-w-[290px] -translate-x-1/2 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97B34] sm:w-[34%] ${
            draggingItem?.id === 'plush-cushion'
              ? 'z-30 scale-[1.04] cursor-grabbing ring-2 ring-[#D97B34]'
              : arrangeMode
                ? 'z-25 cursor-grab ring-2 ring-dashed ring-[#D97B34]/80 bg-[#FFFDF9]/20'
                : 'z-[9] cursor-pointer transition-transform hover:scale-[1.03]'
          }`}
        >
          <img
            src="./assets/items/plush-cushion.webp"
            alt="日系軟綿坐墊"
            draggable={false}
            className="h-full w-full drop-shadow-md"
          />
        </button>
      )}

      {placedFurniture.includes('scratch-post') && (
        <button
          type="button"
          title={arrangeMode ? '拖曳在木地板上移動貓抓柱' : '點擊讓貓咪過來磨爪子（也可拖曳擺放）'}
          aria-label="原木麻繩貓抓柱互動"
          onPointerDown={(e) => startFurnitureDrag('scratch-post', postPos, e)}
          onPointerMove={(e) => moveFurnitureDrag('scratch-post', e)}
          onPointerUp={(e) => endFurnitureDrag('scratch-post', e)}
          onPointerCancel={(e) => endFurnitureDrag('scratch-post', e)}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastDragEndAtRef.current < 250 || arrangeMode || !cat) return;
            const scratchTarget = getScratchPostCatTarget();
            sound.playScratch();
            moveCatTo(
              scratchTarget,
              'scratch-post',
              false,
              undefined,
              scratchTarget.facingRight,
            );
            onInteractivePlay('furniture');
          }}
          style={{
            left: `${postPos.x}%`,
            bottom: `${postPos.y}%`,
          }}
          className={`absolute touch-none w-[21%] max-w-[175px] -translate-x-1/2 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97B34] sm:w-[17%] ${
            draggingItem?.id === 'scratch-post'
              ? 'z-30 scale-105 cursor-grabbing ring-2 ring-[#D97B34]'
              : arrangeMode
                ? 'z-25 cursor-grab ring-2 ring-dashed ring-[#D97B34]/80 bg-[#FFFDF9]/20'
                : 'z-[12] cursor-pointer transition-transform hover:scale-105 active:scale-95'
          }`}
        >
          <img
            src="./assets/items/scratch-post.webp"
            alt="原木麻繩貓抓柱"
            draggable={false}
            className={`h-full w-full drop-shadow-md ${
              microAction === 'scratch-post' && !particlesPaused ? 'nb-post-shake' : ''
            }`}
          />
        </button>
      )}

      {placedFurniture.includes('yarn-basket') && (
        <button
          type="button"
          title={arrangeMode ? '拖曳移動毛線球籃' : '點擊滾出一顆毛線球（也可拖曳移動位置）'}
          aria-label="暖色毛線球籃互動"
          onPointerDown={(e) => startFurnitureDrag('yarn-basket', yarnPos, e)}
          onPointerMove={(e) => moveFurnitureDrag('yarn-basket', e)}
          onPointerUp={(e) => endFurnitureDrag('yarn-basket', e)}
          onPointerCancel={(e) => endFurnitureDrag('yarn-basket', e)}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastDragEndAtRef.current < 250 || arrangeMode || !cat) return;
            setTool('ball');
            launchBall(Math.max(14, Math.min(86, yarnPos.x + 8)), yarnPos.y + 12);
          }}
          style={{
            left: `${yarnPos.x}%`,
            bottom: `${yarnPos.y}%`,
          }}
          className={`absolute touch-none w-[21%] max-w-[156px] -translate-x-1/2 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97B34] sm:w-[17%] ${
            draggingItem?.id === 'yarn-basket'
              ? 'z-30 scale-105 cursor-grabbing ring-2 ring-[#D97B34]'
              : arrangeMode
                ? 'z-25 cursor-grab ring-2 ring-dashed ring-[#D97B34]/80 bg-[#FFFDF9]/20'
                : 'z-[12] cursor-pointer transition-transform hover:scale-105 active:scale-95'
          }`}
        >
          <img
            src="./assets/items/yarn-basket.webp"
            alt="暖色毛線球籃"
            draggable={false}
            className="h-full w-full drop-shadow-md"
          />
        </button>
      )}

      {placedFurniture.includes('cardboard-box') && (
        <button
          type="button"
          title={arrangeMode ? '拖曳移動秘密紙箱' : '點擊讓貓咪去玩秘密紙箱（也可拖曳移動位置）'}
          aria-label="秘密瓦楞紙箱互動"
          onPointerDown={(e) => startFurnitureDrag('cardboard-box', boxPos, e)}
          onPointerMove={(e) => moveFurnitureDrag('cardboard-box', e)}
          onPointerUp={(e) => endFurnitureDrag('cardboard-box', e)}
          onPointerCancel={(e) => endFurnitureDrag('cardboard-box', e)}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastDragEndAtRef.current < 250 || arrangeMode || !cat) return;
            sound.playPop();
            moveCatTo(
              {
                xPct: boxPos.x,
                bottomPct: Math.max(8, Math.min(22, boxPos.y + 3.5)),
                scale: 0.78,
              },
              'box-peek',
              true,
              '「咻！鑽進秘密紙箱探頭偷看主人♪」',
              false,
            );
            onInteractivePlay('furniture');
          }}
          style={
            displayState?.isHidingInBox
              ? undefined
              : {
                  left: `${boxPos.x}%`,
                  bottom: `${boxPos.y}%`,
                }
          }
          className={`absolute touch-none -translate-x-1/2 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97B34] ${
            displayState?.isHidingInBox
              ? 'bottom-[19%] left-1/2 z-[12] w-[48%] max-w-[260px] cursor-pointer sm:bottom-[14%]'
              : `w-[19%] max-w-[175px] sm:w-[15%] ${
                  draggingItem?.id === 'cardboard-box'
                    ? 'z-30 scale-105 cursor-grabbing ring-2 ring-[#D97B34]'
                    : arrangeMode
                      ? 'z-25 cursor-grab ring-2 ring-dashed ring-[#D97B34]/80 bg-[#FFFDF9]/20'
                      : 'z-[12] cursor-pointer transition-transform hover:scale-105 active:scale-95'
                }`
          }`}
        >
          <img
            src="./assets/items/cardboard-box.webp"
            alt="秘密瓦楞紙箱"
            draggable={false}
            className="h-full w-full drop-shadow-md"
          />
        </button>
      )}

      {/* Bouncy Physics Yarn Ball */}
      {ball.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-25 -translate-x-1/2 translate-y-1/2"
          style={{
            left: `${ball.xPct}%`,
            bottom: `${ball.bottomPct}%`,
          }}
        >
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#7E3C26] bg-gradient-to-br from-[#F28C6E] to-[#D95B43] shadow-lg"
            style={{ transform: `rotate(${ball.spin}deg)` }}
          >
            <span className="h-6 w-6 rounded-full border-2 border-dashed border-[#FFE8D6]/85" />
          </div>
        </div>
      )}

      {/* Companion Cats Coexistence Layer (z-[16]) */}
      {resolvedCompanions.map((comp) => {
        const isGuest = Boolean(guestCatId && comp.cat.id === guestCatId);
        const incomingMeta = incomingVisitorMap.get(comp.cat.id) ?? null;
        const isIncomingVisitorCat = Boolean(incomingMeta);
        return (
          <div
            key={comp.cat.id}
            style={{
              left: `${comp.xPct}%`,
              bottom: `${comp.bottomPct}%`,
              width: `${comp.widthPx}px`,
              transition: 'left 1100ms ease, bottom 900ms ease',
            }}
            className="group pointer-events-none absolute z-[16] -translate-x-1/2"
          >
            <span
              className={`pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-xs transition group-hover:scale-105 group-hover:opacity-100 ${
                isIncomingVisitorCat
                  ? 'border-[#E8B4BC] bg-[#FFF2F4]/95 text-[#9B3D52] opacity-95'
                  : isGuest
                    ? 'border-[#E8B87D] bg-[#FFF4E2]/95 text-[#9C5722] opacity-95'
                    : 'border-[#E5D3BD] bg-[#FFFDF9]/90 text-[#6B5340] opacity-85'
              }`}
            >
              {incomingMeta
                ? incomingMeta.isPeer
                  ? `🐾 ${comp.cat.name}（${incomingMeta.visitorName}也來作客）`
                  : `🐾 ${comp.cat.name}（${incomingMeta.visitorName}來訪）`
                : isGuest
                  ? `🎒 ${comp.cat.name}（作客）`
                  : comp.cat.name}
            </span>
            <div
              className={`relative aspect-square w-full ${
                comp.pose === 'sleeping' && !particlesPaused ? 'nb-cat-breathe-sleep' : ''
              }`}
              style={{
                transform: comp.facingRight ? 'scaleX(-1)' : 'scaleX(1)',
                filter: 'drop-shadow(0 4px 6px rgba(58, 38, 22, 0.16))',
              }}
            >
              <AnimatedCat
                breed={comp.cat.breed}
                pose={comp.pose}
                alt={comp.cat.name}
                isKitten={comp.isKitten}
                microAction={comp.isMoving ? 'walking' : 'none'}
                highFiveReady={false}
                tailExcited={false}
                isAirplaneEars={false}
                isSleeping={comp.pose === 'sleeping'}
                paused={particlesPaused}
              />
              <div
                className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                  comp.isMoving && hasLocomotionSheets(comp.cat.breed, comp.isKitten)
                    ? 'opacity-0'
                    : 'opacity-100'
                }`}
              >
                <AccessoryOverlay
                  breed={comp.cat.breed}
                  pose={comp.pose}
                  equipped={comp.cat.equippedAccessories}
                  hasNightEyes={comp.hasNightEyes}
                  isKitten={comp.isKitten}
                />
              </div>
              <button
                type="button"
                title={
                  incomingMeta
                    ? incomingMeta.isPeer
                      ? `摸摸也來串門子的 ${comp.cat.name}（${incomingMeta.visitorName}家）`
                      : `摸摸來訪的 ${comp.cat.name}（${incomingMeta.visitorName}家）`
                    : isVisiting
                      ? isGuest
                        ? `摸摸來作客的 ${comp.cat.name}`
                        : `摸摸屋主夥伴 ${comp.cat.name}`
                      : `點擊切換照顧 ${comp.cat.name}`
                }
                aria-label={
                  isIncomingVisitorCat || isVisiting
                    ? `${comp.cat.name}，點擊互動`
                    : `房間夥伴 ${comp.cat.name}，點擊設為主角`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (incomingMeta) {
                    sound.playMeow(1.12 * comp.meowPitchMult);
                    spawnParticleAtStagePct(
                      comp.xPct,
                      comp.bottomPct + 14,
                      incomingMeta.isPeer ? '🐾 貓友打招呼！' : '💕 歡迎來作客！',
                      'rose',
                    );
                    setPetFeedback(
                      incomingMeta.isPeer
                        ? `「也來串門子的 ${incomingMeta.visitorName} 家 ${comp.cat.name} 開心地向你搖搖尾巴🐾」`
                        : `「${incomingMeta.visitorName}家的 ${comp.cat.name} 正在你家好奇地四處張望🐾」`,
                    );
                    return;
                  }
                  if (isVisiting) {
                    sound.playMeow(1.12 * comp.meowPitchMult);
                    spawnParticleAtStagePct(
                      comp.xPct,
                      comp.bottomPct + 14,
                      isGuest ? '🎒 開心作客中！' : '💕 喵嗚～',
                      isGuest ? 'amber' : 'rose',
                    );
                    setPetFeedback(
                      isGuest
                        ? `「${comp.cat.name}開心地在朋友家到處聞聞探險🎒」`
                        : `「${comp.cat.name}蹭蹭你的手歡迎你來作客💕」`,
                    );
                    return;
                  }
                  if (!onSwitchCat) return;
                  sound.playMeow(1.08 * comp.meowPitchMult);
                  onSwitchCat(comp.cat.id);
                }}
                className="pointer-events-auto absolute inset-[16%] z-30 cursor-pointer rounded-full bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97B34]"
              />
            </div>
          </div>
        );
      })}

      {/* Active Cat Stage */}
      {cat && displayState ? (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2"
          style={{
            left: `${isInsideBox ? activeBoxLeftPct : renderCatPos.xPct}%`,
            bottom: `${isInsideBox ? peekCatBottomPct : renderCatPos.bottomPct}%`,
            width: `${isInsideBox ? peekCatWidthPx : resolvedCatWidthPx}px`,
            transition:
              travelVisual.active || ball.active
                ? 'none'
                : 'left 880ms cubic-bezier(0.32, 0.9, 0.42, 1), bottom 680ms cubic-bezier(0.25, 0.85, 0.4, 1), width 500ms ease',
          }}
        >
          {/* Speech / feedback bubble (clamped so it never clips off left/right viewport edges) */}
          <div
            className={`pointer-events-none absolute z-30 w-max max-w-[240px] sm:max-w-[320px] ${
              effectivePose === 'sleeping' && !isInsideBox
                ? 'top-[14%] sm:top-[12%]'
                : '-top-11 sm:-top-12'
            } ${
              renderCatPos.xPct < 30
                ? 'left-0 translate-x-0'
                : renderCatPos.xPct > 70
                  ? 'right-0 translate-x-0'
                  : 'left-1/2 -translate-x-1/2'
            }`}
          >
            <div className="rounded-2xl border border-[#E6D4BF] bg-[#FFFDF9]/94 px-3.5 py-1.5 text-center text-xs font-medium text-[#4A3728] shadow-md backdrop-blur-sm sm:py-2 sm:text-sm">
              {petFeedback ?? displayState.quote}
            </div>
          </div>

          {/* Mood / Sleeping Zzz floating badge */}
          {moodBadge && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute right-[12%] z-30 rounded-full border border-[#EADBC8] bg-[#FFFDF9]/95 px-2 py-0.5 text-xs font-bold text-[#B85E18] shadow-sm ${
                effectivePose === 'sleeping' && !isInsideBox ? 'top-[24%]' : '-top-3'
              } ${
                moodBadge === 'Zzz' && !particlesPaused ? 'nb-zzz-float' : ''
              }`}
            >
              {moodBadge}
            </div>
          )}

          {/* Brush / Treat Progress Meter */}
          {(tool === 'brush' || tool === 'treat') && toolProgress > 0 && (
            <div className="pointer-events-none absolute -bottom-2 left-1/2 z-30 w-28 -translate-x-1/2 rounded-full border border-[#E5D3BD] bg-[#FFFDF9]/95 p-1 shadow-md">
              <div className="h-2 overflow-hidden rounded-full bg-[#F1E3D2]">
                <div
                  className="h-full rounded-full bg-[#D97B34] transition-all duration-150"
                  style={{ width: `${toolProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Interactive High-Five Paw Target aligned to raised watercolor paw */}
          {highFiveReady && activeAnchor && (
            <button
              type="button"
              onClick={handleConfirmHighFive}
              style={{
                left: `${
                  facingRight
                    ? 100 - (activeAnchor.leftPawPos[0] - 52) / 7.68
                    : (activeAnchor.leftPawPos[0] - 52) / 7.68
                }%`,
                top: `${(activeAnchor.leftPawPos[1] - 122) / 7.68}%`,
              }}
              className="pointer-events-auto absolute z-40 flex h-13 w-13 -translate-x-1/2 -translate-y-1/2 animate-bounce cursor-pointer items-center justify-center rounded-full border-2 border-[#D97B34] bg-[#FFF4E0]/90 text-xl shadow-xl ring-4 ring-[#D97B34]/30 transition hover:scale-110 active:scale-90"
              aria-label="點擊貓咪肉球完成擊掌"
              title="啪！點擊高舉的貓掌擊掌"
            >
              ✋
            </button>
          )}

          {/* Lv.8+ Active Cuddle Solicitation Bubble */}
          {cuddleReady && !highFiveReady && !isInsideBox && (
            <button
              type="button"
              onClick={handleConfirmCuddle}
              className="pointer-events-auto absolute -top-3 left-[6%] z-40 flex animate-bounce cursor-pointer items-center gap-1 rounded-full border-2 border-[#E48896] bg-[#FFF5F6]/96 px-2.5 py-1 text-[11px] font-bold text-[#B8475C] shadow-lg ring-4 ring-[#E48896]/25 transition hover:scale-105 active:scale-95"
              aria-label="回應貓咪的主動撒嬌討摸"
              title="點擊回應貓咪的撒嬌討摸！"
            >
              <span>💖</span>
              <span>討摸摸！</span>
            </button>
          )}

          {/* Lv.7+ Golden Starlight Sparkles */}
          {displayState.hasStarlightAura && !isInsideBox && !particlesPaused && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
              {[
                { left: '10%', top: '18%', delay: '0s', dur: '2.5s' },
                { left: '84%', top: '20%', delay: '0.7s', dur: '2.9s' },
                { left: '4%', top: '52%', delay: '1.3s', dur: '3.1s' },
                { left: '90%', top: '54%', delay: '0.4s', dur: '2.7s' },
                { left: '24%', top: '6%', delay: '1.6s', dur: '3.2s' },
                { left: '72%', top: '8%', delay: '1.0s', dur: '2.6s' },
              ].map((sp, idx) => (
                <span
                  key={idx}
                  className="nb-starlight-spark absolute text-xs font-bold text-[#F5C542] drop-shadow-[0_0_6px_rgba(255,212,102,0.95)]"
                  style={
                    {
                      left: sp.left,
                      top: sp.top,
                      '--delay': sp.delay,
                      '--dur': sp.dur,
                    } as React.CSSProperties
                  }
                >
                  ✦
                </span>
              ))}
            </div>
          )}

          {/* Ground Contact Shadow under cat's paws (hidden while tucked inside cardboard box) */}
          {!isInsideBox && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-[5.2%] left-1/2 -z-10 -translate-x-1/2 rounded-full bg-[#3A2414]/35 blur-[4px] ${
                travelVisual.active
                  ? 'h-3.5 w-[56%]'
                  : microAction === 'jumping' || microAction === 'highfive'
                    ? 'h-2.5 w-[38%] opacity-45 transition-all duration-300'
                    : effectivePose === 'sleeping'
                      ? 'h-3.5 w-[68%] opacity-85 transition-all duration-300'
                      : 'h-3.5 w-[56%] opacity-85 transition-all duration-300'
              }`}
              style={
                travelVisual.active && travelVisual.kind === 'jumping'
                  ? {
                      bottom: `calc(5.2% - ${((travelVisual.liftPct / 100) * stageSize.height).toFixed(1)}px)`,
                      opacity: Math.max(0.28, 0.85 - travelVisual.airborneFactor * 0.55),
                      transform: `translateX(-50%) scale(${1 - travelVisual.airborneFactor * 0.42}, ${1 - travelVisual.airborneFactor * 0.3})`,
                    }
                  : undefined
              }
            />
          )}

          {/* Cat Sprite Container with facing flip + physics micro-action + box-peek clip */}
          <div
            key={`${isUsingLocomotionSheet ? 'loco' : microAction}-${isUsingLocomotionSheet ? 'steady' : actionNonce}`}
            className={`relative aspect-square w-full touch-none ${catAnimClass}`}
            style={
              {
                '--nb-dir': facingRight ? -1 : 1,
                clipPath: isInsideBox ? 'inset(0 0 43% 0)' : undefined,
                filter: displayState.hasSunlitAura
                  ? 'drop-shadow(0 0 22px rgba(255, 248, 212, 0.92))'
                  : displayState.hasStarlightAura
                    ? 'drop-shadow(0 0 18px rgba(255, 214, 112, 0.65))'
                    : 'drop-shadow(0 6px 8px rgba(58, 38, 22, 0.18))',
              } as React.CSSProperties
            }
          >
            <div
              className="relative h-full w-full transition-transform duration-300"
              style={{
                transform: [
                  facingRight ? 'scaleX(-1)' : 'scaleX(1)',
                  displayState.isChubbyOrange ? 'scaleX(1.10) scaleY(0.97)' : '',
                  microAction === 'none' ? `rotate(${cursorTiltDeg}deg)` : '',
                ]
                  .filter(Boolean)
                  .join(' '),
              }}
            >
              <AnimatedCat
                breed={cat.breed}
                pose={effectivePose}
                alt={cat.name}
                isKitten={isKitten}
                microAction={microAction}
                locomotionProgressRef={locomotionProgressRef}
                highFiveReady={highFiveReady}
                tailExcited={tailExcitedUntil > nowTick}
                isAirplaneEars={
                  displayState.moodStatus === 'airplane-ears' || microAction === 'startle'
                }
                isSleeping={effectivePose === 'sleeping'}
                paused={particlesPaused}
              />

              <div
                className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                  isUsingLocomotionSheet ? 'opacity-0' : 'opacity-100'
                }`}
              >
                <AccessoryOverlay
                  breed={cat.breed}
                  pose={effectivePose}
                  equipped={cat.equippedAccessories}
                  hasNightEyes={displayState.hasNightEyes}
                  isKitten={isKitten}
                />
              </div>

              {/* Interactive petting zones placed inside flipped wrapper so they always match anatomy */}
              <button
                type="button"
                aria-label="摸摸貓咪頭頂與下巴"
                className={`pointer-events-auto absolute cursor-grab rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-[#D97B34] active:cursor-grabbing ${
                  effectivePose === 'sleeping'
                    ? 'top-[34%] left-[20%] h-[32%] w-[44%]'
                    : 'top-[12%] left-[24%] h-[28%] w-[44%]'
                }`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  isPointerDownRef.current = true;
                  if (tool === 'brush' || tool === 'treat') {
                    handleInteractiveToolOverCat(e.clientX, e.clientY);
                  } else {
                    triggerZone('head', e.clientX, e.clientY, false);
                  }
                }}
                onPointerMove={(e) => {
                  if (tool === 'brush' || tool === 'treat') {
                    handleInteractiveToolOverCat(e.clientX, e.clientY);
                  } else if (isPointerDownRef.current) {
                    triggerZone('head', e.clientX, e.clientY, true);
                  }
                }}
              />

              <button
                type="button"
                aria-label="輕撫貓咪背部"
                className={`pointer-events-auto absolute cursor-grab rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-[#D97B34] active:cursor-grabbing ${
                  effectivePose === 'sleeping'
                    ? 'top-[44%] left-[48%] h-[36%] w-[36%]'
                    : 'top-[38%] left-[44%] h-[34%] w-[36%]'
                }`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  isPointerDownRef.current = true;
                  if (tool === 'brush' || tool === 'treat') {
                    handleInteractiveToolOverCat(e.clientX, e.clientY);
                  } else {
                    triggerZone('back', e.clientX, e.clientY, false);
                  }
                }}
                onPointerMove={(e) => {
                  if (tool === 'brush' || tool === 'treat') {
                    handleInteractiveToolOverCat(e.clientX, e.clientY);
                  } else if (isPointerDownRef.current) {
                    triggerZone('back', e.clientX, e.clientY, true);
                  }
                }}
              />

              <button
                type="button"
                aria-label="摸摸貓咪肚子"
                className={`pointer-events-auto absolute cursor-grab rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-[#D97B34] active:cursor-grabbing ${
                  effectivePose === 'sleeping'
                    ? 'top-[62%] left-[22%] h-[26%] w-[32%]'
                    : 'top-[46%] left-[24%] h-[30%] w-[26%]'
                }`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  isPointerDownRef.current = true;
                  if (tool === 'brush' || tool === 'treat') {
                    handleInteractiveToolOverCat(e.clientX, e.clientY);
                  } else {
                    triggerZone('belly', e.clientX, e.clientY, false);
                  }
                }}
                onPointerMove={(e) => {
                  if (tool === 'brush' || tool === 'treat') {
                    handleInteractiveToolOverCat(e.clientX, e.clientY);
                  } else if (isPointerDownRef.current) {
                    triggerZone('belly', e.clientX, e.clientY, true);
                  }
                }}
              />

              {/* Interactive Tail Zone (triggers fast wagging!) */}
              <button
                type="button"
                aria-label="摸摸貓咪尾巴"
                className={`pointer-events-auto absolute bottom-[10%] h-[28%] w-[24%] cursor-pointer rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-[#D97B34] ${
                  (activeAnchor?.tailSide ?? 'right') === 'left' ? 'left-[10%]' : 'right-[10%]'
                }`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const now = Date.now();
                  setNowTick(now);
                  setTailExcitedUntil(now + 2400);
                  sound.playPurr();
                  setPetFeedback('「尾巴尖尖好敏感，不要一直偷抓啦♪」');
                  spawnParticle(e.clientX, e.clientY, '♪ 尾巴搖搖', 'amber');
                  onInteractivePlay('furniture');
                }}
              />
            </div>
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

      {/* Cardboard Box Front Flap + Paws Overlay when cat peeks from inside */}
      {cat && displayState && isInsideBox && (
        <BoxPeekOverlay
          breed={cat.breed}
          boxLeftPct={displayState.isHidingInBox ? 50 : boxPos.x}
          boxBottomPct={displayState.isHidingInBox ? (stageSize.width < 640 ? 19 : 14) : boxPos.y}
          isHidingWidth={displayState.isHidingInBox}
        />
      )}

      {/* Floating Custom Brush / Puree Cursor */}
      {(tool === 'brush' || tool === 'treat') && pointerPreview.visible && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#E5D3BD] bg-[#FFFDF9]/90 px-2.5 py-1.5 text-lg shadow-lg"
          style={{ left: pointerPreview.x, top: pointerPreview.y }}
        >
          {tool === 'brush' ? '✨' : '🍤'}
        </div>
      )}

      {/* Arrange Mode Active Hint Banner */}
      {arrangeMode && !isVisiting && (
        <div
          className="pointer-events-auto absolute top-28 left-1/2 z-30 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full border border-[#D97B34]/60 bg-[#FFFDF9]/95 px-3.5 py-1.5 text-xs font-bold text-[#4A3728] shadow-lg backdrop-blur-md lg:top-16"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Move className="h-3.5 w-3.5 text-[#D97B34]" />
          <span>拖曳傢俱即可自由移動位置</span>
          {onResetFurnitureLayout && (
            <button
              type="button"
              onClick={() => {
                onResetFurnitureLayout();
                sound.playPop();
              }}
              className="flex items-center gap-1 rounded-full bg-[#FAF2E7] px-2.5 py-0.5 text-[11px] font-bold text-[#9C5722] transition hover:bg-[#F3E2CE]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>恢復預設</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setArrangeMode(false);
              sound.playPop();
            }}
            className="flex items-center gap-0.5 rounded-full bg-[#D97B34] px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:bg-[#C36823]"
          >
            <Check className="h-3 w-3" />
            <span>完成</span>
          </button>
        </div>
      )}

      {/* Desktop Quick Owner-Cat Interactive Toolbar (>= lg) */}
      {cat && !isVisiting && (
        <div
          className={`pointer-events-auto absolute left-1/2 z-30 hidden w-max max-w-[calc(100%-16px)] -translate-x-1/2 items-center justify-center gap-1 rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/92 px-2.5 py-1.5 shadow-lg backdrop-blur-md lg:flex ${
            sidebarOpen ? 'lg:bottom-4' : 'lg:bottom-8'
          }`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setTool('pet');
              setToolProgress(0);
              setBall((b) => ({ ...b, active: false }));
              sound.playPop();
            }}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition ${
              tool === 'pet'
                ? 'bg-[#D97B34] text-white shadow-xs'
                : 'text-[#5C4433] hover:bg-[#F3E7D8]'
            }`}
          >
            <Hand className="h-3.5 w-3.5" />
            <span>摸摸</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTool((t) => {
                const next = t === 'ball' ? 'pet' : 'ball';
                if (next === 'ball') launchBall(68, 42);
                else setBall((b) => ({ ...b, active: false }));
                return next;
              });
              setToolProgress(0);
            }}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition ${
              tool === 'ball'
                ? 'bg-[#D97B34] text-white shadow-xs'
                : 'text-[#5C4433] hover:bg-[#F3E7D8]'
            }`}
          >
            <CircleDot className="h-3.5 w-3.5" />
            <span>丟球</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBall((b) => ({ ...b, active: false }));
              setTool((t) => (t === 'brush' ? 'pet' : 'brush'));
              setToolProgress(0);
              sound.playPop();
              setPetFeedback('「在貓咪身上來回滑動幫忙梳毛吧 ✨」');
            }}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition ${
              tool === 'brush'
                ? 'bg-[#5E9AC7] text-white shadow-xs'
                : 'text-[#5C4433] hover:bg-[#F3E7D8]'
            }`}
          >
            <Brush className="h-3.5 w-3.5" />
            <span>梳毛</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBall((b) => ({ ...b, active: false }));
              setTool((t) => (t === 'treat' ? 'pet' : 'treat'));
              setToolProgress(0);
              sound.playPop();
              setPetFeedback('「把肉泥移到貓咪嘴邊親手餵牠吃！」');
            }}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition ${
              tool === 'treat'
                ? 'bg-[#D95B43] text-white shadow-xs'
                : 'text-[#5C4433] hover:bg-[#F3E7D8]'
            }`}
          >
            <Utensils className="h-3.5 w-3.5" />
            <span>餵泥</span>
          </button>

          <button
            type="button"
            onClick={handleCallCat}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold text-[#5C4433] transition hover:bg-[#F3E7D8]"
          >
            <Megaphone className="h-3.5 w-3.5 text-[#D97B34]" />
            <span>叫過來</span>
          </button>

          <button
            type="button"
            onClick={handleStartHighFive}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition ${
              highFiveReady
                ? 'bg-[#E5A93B] text-white shadow-xs'
                : 'text-[#5C4433] hover:bg-[#F3E7D8]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#C56E18]" />
            <span>擊掌</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBall((b) => ({ ...b, active: false }));
              setTool('pet');
              setToolProgress(0);
              setArrangeMode((v) => !v);
              sound.playPop();
            }}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition ${
              arrangeMode
                ? 'bg-[#6F8F6B] text-white shadow-xs'
                : 'text-[#5C4433] hover:bg-[#F3E7D8]'
            }`}
          >
            <Move className="h-3.5 w-3.5" />
            <span>佈置</span>
          </button>
        </div>
      )}

      {/* Mobile Collapsible Unified Trigger Pill & Expandable Drawer (< lg) */}
      {!isVisiting && (cat || mobileDockActions) && !mobileMenuOpen && (
        <div
          className="pointer-events-auto absolute right-3 z-30 flex items-center gap-1.5 lg:hidden"
          style={{ bottom: 'calc(1.9rem + env(safe-area-inset-bottom))' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {cat && tool !== 'pet' && (
            <button
              type="button"
              onClick={() => {
                setTool('pet');
                setToolProgress(0);
                setBall((b) => ({ ...b, active: false }));
                sound.playPop();
              }}
              aria-label="結束目前互動工具並回到摸摸模式"
              className={`flex items-center gap-1 rounded-full border px-2.5 py-2 text-[11px] font-bold text-white shadow-md transition active:scale-95 ${
                tool === 'brush'
                  ? 'border-[#4D86B3] bg-[#5E9AC7]'
                  : tool === 'treat'
                    ? 'border-[#C14C36] bg-[#D95B43]'
                    : 'border-[#C56A26] bg-[#D97B34]'
              }`}
            >
              <span>{tool === 'ball' ? '丟球中' : tool === 'brush' ? '梳毛中' : '餵泥中'}</span>
              <X className="h-3 w-3" />
            </button>
          )}

          <button
            type="button"
            aria-expanded={false}
            aria-label="展開互動工具與小屋選單"
            onClick={() => {
              sound.playPop();
              setMobileMenuOpen(true);
            }}
            className="relative flex items-center gap-1.5 rounded-full border border-[#E5D3BD] bg-[#FDF9F2]/94 px-3.5 py-2 text-xs font-bold text-[#4A3728] shadow-lg backdrop-blur-md transition hover:bg-[#FDF9F2] active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#D97B34]" />
            <span>互動・選單</span>
            <ChevronUp className="h-3.5 w-3.5 text-[#8A705C]" />
            {unclaimedGoalsCount > 0 && (
              <span
                aria-label="有可領取的今日小目標獎勵"
                className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D95B43] px-1 text-[10px] font-bold text-white shadow-xs"
              >
                {unclaimedGoalsCount}
              </span>
            )}
          </button>
        </div>
      )}

      {!isVisiting && (cat || mobileDockActions) && mobileMenuOpen && (
        <div
          role="region"
          aria-label="互動工具與小屋選單"
          className="pointer-events-auto absolute inset-x-3 z-30 mx-auto max-w-md rounded-3xl border border-[#E5D3BD] bg-[#FDF9F2]/95 p-3 shadow-2xl backdrop-blur-md lg:hidden"
          style={{ bottom: 'calc(1.9rem + env(safe-area-inset-bottom))' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-bold tracking-wide text-[#8A705C]">
              互動工具與小屋選單
            </span>
            <button
              type="button"
              aria-expanded={true}
              aria-label="收合互動工具與小屋選單"
              onClick={() => {
                sound.playPop();
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-1 rounded-full bg-[#F3E7D8] px-2.5 py-1 text-[11px] font-bold text-[#5C4433] transition active:scale-95"
            >
              <span>收合</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
          </div>

          {cat && (
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setTool('pet');
                  setToolProgress(0);
                  setBall((b) => ({ ...b, active: false }));
                  sound.playPop();
                }}
                className={`flex items-center justify-center gap-1 rounded-2xl py-2 text-xs font-bold transition active:scale-95 ${
                  tool === 'pet'
                    ? 'bg-[#D97B34] text-white shadow-xs'
                    : 'bg-[#FAF2E7] text-[#5C4433]'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                <span>摸摸</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTool((t) => {
                    const next = t === 'ball' ? 'pet' : 'ball';
                    if (next === 'ball') launchBall(68, 42);
                    else setBall((b) => ({ ...b, active: false }));
                    return next;
                  });
                  setToolProgress(0);
                }}
                className={`flex items-center justify-center gap-1 rounded-2xl py-2 text-xs font-bold transition active:scale-95 ${
                  tool === 'ball'
                    ? 'bg-[#D97B34] text-white shadow-xs'
                    : 'bg-[#FAF2E7] text-[#5C4433]'
                }`}
              >
                <CircleDot className="h-3.5 w-3.5" />
                <span>丟球</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBall((b) => ({ ...b, active: false }));
                  setTool((t) => (t === 'brush' ? 'pet' : 'brush'));
                  setToolProgress(0);
                  sound.playPop();
                  setPetFeedback('「在貓咪身上來回滑動幫忙梳毛吧 ✨」');
                }}
                className={`flex items-center justify-center gap-1 rounded-2xl py-2 text-xs font-bold transition active:scale-95 ${
                  tool === 'brush'
                    ? 'bg-[#5E9AC7] text-white shadow-xs'
                    : 'bg-[#FAF2E7] text-[#5C4433]'
                }`}
              >
                <Brush className="h-3.5 w-3.5" />
                <span>梳毛</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBall((b) => ({ ...b, active: false }));
                  setTool((t) => (t === 'treat' ? 'pet' : 'treat'));
                  setToolProgress(0);
                  sound.playPop();
                  setPetFeedback('「把肉泥移到貓咪嘴邊親手餵牠吃！」');
                }}
                className={`flex items-center justify-center gap-1 rounded-2xl py-2 text-xs font-bold transition active:scale-95 ${
                  tool === 'treat'
                    ? 'bg-[#D95B43] text-white shadow-xs'
                    : 'bg-[#FAF2E7] text-[#5C4433]'
                }`}
              >
                <Utensils className="h-3.5 w-3.5" />
                <span>餵泥</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleCallCat();
                }}
                className="flex items-center justify-center gap-1 rounded-2xl bg-[#FAF2E7] py-2 text-xs font-bold text-[#5C4433] transition active:scale-95"
              >
                <Megaphone className="h-3.5 w-3.5 text-[#D97B34]" />
                <span>叫過來</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleStartHighFive();
                }}
                className={`flex items-center justify-center gap-1 rounded-2xl py-2 text-xs font-bold transition active:scale-95 ${
                  highFiveReady
                    ? 'bg-[#E5A93B] text-white shadow-xs'
                    : 'bg-[#FAF2E7] text-[#5C4433]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#C56E18]" />
                <span>擊掌</span>
              </button>
            </div>
          )}

          {mobileDockActions && (
            <div
              className={`grid grid-cols-5 gap-1 ${
                cat ? 'mt-2.5 border-t border-[#EFE3D3] pt-2.5' : ''
              }`}
            >
              <button
                type="button"
                disabled={!cat}
                onClick={() => {
                  mobileDockActions.onQuickFeed();
                }}
                className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition hover:bg-[#F5E7D6] active:scale-95 disabled:opacity-45"
              >
                <Utensils className="h-4.5 w-4.5 text-[#D97B34]" />
                <span>餵乾乾</span>
              </button>
              <button
                type="button"
                disabled={!cat}
                onClick={() => {
                  mobileDockActions.onOpenCare();
                }}
                className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition hover:bg-[#F5E7D6] active:scale-95 disabled:opacity-45"
              >
                <Droplets className="h-4.5 w-4.5 text-[#5E9AC7]" />
                <span>日常照護</span>
              </button>
              <button
                type="button"
                disabled={!cat}
                onClick={() => {
                  mobileDockActions.onOpenMinigame();
                }}
                className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition hover:bg-[#F5E7D6] active:scale-95 disabled:opacity-45"
              >
                <Gamepad2 className="h-4.5 w-4.5 text-[#E06B7D]" />
                <span>逗貓玩</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  mobileDockActions.onOpenShop();
                }}
                className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition hover:bg-[#F5E7D6] active:scale-95"
              >
                <ShoppingBag className="h-4.5 w-4.5 text-[#B86A22]" />
                <span>商店</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  mobileDockActions.onOpenDiary();
                }}
                className="flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-bold text-[#5C4433] transition hover:bg-[#F5E7D6] active:scale-95"
              >
                <BookOpen className="h-4.5 w-4.5 text-[#7A9B76]" />
                <span>手札相簿</span>
              </button>
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#EFE3D3] pt-2">
            {onOpenGoals && (
              <button
                type="button"
                onClick={() => {
                  onOpenGoals();
                }}
                className="relative flex flex-1 items-center justify-center gap-1 rounded-2xl bg-[#FFF3DC] px-2.5 py-1.5 text-xs font-bold text-[#9C5722] transition active:scale-95"
              >
                <Award className="h-3.5 w-3.5" />
                <span>今日目標</span>
                {unclaimedGoalsCount > 0 && (
                  <span className="rounded-full bg-[#D95B43] px-1.5 text-[10px] text-white">
                    {unclaimedGoalsCount}
                  </span>
                )}
              </button>
            )}
            {placedFurniture.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBall((b) => ({ ...b, active: false }));
                  setTool('pet');
                  setArrangeMode((v) => !v);
                  sound.playPop();
                }}
                className={`flex flex-1 items-center justify-center gap-1 rounded-2xl px-2.5 py-1.5 text-xs font-bold transition active:scale-95 ${
                  arrangeMode
                    ? 'bg-[#6F8F6B] text-white'
                    : 'bg-[#FAF2E7] text-[#5C4433]'
                }`}
              >
                <Move className="h-3.5 w-3.5" />
                <span>{arrangeMode ? '結束佈置' : '移動傢俱'}</span>
              </button>
            )}
            {furnitureLayout && Object.keys(furnitureLayout).length > 0 && onResetFurnitureLayout && (
              <button
                type="button"
                onClick={() => {
                  onResetFurnitureLayout();
                  sound.playPop();
                }}
                className="flex items-center gap-1 rounded-2xl bg-[#FAF2E7] px-2.5 py-1.5 text-xs font-bold text-[#9C5722] transition active:scale-95"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>預設</span>
              </button>
            )}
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
