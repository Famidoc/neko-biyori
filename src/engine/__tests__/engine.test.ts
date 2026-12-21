import { describe, expect, it } from 'vitest';
import { BREED_LIST } from '../../data/breeds';
import { clampFloorBottomPct, ROOM_SPOTS } from '../../data/catBehaviors';
import {
  CAT_ANCHORS,
  getCatAnchor,
  getCatPoseAnchor,
  KITTEN_ANCHORS,
  KITTEN_SLEEPING_ANCHORS,
  SLEEPING_ANCHORS,
} from '../../data/catAnchors';
import { getCatGrowthInfo, getCatSpritePath } from '../../data/growth';
import {
  evaluateJumpArc,
  getCatLocomotionSheet,
  hasLocomotionSheets,
  resolveLocomotionFrameIndex,
} from '../../data/catAnimations';
import { getIntimacyInfo, STARLIGHT_CROWN_ID } from '../../data/intimacy';
import { getRoomImagePath } from '../../data/rooms';
import {
  adoptCat,
  applyLuckyFishBonus,
  buyAccessory,
  buyFurniture,
  buyRoomTheme,
  completeMinigame,
  createInitialSave,
  feedCat,
  performCare,
  petCat,
  PLAY_REWARD_COOLDOWN_MS,
  reconcileIntimacyMilestones,
  rehomeCat,
  renameCat,
  resetFurnitureLayout,
  rewardInteractivePlay,
  selectRoomTheme,
  toggleAccessory,
  toggleCatKittenRecall,
  toggleFurniture,
  updateFurniturePosition,
} from '../actions';
import {
  claimDailyGoalReward,
  countUnclaimedGoals,
  ensureDailyVisit,
  getLocalDateKey,
  markDailyGoalCompleted,
} from '../dailyGoals';
import { generateOfflineDiary } from '../diary';
import {
  ACTIVE_WINDOWSILL_SCALE,
  clampFloorBottomPctForStage,
  getCatWidthPx,
  getCompanionBaseScale,
  getWindowGlassProjection,
  getWindowsillSpritePlacement,
  isPointOnWindowsill,
  resolveSmartFloorPlacement,
  roomImgToStage,
  SPRITE_BOTTOM_PAD_RATIO,
  stageToRoomImg,
} from '../roomProjection';
import { hasSaveMeaningfulDiff, isEmptyFreshSave, mergeSaveData } from '../saveMerge';
import { MIN_STAT_FLOOR, resolveCatDisplayState, simulateElapsedTime } from '../simulation';
import {
  buildPublicHouseSnapshot,
  buildVisitQrUrl,
  buildVisitShareUrl,
  computeNextHouseVisitStats,
  decodeHouseCard,
  encodeHouseCard,
  extractVisitParams,
  filterActiveLiveVisitors,
  formatLiveVisitorSummary,
  generateHouseCode,
  getReturnVisitSetupStatus,
  getTaipeiDateKey,
  hasCustomHouseCode,
  ingestIncomingGuestbook,
  isOwnHouse,
  LIVE_VISITOR_STALE_MS,
  markHouseVisitCounted,
  normalizeCustomHouseCode,
  recordIncomingVisitLog,
  recordOutgoingVisitReward,
  removeGuestbookEntry,
  resolveEffectiveVisitStats,
  resolveLatestVisitorBanner,
  shouldCountHouseVisit,
  shouldShowNewVisitorReminder,
  updateHouseProfile,
  VISIT_COUNT_COOLDOWN_MS,
  VISIT_GIFT_FISH,
} from '../social';
import { detectInAppBrowser } from '../../utils/inAppBrowser';

describe('Neko Biyori Core Engine', () => {
  it('maintains zero-stress floor even after 72 hours offline and calms down with premium puree', () => {
    const t0 = 1_700_000_000_000;
    const base = createInitialSave(t0);
    const { save: s1, cat } = adoptCat(base, 'tabby', '小麥', 'afternoon', t0);

    const t72h = t0 + 72 * 3600_000;
    const { cat: aged, elapsedHours } = simulateElapsedTime(cat, t72h, 'afternoon');

    expect(elapsedHours).toBeCloseTo(72, 1);
    expect(aged.stats.hunger).toBeGreaterThanOrEqual(MIN_STAT_FLOOR);
    expect(aged.stats.mood).toBeGreaterThanOrEqual(MIN_STAT_FLOOR);
    expect(aged.stats.cleanliness).toBeGreaterThanOrEqual(MIN_STAT_FLOOR);
    expect(aged.stats.energy).toBeGreaterThanOrEqual(15);

    // With cardboard box placed & low mood, triggers cute hiding-box state (peeks visibly with idle pose)
    const display = resolveCatDisplayState(aged, 'afternoon', true, null, t72h, true);
    expect(display.moodStatus).toBe('hiding-box');
    expect(display.isHidingInBox).toBe(true);
    expect(display.pose).toBe('idle');

    // Feeding premium puree restores mood immediately
    const agedSave = { ...s1, cats: [aged], fishCoins: 50 };
    const fed = feedCat(agedSave, 'premium-puree', 'afternoon', t72h);
    expect(fed).not.toBeNull();
    expect(fed!.save.cats[0].stats.mood).toBeGreaterThanOrEqual(65);
    expect(fed!.transient.pose).toBe('eating');
  });

  it('implements breed traits: tabby purr boost, orange chubby egg, calico Lv.3 gift, tuxedo +30% fish, white sunlit aura, black night eyes', () => {
    const t0 = 1_700_000_000_000;

    // 1. Tabby gets 1.25x pet XP compared to baseline
    const tabbyInit = adoptCat(createInitialSave(t0), 'tabby', '茶茶', 'afternoon', t0);
    const tabbyPet = petCat(tabbyInit.save, 'head', 'afternoon', t0 + 1000);
    expect(tabbyPet!.save.cats[0].intimacyXp).toBe(Math.round(3 * 1.25));

    // 2. Orange cat becomes chubby when fed above 85 hunger
    const orangeInit = adoptCat(createInitialSave(t0), 'orange', '阿橘', 'afternoon', t0);
    const orangeFed = feedCat(orangeInit.save, 'fish-can', 'afternoon', t0 + 1000);
    const orangeState = resolveCatDisplayState(
      orangeFed!.save.cats[0],
      'afternoon',
      true,
      null,
      t0 + 2000,
      false,
    );
    expect(orangeFed!.save.cats[0].stats.hunger).toBeGreaterThanOrEqual(85);
    expect(orangeState.isChubbyOrange).toBe(true);

    // 3. Calico Lv.3+ leaves secret gift on gentle pet roll
    const calicoInit = adoptCat(createInitialSave(t0), 'calico', '麻糬', 'afternoon', t0);
    const lv3Save = {
      ...calicoInit.save,
      cats: [{ ...calicoInit.cat, intimacyXp: 350 }],
    };
    const giftPet = petCat(lv3Save, 'head', 'afternoon', t0 + 1000, 0.05);
    expect(giftPet!.unlockedGift).not.toBeNull();
    expect(giftPet!.save.cats[0].gifts.length).toBe(1);

    // 4. Tuxedo gets +30% fish in toy minigame
    const tuxInit = adoptCat(createInitialSave(t0), 'tuxedo', '賓士', 'afternoon', t0);
    const tuxGame = completeMinigame(tuxInit.save, 10, 5, 'feather', 'afternoon', t0 + 1000);
    // baseFish = round(10*0.6 + 5*0.5) = 9; round(9 * 1.3) = 12
    expect(tuxGame.fishEarned).toBe(12);

    // 5. White cat sunlit aura during morning/afternoon when clean >= 80
    const whiteInit = adoptCat(createInitialSave(t0), 'white', '雪球', 'morning', t0);
    const whiteState = resolveCatDisplayState(
      whiteInit.cat,
      'morning',
      true,
      null,
      t0 + 1000,
      false,
    );
    expect(whiteState.hasSunlitAura).toBe(true);

    // 6. Black cat night bonus & glowing eyes when lamp is off at night
    const blackInit = adoptCat(createInitialSave(t0), 'black', '煤球', 'night', t0);
    const blackPet = petCat(blackInit.save, 'head', 'night', t0 + 1000);
    expect(blackPet!.save.cats[0].intimacyXp).toBe(Math.round(3 * 1.25));
    const blackState = resolveCatDisplayState(
      blackInit.cat,
      'night',
      false,
      null,
      t0 + 1000,
      false,
    );
    expect(blackState.hasNightEyes).toBe(true);
    expect(blackState.moodStatus).toBe('night-eyes');
  });

  it('enforces zoned petting: belly triggers airplane-ears before Lv.3 and belly-trust at Lv.3+', () => {
    const t0 = 1_700_000_000_000;
    const { save } = adoptCat(createInitialSave(t0), 'tortoiseshell', '焦糖', 'afternoon', t0);

    const lv1Belly = petCat(save, 'belly', 'afternoon', t0 + 1000);
    expect(lv1Belly!.zoneOutcome).toBe('airplane-ears');
    expect(lv1Belly!.transient.reason).toBe('airplane-ears');

    const lv3Save = {
      ...save,
      cats: [{ ...save.cats[0], intimacyXp: 320 }],
    };
    const lv3Belly = petCat(lv3Save, 'belly', 'afternoon', t0 + 2000);
    expect(lv3Belly!.zoneOutcome).toBe('belly-trust');
    expect(lv3Belly!.transient.reason).toBe('belly-trust');
  });

  it('generates 1-3 offline diary entries including tuxedo midnight parkour', () => {
    const t0 = 1_700_000_000_000;
    const { cat } = adoptCat(createInitialSave(t0), 'tuxedo', '歐reo', 'night', t0);

    const entries24h = generateOfflineDiary(cat, 24, 'night', t0 + 24 * 3600_000, 0);
    expect(entries24h.length).toBe(3);
    expect(entries24h[0].tag).toBe('深夜客廳跑酷');
  });

  it('merges cross-device saves without losing cats, furniture, accessories, or higher intimacy XP', () => {
    const t0 = 1_700_000_000_000;
    const base = createInitialSave(t0);
    const { save: shared } = adoptCat(base, 'tabby', '小麥', 'afternoon', t0);

    // Device A buys straw-hat and gains XP
    const devA1 = buyAccessory({ ...shared, fishCoins: 200, totalFishEarned: 200 }, 'straw-hat', t0 + 10_000)!;
    const devA2 = petCat(devA1, 'head', 'afternoon', t0 + 20_000)!.save;

    // Device B adopts a second cat and buys plush-cushion
    const devB1 = adoptCat(shared, 'white', '白雲', 'evening', t0 + 15_000).save;
    const devB2 = buyFurniture({ ...devB1, fishCoins: 150, totalFishEarned: 150 }, 'plush-cushion', t0 + 25_000)!;
    const devB3 = toggleFurniture(devB2, 'cardboard-box', t0 + 26_000);

    const merged = mergeSaveData(devA2, devB3);
    expect(merged.cats.length).toBe(2);
    expect(merged.unlockedAccessories).toContain('straw-hat');
    expect(merged.unlockedFurniture).toContain('plush-cushion');
    expect(merged.totalFishEarned).toBe(201); // 200 + 1 from petting
    const mergedTabby = merged.cats.find((c) => c.breed === 'tabby')!;
    expect(mergedTabby.intimacyXp).toBe(devA2.cats[0].intimacyXp);
  });

  it('rewards interactive play actions (highfive, ball-catch, hand-feed, hand-brush) with breed/night bonuses', () => {
    const t0 = 1_700_000_000_000;
    const { save } = adoptCat(createInitialSave(t0), 'black', '煤球', 'night', t0);

    const hf = rewardInteractivePlay(save, 'highfive', 'night', t0 + 1000)!;
    expect(hf.fishReward).toBe(2);
    expect(hf.xpReward).toBe(Math.round(4 * 1.25));
    expect(hf.save.fishCoins).toBe(62);

    const ball = rewardInteractivePlay(hf.save, 'ball-catch', 'night', t0 + 1000 + PLAY_REWARD_COOLDOWN_MS)!;
    expect(ball.fishReward).toBe(1);
    expect(ball.save.fishCoins).toBe(63);

    const feed = rewardInteractivePlay(
      ball.save,
      'hand-feed',
      'afternoon',
      t0 + 1000 + PLAY_REWARD_COOLDOWN_MS * 2,
    )!;
    expect(feed.save.cats[0].stats.hunger).toBe(100);

    const brush = rewardInteractivePlay(
      feed.save,
      'hand-brush',
      'afternoon',
      t0 + 1000 + PLAY_REWARD_COOLDOWN_MS * 3,
    )!;
    expect(brush.fishReward).toBe(2);
    expect(brush.save.cats[0].stats.cleanliness).toBe(100);
  });

  it('allows equipping head, neck, and face accessories simultaneously while replacing same-slot items', () => {
    const t0 = 1_700_000_000_000;
    const { save } = adoptCat(createInitialSave(t0), 'calico', '麻糬', 'afternoon', t0);
    const rich = { ...save, fishCoins: 500, totalFishEarned: 500 };

    const s1 = buyAccessory(rich, 'beret-hat', t0 + 1000)!;
    const s2 = buyAccessory(s1, 'cape-cloak', t0 + 2000)!;
    const s3 = buyAccessory(s2, 'round-glasses', t0 + 3000)!;

    expect(s3.cats[0].equippedAccessories).toEqual([
      'beret-hat',
      'cape-cloak',
      'round-glasses',
    ]);

    // Replacing head slot with crown-mini keeps neck & face intact
    const s4 = buyAccessory(s3, 'crown-mini', t0 + 4000)!;
    expect(s4.cats[0].equippedAccessories).toContain('crown-mini');
    expect(s4.cats[0].equippedAccessories).toContain('cape-cloak');
    expect(s4.cats[0].equippedAccessories).toContain('round-glasses');
    expect(s4.cats[0].equippedAccessories).not.toContain('beret-hat');
  });

  it('keeps windowsill and floor click coordinates grounded on wooden surfaces', () => {
    expect(ROOM_SPOTS.windowsill.bottomPct).toBeCloseTo(36.2, 1);
    expect(clampFloorBottomPct(20, 28)).toBeLessThanOrEqual(10);
    expect(clampFloorBottomPct(50, 28)).toBeLessThanOrEqual(13.5);
    expect(clampFloorBottomPct(75, 28)).toBeLessThanOrEqual(16);
    expect(clampFloorBottomPct(30, 3)).toBe(8);
  });

  it('puts cat to sleep and accelerates energy recovery whenever lamp is turned off', () => {
    const t0 = 1_700_000_000_000;
    const { cat } = adoptCat(createInitialSave(t0), 'black', '煤球', 'afternoon', t0);
    const tiredCat = { ...cat, stats: { ...cat.stats, energy: 50 } };

    // Daytime lamp off -> cat naps & recovers energy faster
    const dayNap = resolveCatDisplayState(tiredCat, 'afternoon', false, null, t0 + 1000, false);
    expect(dayNap.pose).toBe('sleeping');
    expect(dayNap.hasNightEyes).toBe(false);

    const { cat: rested } = simulateElapsedTime(tiredCat, t0 + 2 * 3600_000, 'afternoon', false);
    expect(rested.stats.energy).toBeCloseTo(67, 0); // 50 + 8.5 * 2

    // Nighttime lamp off -> black cat glowing eyes egg
    const nightNap = resolveCatDisplayState(tiredCat, 'night', false, null, t0 + 1000, false);
    expect(nightNap.pose).toBe('sleeping');
    expect(nightNap.hasNightEyes).toBe(true);
  });

  it('projects room image coordinates consistently across mobile, desktop, and ultrawide viewports', () => {
    const viewports = [
      { w: 390, h: 844 },
      { w: 920, h: 800 },
      { w: 1800, h: 800 },
    ];

    for (const vp of viewports) {
      const stagePt = roomImgToStage(780, 540, vp.w, vp.h);
      const roundTrip = stageToRoomImg(stagePt.xPct, stagePt.bottomPct, vp.w, vp.h);
      expect(roundTrip.imgX).toBeCloseTo(780, 3);
      expect(roundTrip.imgY).toBeCloseTo(540, 3);
    }

    // Windowsill slopes upward from left to right (larger imgX => higher bottomPct)
    const leftSill = getWindowsillSpritePlacement({
      imgX: 500,
      stageW: 920,
      stageH: 800,
      spriteHeightPx: 200,
      kind: 'cat',
    });
    const rightSill = getWindowsillSpritePlacement({
      imgX: 850,
      stageW: 920,
      stageH: 800,
      spriteHeightPx: 200,
      kind: 'cat',
    });
    expect(rightSill.bottomPct).toBeGreaterThan(leftSill.bottomPct);

    // Container bottomPct shifts down by sprite bottom transparent padding
    const expectedPadPct = ((200 * SPRITE_BOTTOM_PAD_RATIO) / 800) * 100;
    expect(leftSill.surfaceBottomPct - leftSill.bottomPct).toBeCloseTo(expectedPadPct, 4);

    // Mobile right-side windowsill tap works where old hardcoded bounds failed
    expect(isPointOnWindowsill(70, 46, 390, 844)).toBe(true);
    expect(isPointOnWindowsill(50, 15, 390, 844)).toBe(false);

    // Floor clamping keeps paws strictly below baseboard on both mobile and desktop
    const mobileMaxFloor = clampFloorBottomPctForStage(
      70,
      40,
      390,
      844,
      getCatWidthPx(390, 0.92),
    );
    expect(mobileMaxFloor).toBeLessThanOrEqual(22);
    expect(mobileMaxFloor).toBeGreaterThanOrEqual(8);

    const desktopMaxFloor = clampFloorBottomPctForStage(
      20,
      40,
      920,
      800,
      getCatWidthPx(1280, 0.92),
    );
    expect(desktopMaxFloor).toBeLessThanOrEqual(20);
  });

  it('updates, merges, and resets custom draggable furniture layout cleanly', () => {
    const t0 = 1_700_000_000_000;
    const base = createInitialSave(t0);

    const moved = updateFurniturePosition(
      base,
      'scratch-post',
      { x: 42.5, y: 12.0 },
      t0 + 5000,
    );
    const movedPot = updateFurniturePosition(
      moved,
      'succulent-pot',
      { x: 810, y: 0 },
      t0 + 6000,
    );
    expect(movedPot.furnitureLayout).toEqual({
      'scratch-post': { x: 42.5, y: 12.0 },
      'succulent-pot': { x: 810, y: 0 },
    });

    // Newer remote save overrides or preserves layout during cross-device merge
    const merged = mergeSaveData(base, movedPot);
    expect(merged.furnitureLayout?.['scratch-post']).toEqual({ x: 42.5, y: 12.0 });
    expect(merged.furnitureLayout?.['succulent-pot']).toEqual({ x: 810, y: 0 });

    const reset = resetFurnitureLayout(merged, t0 + 9000);
    expect(reset.furnitureLayout).toEqual({});
  });

  it('auto-relocates new floor furniture to open spot when another dragged item covers its default', () => {
    const placed = ['succulent-pot', 'plush-cushion', 'cardboard-box', 'scratch-post', 'yarn-basket'];

    // Unobstructed -> default desktop spot
    const normalYarn = resolveSmartFloorPlacement('yarn-basket', placed, {}, false);
    expect(normalYarn).toEqual({ x: 17.5, y: 10 });

    // Plush cushion dragged onto bottom-left covering yarn-basket default { x: 17.5, y: 10 }
    const crowdedLayout = {
      'plush-cushion': { x: 11, y: 6 },
      'cardboard-box': { x: 85, y: 18 },
      'scratch-post': { x: 75, y: 5 },
    };
    const smartYarn = resolveSmartFloorPlacement('yarn-basket', placed, crowdedLayout, false);
    const distFromCushion = Math.hypot(
      smartYarn.x - crowdedLayout['plush-cushion'].x,
      (smartYarn.y - crowdedLayout['plush-cushion'].y) * 1.4,
    );
    expect(distFromCushion).toBeGreaterThanOrEqual(16);

    // Explicit position for yarn-basket always wins
    const explicitYarn = resolveSmartFloorPlacement(
      'yarn-basket',
      placed,
      { ...crowdedLayout, 'yarn-basket': { x: 25, y: 9 } },
      false,
    );
    expect(explicitYarn).toEqual({ x: 25, y: 9 });
  });

  it('tracks zero-stress daily cozy goals, monotonic companionDays, and merges same-day goals', () => {
    const day1 = new Date(2026, 11, 10, 10, 0, 0).getTime();
    const day4 = new Date(2026, 11, 13, 18, 0, 0).getTime();
    const s0 = ensureDailyVisit(createInitialSave(day1), day1);
    expect(s0.companionDays).toBe(1);
    expect(s0.lastVisitDateKey).toBe(getLocalDateKey(day1));

    // Complete interact goal & claim +10 fish once
    const s1 = markDailyGoalCompleted(s0, 'interact', day1 + 1000);
    expect(countUnclaimedGoals(s1, day1 + 1000)).toBe(1);
    const claimed = claimDailyGoalReward(s1, 'interact', day1 + 2000)!;
    expect(claimed.rewardFish).toBe(10);
    expect(claimed.save.fishCoins).toBe(s0.fishCoins + 10);
    expect(claimDailyGoalReward(claimed.save, 'interact', day1 + 3000)).toBeNull();

    // Skipping days never breaks streak; increments companionDays monotonically on new visit
    const sNext = ensureDailyVisit(claimed.save, day4);
    expect(sNext.companionDays).toBe(2);
    expect(sNext.dailyProgress?.completedIds).toEqual([]);

    // Same-day merge unions completedIds & claimedIds across devices
    const devA = markDailyGoalCompleted(sNext, 'care', day4 + 1000);
    const devB = markDailyGoalCompleted(sNext, 'photo', day4 + 2000);
    const merged = mergeSaveData(devA, devB);
    expect(merged.dailyProgress?.completedIds).toContain('care');
    expect(merged.dailyProgress?.completedIds).toContain('photo');
    expect(merged.companionDays).toBe(2);
  });

  it('projects outdoor window glass strictly inside curtains & windowsill across desktop and mobile', () => {
    const desktop = getWindowGlassProjection(1200, 800);
    expect(desktop.points).toHaveLength(4);
    expect(desktop.clipPolygonCss).toContain('polygon(');
    expect(desktop.bounds.width).toBeGreaterThan(250);
    expect(desktop.bounds.height).toBeGreaterThan(150);
    // Bottom glass edges must stay above windowsill top surface (~525 imgY)
    const sillAtLeft = getWindowsillSpritePlacement({
      imgX: 340,
      stageW: 1200,
      stageH: 800,
      spriteHeightPx: 120,
      kind: 'pot',
    });
    const sillYFromTop = 800 * (1 - sillAtLeft.surfaceBottomPct / 100);
    expect(desktop.points[3].stageY).toBeLessThan(sillYFromTop);

    const mobile = getWindowGlassProjection(390, 844);
    expect(mobile.points).toHaveLength(4);
    expect(mobile.bounds.minX).toBeGreaterThanOrEqual(0);
    expect(mobile.bounds.minY).toBeGreaterThanOrEqual(0);
    expect(mobile.bounds.width).toBeGreaterThan(100);
    expect(mobile.bounds.height).toBeGreaterThan(150);
  });

  it('throttles rapid repeated petting, care, interactive play, and free feeding while allowing paid snacks', () => {
    const t0 = 1_700_000_000_000;
    const { save } = adoptCat(createInitialSave(t0), 'orange', '阿橘', 'afternoon', t0);

    // Rapid petting grants XP & fish on first pet, then throttles within cooldown
    const p1 = petCat(save, 'head', 'afternoon', t0 + 1000)!;
    expect(p1.save.cats[0].intimacyXp).toBe(3);
    expect(p1.fishBonus).toBe(1);

    const p2 = petCat(p1.save, 'head', 'afternoon', t0 + 3000)!;
    expect(p2.save.cats[0].intimacyXp).toBe(3);
    expect(p2.fishBonus).toBe(0);

    // Rapid care grants +2 fish & XP once, then throttles reward while still restoring stats
    const c1 = performCare(p2.save, 'brush', 'afternoon', t0 + 5000)!;
    expect(c1.fishReward).toBe(2);
    const c2 = performCare(c1.save, 'water', 'afternoon', t0 + 7000)!;
    expect(c2.fishReward).toBe(0);
    expect(c2.save.cats[0].intimacyXp).toBe(c1.save.cats[0].intimacyXp);

    // Rapid interactive play throttles fish/XP within cooldown
    const play1 = rewardInteractivePlay(c2.save, 'highfive', 'afternoon', t0 + 9000)!;
    expect(play1.fishReward).toBe(2);
    const play2 = rewardInteractivePlay(play1.save, 'highfive', 'afternoon', t0 + 11000)!;
    expect(play2.fishReward).toBe(0);
    expect(play2.xpReward).toBe(0);

    // Free kibble throttles XP within cooldown, paid fish-can always grants XP
    const f1 = feedCat(play2.save, 'basic-kibble', 'afternoon', t0 + 12000)!;
    const xpAfterFree1 = f1.save.cats[0].intimacyXp;
    const f2 = feedCat(f1.save, 'basic-kibble', 'afternoon', t0 + 14000)!;
    expect(f2.save.cats[0].intimacyXp).toBe(xpAfterFree1);
    const fPaid = feedCat(f2.save, 'fish-can', 'afternoon', t0 + 15000)!;
    expect(fPaid.save.cats[0].intimacyXp).toBe(xpAfterFree1 + 6);
  });

  it('reconciles Lv.5-10+ intimacy milestones retroactively, unlocks exclusive wreath, and triggers all-breed gifts & perks', () => {
    const t0 = 1_700_000_000_000;
    const base = createInitialSave(t0);
    const { save, cat } = adoptCat(base, 'tabby', 'Nana', 'afternoon', t0);

    // Simulate legacy Lv.5 cat with 3617 XP (now Lv.8)
    const legacySave = {
      ...save,
      cats: [{ ...cat, intimacyXp: 3617, claimedIntimacyLevel: undefined }],
    };
    const rec1 = reconcileIntimacyMilestones(legacySave, 'afternoon', t0 + 1000);
    const info8 = getIntimacyInfo(3617);
    expect(info8.level).toBe(8);
    expect(info8.title).toBe('歲月靜好');
    // Lv.5 (+25) + Lv.6 (+30) + Lv.7 (+40) + Lv.8 (+50) = +145 fish
    expect(rec1.save.fishCoins).toBe(save.fishCoins + 145);
    expect(rec1.save.cats[0].claimedIntimacyLevel).toBe(8);
    expect(rec1.announcements.length).toBe(1);

    // Idempotent on second reconciliation
    const rec2 = reconcileIntimacyMilestones(rec1.save, 'afternoon', t0 + 2000);
    expect(rec2.save.fishCoins).toBe(rec1.save.fishCoins);
    expect(rec2.announcements).toHaveLength(0);

    // Exclusive starlight wreath cannot be bought directly in shop
    expect(buyAccessory({ ...rec2.save, fishCoins: 999 }, STARLIGHT_CROWN_ID, t0 + 2500)).toBeNull();

    // Lv.6+ non-calico breed drops breed-specific gift; Lv.7 has starlight aura; Lv.8 cuddle-request works
    const lv8Display = resolveCatDisplayState(
      rec2.save.cats[0],
      'afternoon',
      true,
      null,
      t0 + 3000,
      false,
    );
    expect(lv8Display.hasStarlightAura).toBe(true);

    const tabbyGiftPet = petCat(rec2.save, 'head', 'afternoon', t0 + 4000, 0.05)!;
    expect(tabbyGiftPet.unlockedGift).not.toBeNull();
    expect(tabbyGiftPet.save.cats[0].gifts[0].fromCatName).toBe('Nana');

    const cuddle = rewardInteractivePlay(tabbyGiftPet.save, 'cuddle-request', 'afternoon', t0 + 5000)!;
    expect(cuddle.fishReward).toBe(3);

    // Lv.9 lucky fish bonus (+15%) and Lv.10 + Starlight Milestones (+50 fish per +1000 XP)
    expect(applyLuckyFishBonus(1, 9)).toBe(2);
    expect(applyLuckyFishBonus(10, 9)).toBe(12);

    const lv10MilestoneSave = {
      ...cuddle.save,
      cats: [{ ...cuddle.save.cats[0], intimacyXp: 8600 }], // Lv.10 (6500) + 2*1000 starlight
    };
    const recLv10 = reconcileIntimacyMilestones(lv10MilestoneSave, 'afternoon', t0 + 6000);
    expect(recLv10.save.unlockedAccessories).toContain(STARLIGHT_CROWN_ID);
    // Lv.9 (+60) + Lv.10 (+80) + 2 starlight milestones (+100) = +240 fish
    expect(recLv10.save.fishCoins).toBe(cuddle.save.fishCoins + 240);
    expect(recLv10.save.cats[0].claimedStarlightCount).toBe(2);

    const info10 = getIntimacyInfo(8600);
    expect(info10.isMaxLevel).toBe(true);
    expect(info10.starlightCount).toBe(2);
    expect(info10.nextMilestoneXp).toBe(9500);

    // Cross-device merge preserves claimedIntimacyLevel & claimedStarlightCount monotonically
    const merged = mergeSaveData(rec1.save, recLv10.save);
    expect(merged.cats[0].claimedIntimacyLevel).toBe(10);
    expect(merged.cats[0].claimedStarlightCount).toBe(2);
  });

  it('unlocks, switches, and merges room themes while resolving time-of-day asset paths', () => {
    const t0 = 1_700_000_000_000;
    const { save } = adoptCat(createInitialSave(t0), 'tabby', '小麥', 'afternoon', t0);

    expect(getRoomImagePath('warm-wood', 'afternoon')).toBe('./assets/rooms/afternoon.webp');
    expect(getRoomImagePath('taiwan-retro', 'night')).toBe(
      './assets/rooms/taiwan-retro/night.webp',
    );

    // Insufficient fish cannot unlock taiwan-retro (180 fish)
    expect(buyRoomTheme(save, 'taiwan-retro', t0 + 1000)).toBeNull();

    // Unowned room cannot be selected directly
    const unchanged = selectRoomTheme(save, 'cat-cafe', t0 + 1500);
    expect(unchanged.activeRoom).toBe('warm-wood');

    // Buying taiwan-retro deducts fish, unlocks & activates room, and logs diary entry
    const rich = { ...save, fishCoins: 250, totalFishEarned: 250 };
    const bought = buyRoomTheme(rich, 'taiwan-retro', t0 + 2000)!;
    expect(bought.fishCoins).toBe(70);
    expect(bought.activeRoom).toBe('taiwan-retro');
    expect(bought.unlockedRooms).toContain('taiwan-retro');
    expect(bought.diary[0].tag).toBe('新家裝潢');

    // Switching back to default room works cleanly
    const switchedBack = selectRoomTheme(bought, 'warm-wood', t0 + 3000);
    expect(switchedBack.activeRoom).toBe('warm-wood');

    // Cross-device merge unions unlockedRooms and preserves newer activeRoom
    const devB = buyRoomTheme(
      { ...save, fishCoins: 300, totalFishEarned: 300 },
      'cat-cafe',
      t0 + 4000,
    )!;
    const merged = mergeSaveData(switchedBack, devB);
    expect(merged.unlockedRooms).toContain('warm-wood');
    expect(merged.unlockedRooms).toContain('taiwan-retro');
    expect(merged.unlockedRooms).toContain('cat-cafe');
    expect(merged.activeRoom).toBe('cat-cafe');
  });

  it('tracks cat growth stages, kitten sprite/anchor resolution, recall toggle, and growth diary milestones', () => {
    const t0 = 1_700_000_000_000;
    const { save, cat } = adoptCat(createInitialSave(t0), 'calico', '麻糬', 'afternoon', t0);

    // Newly adopted Lv.1 cat starts as baby kitten
    const g1 = getCatGrowthInfo(cat);
    expect(g1.naturalStage).toBe('kitten');
    expect(g1.isKittenAppearance).toBe(true);
    expect(g1.sizeScale).toBe(0.66);
    expect(g1.meowPitchMult).toBe(1.32);
    expect(getCatSpritePath('calico', 'idle', true)).toBe('./assets/cats/calico/kitten/idle.webp');
    expect(getCatAnchor('calico', true)).toBe(KITTEN_ANCHORS.calico);
    expect(getCatAnchor('calico', false)).toBe(CAT_ANCHORS.calico);

    // Growing from Lv.1 -> Lv.3 transitions to junior & logs 成長紀念 diary
    const lv3Save = {
      ...save,
      cats: [{ ...cat, intimacyXp: 320 }],
    };
    const recJunior = reconcileIntimacyMilestones(lv3Save, 'afternoon', t0 + 1000);
    const g3 = getCatGrowthInfo(recJunior.save.cats[0]);
    expect(g3.naturalStage).toBe('junior');
    expect(g3.isKittenAppearance).toBe(false);
    expect(g3.sizeScale).toBe(0.86);
    expect(g3.meowPitchMult).toBe(1.15);
    expect(recJunior.save.diary.some((d) => d.tag === '成長紀念')).toBe(true);

    // Growing from Lv.3 -> Lv.5 transitions to adult & logs 成長紀念 diary
    const lv5Save = {
      ...recJunior.save,
      cats: [{ ...recJunior.save.cats[0], intimacyXp: 1100 }],
    };
    const recAdult = reconcileIntimacyMilestones(lv5Save, 'afternoon', t0 + 2000);
    const g5 = getCatGrowthInfo(recAdult.save.cats[0]);
    expect(g5.naturalStage).toBe('adult');
    expect(g5.sizeScale).toBe(1.0);
    expect(g5.meowPitchMult).toBe(1.0);
    expect(recAdult.save.diary.filter((d) => d.tag === '成長紀念')).toHaveLength(2);

    // Ensure higher growth stage always renders larger even when companion vs active on the same surface
    expect(ACTIVE_WINDOWSILL_SCALE * g1.sizeScale).toBeLessThan(
      getCompanionBaseScale('windowsill') * g3.sizeScale,
    );
    expect(ACTIVE_WINDOWSILL_SCALE * g3.sizeScale).toBeLessThan(
      getCompanionBaseScale('windowsill') * g5.sizeScale,
    );
    expect(1.0 * g1.sizeScale).toBeLessThan(getCompanionBaseScale('floor') * g3.sizeScale);
    expect(1.0 * g3.sizeScale).toBeLessThan(getCompanionBaseScale('floor') * g5.sizeScale);

    // Kitten recall toggle switches appearance without modifying XP
    const recalled = toggleCatKittenRecall(recAdult.save, cat.id, t0 + 3000);
    const gRecalled = getCatGrowthInfo(recalled.cats[0]);
    expect(gRecalled.isKittenAppearance).toBe(true);
    expect(gRecalled.isRecallingKitten).toBe(true);
    expect(recalled.cats[0].intimacyXp).toBe(1100);

    const restored = toggleCatKittenRecall(recalled, cat.id, t0 + 4000);
    expect(getCatGrowthInfo(restored.cats[0]).isKittenAppearance).toBe(false);
  });

  it('encodes shareable house cards, enforces daily visit gift caps, ingests guestbook entries, and merges social state', () => {
    const day1 = new Date(2026, 11, 15, 14, 0, 0).getTime();
    const codeA = generateHouseCode('uid-alpha');
    const codeB = generateHouseCode('uid-alpha');
    expect(codeA).toMatch(/^NEKO-[A-Z0-9]{4}$/);
    expect(codeA).toBe(codeB);

    const { save } = adoptCat(createInitialSave(day1), 'orange', '碰柑', 'afternoon', day1);
    const snap = buildPublicHouseSnapshot(
      { ...save, houseCode: codeA, ownerNickname: '張醫師', houseGreeting: '歡迎喝茶！', activeRoom: 'taiwan-retro' },
      '張醫師',
    )!;
    const encoded = encodeHouseCard(snap);
    const decoded = decodeHouseCard(encoded)!;
    expect(decoded.houseCode).toBe(codeA);
    expect(decoded.ownerName).toBe('張醫師');
    expect(decoded.roomTheme).toBe('taiwan-retro');
    expect(decoded.activeCat.name).toBe('碰柑');

    const shareUrl = buildVisitShareUrl('https://famidoc.github.io/neko-biyori/', snap, true);
    const parsedFromUrl = extractVisitParams(shareUrl);
    expect(parsedFromUrl.houseCode).toBe(codeA);
    expect(parsedFromUrl.card).toBe(encoded);
    expect(extractVisitParams('neko-7k3a').houseCode).toBe('NEKO-7K3A');

    // Cloud short QR URL stays compact without ?card= payload while offline QR retains card payload
    const shortQrUrl = buildVisitQrUrl('https://famidoc.github.io/neko-biyori/', snap, true);
    expect(shortQrUrl).toBe(`https://famidoc.github.io/neko-biyori/?visit=${codeA}`);
    expect(shortQrUrl.length).toBeLessThan(90);
    const offlineQrUrl = buildVisitQrUrl('https://famidoc.github.io/neko-biyori/', snap, false);
    expect(offlineQrUrl).toContain('card=');

    // Outgoing visit rewards: +5 fish per unique house, dedupes same house same day, caps at 3/day
    const v1 = recordOutgoingVisitReward(save, 'NEKO-TWRT', '阿橘家', '碰柑', 'afternoon', day1 + 1000);
    expect(v1.rewardedFish).toBe(VISIT_GIFT_FISH);
    expect(v1.remainingToday).toBe(2);
    expect(v1.save.diary[0].tag).toBe('出門串門子');

    const v1Dup = recordOutgoingVisitReward(v1.save, 'NEKO-TWRT', '阿橘家', '碰柑', 'afternoon', day1 + 2000);
    expect(v1Dup.rewardedFish).toBe(0);

    const v2 = recordOutgoingVisitReward(v1Dup.save, 'NEKO-CAFE', '咖啡店', '歐蕾', 'afternoon', day1 + 3000);
    const v3 = recordOutgoingVisitReward(v2.save, 'NEKO-LEAF', '花房', '棉花糖', 'afternoon', day1 + 4000);
    expect(v3.rewardedFish).toBe(VISIT_GIFT_FISH);
    expect(v3.remainingToday).toBe(0);

    const v4 = recordOutgoingVisitReward(v3.save, 'NEKO-9999', '第四家', '咪咪', 'afternoon', day1 + 5000);
    expect(v4.rewardedFish).toBe(0);

    // Incoming guestbook idempotently rewards +5 fish and logs 貓友串門子 diary
    const gEntry = {
      id: 'visit-101',
      visitorName: '小美',
      visitorHouseCode: 'NEKO-ABCD',
      message: '好可愛的碰柑！',
      sticker: '🐾',
      giftFish: 5,
      createdAt: day1 + 6000,
    };
    const ing1 = ingestIncomingGuestbook(v4.save, [gEntry], 'afternoon', day1 + 7000);
    expect(ing1.totalGiftFish).toBe(5);
    expect(ing1.newlyClaimed).toHaveLength(1);
    expect(ing1.save.diary[0].tag).toBe('貓友串門子');

    const ing2 = ingestIncomingGuestbook(ing1.save, [gEntry], 'afternoon', day1 + 8000);
    expect(ing2.totalGiftFish).toBe(0);
    expect(ing2.newlyClaimed).toHaveLength(0);

    // Merge preserves guestbook, claimedGuestbookIds, and same-day visitedKeys
    const otherDevice = recordOutgoingVisitReward(
      save,
      'NEKO-XYZ1',
      '朋友家',
      '雪球',
      'afternoon',
      day1 + 9000,
    ).save;
    const merged = mergeSaveData(ing2.save, otherDevice);
    expect(merged.claimedGuestbookIds).toContain('visit-101');
    expect(merged.guestbook).toHaveLength(1);
    expect(merged.visitProgress?.visitedKeys).toContain('NEKO-TWRT');
    expect(merged.visitProgress?.visitedKeys).toContain('NEKO-XYZ1');
  });

  it('normalizes custom house codes and rejects invalid or NPC-reserved codes', () => {
    const validLower = normalizeCustomHouseCode('famidoc');
    expect(validLower.ok).toBe(true);
    expect(validLower.houseCode).toBe('NEKO-FAMIDOC');
    expect(validLower.suffix).toBe('FAMIDOC');

    const withPrefix = normalizeCustomHouseCode('  neko-nana88 ');
    expect(withPrefix.ok).toBe(true);
    expect(withPrefix.houseCode).toBe('NEKO-NANA88');

    expect(normalizeCustomHouseCode('abc').ok).toBe(false);
    expect(normalizeCustomHouseCode('TOO-LONG-99').ok).toBe(false);
    expect(normalizeCustomHouseCode('NEKO-CAFE').ok).toBe(false);
    expect(normalizeCustomHouseCode('TWRT').ok).toBe(false);
  });

  it('restores remote cloud progress cleanly when merging with a freshly reset local save', () => {
    const t0 = 1_700_000_000_000;
    const { save: adopted } = adoptCat(createInitialSave(t0), 'black', '黑嚕', 'afternoon', t0);
    const cloudSave = updateHouseProfile(
      { ...adopted, fishCoins: 420, totalFishEarned: 520, activeRoom: 'cat-cafe', unlockedRooms: ['warm-wood', 'cat-cafe'] },
      { ownerNickname: 'Famidoc', houseCode: 'NEKO-FAMIDOC', houseGreeting: '歡迎來喝咖啡！' },
      t0 + 1000,
    );

    // Local device was reset at a newer timestamp
    const resetLocal = ensureDailyVisit(createInitialSave(t0 + 999_999), t0 + 999_999);

    const restored = mergeSaveData(resetLocal, cloudSave);
    expect(restored.cats).toHaveLength(1);
    expect(restored.cats[0].name).toBe('黑嚕');
    expect(restored.activeRoom).toBe('cat-cafe');
    expect(restored.houseCode).toBe('NEKO-FAMIDOC');
    expect(restored.ownerNickname).toBe('Famidoc');

    // Even if auto-profile patched houseCode/ownerNickname on reset device, it still counts as empty and restores Nana
    const patchedEmpty = updateHouseProfile(
      resetLocal,
      { houseCode: 'NEKO-TEMP', ownerNickname: '新玩家' },
      t0 + 1_200_000,
    );
    expect(isEmptyFreshSave(patchedEmpty)).toBe(true);
    const restoredOverPatched = mergeSaveData(patchedEmpty, cloudSave);
    expect(restoredOverPatched.cats[0].name).toBe('黑嚕');
    expect(restoredOverPatched.houseCode).toBe('NEKO-FAMIDOC');
  });

  it('records incoming visit logs from live visitors and guestbook entries with visitorCat and merges them', () => {
    const t0 = 1_700_000_000_000;
    const { save } = adoptCat(createInitialSave(t0), 'tabby', 'Nana', 'afternoon', t0);

    const logged = recordIncomingVisitLog(save, {
      id: 'live-sess1-100',
      visitorName: '小晴',
      visitorHouseCode: 'NEKO-LEAF',
      catName: '棉花糖',
      catBreed: 'white',
      visitedAt: t0 + 5000,
    });
    expect(logged.visitLogs).toHaveLength(1);
    expect(logged.visitLogs?.[0].catName).toBe('棉花糖');
    expect(logged.visitLogs?.[0].visitorHouseCode).toBe('NEKO-LEAF');

    const withGuest = ingestIncomingGuestbook(
      logged,
      [
        {
          id: 'gb-visit-2',
          visitorName: '阿橘家',
          visitorHouseCode: 'NEKO-TWRT',
          visitorCat: {
            id: 'cat-orange-2',
            breed: 'orange',
            name: '碰柑',
            intimacyXp: 350,
            equippedAccessories: ['red-bandana'],
          },
          message: '來你家玩囉！',
          sticker: '🐾',
          giftFish: 5,
          createdAt: t0 + 9000,
        },
      ],
      'afternoon',
      t0 + 10_000,
    );

    expect(withGuest.save.guestbook).toHaveLength(1);
    expect(withGuest.save.visitLogs).toHaveLength(2);
    expect(withGuest.save.visitLogs?.[0].catName).toBe('碰柑');
    expect(withGuest.save.visitLogs?.[0].visitorName).toBe('阿橘家');
    expect(withGuest.save.visitLogs?.[0].visitorHouseCode).toBe('NEKO-TWRT');

    const merged = mergeSaveData(save, withGuest.save);
    expect(merged.visitLogs).toHaveLength(2);
    expect(merged.guestbook).toHaveLength(1);
  });

  it('provides loaf-sleeping pose anchors lower than sitting anchors for all 7 adult and kitten breeds', () => {
    for (const { id: breed } of BREED_LIST) {
      expect(SLEEPING_ANCHORS[breed]).toBeDefined();
      expect(KITTEN_SLEEPING_ANCHORS[breed]).toBeDefined();

      for (const isKitten of [false, true]) {
        const sitting = getCatAnchor(breed, isKitten);
        const idlePose = getCatPoseAnchor(breed, isKitten, 'idle');
        const sleeping = getCatPoseAnchor(breed, isKitten, 'sleeping');

        expect(idlePose).toBe(sitting);
        expect(sleeping.hat[1]).toBeGreaterThan(sitting.hat[1]);
        expect(sleeping.leftEye[1]).toBeGreaterThan(sitting.leftEye[1]);
        expect(sleeping.rightEye[1]).toBeGreaterThan(sitting.rightEye[1]);
        expect(sleeping.neck[1]).toBeGreaterThan(sitting.neck[1]);
        expect(sleeping.tailSide).toBe(sitting.tailSide);
      }
    }
  });

  it('removes guestbook entries cleanly, ignores deleted IDs on re-ingest, and preserves deletions across save merge', () => {
    const t0 = 1_700_000_000_000;
    const { save } = adoptCat(createInitialSave(t0), 'tabby', '小麥', 'afternoon', t0);
    const entryA = {
      id: 'gb-spam-1',
      visitorName: '路人甲',
      visitorHouseCode: 'NEKO-AAAA',
      visitorCat: {
        id: 'cat-a',
        breed: 'orange' as const,
        name: '阿橘',
        intimacyXp: 100,
        equippedAccessories: [],
      },
      message: '廣告留言',
      sticker: '🐾',
      giftFish: 5,
      createdAt: t0 + 1000,
    };
    const entryB = {
      id: 'gb-friend-2',
      visitorName: '好友小晴',
      visitorHouseCode: 'NEKO-LEAF',
      message: '來吸貓囉！',
      sticker: '💕',
      giftFish: 5,
      createdAt: t0 + 2000,
    };

    const ingested = ingestIncomingGuestbook(save, [entryA, entryB], 'afternoon', t0 + 3000).save;
    expect(ingested.guestbook).toHaveLength(2);
    expect(ingested.visitLogs).toHaveLength(1);

    const afterDelete = removeGuestbookEntry(ingested, 'gb-spam-1', t0 + 4000);
    expect(afterDelete.guestbook?.map((g) => g.id)).toEqual(['gb-friend-2']);
    expect(afterDelete.visitLogs).toHaveLength(0);
    expect(afterDelete.deletedGuestbookIds).toContain('gb-spam-1');

    // Re-ingesting the same entries from cloud does not resurrect gb-spam-1 or grant duplicate fish
    const reingested = ingestIncomingGuestbook(afterDelete, [entryA, entryB], 'afternoon', t0 + 5000);
    expect(reingested.save.guestbook?.map((g) => g.id)).toEqual(['gb-friend-2']);
    expect(reingested.newlyClaimed).toHaveLength(0);

    // Cross-device merge with an older snapshot that still had gb-spam-1 keeps it deleted
    const merged = mergeSaveData(ingested, afterDelete);
    expect(merged.guestbook?.map((g) => g.id)).toEqual(['gb-friend-2']);
    expect(merged.visitLogs).toHaveLength(0);
    expect(merged.deletedGuestbookIds).toContain('gb-spam-1');
  });

  it('detects LINE, Facebook, Instagram, Threads, and WeChat in-app browsers while leaving Safari/Chrome unaffected', () => {
    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Safari Line/14.5.0',
      ),
    ).toEqual({ isInApp: true, appName: 'LINE' });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36 [FBAN/FBIOS;FBAV/455.0.0;FB_IAB/FB4A]',
      ),
    ).toEqual({ isInApp: true, appName: 'Facebook' });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 329.0.0.29.93',
      ),
    ).toEqual({ isInApp: true, appName: 'Instagram' });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Barcelona 329.0.0',
      ),
    ).toEqual({ isInApp: true, appName: 'Threads' });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.47',
      ),
    ).toEqual({ isInApp: true, appName: 'WeChat' });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      ),
    ).toEqual({ isInApp: false, appName: null });

    expect(
      detectInAppBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
      ),
    ).toEqual({ isInApp: false, appName: null });
  });

  it('identifies own house accurately by houseCode or ownerUid while ignoring generic NEKO-CARD', () => {
    expect(isOwnHouse({ houseCode: 'neko-famidoc', ownerUid: 'uid-1' }, 'NEKO-FAMIDOC', undefined)).toBe(true);
    expect(isOwnHouse({ houseCode: 'NEKO-OTHER', ownerUid: 'uid-1' }, 'NEKO-MINE', 'uid-1')).toBe(true);
    expect(isOwnHouse({ houseCode: 'NEKO-CARD', ownerUid: undefined }, 'NEKO-CARD', undefined)).toBe(false);
    expect(isOwnHouse({ houseCode: 'NEKO-LEAF', ownerUid: 'uid-2' }, 'NEKO-FAMIDOC', 'uid-1')).toBe(false);
  });

  it('computes Taipei UTC+8 date key across UTC midnight boundary', () => {
    const beforeTaipeiMidnight = Date.parse('2026-12-16T15:59:59.000Z');
    const atTaipeiMidnight = Date.parse('2026-12-16T16:00:00.000Z');
    expect(getTaipeiDateKey(beforeTaipeiMidnight)).toBe('2026-12-16');
    expect(getTaipeiDateKey(atTaipeiMidnight)).toBe('2026-12-17');
  });

  it('computes house visit stats across initial visit, same-day increment, next-day rollover, and slow clock clamping', () => {
    const day1 = Date.parse('2026-12-16T04:00:00.000Z'); // 12:00 Taipei
    const day1Later = Date.parse('2026-12-16T14:00:00.000Z'); // 22:00 Taipei
    const day2 = Date.parse('2026-12-16T17:00:00.000Z'); // 01:00 Taipei on 2026-12-17

    const first = computeNextHouseVisitStats(null, day1);
    expect(first).toEqual({
      todayDate: '2026-12-16',
      todayCount: 1,
      totalCount: 1,
      updatedAt: day1,
    });

    const second = computeNextHouseVisitStats(first, day1Later);
    expect(second).toEqual({
      todayDate: '2026-12-16',
      todayCount: 2,
      totalCount: 2,
      updatedAt: day1Later,
    });

    const nextDay = computeNextHouseVisitStats(second, day2);
    expect(nextDay).toEqual({
      todayDate: '2026-12-17',
      todayCount: 1,
      totalCount: 3,
      updatedAt: day2,
    });

    // Slow visitor clock behind stored todayDate must not move todayDate backwards
    const slowClock = computeNextHouseVisitStats(nextDay, day1Later);
    expect(slowClock).toEqual({
      todayDate: '2026-12-17',
      todayCount: 2,
      totalCount: 4,
      updatedAt: day1Later,
    });
  });

  it('resolves effective display counts and rolls todayCount to 0 after midnight', () => {
    const day1 = Date.parse('2026-12-16T10:00:00.000Z');
    const day2 = Date.parse('2026-12-16T18:00:00.000Z');
    expect(resolveEffectiveVisitStats(null, day1)).toEqual({ todayCount: 0, totalCount: 0 });

    const stats = {
      todayDate: '2026-12-16',
      todayCount: 5,
      totalCount: 42,
      updatedAt: day1,
    };
    expect(resolveEffectiveVisitStats(stats, day1)).toEqual({ todayCount: 5, totalCount: 42 });
    expect(resolveEffectiveVisitStats(stats, day2)).toEqual({ todayCount: 0, totalCount: 42 });
  });

  it('enforces 10-minute per-house visit cooldown and prunes stale cooldown records', () => {
    const t0 = 1_700_000_000_000;
    expect(VISIT_COUNT_COOLDOWN_MS).toBe(10 * 60 * 1000);
    expect(shouldCountHouseVisit('NEKO-CARD', {}, t0)).toBe(false);
    expect(shouldCountHouseVisit('neko-leaf', {}, t0)).toBe(true);

    const map1 = markHouseVisitCounted('neko-leaf', { 'NEKO-OLD': t0 - 25 * 3600_000 }, t0);
    expect(map1['NEKO-OLD']).toBeUndefined();
    expect(map1['NEKO-LEAF']).toBe(t0);

    expect(shouldCountHouseVisit('NEKO-LEAF', map1, t0 + VISIT_COUNT_COOLDOWN_MS - 1)).toBe(false);
    expect(shouldCountHouseVisit('NEKO-LEAF', map1, t0 + VISIT_COUNT_COOLDOWN_MS)).toBe(true);
    expect(shouldCountHouseVisit('NEKO-OTHER', map1, t0 + 1000)).toBe(true);
  });

  it('filters active live visitors by excluding self, pruning stale entries, deduplicating multi-tab sessions, and sorting newest first', () => {
    const now = 1_700_000_100_000;
    const makeVisitor = (overrides: Partial<{
      id: string;
      visitorUid: string;
      visitorName: string;
      visitorHouseCode: string;
      catName: string;
      enteredAt: number;
      lastSeenAt: number;
    }>) => ({
      id: overrides.id ?? 'sess-a',
      visitorUid: overrides.visitorUid,
      visitorName: overrides.visitorName ?? '小花',
      visitorHouseCode: overrides.visitorHouseCode,
      cat: {
        id: `cat-${overrides.id ?? 'a'}`,
        breed: 'orange' as const,
        name: overrides.catName ?? '橘子',
        intimacyXp: 200,
        equippedAccessories: [],
      },
      enteredAt: overrides.enteredAt ?? now - 20_000,
      lastSeenAt: overrides.lastSeenAt ?? now - 5_000,
    });

    const list = [
      // Self by sessionId
      makeVisitor({ id: 'self-sess', visitorUid: 'other-uid', visitorName: '自己分身1' }),
      // Self by uid (another tab of current user)
      makeVisitor({ id: 'other-tab', visitorUid: 'my-uid', visitorName: '自己分身2' }),
      // Self by houseCode (when logged out on another device)
      makeVisitor({ id: 'other-dev', visitorHouseCode: 'neko-mine', visitorName: '自己分身3' }),
      // Stale visitor beyond LIVE_VISITOR_STALE_MS
      makeVisitor({
        id: 'stale-1',
        visitorUid: 'uid-stale',
        visitorName: '離線貓友',
        lastSeenAt: now - LIVE_VISITOR_STALE_MS - 1,
      }),
      // Same visitor with two open tabs (keep newer lastSeenAt)
      makeVisitor({
        id: 'tab-old',
        visitorUid: 'uid-hana',
        visitorName: '小花(舊分頁)',
        enteredAt: now - 30_000,
        lastSeenAt: now - 15_000,
      }),
      makeVisitor({
        id: 'tab-new',
        visitorUid: 'uid-hana',
        visitorName: '小花',
        enteredAt: now - 25_000,
        lastSeenAt: now - 2_000,
      }),
      // Another active visitor without uid, deduped by houseCode, entered earlier
      makeVisitor({
        id: 'anon-1',
        visitorHouseCode: 'NEKO-B2',
        visitorName: '阿哲',
        catName: '麻糬',
        enteredAt: now - 40_000,
        lastSeenAt: now - 3_000,
      }),
      // Newest anonymous visitor without uid or houseCode
      makeVisitor({
        id: 'anon-2',
        visitorName: '小米',
        catName: '奶蓋',
        enteredAt: now - 10_000,
        lastSeenAt: now - 1_000,
      }),
    ];

    const filtered = filterActiveLiveVisitors(
      list,
      { selfSessionId: 'self-sess', selfUid: 'my-uid', selfHouseCode: 'NEKO-MINE' },
      now,
    );

    expect(filtered.map((v) => v.id)).toEqual(['anon-2', 'tab-new', 'anon-1']);
    expect(filtered[1].visitorName).toBe('小花');
  });

  it('formats live visitor summary cleanly for 1, 2-3, and 4+ visitors in host and peer modes', () => {
    const t = new Date(2026, 11, 16, 20, 5, 0).getTime();
    const mk = (visitorName: string, catName: string) => ({
      visitorName,
      enteredAt: t,
      cat: {
        id: catName,
        breed: 'tabby' as const,
        name: catName,
        intimacyXp: 100,
        equippedAccessories: [],
      },
    });

    expect(formatLiveVisitorSummary([], 'host')).toBe('');
    expect(formatLiveVisitorSummary([mk('小花', '橘子')], 'host')).toBe(
      '🐾 小花 正帶著 橘子 來作客（20:05）',
    );
    expect(formatLiveVisitorSummary([mk('小花', '橘子')], 'peer')).toBe(
      '🐾 小花 也帶著 橘子 在屋內作客',
    );
    expect(formatLiveVisitorSummary([mk('小花', '橘子'), mk('阿哲', '麻糬')], 'host')).toBe(
      '🐾 目前有 2 位貓友正在作客：小花、阿哲',
    );
    expect(
      formatLiveVisitorSummary(
        [mk('A', '1'), mk('B', '2'), mk('C', '3'), mk('D', '4')],
        'peer',
      ),
    ).toBe('🐾 屋內還有 4 位貓友同行：A、B、C 等');
  });

  it('renames an adopted cat cleanly and propagates the newer name on cross-device merge', () => {
    const t0 = 1_700_000_000_000;
    const { save, cat } = adoptCat(createInitialSave(t0), 'tabby', '小麥', 'afternoon', t0);

    // Rejects blank, unchanged, or missing cat
    expect(renameCat(save, cat.id, '   ', t0 + 1000)).toBeNull();
    expect(renameCat(save, cat.id, '小麥', t0 + 1000)).toBeNull();
    expect(renameCat(save, 'missing-id', '新名字', t0 + 1000)).toBeNull();

    // Trims whitespace, enforces 14-char limit, updates cat & save timestamps
    const longName = '  一二三四五六七八九十一二三四五六  ';
    const renamed = renameCat(save, cat.id, longName, t0 + 5000)!;
    expect(renamed.oldName).toBe('小麥');
    expect(renamed.cat.name).toBe('一二三四五六七八九十一二三四');
    expect(renamed.cat.name.length).toBe(14);
    expect(renamed.save.cats[0].updatedAt).toBe(t0 + 5000);

    // Cross-device merge keeps the newer renamed name
    const merged = mergeSaveData(save, renamed.save);
    expect(merged.cats[0].name).toBe('一二三四五六七八九十一二三四');
  });

  it('rehomes a single cat to a happy home, preserves progress, logs farewell diary, and prevents cross-device resurrection', () => {
    const t0 = 1_700_000_000_000;
    const base = {
      ...createInitialSave(t0),
      fishCoins: 300,
      totalFishEarned: 300,
    };
    const s1 = adoptCat(base, 'tabby', '小麥', 'afternoon', t0).save;
    const s2 = buyAccessory(s1, 'straw-hat', t0 + 500)!;
    const s3 = buyFurniture(s2, 'plush-cushion', t0 + 1000)!;
    const s4 = adoptCat(s3, 'calico', '麻糬', 'evening', t0 + 2000).save;
    const firstCat = s4.cats[0];
    const secondCat = s4.cats[1];
    expect(s4.activeCatId).toBe(secondCat.id);

    // Rehome active cat -> switches activeCatId to remaining cat & preserves assets
    const rehomed = rehomeCat(s4, secondCat.id, 'night', t0 + 3000)!;
    expect(rehomed.removedCat.id).toBe(secondCat.id);
    expect(rehomed.save.cats.map((c) => c.id)).toEqual([firstCat.id]);
    expect(rehomed.save.activeCatId).toBe(firstCat.id);
    expect(rehomed.save.removedCatIds).toContain(secondCat.id);
    expect(rehomed.save.diary[0].tag).toBe('幸福送養');
    expect(rehomed.save.diary[0].content).toContain('麻糬');
    expect(rehomed.save.fishCoins).toBe(s4.fishCoins);
    expect(rehomed.save.unlockedAccessories).toContain('straw-hat');
    expect(rehomed.save.unlockedFurniture).toContain('plush-cushion');

    // Merging with another device that still had secondCat keeps secondCat removed
    const mergedMulti = mergeSaveData(rehomed.save, s4);
    expect(mergedMulti.cats.map((c) => c.id)).toEqual([firstCat.id]);
    expect(mergedMulti.removedCatIds).toContain(secondCat.id);

    // Rehoming the last remaining cat sets activeCatId to null and is NOT treated as an empty fresh save
    const rehomedLast = rehomeCat(rehomed.save, firstCat.id, 'morning', t0 + 4000)!;
    expect(rehomedLast.save.cats).toHaveLength(0);
    expect(rehomedLast.save.activeCatId).toBeNull();
    expect(isEmptyFreshSave(rehomedLast.save)).toBe(false);

    // Merging last-cat rehome against remote device that still has both cats keeps both removed
    const mergedEmpty = mergeSaveData(rehomedLast.save, s4);
    expect(mergedEmpty.cats).toHaveLength(0);
    expect(mergedEmpty.removedCatIds).toEqual(
      expect.arrayContaining([firstCat.id, secondCat.id]),
    );
  });

  it('resolves completed breed locomotion sprite sheets, frame indices, and parabolic jump trajectories', () => {
    const enabledAdults = ['tabby', 'orange', 'calico', 'tortoiseshell', 'tuxedo', 'white'] as const;
    const enabledKittens = ['tabby', 'orange', 'calico', 'tortoiseshell', 'tuxedo'] as const;
    const actions = ['walk', 'run', 'jump'] as const;

    for (const breed of enabledAdults) {
      expect(hasLocomotionSheets(breed, false)).toBe(true);
      for (const action of actions) {
        const spec = getCatLocomotionSheet(breed, action, false);
        expect(spec?.src).toBe(`./assets/cats/${breed}/anim/${action}.webp`);
        expect(spec?.frames).toBe(4);
      }
    }
    for (const breed of enabledKittens) {
      expect(hasLocomotionSheets(breed, true)).toBe(true);
      for (const action of actions) {
        const spec = getCatLocomotionSheet(breed, action, true);
        expect(spec?.src).toBe(`./assets/cats/${breed}/kitten/anim/${action}.webp`);
        expect(spec?.frames).toBe(4);
      }
    }

    expect(hasLocomotionSheets('white', true)).toBe(false);
    expect(hasLocomotionSheets('black', false)).toBe(false);
    expect(hasLocomotionSheets('black', true)).toBe(false);

    const walkSpec = getCatLocomotionSheet('tabby', 'walk', false)!;
    const runSpec = getCatLocomotionSheet('tabby', 'run', false)!;
    const jumpSpec = getCatLocomotionSheet('tabby', 'jump', false)!;
    expect(walkSpec.frames).toBe(4);
    expect(runSpec.fps).toBeGreaterThan(walkSpec.fps);
    expect(jumpSpec.loop).toBe(false);

    // Looping walk cycles across all 4 frames
    expect(resolveLocomotionFrameIndex(walkSpec, 0)).toBe(0);
    expect(resolveLocomotionFrameIndex(walkSpec, 1 / walkSpec.fps)).toBe(1);
    expect(resolveLocomotionFrameIndex(walkSpec, 4 / walkSpec.fps)).toBe(0);

    // Non-looping jump maps progress phases: crouch -> takeoff -> apex -> landing
    expect(resolveLocomotionFrameIndex(jumpSpec, 0, 0.05)).toBe(0);
    expect(resolveLocomotionFrameIndex(jumpSpec, 0, 0.3)).toBe(1);
    expect(resolveLocomotionFrameIndex(jumpSpec, 0, 0.65)).toBe(2);
    expect(resolveLocomotionFrameIndex(jumpSpec, 0, 0.95)).toBe(3);

    // Parabolic jump arc stays grounded during anticipation, peaks above endpoints mid-flight, and lands cleanly
    const startPt = evaluateJumpArc({
      startX: 30,
      startBottom: 10,
      startScale: 1.0,
      endX: 60,
      endBottom: 36,
      endScale: 0.72,
      progress: 0.1,
    });
    expect(startPt.xPct).toBe(30);
    expect(startPt.bottomPct).toBe(10);
    expect(startPt.airborneFactor).toBe(0);
    expect(startPt.liftPct).toBe(0);

    const apexPt = evaluateJumpArc({
      startX: 30,
      startBottom: 10,
      startScale: 1.0,
      endX: 60,
      endBottom: 36,
      endScale: 0.72,
      progress: 0.51,
    });
    expect(apexPt.airborneFactor).toBeCloseTo(1, 2);
    expect(apexPt.bottomPct).toBeGreaterThan(36);
    expect(apexPt.liftPct).toBeGreaterThan(15);

    const endPt = evaluateJumpArc({
      startX: 30,
      startBottom: 10,
      startScale: 1.0,
      endX: 60,
      endBottom: 36,
      endScale: 0.72,
      progress: 1.0,
    });
    expect(endPt).toEqual({
      xPct: 60,
      bottomPct: 36,
      scale: 0.72,
      airborneFactor: 0,
      liftPct: 0,
    });
  });

  it('detects custom house codes, return-visit readiness, and new-visitor reminder visibility accurately', () => {
    const t0 = 1_700_000_000_000;
    const base = createInitialSave(t0);

    // Auto-generated 4-char code is not considered customized
    const autoCoded = updateHouseProfile(base, { houseCode: 'NEKO-7K3A' }, t0 + 100);
    expect(hasCustomHouseCode(autoCoded)).toBe(false);

    // Explicit flag marks 4-char custom code as customized
    const explicit4 = updateHouseProfile(
      autoCoded,
      { houseCode: 'NEKO-MOMO', hasCustomizedHouseCode: true },
      t0 + 200,
    );
    expect(hasCustomHouseCode(explicit4)).toBe(true);

    // Legacy 5-8 char custom code without flag is still recognized as customized
    const legacyLong = updateHouseProfile(base, { houseCode: 'NEKO-FAMIDOC' }, t0 + 300);
    expect(hasCustomHouseCode(legacyLong)).toBe(true);

    // Return-visit readiness checks: no cat -> unready
    expect(
      getReturnVisitSetupStatus(explicit4, { isFirebaseConfigured: true, isSignedIn: true }),
    ).toEqual({
      hasCat: false,
      needsCloudSignIn: false,
      isPublic: true,
      hasCustomCode: true,
      ready: false,
    });

    // With cat, Firebase configured but signed out -> unready
    const withCat = adoptCat(autoCoded, 'tabby', '小麥', 'afternoon', t0 + 400).save;
    expect(
      getReturnVisitSetupStatus(withCat, { isFirebaseConfigured: true, isSignedIn: false }),
    ).toEqual({
      hasCat: true,
      needsCloudSignIn: true,
      isPublic: true,
      hasCustomCode: false,
      ready: false,
    });

    // With cat, signed in, but housePublic === false -> unready
    const privateHouse = updateHouseProfile(
      withCat,
      { houseCode: 'NEKO-XIAO', hasCustomizedHouseCode: true, housePublic: false },
      t0 + 500,
    );
    expect(
      getReturnVisitSetupStatus(privateHouse, { isFirebaseConfigured: true, isSignedIn: true }).ready,
    ).toBe(false);

    // All conditions met (cloud mode) -> ready
    const readyCloud = updateHouseProfile(
      privateHouse,
      { housePublic: true },
      t0 + 600,
    );
    expect(
      getReturnVisitSetupStatus(readyCloud, { isFirebaseConfigured: true, isSignedIn: true }).ready,
    ).toBe(true);

    // Offline mode (no Firebase) with cat + custom code -> ready
    expect(
      getReturnVisitSetupStatus(readyCloud, { isFirebaseConfigured: false, isSignedIn: false }).ready,
    ).toBe(true);

    // Cross-device merge preserves hasCustomizedHouseCode: true
    const remoteWithoutFlag = updateHouseProfile(withCat, { houseCode: 'NEKO-MOMO' }, t0 + 700);
    const merged = mergeSaveData(readyCloud, remoteWithoutFlag);
    expect(merged.hasCustomizedHouseCode).toBe(true);

    // New visitor reminder visibility rules
    expect(
      shouldShowNewVisitorReminder({
        visitingHouse: null,
        returnVisitReady: false,
        guideViewed: false,
        dismissed: false,
        activeSessionPrompted: false,
      }),
    ).toBe(false);
    expect(
      shouldShowNewVisitorReminder({
        visitingHouse: { isNpc: true },
        returnVisitReady: false,
        guideViewed: false,
        dismissed: false,
        activeSessionPrompted: false,
      }),
    ).toBe(false);
    expect(
      shouldShowNewVisitorReminder({
        visitingHouse: { isNpc: false },
        returnVisitReady: false,
        guideViewed: false,
        dismissed: false,
        activeSessionPrompted: false,
      }),
    ).toBe(true);
    expect(
      shouldShowNewVisitorReminder({
        visitingHouse: { isNpc: false },
        returnVisitReady: false,
        guideViewed: false,
        dismissed: true,
        activeSessionPrompted: true,
      }),
    ).toBe(false);
    // Established user who already set up house: don't bother on new visit
    expect(
      shouldShowNewVisitorReminder({
        visitingHouse: { isNpc: false },
        returnVisitReady: true,
        guideViewed: false,
        dismissed: false,
        activeSessionPrompted: false,
      }),
    ).toBe(false);
    // User who just completed house setup in this session but hasn't opened guide yet: keep visible
    expect(
      shouldShowNewVisitorReminder({
        visitingHouse: { isNpc: false },
        returnVisitReady: true,
        guideViewed: false,
        dismissed: false,
        activeSessionPrompted: true,
      }),
    ).toBe(true);
    // Both completed -> hide automatically
    expect(
      shouldShowNewVisitorReminder({
        visitingHouse: { isNpc: false },
        returnVisitReady: true,
        guideViewed: true,
        dismissed: false,
        activeSessionPrompted: true,
      }),
    ).toBe(false);
  });

  it('preserves cloud accessories and room themes when a stale device runs offline simulation before merging', () => {
    const t0 = 1_700_000_000_000;
    const base = adoptCat(
      { ...createInitialSave(t0), fishCoins: 500, totalFishEarned: 500 },
      'tabby',
      '小麥',
      'afternoon',
      t0,
    ).save;

    // Device A (desktop) equips two accessories and switches to sunlit-conservatory at t0 + 10s
    let desktop = buyAccessory(base, 'straw-hat', t0 + 10_000)!;
    desktop = buyAccessory(desktop, 'red-bandana', t0 + 11_000)!;
    desktop = buyRoomTheme(desktop, 'sunlit-conservatory', t0 + 12_000)!;
    expect(desktop.cats[0].equippedAccessories).toEqual(['straw-hat', 'red-bandana']);
    expect(desktop.activeRoom).toBe('sunlit-conservatory');

    // Device B (mobile) stays offline for 30 minutes and runs simulateElapsedTime at t0 + 30m
    const t30m = t0 + 30 * 60_000;
    const { cat: simulatedMobileCat } = simulateElapsedTime(base.cats[0], t30m, 'afternoon', true);
    expect(simulatedMobileCat.updatedAt).toBe(t0);
    expect(simulatedMobileCat.lastSimulatedAt).toBe(t30m);

    const staleMobile = {
      ...base,
      cats: [simulatedMobileCat],
    };

    const merged = mergeSaveData(staleMobile, desktop);
    expect(merged.cats[0].equippedAccessories).toEqual(['straw-hat', 'red-bandana']);
    expect(merged.activeRoom).toBe('sunlit-conservatory');
    expect(merged.unlockedRooms).toContain('sunlit-conservatory');

    // Non-spending equip + room switch: merging with stale simulated device produces zero diff against cloud
    const shared = {
      ...base,
      unlockedAccessories: ['straw-hat', 'red-bandana'],
      unlockedRooms: ['warm-wood' as const, 'sunlit-conservatory' as const],
    };
    let desktop2 = toggleAccessory(shared, 'straw-hat', t0 + 10_000);
    desktop2 = toggleAccessory(desktop2, 'red-bandana', t0 + 11_000);
    desktop2 = selectRoomTheme(desktop2, 'sunlit-conservatory', t0 + 12_000);
    const { cat: simulatedMobileCat2 } = simulateElapsedTime(
      shared.cats[0],
      t30m,
      'afternoon',
      true,
    );
    const staleMobile2 = { ...shared, cats: [simulatedMobileCat2] };
    const merged2 = mergeSaveData(staleMobile2, desktop2);
    expect(merged2.cats[0].equippedAccessories).toEqual(['straw-hat', 'red-bandana']);
    expect(merged2.activeRoom).toBe('sunlit-conservatory');
    expect(hasSaveMeaningfulDiff(desktop2, merged2)).toBe(false);
    expect(hasSaveMeaningfulDiff(staleMobile2, merged2)).toBe(true);
  });

  it('keeps newer per-domain edits (accessories, rooms, furniture) when another device pets the cat later', () => {
    const t0 = 1_700_000_000_000;
    const base = adoptCat(
      { ...createInitialSave(t0), fishCoins: 600, totalFishEarned: 600 },
      'calico',
      '麻糬',
      'afternoon',
      t0,
    ).save;

    // Device A buys/equips beret-hat, buys/selects cat-cafe, and packs away cardboard-box at t0 + 5s..7s
    let devA = buyAccessory(base, 'beret-hat', t0 + 5_000)!;
    devA = buyRoomTheme(devA, 'cat-cafe', t0 + 6_000)!;
    devA = toggleFurniture(devA, 'cardboard-box', t0 + 7_000);
    expect(devA.placedFurniture).toEqual([]);

    // Device B only pets the cat later at t0 + 30s (bumping cat.updatedAt & save.lastUpdatedAt)
    const devB = petCat(base, 'head', 'afternoon', t0 + 30_000)!.save;

    // Merge must preserve Device A's accessories, room, and empty placedFurniture AND Device B's petting XP
    const merged = mergeSaveData(devB, devA);
    expect(merged.cats[0].equippedAccessories).toEqual(['beret-hat']);
    expect(merged.activeRoom).toBe('cat-cafe');
    expect(merged.placedFurniture).toEqual([]);
    expect(merged.cats[0].intimacyXp).toBe(devB.cats[0].intimacyXp);

    // Explicit unequip & room switch-back at t0 + 40s cleanly wins over earlier state
    let devA2 = toggleAccessory(merged, 'beret-hat', t0 + 40_000);
    devA2 = selectRoomTheme(devA2, 'warm-wood', t0 + 41_000);
    const merged2 = mergeSaveData(merged, devA2);
    expect(merged2.cats[0].equippedAccessories).toEqual([]);
    expect(merged2.activeRoom).toBe('warm-wood');
    expect(hasSaveMeaningfulDiff(merged, merged2)).toBe(true);
  });

  it('migrates legacy saves without per-domain timestamps without reverting non-default rooms or accessories', () => {
    const t0 = 1_700_000_000_000;
    const base = adoptCat(
      { ...createInitialSave(t0), fishCoins: 500, totalFishEarned: 500 },
      'tabby',
      '小斑斑',
      'night',
      t0,
    ).save;

    // Legacy save on Desktop (pre-fix: no roomUpdatedAt / accessoriesUpdatedAt) with taiwan-retro & crown-mini + bow-tie
    const legacyDesktop = {
      ...base,
      unlockedRooms: ['warm-wood' as const, 'taiwan-retro' as const],
      activeRoom: 'taiwan-retro' as const,
      unlockedAccessories: ['crown-mini', 'bow-tie'],
      cats: [
        {
          ...base.cats[0],
          equippedAccessories: ['crown-mini', 'bow-tie'],
          updatedAt: t0 + 10_000,
        },
      ],
      lastUpdatedAt: t0 + 10_000,
    };

    // Legacy stale Mobile save (also no per-domain timestamps, but newer overall updatedAt from old simulation bug)
    const legacyStaleMobile = {
      ...base,
      activeRoom: 'warm-wood' as const,
      cats: [
        {
          ...base.cats[0],
          equippedAccessories: [],
          updatedAt: t0 + 99_000,
        },
      ],
      lastUpdatedAt: t0 + 99_000,
    };

    const migrated = mergeSaveData(legacyStaleMobile, legacyDesktop);
    expect(migrated.activeRoom).toBe('taiwan-retro');
    expect(migrated.cats[0].equippedAccessories).toEqual(['crown-mini', 'bow-tie']);

    // Once user explicitly switches back to warm-wood or removes an accessory, explicit timestamp wins
    const explicitRevert = selectRoomTheme(
      toggleAccessory(migrated, 'crown-mini', t0 + 120_000),
      'warm-wood',
      t0 + 121_000,
    );
    const afterExplicit = mergeSaveData(migrated, explicitRevert);
    expect(afterExplicit.activeRoom).toBe('warm-wood');
    expect(afterExplicit.cats[0].equippedAccessories).toEqual(['bow-tie']);
  });

  it('falls back to latest stats/visits timestamp for offline or cat-less anonymous visitors', () => {
    const tNamed = new Date(2026, 11, 17, 19, 15, 0).getTime();
    const tToday = new Date(2026, 11, 18, 14, 20, 0).getTime();
    const namedLog = [
      {
        id: 'live-sess-1',
        visitorName: '來訪貓友',
        visitorHouseCode: 'NEKO-MOMO',
        catName: '茉茉',
        catBreed: 'calico' as const,
        visitedAt: tNamed,
      },
    ];

    // 1. Newer offline / cat-less visit in stats/visits overrides older named visit timestamp
    const newerStats = resolveLatestVisitorBanner({
      visitLogs: namedLog,
      guestbook: [],
      visitStats: {
        todayDate: '2026-12-18',
        todayCount: 1,
        totalCount: 22,
        updatedAt: tToday,
      },
    });
    expect(newerStats).toEqual({
      id: `stats-${tToday}`,
      kind: 'anonymous',
      visitedAt: tToday,
    });

    // 2. Empty visitLogs & guestbook still shows anonymous latest visit timestamp from stats/visits
    const emptyLogsBanner = resolveLatestVisitorBanner({
      visitLogs: [],
      guestbook: [],
      visitStats: {
        todayDate: '2026-12-18',
        todayCount: 1,
        totalCount: 1,
        updatedAt: tToday,
      },
    });
    expect(emptyLogsBanner).toEqual({
      id: `stats-${tToday}`,
      kind: 'anonymous',
      visitedAt: tToday,
    });

    // 3. Stats commit within 60s of the same named visit keeps the named visitor & return-visit code
    const sameVisit = resolveLatestVisitorBanner({
      visitLogs: namedLog,
      guestbook: [],
      visitStats: {
        todayDate: '2026-12-17',
        todayCount: 1,
        totalCount: 21,
        updatedAt: tNamed + 12_000,
      },
    });
    expect(sameVisit).toEqual({
      id: 'live-sess-1',
      kind: 'named',
      visitedAt: tNamed,
      visitorName: '來訪貓友',
      visitorHouseCode: 'NEKO-MOMO',
      catName: '茉茉',
    });

    // 4. Null or zero stats falls back to named (or null if none)
    expect(
      resolveLatestVisitorBanner({
        visitLogs: namedLog,
        guestbook: [],
        visitStats: null,
      })?.kind,
    ).toBe('named');
    expect(
      resolveLatestVisitorBanner({
        visitLogs: [],
        guestbook: [],
        visitStats: null,
      }),
    ).toBeNull();
  });
});
