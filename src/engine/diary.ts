import {
  BREED_DIARY_TEMPLATES,
  LONG_ABSENCE_TEMPLATES,
  TIME_DIARY_TEMPLATES,
} from '../data/diaryTemplates';
import type { CatRecord, DiaryEntry, TimeOfDay } from '../data/types';

export function generateOfflineDiary(
  cat: CatRecord,
  elapsedHours: number,
  timeOfDay: TimeOfDay,
  nowMs: number,
  seedOffset = 0,
): DiaryEntry[] {
  if (elapsedHours < 0.5) {
    return [];
  }

  // Generate 1-3 entries depending on absence duration
  const count = elapsedHours >= 18 ? 3 : elapsedHours >= 4 ? 2 : 1;
  const entries: DiaryEntry[] = [];

  const timeTemplates = TIME_DIARY_TEMPLATES[timeOfDay];
  const breedTemplates = BREED_DIARY_TEMPLATES[cat.breed];

  // Entry 1: Breed signature event (Tuxedo high chance of midnight parkour!)
  const firstPool =
    cat.breed === 'tuxedo' || count >= 2 ? breedTemplates : timeTemplates;
  const tpl1 = firstPool[(Math.floor(nowMs / 1000) + seedOffset) % firstPool.length];
  entries.push({
    id: `diary-${nowMs}-${cat.id}-1`,
    catId: cat.id,
    catName: cat.name,
    breed: cat.breed,
    timestamp: nowMs - Math.floor(elapsedHours * 3600_000 * 0.6),
    timeOfDay,
    tag: tpl1.tag,
    content: tpl1.text(cat.name),
  });

  if (count >= 2) {
    const tpl2 =
      timeTemplates[(Math.floor(nowMs / 5000) + seedOffset + 1) % timeTemplates.length];
    entries.push({
      id: `diary-${nowMs}-${cat.id}-2`,
      catId: cat.id,
      catName: cat.name,
      breed: cat.breed,
      timestamp: nowMs - Math.floor(elapsedHours * 3600_000 * 0.25),
      timeOfDay,
      tag: tpl2.tag,
      content: tpl2.text(cat.name),
    });
  }

  if (count >= 3) {
    const pool3 = elapsedHours >= 24 ? LONG_ABSENCE_TEMPLATES : timeTemplates;
    const tpl3 = pool3[(Math.floor(nowMs / 7000) + seedOffset) % pool3.length];
    entries.push({
      id: `diary-${nowMs}-${cat.id}-3`,
      catId: cat.id,
      catName: cat.name,
      breed: cat.breed,
      timestamp: nowMs - 300_000,
      timeOfDay,
      tag: tpl3.tag,
      content: tpl3.text(cat.name),
    });
  }

  return entries;
}
