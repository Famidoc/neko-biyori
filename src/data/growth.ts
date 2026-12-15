import { getIntimacyInfo } from './intimacy';
import type { CatBreedId, CatGrowthStage, CatPose, CatRecord } from './types';

export interface GrowthInfo {
  naturalStage: CatGrowthStage;
  displayStage: CatGrowthStage;
  isKittenAppearance: boolean;
  isRecallingKitten: boolean;
  label: string;
  emoji: string;
  sizeScale: number;
  meowPitchMult: number;
  nextStageNote: string | null;
}

export const KITTEN_QUOTES: string[] = [
  '「咪～外面的葉子在動耶！世界好大喔！」',
  '「踩踩軟綿綿⋯⋯主人的手心比小被子還溫暖♪」',
  '「呼嚕呼嚕⋯⋯人家雖然小小隻，但最喜歡黏著你了！」',
  '「踮起腳尖看看窗台～再長大一點點就能跳上去囉！」',
  '「咪嗚？剛剛有聽到開罐罐的聲音嗎！」',
];

export function getCatGrowthInfo(
  cat: Pick<CatRecord, 'intimacyXp' | 'appearanceOverride'>,
): GrowthInfo {
  const { level } = getIntimacyInfo(cat.intimacyXp);

  const naturalStage: CatGrowthStage =
    level <= 2 ? 'kitten' : level <= 4 ? 'junior' : 'adult';
  const displayStage: CatGrowthStage =
    cat.appearanceOverride === 'kitten' ? 'kitten' : naturalStage;

  const isKittenAppearance = displayStage === 'kitten';
  const isRecallingKitten =
    cat.appearanceOverride === 'kitten' && naturalStage !== 'kitten';

  if (displayStage === 'kitten') {
    return {
      naturalStage,
      displayStage,
      isKittenAppearance,
      isRecallingKitten,
      label: '小奶貓',
      emoji: '🍼',
      sizeScale: 0.78,
      meowPitchMult: 1.32,
      nextStageNote:
        naturalStage === 'kitten' ? '親密度達 Lv.3 長大成少年貓' : null,
    };
  }

  if (displayStage === 'junior') {
    return {
      naturalStage,
      displayStage,
      isKittenAppearance: false,
      isRecallingKitten: false,
      label: '少年貓',
      emoji: '🐾',
      sizeScale: 0.86,
      meowPitchMult: 1.15,
      nextStageNote: '親密度達 Lv.5 成為優雅成貓',
    };
  }

  return {
    naturalStage,
    displayStage,
    isKittenAppearance: false,
    isRecallingKitten: false,
    label: '成貓',
    emoji: '👑',
    sizeScale: 1.0,
    meowPitchMult: 1.0,
    nextStageNote: null,
  };
}

export function getCatSpritePath(
  breed: CatBreedId,
  pose: CatPose,
  isKitten = false,
): string {
  return isKitten
    ? `./assets/cats/${breed}/kitten/${pose}.webp`
    : `./assets/cats/${breed}/${pose}.webp`;
}
