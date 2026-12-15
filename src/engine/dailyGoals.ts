import type { DailyGoalId, DailyProgress, SaveData } from '../data/types';

export interface DailyGoalMeta {
  id: DailyGoalId;
  label: string;
  hint: string;
  rewardFish: number;
}

export const DAILY_GOALS: DailyGoalMeta[] = [
  {
    id: 'interact',
    label: '跟貓咪互動 1 次',
    hint: '摸摸、丟球、擊掌或點擊房間傢俱',
    rewardFish: 10,
  },
  {
    id: 'care',
    label: '溫柔照料 1 次',
    hint: '餵乾乾、換山泉水、清貓砂或梳毛',
    rewardFish: 10,
  },
  {
    id: 'photo',
    label: '拍一張今日拍立得',
    hint: '點右上角相機幫小屋留下一張照片',
    rewardFish: 10,
  },
];

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function ensureDailyVisit(save: SaveData, nowMs: number = Date.now()): SaveData {
  const today = getLocalDateKey(nowMs);
  const currentProgress: DailyProgress =
    save.dailyProgress?.dateKey === today
      ? save.dailyProgress
      : { dateKey: today, completedIds: [], claimedIds: [] };

  const prevVisit = save.lastVisitDateKey;
  const prevDays = Math.max(1, save.companionDays ?? 1);
  const isNewDay = Boolean(prevVisit && prevVisit !== today);
  const nextDays = isNewDay ? prevDays + 1 : prevDays;

  if (
    save.lastVisitDateKey === today &&
    save.companionDays === nextDays &&
    save.dailyProgress?.dateKey === today
  ) {
    return save;
  }

  return {
    ...save,
    companionDays: nextDays,
    lastVisitDateKey: today,
    dailyProgress: currentProgress,
  };
}

export function markDailyGoalCompleted(
  save: SaveData,
  goalId: DailyGoalId,
  nowMs: number = Date.now(),
): SaveData {
  const ensured = ensureDailyVisit(save, nowMs);
  const progress = ensured.dailyProgress!;
  if (progress.completedIds.includes(goalId)) {
    return ensured;
  }
  return {
    ...ensured,
    dailyProgress: {
      ...progress,
      completedIds: [...progress.completedIds, goalId],
    },
    lastUpdatedAt: Math.max(ensured.lastUpdatedAt, nowMs),
  };
}

export function claimDailyGoalReward(
  save: SaveData,
  goalId: DailyGoalId,
  nowMs: number = Date.now(),
): { save: SaveData; rewardFish: number } | null {
  const ensured = ensureDailyVisit(save, nowMs);
  const progress = ensured.dailyProgress!;
  const goal = DAILY_GOALS.find((g) => g.id === goalId);
  if (!goal) return null;
  if (!progress.completedIds.includes(goalId) || progress.claimedIds.includes(goalId)) {
    return null;
  }
  return {
    save: {
      ...ensured,
      fishCoins: ensured.fishCoins + goal.rewardFish,
      totalFishEarned: ensured.totalFishEarned + goal.rewardFish,
      dailyProgress: {
        ...progress,
        claimedIds: [...progress.claimedIds, goalId],
      },
      lastUpdatedAt: Math.max(ensured.lastUpdatedAt, nowMs),
    },
    rewardFish: goal.rewardFish,
  };
}

export function countUnclaimedGoals(save: SaveData, nowMs: number = Date.now()): number {
  const today = getLocalDateKey(nowMs);
  const progress = save.dailyProgress;
  if (!progress || progress.dateKey !== today) return 0;
  return progress.completedIds.filter((id) => !progress.claimedIds.includes(id)).length;
}
