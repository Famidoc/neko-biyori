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
  slot: 'neck' | 'head' | 'face';
  emoji: string;
  exclusiveNote?: string;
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
    xpGain: 2,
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
    xpGain: 6,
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
    xpGain: 12,
    calmsSulking: true,
    emoji: '🍤',
    description: '貓界夢幻逸品！吃下去立刻雙眼發亮、瞬間恢復滿滿元氣。',
  },
];

export const ACCESSORIES: AccessoryItem[] = [
  {
    id: 'straw-hat',
    name: '夏日編織小草帽',
    price: 80,
    slot: 'head',
    emoji: '👒',
    description: '雙層手編麥稈草帽搭配焦糖緞帶與白色小雛菊，窗邊日光浴必備。',
  },
  {
    id: 'beret-hat',
    name: '法式焦糖貝雷帽',
    price: 75,
    slot: 'head',
    emoji: '🎨',
    description: '軟綿毛呢微斜貝雷帽，戴上瞬間散發日雜文青畫家氣質。',
  },
  {
    id: 'sakura-clip',
    name: '粉櫻雙瓣髮夾',
    price: 50,
    slot: 'head',
    emoji: '🌸',
    description: '精緻粉嫩櫻花雙朵髮飾點綴嫩綠小葉，輕輕別在耳畔溫柔加倍。',
  },
  {
    id: 'flower-wreath',
    name: '春日雛菊花環',
    price: 85,
    slot: 'head',
    emoji: '🌼',
    description: '野地小雛菊與藍莓果編織而成的森林系花冠，清新療癒。',
  },
  {
    id: 'crown-mini',
    name: '復古金燦小皇冠',
    price: 110,
    slot: 'head',
    emoji: '👑',
    description: '鑲嵌暖紅寶石與奶油珍珠的迷你金冠，獻給家裡的小小主子。',
  },
  {
    id: 'red-bandana',
    name: '日系紅格紋領巾',
    price: 40,
    slot: 'neck',
    emoji: '🧣',
    description: '雙層手工車縫紅白格紋領巾，垂墜感十足又充滿元氣。',
  },
  {
    id: 'gold-bell',
    name: '紅革金鈴項圈',
    price: 55,
    slot: 'neck',
    emoji: '🔔',
    description: '手工酒紅皮帶搭配古銅扣環與立體反光金鈴，走動時叮噹作響。',
  },
  {
    id: 'bow-tie',
    name: '英倫格紋蝴蝶結',
    price: 60,
    slot: 'neck',
    emoji: '🎀',
    description: '奶油藍英倫格紋雙層緞帶蝴蝶結，一秒化身小紳士／小淑女。',
  },
  {
    id: 'knit-scarf',
    name: '燕麥麻花針織圍巾',
    price: 90,
    slot: 'neck',
    emoji: '🧶',
    description: '立體麻花編織燕麥色毛線圍巾加上流蘇鬚邊，軟綿蓬鬆又保暖。',
  },
  {
    id: 'cape-cloak',
    name: '小紅帽格紋斗篷',
    price: 120,
    slot: 'neck',
    emoji: '🧥',
    description: '暖紅格紋毛呢小斗篷搭配奶油毛絨滾邊與金絲蝴蝶結，冬日最萌穿搭。',
  },
  {
    id: 'round-glasses',
    name: '文青古銅圓框眼鏡',
    price: 70,
    slot: 'face',
    emoji: '👓',
    description: '細緻古銅金屬圓框平光眼鏡，鏡片透出溫潤反光，聰明又呆萌。',
  },
  {
    id: 'star-sunglasses',
    name: '復古琥珀墨鏡',
    price: 95,
    slot: 'face',
    emoji: '🕶️',
    description: '琥珀漸層茶色墨鏡搭配奶油白框邊，擺拍立得超級有巨星架式！',
  },
  {
    id: 'starlight-wreath',
    name: '永恆星光桂冠',
    price: 0,
    slot: 'head',
    emoji: '✨',
    exclusiveNote: '親密度 Lv.10 免費解鎖',
    description: '唯有與貓咪相伴至「永恆星辰」才能獲得的限定金色月桂星冠，散發溫柔星點微光。',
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
