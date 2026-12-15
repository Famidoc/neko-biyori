import type { CatBreedId } from './types';

export interface BreedConfig {
  id: CatBreedId;
  name: string;
  englishName: string;
  tagline: string;
  badgeColor: string;
  accentColor: string;
  traitTitle: string;
  traitDescription: string;
  petXpMultiplier: number;
  feedBonusMultiplier: number;
  minigameFishMultiplier: number;
  nightBonusMultiplier: number;
  slowStarterMultiplier: number;
  idleQuotes: string[];
  purrQuotes: string[];
  hungryQuotes: string[];
  sulkingQuotes: string[];
  specialQuotes: string[];
}

export const BREEDS: Record<CatBreedId, BreedConfig> = {
  tabby: {
    id: 'tabby',
    name: '虎斑貓',
    englishName: 'Tabby',
    tagline: '親人小太陽',
    badgeColor: '#EDE0CE',
    accentColor: '#9D6B43',
    traitTitle: '溫柔呼嚕製造機',
    traitDescription: '嚕貓時獲得 1.25× 親密度加成，特別容易發出療癒大聲呼嚕。',
    petXpMultiplier: 1.25,
    feedBonusMultiplier: 1.0,
    minigameFishMultiplier: 1.0,
    nightBonusMultiplier: 1.0,
    slowStarterMultiplier: 1.0,
    idleQuotes: [
      '「喵～今天也要一起在窗邊發呆嗎？」',
      '「呼嚕呼嚕⋯⋯待在你身邊最安心了。」',
      '「陽光好暖，借我靠一下腳邊好不好？」',
    ],
    purrQuotes: [
      '「呼嚕呼嚕呼嚕～就是那裡，好舒服！」',
      '「嗯嘛～下巴再多摸兩下嘛！」',
      '「整間房間都是我的呼嚕聲囉♪」',
    ],
    hungryQuotes: [
      '「喵嗚⋯⋯肚子在咕嚕叫了，想吃點小魚乾。」',
      '「碗碗好像空空的，可以加一點點嗎？」',
    ],
    sulkingQuotes: [
      '「哼⋯⋯這幾天都沒來陪我玩，先給一點肉泥再說。」',
      '「躲進紙箱偷看你一下⋯⋯你終於回來了！」',
    ],
    specialQuotes: [
      '「呼嚕音量開到最大了，有沒有聽見呀？」',
    ],
  },
  orange: {
    id: 'orange',
    name: '橘貓',
    englishName: 'Orange Tabby',
    tagline: '貪吃大橘',
    badgeColor: '#FCE8D5',
    accentColor: '#D97B34',
    traitTitle: '十隻橘貓九隻胖',
    traitDescription: '享用罐罐與肉泥效果 1.3×；吃太好時會展現微圓滾滾的療癒體型！',
    petXpMultiplier: 1.0,
    feedBonusMultiplier: 1.3,
    minigameFishMultiplier: 1.0,
    nightBonusMultiplier: 1.0,
    slowStarterMultiplier: 1.0,
    idleQuotes: [
      '「嗅嗅⋯⋯空氣裡有小魚乾的味道嗎？」',
      '「只要有你在，加上一點點零食就滿分了！」',
      '「今天好像又圓潤了一咪咪，一定是毛太蓬鬆。」',
    ],
    purrQuotes: [
      '「呼嚕～摸完可以順便開一個罐罐嗎？」',
      '「軟綿綿的肚子任你摸，只要記得晚餐時間～」',
    ],
    hungryQuotes: [
      '「大橘危機！再不吃飯就要餓扁五公分了！」',
      '「喵～我的飯碗在發光呼叫食物！」',
    ],
    sulkingQuotes: [
      '「背對你表示生氣⋯⋯但如果拿出肉泥我就原諒你。」',
      '「好餓好想你⋯⋯快點哄哄大橘嘛。」',
    ],
    specialQuotes: [
      '「嗝～吃太飽變成暖呼呼的橘色麻糬了！」',
      '「圓滾滾不是胖，是裝滿了幸福和罐罐！」',
    ],
  },
  calico: {
    id: 'calico',
    name: '三花貓',
    englishName: 'Calico',
    tagline: '傲嬌小公主',
    badgeColor: '#F9EAE1',
    accentColor: '#C56E52',
    traitTitle: '秘密小禮物收藏家',
    traitDescription: '初見時稍微慢熟；親密度達 Lv.3 後偶爾會偷偷在墊子上留下小禮物給你！',
    petXpMultiplier: 1.0,
    feedBonusMultiplier: 1.0,
    minigameFishMultiplier: 1.0,
    nightBonusMultiplier: 1.0,
    slowStarterMultiplier: 0.85,
    idleQuotes: [
      '「⋯⋯我只是剛好坐這裡，才不是在等你。」',
      '「幫我把毛梳整齊，這樣才像優雅的小公主。」',
      '「今天的風很溫柔呢，勉強分你一半窗光。」',
    ],
    purrQuotes: [
      '「哼、才沒有很舒服⋯⋯好吧，再摸五秒鐘。」',
      '「你的手心暖暖的，還算及格囉。」',
    ],
    hungryQuotes: [
      '「小公主的下午茶時間是不是遲到了？」',
      '「瞄了你一眼又看了一眼食碗，提示夠明顯了吧。」',
    ],
    sulkingQuotes: [
      '「現在不想理你⋯⋯（尾巴卻偷偷勾住你的袖子）」',
      '「這麼久才來，要好好補償我才行。」',
    ],
    specialQuotes: [
      '「這、這是我剛好撿到覺得不錯的，才不是特地送你的！」',
      '「墊子上有東西？誰知道是誰放的呢♪」',
    ],
  },
  tortoiseshell: {
    id: 'tortoiseshell',
    name: '玳瑁貓',
    englishName: 'Tortoiseshell',
    tagline: '古靈精怪',
    badgeColor: '#EFE4D8',
    accentColor: '#7B543C',
    traitTitle: '反差萌小戲精',
    traitDescription: '擁有最豐富的撒嬌語錄與小劇場，最喜歡用特別的花紋吸引你的目光。',
    petXpMultiplier: 1.08,
    feedBonusMultiplier: 1.05,
    minigameFishMultiplier: 1.05,
    nightBonusMultiplier: 1.0,
    slowStarterMultiplier: 1.0,
    idleQuotes: [
      '「猜猜我左邊臉和右邊臉哪邊比較像焦糖布丁？」',
      '「剛剛窗外有隻小麻雀，我差點跟牠打招呼了！」',
      '「我有時候安靜得像畫，有時候突然想原地轉圈圈。」',
      '「盯——（其實只是在想等一下要靠著你睡覺）」',
    ],
    purrQuotes: [
      '「嘿嘿，找到我最癢的那個小角落了吼～」',
      '「呼嚕嚕～其實我超黏你的，只是偶爾裝酷而已！」',
      '「頭頂摸一下，尾巴會自動翹成問號喔！」',
    ],
    hungryQuotes: [
      '「報告主人，燃料剩餘 10%，急需補充脆脆乾乾！」',
      '「用閃亮眼神對你發射『餓餓光波』！」',
    ],
    sulkingQuotes: [
      '「生氣氣五分鐘⋯⋯好啦，其實兩分鐘就忍不住想貼過來了。」',
      '「縮在紙箱裡假裝自己是神秘包裹。」',
    ],
    specialQuotes: [
      '「每一隻玳瑁的花紋都是世界唯一，就像我們的相遇一樣！」',
    ],
  },
  tuxedo: {
    id: 'tuxedo',
    name: '賓士貓',
    englishName: 'Tuxedo',
    tagline: '精力二哈系',
    badgeColor: '#E8ECEF',
    accentColor: '#3B4856',
    traitTitle: '西裝暴徒（可愛版）',
    traitDescription: '逗貓棒／雷射筆小遊戲可獲得 +30% 額外小魚乾，手札常出現深夜客廳跑酷！',
    petXpMultiplier: 1.0,
    feedBonusMultiplier: 1.0,
    minigameFishMultiplier: 1.3,
    nightBonusMultiplier: 1.0,
    slowStarterMultiplier: 1.0,
    idleQuotes: [
      '「我已經穿好燕尾服了，隨時準備好要追逗貓棒！」',
      '「剛才算了一下，從窗台跳到地毯只需要 0.3 秒！」',
      '「雖然外表很紳士，但其實體力條是無限的喔！」',
    ],
    purrQuotes: [
      '「呼嚕呼嚕～摸完我們來玩飛撲對決吧！」',
      '「白手套被你摸得亮晶晶的！」',
    ],
    hungryQuotes: [
      '「跑酷太耗體力了，急需大吃一頓補充能量！」',
      '「喵！紳士也要吃飯才有辦法維護客廳和平！」',
    ],
    sulkingQuotes: [
      '「好無聊喔～再不陪我玩我就要開始追自己的尾巴了！」',
      '「把小紙團踢到你的腳邊，快來陪我玩！」',
    ],
    specialQuotes: [
      '「小魚乾大豐收！運動完的點心最好吃了！」',
    ],
  },
  white: {
    id: 'white',
    name: '純白貓',
    englishName: 'White',
    tagline: '優雅曬太陽派',
    badgeColor: '#F4F6FA',
    accentColor: '#6D88A8',
    traitTitle: '日光浴裡的雲朵精靈',
    traitDescription: '愛乾淨、潔淨度高時在清晨／午後窗光下會散發柔和光暈與優雅詩意評語。',
    petXpMultiplier: 1.05,
    feedBonusMultiplier: 1.0,
    minigameFishMultiplier: 1.0,
    nightBonusMultiplier: 1.0,
    slowStarterMultiplier: 1.0,
    idleQuotes: [
      '「把白毛梳理得蓬蓬鬆鬆，是每天最重要的儀式呢。」',
      '「光線灑在窗台的時候，整個世界都安靜下來了。」',
      '「像一朵停在木地板上的雲，陪你度過平靜的午後。」',
    ],
    purrQuotes: [
      '「呼嚕～你的指尖好輕柔，像微風吹過一樣。」',
      '「好喜歡被梳毛和摸頭，整個人都亮起來了。」',
    ],
    hungryQuotes: [
      '「可以麻煩幫我準備一點乾淨的清水與點心嗎？」',
      '「優雅地坐在碗前面，靜靜地看著你⋯⋯」',
    ],
    sulkingQuotes: [
      '「毛毛有點亂掉了，心情也跟著微微皺起來了⋯⋯」',
      '「幫我擦擦臉、梳梳毛，我就會立刻開心起來喔。」',
    ],
    specialQuotes: [
      '「沐浴在乾淨的日光裡，連空氣都變得透明甜美了呢。」',
      '「晴空藍的眼睛裡，只映照著此刻溫暖的你。」',
    ],
  },
  black: {
    id: 'black',
    name: '純黑貓',
    englishName: 'Black',
    tagline: '神秘夜行俠',
    badgeColor: '#E5E3ED',
    accentColor: '#4B4466',
    traitTitle: '星夜守護者',
    traitDescription: '黃昏與深夜互動享有 1.25× 加成；深夜關燈睡覺時會露出兩顆閃亮大眼彩蛋！',
    petXpMultiplier: 1.0,
    feedBonusMultiplier: 1.0,
    minigameFishMultiplier: 1.0,
    nightBonusMultiplier: 1.25,
    slowStarterMultiplier: 1.0,
    idleQuotes: [
      '「夜色降臨的時候，我可是這間屋子最可靠的守護者。」',
      '「別看我黑漆漆的，只要我一眨眼你就會馬上找到我。」',
      '「在月光裡靜靜陪著你，把白天的煩惱都趕跑。」',
    ],
    purrQuotes: [
      '「呼嚕呼嚕⋯⋯黑夜裡的低音呼嚕是不是很催眠？」',
      '「喜歡在安靜的晚上，只和你分享這份溫暖。」',
    ],
    hungryQuotes: [
      '「宵夜時間到了嗎？黑貓需要一點點能量繼續巡邏喔。」',
      '「金色眼睛緊緊盯著你手裡的小魚乾⋯⋯」',
    ],
    sulkingQuotes: [
      '「躲進陰影裡假裝看不見⋯⋯其實耳朵一直都在聽你的腳步聲。」',
      '「只要輕輕叫我的名字，我就會馬上現身。」',
    ],
    specialQuotes: [
      '「關上小燈也別怕，我的兩顆金色大眼睛就是你的小夜燈。」',
      '「夜晚的寧靜魔法，只有我們兩個知道。」',
    ],
  },
};

export const BREED_LIST: BreedConfig[] = Object.values(BREEDS);

export const CALICO_GIFTS = [
  { id: 'clover', name: '四葉幸運草', emoji: '🍀', description: '在窗台角落發現的青翠幸運草，據說會帶來一天的好心情。' },
  { id: 'dried-flower', name: '小雛菊乾燥花', emoji: '🌼', description: '散發淡淡陽光的乾燥花束，被三花貓整齊放在墊子正中央。' },
  { id: 'tiny-bell', name: '舊銅小鈴鐺', emoji: '🔔', description: '輕輕搖晃會發出清脆叮噹聲的復古迷你鈴鐺。' },
  { id: 'seashell', name: '粉紅櫻花貝殼', emoji: '🐚', description: '像花瓣一樣溫柔的迷你貝殼，不知從哪個夢境帶回來的寶物。' },
  { id: 'yarn-flower', name: '手編毛線小花', emoji: '🧶', description: '用掉下來的毛線頭繞成的小花朵，還留著貓咪軟綿綿的氣味。' },
];

export const BREED_GIFTS: Record<
  CatBreedId,
  Array<{ id: string; name: string; emoji: string; description: string }>
> = {
  calico: CALICO_GIFTS,
  tabby: [
    { id: 'tabby-leaf', name: '金黃銀杏葉', emoji: '🍂', description: '虎斑貓在陽光灑落的窗邊撿到的扇形落葉，壓得平平整整送給你。' },
    { id: 'tabby-acorn', name: '圓滾小橡實', emoji: '🌰', description: '戴著小帽子的可愛橡實，被牠用肉球推過來放在你手心旁。' },
    { id: 'tabby-whisker', name: '閃亮幸運鬍鬚', emoji: '✨', description: '自然掉落的一根長長貓鬍鬚，據說收在錢包裡會帶來好運喔！' },
    { id: 'tabby-ribbon', name: '暖橘小蝴蝶結', emoji: '🎀', description: '從毛線籃裡挑出來最喜歡的小緞帶，呼嚕著蹭進你懷裡。' },
  ],
  orange: [
    { id: 'orange-biscuit', name: '焦香小魚餅乾', emoji: '🍪', description: '大橘忍住沒吃掉、特地留給你的可愛小魚造型餅乾（上面還有一點點口水）。' },
    { id: 'orange-mandarin', name: '迷你甜橘子', emoji: '🍊', description: '圓滾滾像極了牠自己的小橘子，擺在桌邊看著就讓人微笑。' },
    { id: 'orange-fork', name: '木雕小點心叉', emoji: '🍴', description: '溫潤的原木迷你點心叉，大橘似乎在暗示待會可以一起吃下午茶。' },
    { id: 'orange-cookie', name: '奶油肉球印章', emoji: '🐾', description: '軟綿綿的肉球造型小吊飾，摸起來就像大橘的粉嫩肉墊一樣Q彈。' },
  ],
  tortoiseshell: [
    { id: 'tortie-amber', name: '蜂蜜色琉璃珠', emoji: '🟠', description: '透著夕陽光澤的琥珀小彈珠，跟玳瑁貓眼底的金色光芒一模一樣。' },
    { id: 'tortie-card', name: '手繪貓掌書籤', emoji: '🔖', description: '蓋著小小焦糖色貓爪印的厚紙書籤，陪你度過安靜的閱讀時光。' },
    { id: 'tortie-tea', name: '焙茶香包小袋', emoji: '🍵', description: '散發溫潤木質與焙茶香氣的布包，放在枕邊特別助眠。' },
    { id: 'tortie-feather', name: '斑斕小雀羽', emoji: '🪶', description: '像極了玳瑁花色般獨一無二的溫柔羽毛，只在最信任的人面前獻寶。' },
  ],
  tuxedo: [
    { id: 'tux-button', name: '復古珍珠鈕扣', emoji: '⚪', description: '像小西裝上的精緻袖扣，賓士貓鄭重其事地用前爪推到你面前。' },
    { id: 'tux-bowtie', name: '迷你紳士領結', emoji: '🎩', description: '小小一只絲絨領結徽章，像是邀請你出席午夜客廳茶會的入場券。' },
    { id: 'tux-ticket', name: '舊電影票根', emoji: '🎟️', description: '不知道從哪裡翻出來的懷舊票根，上面印著「兩人一貓專屬席」。' },
    { id: 'tux-key', name: '黃銅小鑰匙', emoji: '🗝️', description: '閃著柔和光澤的迷你鑰匙，據說能鎖住所有無憂無慮的陪伴日常。' },
  ],
  white: [
    { id: 'white-cloud', name: '蓬鬆雲朵棉花', emoji: '☁️', description: '像小白貓一樣軟呼呼的棉團，在陽光下散發淡淡皂香。' },
    { id: 'white-pearl', name: '牛奶珍珠貝', emoji: '🫧', description: '溫潤柔和的乳白小珍珠，映著窗邊清晨微光顯得格外純淨。' },
    { id: 'white-chamomile', name: '洋甘菊小花束', emoji: '🤍', description: '小白貓輕輕銜來的小花，讓人心情瞬間變得像雲朵般輕盈。' },
    { id: 'white-crystal', name: '透明彩虹稜鏡', emoji: '💎', description: '掛在窗邊會折射出七彩小光點的水晶吊飾，讓貓咪和房間一起閃亮。' },
  ],
  black: [
    { id: 'black-star', name: '夜空星星折紙', emoji: '🌟', description: '在靜謐深夜摺好的金色星星，黑貓用閃亮大眼守護你的每個好夢。' },
    { id: 'black-moon', name: '彎月小護身符', emoji: '🌙', description: '溫潤的黃銅彎月吊墜，替你在每一個忙碌夜晚點亮一盞小夜燈。' },
    { id: 'black-stone', name: '星光黑曜石', emoji: '🖤', description: '在燈光下會浮現淡淡銀粉星光的圓滑小石頭，黑貓最珍視的收藏。' },
    { id: 'black-lantern', name: '螢火蟲玻璃瓶', emoji: '🏮', description: '裝著點點微光的迷你玻璃瓶，象徵黑貓陪伴你的溫暖夜晚魔法。' },
  ],
};
