import type { RoomThemeId, TimeOfDay } from './types';

export interface RoomThemeDef {
  id: RoomThemeId;
  name: string;
  price: number;
  emoji: string;
  tag: string;
  description: string;
}

export const DEFAULT_ROOM_ID: RoomThemeId = 'warm-wood';

export const ROOM_THEMES: RoomThemeDef[] = [
  {
    id: 'warm-wood',
    name: '暖木和風窗邊',
    price: 0,
    emoji: '🏡',
    tag: '經典和風',
    description: '溫潤原木窗框與灑滿陽光的木地板，最初相遇的療癒小屋。',
  },
  {
    id: 'taiwan-retro',
    name: '台灣花磚老宅',
    price: 180,
    emoji: '🪟',
    tag: '台式復古',
    description: '溫潤磨石子地板配上海棠鐵窗花與手工花磚牆裙，滿滿懷舊台灣味。',
  },
  {
    id: 'cat-cafe',
    name: '午後貓咪咖啡廳',
    price: 240,
    emoji: '☕',
    tag: '職人咖啡',
    description: '暖紅磚牆、人字紋木地板與深胡桃木格窗，像在靜謐街角咖啡館吸貓。',
  },
  {
    id: 'sunlit-conservatory',
    name: '森林玻璃陽光房',
    price: 300,
    emoji: '🌿',
    tag: '森系日光',
    description: '奶油白法式格窗與垂墜常春藤，窗外綠意盎然，看落櫻與流螢最夢幻。',
  },
];

export function getRoomTheme(id?: RoomThemeId): RoomThemeDef {
  return ROOM_THEMES.find((r) => r.id === id) ?? ROOM_THEMES[0];
}

export function getRoomImagePath(
  themeId: RoomThemeId | undefined,
  timeOfDay: TimeOfDay,
): string {
  const id = themeId ?? DEFAULT_ROOM_ID;
  if (id === DEFAULT_ROOM_ID) {
    return `./assets/rooms/${timeOfDay}.webp`;
  }
  return `./assets/rooms/${id}/${timeOfDay}.webp`;
}
