import type { CatBreedId, TimeOfDay } from './types';

export interface DiaryTemplate {
  tag: string;
  text: (name: string) => string;
}

export const TIME_DIARY_TEMPLATES: Record<TimeOfDay, DiaryTemplate[]> = {
  morning: [
    {
      tag: '晨間窗光',
      text: (name) => `${name}在清晨淡金色的陽光裡伸了長長的懶腰，耳朵隨著風聲輕輕抖動。`,
    },
    {
      tag: '早安巡視',
      text: (name) => `天剛亮時，${name}踩著輕柔的小碎步巡視了一圈窗台，確認今天也是平安又美好的一天。`,
    },
  ],
  afternoon: [
    {
      tag: '午後打盹',
      text: (name) => `${name}追著地板上移動的陽光格紋滾了一圈，最後乾脆融化在溫暖的木地板上睡著了。`,
    },
    {
      tag: '發呆時光',
      text: (name) => `下午微風吹動亞麻窗簾時，${name}盯著搖晃的光影看了整整二十分鐘，嘴角微微上揚。`,
    },
  ],
  evening: [
    {
      tag: '黃昏晚霞',
      text: (name) => `夕陽把房間染成橘紅色時，${name}端坐在窗邊望著遠方的晚霞，像是在等你回家。`,
    },
    {
      tag: '暮色守候',
      text: (name) => `${name}把自己的影子拉得長長的，在夕照裡試著用前掌去抓牆上的光斑。`,
    },
  ],
  night: [
    {
      tag: '靜謐星夜',
      text: (name) => `夜深了，${name}蜷縮在暖黃色的小檯燈光暈旁，安穩地發出細碎的呼嚕聲。`,
    },
    {
      tag: '月下美夢',
      text: (name) => `窗外彎月高掛，${name}在夢裡似乎追到了一條很大很大的小魚乾，鬍鬚偷偷動了兩下。`,
    },
  ],
};

export const BREED_DIARY_TEMPLATES: Record<CatBreedId, DiaryTemplate[]> = {
  tabby: [
    { tag: '大聲呼嚕', text: (name) => `${name}對著空氣練習了半天呼嚕聲，想在你回來的第一時間給你最暖的歡迎。` },
  ],
  orange: [
    { tag: '美食夢境', text: (name) => `${name}在食碗旁邊睡著了，臉頰鼓鼓的，夢話聽起來很像在說「再來一碗」。` },
  ],
  calico: [
    { tag: '秘密尋寶', text: (name) => `${name}趁沒人注意時整理了自己的小收藏，挑出最漂亮的那一個藏在附近。` },
  ],
  tortoiseshell: [
    { tag: '反差小劇場', text: (name) => `${name}獨自演了一場「神秘紙箱偵探」的戲碼，最後自己把自己嚇了一跳，超級可愛。` },
  ],
  tuxedo: [
    { tag: '深夜客廳跑酷', text: (name) => `凌晨兩點半，${name}穿上無形披風在房間裡發動「客廳極限跑酷」，折返跑了整整十二趟！` },
    { tag: '體力充沛', text: (name) => `${name}對著自己的尾巴進行了一場精彩的三百六十度追逐戰，自評滿分十分！` },
  ],
  white: [
    { tag: '優雅理毛', text: (name) => `${name}花了整個下午仔細梳理白毛，現在在陽光下看起來就像一朵剛出爐的雲朵。` },
  ],
  black: [
    { tag: '星夜巡邏', text: (name) => `${name}化身為房間的小黑影騎士，在月光下安靜守護著你的書桌與枕邊。` },
  ],
};

export const LONG_ABSENCE_TEMPLATES: DiaryTemplate[] = [
  {
    tag: '思念日記',
    text: (name) => `好幾天沒見面，${name}把你常穿的氣味記在心裡，不時望向門口等待熟悉的腳步聲。`,
  },
  {
    tag: '紙箱探頭',
    text: (name) => `${name}有點想你又有點害羞，躲在角落裡只露出一雙亮晶晶的眼睛偷偷張望。`,
  },
];
