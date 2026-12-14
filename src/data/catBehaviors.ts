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

export const ROOM_SPOTS: Record<RoomSpotId, RoomSpot> = {
  center: { id: 'center', xPct: 50, bottomPct: 11, scale: 1.0, label: '地板中央' },
  'left-sun': { id: 'left-sun', xPct: 30, bottomPct: 14, scale: 0.94, label: '左側暖陽區' },
  'right-floor': { id: 'right-floor', xPct: 68, bottomPct: 14, scale: 0.94, label: '右側木地板' },
  windowsill: { id: 'windowsill', xPct: 43, bottomPct: 41, scale: 0.72, label: '窗台風景區' },
  box: { id: 'box', xPct: 74, bottomPct: 14, scale: 0.86, label: '秘密紙箱' },
  'scratch-post': { id: 'scratch-post', xPct: 77, bottomPct: 18, scale: 0.9, label: '貓抓柱旁' },
  'yarn-basket': { id: 'yarn-basket', xPct: 24, bottomPct: 15, scale: 0.92, label: '毛線籃旁' },
  cushion: { id: 'cushion', xPct: 50, bottomPct: 12, scale: 1.0, label: '軟綿坐墊' },
};

export type CatMicroAction =
  | 'none'
  | 'walking'
  | 'jumping'
  | 'stretch'
  | 'groom'
  | 'knead'
  | 'yawn'
  | 'nuzzle'
  | 'startle'
  | 'chomp'
  | 'highfive'
  | 'scratch-post';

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
    durationMs: 2600,
    badge: '✨',
    quote: '「舔舔小手洗洗臉，保持漂漂亮亮♪」',
  },
  knead: {
    durationMs: 3000,
    badge: '🍞',
    quote: '「踏踏踏⋯⋯正在幫主人揉軟綿綿麵包麵團！」',
  },
  yawn: {
    durationMs: 2000,
    badge: '💤',
    quote: '「哈啊～～有點想打盹又想再看你一眼⋯⋯」',
  },
  nuzzle: {
    durationMs: 900,
    badge: '♥',
    quote: '「蹭蹭你的手心，最喜歡你了！」',
  },
  startle: {
    durationMs: 750,
    badge: '❗',
    quote: '「呀！肚肚還有一點怕癢啦！」',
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
    badge: '🪵',
    quote: '「沙沙沙——抓柱超好抓，心情大解放！」',
  },
};
