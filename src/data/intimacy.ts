export interface IntimacyLevelInfo {
  level: number;
  title: string;
  minXp: number;
  nextXp: number | null;
  progress: number; // 0..1
  unlockNote: string;
}

export const INTIMACY_LEVELS = [
  { level: 1, title: '初來乍到', minXp: 0, unlockNote: '剛來到這個溫暖的家，正用好奇的目光認識你。' },
  { level: 2, title: '慢慢熟絡', minXp: 100, unlockNote: '記住了你的氣味與腳步聲，聽到叫名字會轉頭看你。' },
  { level: 3, title: '敞開心扉', minXp: 280, unlockNote: '解鎖【摸肚子完全信任】！三花貓也開始會偷偷送你小禮物。' },
  { level: 4, title: '黏人小跟班', minXp: 560, unlockNote: '不管你走到哪裡，身邊總會悄悄多出一團毛茸茸的影子。' },
  { level: 5, title: '靈魂伴侶', minXp: 960, unlockNote: '心意相通的最高羈絆，一個眼神就能讀懂彼此的溫柔。' },
];

export function getIntimacyInfo(xp: number): IntimacyLevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let current = INTIMACY_LEVELS[0];
  let next: (typeof INTIMACY_LEVELS)[number] | null = INTIMACY_LEVELS[1];

  for (let i = 0; i < INTIMACY_LEVELS.length; i++) {
    if (safeXp >= INTIMACY_LEVELS[i].minXp) {
      current = INTIMACY_LEVELS[i];
      next = INTIMACY_LEVELS[i + 1] ?? null;
    }
  }

  const progress = next
    ? Math.min(1, (safeXp - current.minXp) / (next.minXp - current.minXp))
    : 1;

  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextXp: next ? next.minXp : null,
    progress,
    unlockNote: current.unlockNote,
  };
}
