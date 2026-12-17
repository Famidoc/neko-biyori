export type RoomSpotId =
  | 'center'
  | 'left-sun'
  | 'right-floor'
  | 'windowsill'
  | 'box'
  | 'scratch-post'
  | 'yarn-basket'
  | 'cushion';

export interface RoomSpot {
  id: RoomSpotId;
  xPct: number;
  bottomPct: number;
  scale: number;
  label: string;
}

/**
 * Coordinates calibrated against the 1600x900 room perspective (cats have 6.4% bottom padding):
 * - Wooden windowsill surface sits at bottom 37.1%..40.7% -> container bottom 36.2% places paws squarely on the sill.
 * - Wooden floor meets wall baseboard from bottom 17.6% (left) to 32% (right) -> keep floor spots safely below.
 */
export const ROOM_SPOTS: Record<RoomSpotId, RoomSpot> = {
  center: { id: 'center', xPct: 50, bottomPct: 10, scale: 1.0, label: '地板中央' },
  'left-sun': { id: 'left-sun', xPct: 30, bottomPct: 9, scale: 0.96, label: '左側暖陽區' },
  'right-floor': { id: 'right-floor', xPct: 68, bottomPct: 12, scale: 0.94, label: '右側木地板' },
  windowsill: { id: 'windowsill', xPct: 43, bottomPct: 36.2, scale: 0.72, label: '窗台風景區' },
  box: { id: 'box', xPct: 68, bottomPct: 14, scale: 0.88, label: '秘密紙箱' },
  'scratch-post': { id: 'scratch-post', xPct: 78, bottomPct: 14, scale: 0.9, label: '貓抓柱旁' },
  'yarn-basket': { id: 'yarn-basket', xPct: 26, bottomPct: 9.5, scale: 0.94, label: '毛線籃旁' },
  cushion: { id: 'cushion', xPct: 50, bottomPct: 9.5, scale: 1.0, label: '軟綿坐墊' },
};

/**
 * Clamp floor Y coordinate so the cat's paws always rest on wooden floorboards
 * and never float onto the back plaster wall.
 */
export function clampFloorBottomPct(xPct: number, rawBottomPct: number): number {
  const maxFloor = Math.min(16, Math.max(9.5, 7 + xPct * 0.12));
  return Math.max(8, Math.min(maxFloor, rawBottomPct));
}

export type CatMicroAction =
  | 'none'
  | 'walking'
  | 'running'
  | 'jumping'
  | 'stretch'
  | 'groom'
  | 'knead'
  | 'yawn'
  | 'nuzzle'
  | 'startle'
  | 'chomp'
  | 'highfive'
  | 'scratch-post'
  | 'call-wave'
  | 'sniff'
  | 'box-peek';

export interface MicroActionMeta {
  durationMs: number;
  badge: string;
  quote: string;
}

export const MICRO_ACTION_META: Record<Exclude<CatMicroAction, 'none'>, MicroActionMeta> = {
  walking: {
    durationMs: 950,
    badge: '🐾',
    quote: '「噠噠噠⋯⋯去那邊看看！」',
  },
  running: {
    durationMs: 850,
    badge: '💨',
    quote: '「咻咻咻——全速衝過來找你了！」',
  },
  jumping: {
    durationMs: 750,
    badge: '✨',
    quote: '「咻——！輕輕鬆鬆跳上來！」',
  },
  stretch: {
    durationMs: 2200,
    badge: '☀️',
    quote: '「嗯——伸一個長長的大懶腰，筋骨都鬆開了！」',
  },
  groom: {
    durationMs: 2800,
    badge: '✨',
    quote: '「舉起小手舔舔洗洗臉，保持漂漂亮亮♪」',
  },
  knead: {
    durationMs: 3000,
    badge: '🍞',
    quote: '「踏踏踏⋯⋯左右小腳交替幫主人揉軟綿綿麵包！」',
  },
  yawn: {
    durationMs: 2000,
    badge: '💤',
    quote: '「哈啊～～有點想打盹又想再看你一眼⋯⋯」',
  },
  nuzzle: {
    durationMs: 950,
    badge: '♥',
    quote: '「蹭蹭你的手心，尾巴開心搖呀搖！」',
  },
  startle: {
    durationMs: 780,
    badge: '❗',
    quote: '「呀！飛機耳啟動，肚肚還有一點怕癢啦！」',
  },
  chomp: {
    durationMs: 1400,
    badge: '🍤',
    quote: '「啊姆啊姆⋯⋯主人親手餵的肉泥最香了！」',
  },
  highfive: {
    durationMs: 1300,
    badge: '✋',
    quote: '「啪！擊掌成功！我們默契滿分耶！」',
  },
  'scratch-post': {
    durationMs: 2400,
    badge: '🐾',
    quote: '「沙沙沙——伸出前掌抓抓柱子大解放！」',
  },
  'call-wave': {
    durationMs: 1400,
    badge: '👋',
    quote: '「喵！揮揮小手手跟主人打招呼♪」',
  },
  sniff: {
    durationMs: 2800,
    badge: '🌿',
    quote: '「嗅嗅⋯⋯窗台的多肉植物長得胖嘟嘟的！」',
  },
  'box-peek': {
    durationMs: 4200,
    badge: '📦',
    quote: '「鑽進秘密紙箱探頭偷看主人♪」',
  },
};
