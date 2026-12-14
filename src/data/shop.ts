export interface SnackItem {
  id: string;
  name: string;
  price: number;
  hungerGain: number;
  moodGain: number;
  xpGain: number;
  calmsSulking: boolean;
  emoji: string;
  description: string;
}

export interface AccessoryItem {
  id: string;
  name: string;
  price: number;
  slot: 'neck' | 'head';
  emoji: string;
  description: string;
}

export interface FurnitureItem {
  id: string;
  name: string;
  price: number;
  image: string;
  emoji: string;
  description: string;
}

export const SNACKS: SnackItem[] = [
  {
    id: 'basic-kibble',
    name: '每日基礎乾乾',
    price: 0,
    hungerGain: 24,
    moodGain: 8,
    xpGain: 6,
    calmsSulking: false,
    emoji: '🥣',
    description: '免費無限供應的健康脆脆乾乾，隨時都能讓貓咪填飽肚子。',
  },
  {
    id: 'fish-can',
    name: '鮮魚海味罐罐',
    price: 15,
    hungerGain: 42,
    moodGain: 22,
    xpGain: 14,
    calmsSulking: true,
    emoji: '🥫',
    description: '開蓋就飄出濃郁海味的鮮魚罐罐，連小脾氣也能溫柔哄好。',
  },
  {
    id: 'premium-puree',
    name: '極品干貝肉泥',
    price: 30,
    hungerGain: 55,
    moodGain: 38,
    xpGain: 24,
    calmsSulking: true,
    emoji: '🍤',
    description: '貓界夢幻逸品！吃下去立刻雙眼發亮、瞬間恢復滿滿元氣。',
  },
];

export const ACCESSORIES: AccessoryItem[] = [
  {
    id: 'red-bandana',
    name: '紅格紋領巾',
    price: 40,
    slot: 'neck',
    emoji: '🧣',
    description: '經典日系手工紅白格紋小領巾，戴上瞬間散發鄰家暖心氣息。',
  },
  {
    id: 'gold-bell',
    name: '金色小鈴鐺項圈',
    price: 55,
    slot: 'neck',
    emoji: '🔔',
    description: '皮革細帶配上圓潤小金鈴，每走一步都像風鈴一樣可愛。',
  },
  {
    id: 'bow-tie',
    name: '復古蝴蝶結',
    price: 60,
    slot: 'neck',
    emoji: '🎀',
    description: '奶油藍絲帶蝴蝶結，讓日常穿搭立刻充滿儀式感。',
  },
  {
    id: 'straw-hat',
    name: '夏日小草帽',
    price: 80,
    slot: 'head',
    emoji: '👒',
    description: '迷你編織小草帽，配上一條暖棕緞帶，最適合窗邊曬太陽。',
  },
  {
    id: 'knit-scarf',
    name: '針織小圍巾',
    price: 90,
    slot: 'neck',
    emoji: '🧶',
    description: '柔軟毛線手織的燕麥色小圍巾，給貓咪最蓬鬆的擁抱。',
  },
];

export const FURNITURE: FurnitureItem[] = [
  {
    id: 'cardboard-box',
    name: '秘密瓦楞紙箱',
    price: 35,
    image: './assets/items/cardboard-box.webp',
    emoji: '📦',
    description: '全天下貓咪都無法抗拒的神秘結界，裡面還鋪著小毛毯。',
  },
  {
    id: 'succulent-pot',
    name: '窗台多肉盆栽',
    price: 50,
    image: './assets/items/succulent-pot.webp',
    emoji: '🌿',
    description: '圓滾滾的日系陶盆多肉植物，替窗台添上一抹治癒綠意。',
  },
  {
    id: 'yarn-basket',
    name: '暖色毛線球籃',
    price: 55,
    image: './assets/items/yarn-basket.webp',
    emoji: '🧺',
    description: '編織藤籃裝滿奶油橘與珊瑚色毛線球，房間瞬間溫馨起來。',
  },
  {
    id: 'scratch-post',
    name: '原木麻繩貓抓柱',
    price: 65,
    image: './assets/items/scratch-post.webp',
    emoji: '🪵',
    description: '天然麻繩與原木底座，頂端還吊著一顆毛絨小球讓貓咪撥著玩。',
  },
  {
    id: 'plush-cushion',
    name: '日系軟綿坐墊',
    price: 75,
    image: './assets/items/plush-cushion.webp',
    emoji: '🛋️',
    description: '像舒芙蕾一樣蓬鬆的奶油坐墊，三花貓也會在這裡放小禮物喔！',
  },
];
