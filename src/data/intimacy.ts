export interface IntimacyLevelDef {
  level: number;
  title: string;
  minXp: number;
  rewardFish: number;
  unlockNote: string;
}

export interface IntimacyLevelInfo {
  level: number;
  title: string;
  minXp: number;
  nextXp: number | null;
  isMaxLevel: boolean;
  starlightCount: number;
  nextMilestoneXp: number | null;
  progress: number; // 0..1
  unlockNote: string;
}

export const STARLIGHT_MILESTONE_STEP = 1000;
export const STARLIGHT_MILESTONE_FISH = 50;
export const STARLIGHT_CROWN_ID = 'starlight-wreath';

export const INTIMACY_LEVELS: IntimacyLevelDef[] = [
  {
    level: 1,
    title: '初來乍到',
    minXp: 0,
    rewardFish: 0,
    unlockNote: '剛來到這個溫暖的家，正用好奇的目光認識你。',
  },
  {
    level: 2,
    title: '慢慢熟絡',
    minXp: 120,
    rewardFish: 0,
    unlockNote: '記住了你的氣味與腳步聲，聽到叫名字會轉頭看你。',
  },
  {
    level: 3,
    title: '敞開心扉',
    minXp: 320,
    rewardFish: 0,
    unlockNote: '解鎖【摸肚子完全信任】！三花貓也開始會偷偷送你小禮物。',
  },
  {
    level: 4,
    title: '黏人小跟班',
    minXp: 650,
    rewardFish: 0,
    unlockNote: '不管你走到哪裡，身邊總會悄悄多出一團毛茸茸的影子。',
  },
  {
    level: 5,
    title: '靈魂伴侶',
    minXp: 1100,
    rewardFish: 25,
    unlockNote: '解鎖【雙倍愛心呼嚕＋暖心告白語錄】，並獲得晉升賀禮 25 條小魚乾！',
  },
  {
    level: 6,
    title: '命中注定',
    minXp: 1700,
    rewardFish: 30,
    unlockNote: '解鎖【全品種專屬回禮彩蛋】！所有花色貓咪都會送你紀念小禮物（+30 🐟）。',
  },
  {
    level: 7,
    title: '掌上明珠',
    minXp: 2500,
    rewardFish: 40,
    unlockNote: '解鎖【暖金星光微暈】！貓咪身邊閃耀柔光，拍立得也能拍到喔（+40 🐟）。',
  },
  {
    level: 8,
    title: '歲月靜好',
    minXp: 3500,
    rewardFish: 50,
    unlockNote: '解鎖【主動撒嬌討摸泡泡】！偶爾會主動冒泡討摸並贈送小魚乾（+50 🐟）。',
  },
  {
    level: 9,
    title: '一生摯愛',
    minXp: 4800,
    rewardFish: 60,
    unlockNote: '解鎖【幸運小魚乾 +15% 加成】！所有互動與逗貓遊戲獲得更多小魚乾（+60 🐟）。',
  },
  {
    level: 10,
    title: '永恆星辰',
    minXp: 6500,
    rewardFish: 80,
    unlockNote:
      '免費解鎖限定頭飾【✨ 永恆星光桂冠】！滿級後每多 1,000 XP 皆再贈 50 🐟（+80 🐟）。',
  },
];

export const SOULMATE_QUOTES: string[] = [
  '「只要有你在的地方，就是我最安心的小小宇宙。」',
  '「不需要說話也沒關係，我們靠在一起聽風聲就好。」',
  '「謝謝你一直這麼溫柔地寵著我，今天也最喜歡你了♥」',
  '「不管過了幾天，聽到你的腳步聲我還是第一個想跑過去。」',
];

export const AFFECTION_BUBBLE_QUOTES: string[] = [
  '「喵嗚～手借我靠一下下，現在超想被你摸摸頭♥」',
  '「偷偷撒嬌一下⋯⋯可以拍拍我嗎？」',
  '「今天的陽光跟你一樣溫暖，想窩進你手心裡♪」',
  '「呼嚕呼嚕～好想被你誇獎一下喔！」',
];

export function getIntimacyInfo(xp: number): IntimacyLevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let current = INTIMACY_LEVELS[0];
  let next: IntimacyLevelDef | null = INTIMACY_LEVELS[1];

  for (let i = 0; i < INTIMACY_LEVELS.length; i++) {
    if (safeXp >= INTIMACY_LEVELS[i].minXp) {
      current = INTIMACY_LEVELS[i];
      next = INTIMACY_LEVELS[i + 1] ?? null;
    }
  }

  const maxLevelDef = INTIMACY_LEVELS[INTIMACY_LEVELS.length - 1];
  const isMaxLevel = next === null;
  const starlightCount = isMaxLevel
    ? Math.floor((safeXp - maxLevelDef.minXp) / STARLIGHT_MILESTONE_STEP)
    : 0;
  const nextMilestoneXp = isMaxLevel
    ? maxLevelDef.minXp + (starlightCount + 1) * STARLIGHT_MILESTONE_STEP
    : null;

  const progress = next
    ? Math.min(1, (safeXp - current.minXp) / (next.minXp - current.minXp))
    : Math.min(
        1,
        ((safeXp - maxLevelDef.minXp) % STARLIGHT_MILESTONE_STEP) /
          STARLIGHT_MILESTONE_STEP,
      );

  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextXp: next ? next.minXp : null,
    isMaxLevel,
    starlightCount,
    nextMilestoneXp,
    progress,
    unlockNote: current.unlockNote,
  };
}
