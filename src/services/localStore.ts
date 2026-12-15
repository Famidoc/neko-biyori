import type { SaveData } from '../data/types';
import { createInitialSave } from '../engine/actions';

const SAVE_KEY = 'neko-biyori:save:v1';

export function loadLocalSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.cats)) {
      return createInitialSave();
    }
    return {
      ...createInitialSave(parsed.lastUpdatedAt || Date.now()),
      ...parsed,
      version: 1,
    };
  } catch {
    return createInitialSave();
  }
}

export function saveLocalSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Storage full or unavailable
  }
}

export function clearLocalSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function parseImportedSave(jsonText: string): SaveData {
  const parsed = JSON.parse(jsonText) as Partial<SaveData>;
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.cats)) {
    throw new Error('存檔格式不符，請確認是否為《寵貓的日子》匯出的 JSON 檔。');
  }
  return {
    ...createInitialSave(parsed.lastUpdatedAt || Date.now()),
    ...parsed,
    version: 1,
  };
}
