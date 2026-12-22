/**
 * PAPER SPEC — 《寵貓的日子 Neko Biyori》手工立體書 3D 微縮貓咪小鎮
 * BRIEF     32.6s 療癒系立體書前導片（無天空、無地平線、四邊滿版水彩紙地面），
 *           串聯四大主題貓小屋（暖木和風→台灣花磚老宅→午後貓咪咖啡廳→森林玻璃陽光房），
 *           從清晨暖陽平滑推移至黃昏落櫻與靜謐星夜。
 * SUBJECT   沿蜿蜒暖石小徑排列的四座立體紙雕小屋，搭配遊戲原作真實 8 隻貓咪厚紙立偶與繁中紙站牌。
 * STOCK     奶油水彩卡紙 (#f7efe0), 纖維強度 1.5, 細緻墨線 (#3b2517)。
 * PALETTE   ground #d8ccb2, wash #c8c6a6 / #e4d8c0, path #f4e7cb, pond #5ea59e,
 *           woodHouse #e7c9a1 / #c8643e, retroHouse #d9c9b2 / #a84f3d / #4f857b,
 *           cafeHouse #e3b393 / #7c4230, glassHouse #eef2e8 / #7f9f7d,
 *           sakura #f2b7c6 / #e593aa, leaf #7c9a63 / #a3b574, ink #3b2517.
 * LIGHT     day key #ffe2bc (3.2), leak #9c6236 -> dusk (#ffb38a) -> night (#c8d6ff + warm window lamps).
 * LENS      FOV 26°, 俯角 46°, dist 54 (9:16 closer 1.28), maxBlur 16, 前景虛化灌木壓邊。
 * FORMAT    1920×1080 & 1080×1920, 30 fps, 32.6s.
 * LIFE      粉櫻紙花瓣飄落、煙囪白煙紙捲、蝴蝶、夜晚發光流螢。
 * SOUND     76 BPM 氈音鋼琴＋豎琴撥弦＋進站暖鐘＋紙張翻摺聲 (paper-sound.js)。
 */

import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { layeredCard } from 'papercraft/lib/paperkit-3d.js';
import * as EX from 'papercraft/examples/countryside.js';
import { boxHouse } from 'papercraft/examples/built-ground.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { glideSchedule, polarCameraPos, checkContinuity, smootherstep } from 'papercraft/lib/paper-motion.js';
import { createHarness } from 'papercraft/lib/harness.js';
import { renderPopupMusic, createLivePlayer } from './audio.js';

// ---- Preload real game cat sprites BEFORE building 3D paper cards ----
const CAT_URLS = {
  orangeHappy: './assets/cats/orange-happy.webp',
  orangeKitten: './assets/cats/orange-kitten.webp',
  tabbyHappy: './assets/cats/tabby-happy.webp',
  calicoIdle: './assets/cats/calico-idle.webp',
  tortiePlayful: './assets/cats/tortoiseshell-playful.webp',
  tuxedoHappy: './assets/cats/tuxedo-happy.webp',
  whiteIdle: './assets/cats/white-idle.webp',
  blackIdle: './assets/cats/black-idle.webp',
};

function loadImg(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => (img.naturalWidth > 0 ? resolve(img) : reject(new Error('Zero width: ' + url)));
    img.onerror = () => reject(new Error('Failed load: ' + url));
    img.src = url;
  });
}

const CAT_IMGS = {};
await Promise.all(Object.entries(CAT_URLS).map(async ([k, u]) => { CAT_IMGS[k] = await loadImg(u); }));

// ---- Palette derived from 《寵貓的日子 Neko Biyori》 ----
const C = {
  ground: '#d8ccb2',
  washA: '#cfc9ad',
  washB: '#e3d6bc',
  washC: '#c3c8a9',
  path: '#f5e8ce',
  pathRim: '#d7c29f',
  pond: '#5aa69e',
  pondDeep: '#3d7e7a',
  ink: '#3b2517',
  trunk: '#6e4328',
  leafA: '#7a9b62',
  leafB: '#a4b572',
  leafC: '#c9a65b',
  sakuraA: '#f2b7c7',
  sakuraB: '#e795ac',
  sakuraC: '#f9d7e0',
  bushA: '#4e8a71',
  bushB: '#869c5b',
  window: '#ffd273',
  woodWall: '#ebd4b4',
  woodRoof: '#c7683e',
  woodDoor: '#8c5a37',
  retroWall: '#e6d8c3',
  retroRoof: '#a9513f',
  retroDoor: '#4e827a',
  cafeWall: '#df9d79',
  cafeRoof: '#6e3d2d',
  cafeDoor: '#3e5e57',
  glassWall: '#eef2ea',
  glassRoof: '#6c8d71',
  glassDoor: '#8ea88f',
};

// Gently winding path running from bottom-left Station 1 -> top-right Station 4
const STATIONS = [
  { id: 's1', name: '暖木和風小屋', sub: '清晨暖陽・橘貓布丁', x: -16, z: 5,  yaw: 0.14, wall: C.woodWall, roof: C.woodRoof, door: C.woodDoor, w: 5.6, d: 4.4, wallH: 3.5, roofH: 2.5, catA: 'orangeHappy', catB: 'orangeKitten', foldAt: 0.35, accent: '#d97b34' },
  { id: 's2', name: '台灣花磚老宅', sub: '鐵窗花・三花與阿虎', x: -2,  z: -3, yaw: -0.1, wall: C.retroWall, roof: C.retroRoof, door: C.retroDoor, w: 5.4, d: 4.2, wallH: 3.6, roofH: 2.6, catA: 'calicoIdle', catB: 'tabbyHappy', foldAt: 7.0, accent: '#4e827a' },
  { id: 's3', name: '午後貓咪咖啡廳', sub: '落櫻夕照・歐蕾與玳瑁', x: 13, z: -11, yaw: 0.12, wall: C.cafeWall, roof: C.cafeRoof, door: C.cafeDoor, w: 5.8, d: 4.5, wallH: 3.7, roofH: 2.7, catA: 'tuxedoHappy', catB: 'tortiePlayful', foldAt: 14.5, accent: '#b85b3f' },
  { id: 's4', name: '森林玻璃陽光房', sub: '深夜流螢・白貓與黑貓', x: 27, z: -19, yaw: -0.12, wall: C.glassWall, roof: C.glassRoof, door: C.glassDoor, w: 5.5, d: 4.3, wallH: 3.8, roofH: 2.8, catA: 'blackIdle', catB: 'whiteIdle', foldAt: 22.5, accent: '#5d7f63' },
];

const pathZ = (x) => {
  // Smooth diagonal path passing slightly in front (+z) of all 4 stations
  const base = -0.58 * x - 1.2;
  return base + Math.sin(x * 0.13 + 0.6) * 2.1 + Math.sin(x * 0.24 + 1.8) * 1.4;
};

const H = createHarness({
  ground: C.ground,
  stock: '#f7efe0',
  bounds: { x0: -56, x1: 72, z0: -56, z1: 42 },
  view: { pitch: 46, dist: 50, fov: 26, target: [-16, 1.5, 4.5], closer: 1.24 },
  light: {
    keyDir: [-0.78, 0.92, 0.56],
    key: '#ffe2bc',
    keyIntensity: 3.1,
    fill: '#f1e2cc',
    fillIntensity: 0.88,
    sky: '#fff4df',
    ground: '#b49e82',
    skyIntensity: 0.45,
    leak: '#9c6236',
    shadowExtent: 56,
    distance: 110,
    softness: 0.28,
    maxPenumbra: 1.4,
  },
  lens: {
    haze: '#e5cfad',
    hazeStart: 32,
    hazeEnd: 88,
    hazeAmount: 0.28,
    focusBand: 0.26,
    ramp: 0.26,
    maxBlur: 22,
    tint: [1.02, 0.99, 0.97],
    saturation: 0.98,
    greenDesat: 0.22,
    exposure: 0.86,
    contrast: 1.14,
    vignette: 0.04,
  },
  autoOpen: false,
  roam: true,
  crossTurn: 36,
});

H.setMusicRenderer(renderPopupMusic);

// ---- 1. Printed Watercolor Paper Ground ----
const PONDS = [
  { x: -9.5, z: -13.5, rx: 6.4, rz: 3.7 },
  { x: 20.5, z: -2.0, rx: 5.8, rz: 3.3 },
];
const inPond = (x, z, k = 1) => PONDS.some((p) => ((x - p.x) / (p.rx * k)) ** 2 + ((z - p.z) / (p.rz * k)) ** 2 < 1);
const pondPoly = (p, k) => Array.from({ length: 38 }, (_, i) => {
  const a = (i / 38) * Math.PI * 2;
  const w = 1 + 0.07 * Math.sin(a * 3 + p.x) + 0.05 * Math.sin(a * 5);
  return [p.x + Math.cos(a) * p.rx * k * w, p.z + Math.sin(a) * p.rz * k * w];
});

function pathBandPts(halfWFn) {
  const xs = [];
  for (let x = H.bounds.x0; x <= H.bounds.x1; x += 2.2) xs.push(x);
  const top = xs.map((x) => [x, pathZ(x) - halfWFn(x)]);
  const bot = xs.slice().reverse().map((x) => [x, pathZ(x) + halfWFn(x)]);
  return top.concat(bot);
}

H.printGround(({ g, ppu, X, Z, rnd, washes, torn, drifts }) => {
  washes([C.washA, C.washB, C.washB, C.washC, C.washA]);

  // Soft pastel zone patches around each station
  const zones = [
    [-16, 4.5, 11.5, 8.5, '#ebd8bc'],
    [-2, -3.5, 11, 8.0, '#d7dfd4'],
    [13, -11.5, 12, 8.8, '#f1dce0'],
    [27, -19.5, 11.5, 8.5, '#dce5d8'],
  ];
  for (const [zx, zz, zw, zd, col] of zones) {
    const pts = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      const wob = 0.92 + 0.14 * Math.sin(a * 3 + zx);
      return [zx + Math.cos(a) * zw * wob, zz + Math.sin(a) * zd * wob];
    });
    torn(pts, P2.rgba(col, 0.52));
  }

  // Soft ponds with torn cream rim
  for (const p of PONDS) {
    torn(pondPoly(p, 1.13), '#f3e7cf');
    torn(pondPoly(p, 1.0), C.pond, 'rgba(255,248,232,0.34)');
    torn(pondPoly(p, 0.6), P2.rgba(C.pondDeep, 0.45), 'rgba(0,0,0,0)');
    for (let k = 0; k < 55; k++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 0.82;
      const rx = p.x + Math.cos(a) * p.rx * r;
      const rz = p.z + Math.sin(a) * p.rz * r;
      const len = (0.4 + rnd() * 0.6) * ppu;
      g.strokeStyle = P2.rgba('#f7eedb', 0.72);
      g.lineWidth = 0.1 * ppu;
      g.beginPath();
      g.moveTo(X(rx) - len / 2, Z(rz));
      g.quadraticCurveTo(X(rx), Z(rz) - 0.1 * ppu, X(rx) + len / 2, Z(rz));
      g.stroke();
    }
  }

  // Winding torn-paper walkway connecting all 4 cat houses
  torn(pathBandPts((x) => 2.3 + Math.sin(x * 0.3) * 0.2), C.pathRim);
  torn(pathBandPts((x) => 1.78 + Math.sin(x * 0.25 + 1) * 0.16), C.path);

  // Subtle painted stepping stones along the path
  for (let x = -38; x <= 48; x += 2.2) {
    const z = pathZ(x) + (rnd() - 0.5) * 0.9;
    const rx = (0.55 + rnd() * 0.32) * ppu;
    const rz = (0.38 + rnd() * 0.2) * ppu;
    g.fillStyle = P2.rgba(rnd() < 0.5 ? '#e7d5b5' : '#dfd0b5', 0.78);
    g.beginPath();
    g.ellipse(X(x), Z(z), rx, rz, (rnd() - 0.5) * 0.4, 0, Math.PI * 2);
    g.fill();
  }

  // Drifts of grass ticks & pastel tiny flowers
  drifts((x, y) => {
    const pick = rnd();
    if (pick < 0.7) {
      g.strokeStyle = P2.rgba(rnd() < 0.5 ? '#7a8e56' : '#96a569', 0.65);
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * 3, y - 5 - rnd() * 5);
      g.stroke();
    } else {
      g.fillStyle = pick < 0.85 ? '#f5d2dc' : '#fff4de';
      for (let q = 0; q < 5; q++) {
        const t = (q / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(t) * 2.1, y + Math.sin(t) * 2.1, 1.6, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
});

// ---- 2. Custom Paper Pieces: Real Cat Standees, Crisp TC Signposts & Sakura Trees ----
let rnd = P2.rng(777);
const between = (a, b) => a + rnd() * (b - a);
const mound = (w, h, lobes = 7, depth = 0.16) => P2.shape.mound(rnd, { w, h, lobes, depth });

function catStandeePts(w, h) {
  return P2.shape.roundedRect(w, h, w * 0.34, 8);
}

function paintCatStandee(img, tint = '#fffdf8') {
  return (P) => {
    const { box, g } = P;
    P.gradient(tint, P2.shade(tint, -0.06), 0.2);
    P.draw(() => {
      // Flip Y upright inside paperkit-2d's Y-up canvas!
      g.save();
      g.translate((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2);
      g.scale(1, -1);
      const iw = img.naturalWidth || 1;
      const ih = img.naturalHeight || 1;
      const sc = Math.min((box.w * 0.94) / iw, (box.h * 0.94) / ih);
      const dw = iw * sc;
      const dh = ih * sc;
      // Align cat paws gently near the bottom fold
      g.drawImage(img, -dw / 2, box.h * 0.44 - dh, dw, dh);
      g.restore();
    });
    P.innerShade('#6e4e34', { alpha: 0.14, blurPx: 5 });
  };
}

function makeSignpostPiece(title, sub, accent) {
  const w = 5.4;
  const h = 3.0;
  const pts = P2.shape.roundedRect(w, h, 0.36, 5);
  const paint = (P) => {
    const { box, g } = P;
    P.gradient('#fffdf8', '#f2e4cf', 0.2);
    // Decorative accent bar & border (drawn in Y-up coords, then flipped text)
    P.draw(() => {
      g.save();
      g.translate(0, (box.y0 + box.y1) / 2);
      g.scale(1, -1);
      const pw = box.w;
      const ph = box.h;
      g.strokeStyle = accent;
      g.lineWidth = 0.11;
      g.strokeRect(-pw / 2 + 0.18, -ph / 2 + 0.18, pw - 0.36, ph - 0.36);

      g.fillStyle = accent;
      g.fillRect(-pw / 2 + 0.18, -ph / 2 + 0.18, pw - 0.36, 0.34);

      g.fillStyle = '#3b2517';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '900 0.72px "Zen Maru Gothic", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      g.fillText(title, 0, -0.14);

      g.fillStyle = '#755842';
      g.font = '700 0.38px "Zen Maru Gothic", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
      g.fillText(sub, 0, 0.62);
      g.restore();
    });
    P.innerShade('#5c3e26', { alpha: 0.16, blurPx: 5 });
  };
  return [pts, paint];
}

function sakuraTree() {
  const h = between(7.2, 9.4);
  const w = h * between(0.80, 0.90);
  const leaf = [C.sakuraA, C.sakuraB, C.sakuraC][Math.floor(rnd() * 3)];
  return [
    P2.roughen(EX.shape.tree(rnd, { w, h, lobes: 8, canopy: 0.74, trunk: 0.28 }), rnd),
    EX.paintTree({ leaf, trunk: C.trunk, ink: C.ink }, { trunkTop: 0.25 }),
  ];
}

function greenTree() {
  const h = between(6.8, 9.2);
  const w = h * between(0.76, 0.86);
  const leaf = [C.leafA, C.leafB, C.leafC][Math.floor(rnd() * 3)];
  return [
    P2.roughen(EX.shape.tree(rnd, { w, h, lobes: 7 + Math.floor(rnd() * 3), canopy: 0.75, trunk: 0.26 }), rnd),
    EX.paintTree({ leaf, trunk: C.trunk, ink: C.ink }, { trunkTop: 0.24 }),
  ];
}

function lampPost() {
  const D = P2.draw2;
  const pts = P2.fromDrawing((gg) => {
    D.rect(gg, -0.08, 0, 0.16, 2.5);
    D.rect(gg, -0.26, 2.4, 0.52, 0.56, 0.08);
    D.poly(gg, [[-0.34, 2.94], [0, 3.24], [0.34, 2.94]]);
    D.rect(gg, -0.28, 0, 0.56, 0.16);
  }, { w: 0.8, h: 3.3, name: 'lamp' });
  const paint = (P) => {
    const { box, g } = P;
    P.fill('#4a3424');
    P.draw(() => {
      g.fillStyle = '#ffd27a';
      g.fillRect(box.x0 + box.w * 0.22, box.y0 + box.h * 0.74, box.w * 0.56, box.h * 0.14);
    });
    P.innerShade('#1e120a', { alpha: 0.35, blurPx: 4 });
  };
  return [pts, paint];
}

function bushStack(x, z, { scale = 1, order = 1, sakura = false } = {}) {
  const w = between(5.0, 7.0);
  const col = sakura ? C.sakuraB : (rnd() < 0.55 ? C.bushA : C.bushB);
  const inner = P2.mix(col, sakura ? '#fff0f4' : '#ede0b5', 0.52);
  const node = layeredCard([
    { pts: P2.roughen(mound(w, w * 0.42, 6, 0.18), rnd), paint: EX.paintBush({ leaf: P2.shade(col, -0.08) }, { bands: 0, motifs: false, grass: false }) },
    { pts: P2.roughen(mound(w * 0.74, w * 0.3, 5, 0.13), rnd), paint: EX.paintBush({ leaf: inner, stem: P2.shade(col, -0.35) }, { bands: 0 }), z: 0.38 },
  ], H.cardOpts(x, z, scale));
  return H.popup(null, null, { node, height: w * 0.42, x, z, scale, sway: 0.55, order });
}

// ---- 3. Build 4 Themed Stations, Cat Standees, Signposts & Rich Diorama Fill ----
const LIFE = { chimneys: [], flowers: [], stationHandles: [[], [], [], []] };
const keepOut = [];
const mark = (x, z, r) => keepOut.push([x, z, r]);
const pathDist = (x, z) => Math.abs(z - pathZ(x));
const free = (x, z, m = 0) => pathDist(x, z) > 2.8 + m && !inPond(x, z, 1.15) && keepOut.every(([hx, hz, r]) => Math.hypot(x - hx, z - hz) > r + m);

STATIONS.forEach((st, idx) => {
  const colors = { wall: st.wall, roof: st.roof, window: C.window, door: st.door, ink: C.ink };
  const houseNode = boxHouse({ w: st.w, d: st.d, wallH: st.wallH, roofH: st.roofH, colors, paper: H.paper, seed: 100 + idx * 17, print: H.cardOpts(st.x, st.z) });
  const hHouse = H.popup(null, null, { node: houseNode, height: st.wallH + st.roofH, x: st.x, z: st.z, yaw: st.yaw, solid: 3.4, order: 1 + idx * 3 });
  if (houseNode.userData.chimneyTop) LIFE.chimneys.push(houseNode.userData.chimneyTop);
  H.glowing(hHouse.group);
  H.lamp(st.x + 1.2, 2.5, st.z + 2.8, 1.15, 13);
  LIFE.stationHandles[idx].push(hHouse);
  mark(st.x, st.z, 5.2);

  // Two real game cat standees greeting clearly beside the cottage doorway!
  const tintFor = (k) => (k === 'whiteIdle' ? '#dce6f2' : k === 'blackIdle' ? '#efe3d2' : '#fdf7ec');
  const hCatA = H.popup(
    catStandeePts(3.1, 3.5),
    paintCatStandee(CAT_IMGS[st.catA], tintFor(st.catA)),
    { x: st.x - 1.9, z: st.z + 3.4, yaw: 0.08, pxPerUnit: 84, back: 'mirror', sway: 0.35, order: 2 + idx * 3 },
  );
  const hCatB = H.popup(
    catStandeePts(idx === 0 ? 2.5 : 2.9, idx === 0 ? 2.8 : 3.2),
    paintCatStandee(CAT_IMGS[st.catB], tintFor(st.catB)),
    { x: st.x + 2.1, z: st.z + 3.6, yaw: -0.1, pxPerUnit: 84, back: 'mirror', sway: 0.35, order: 2 + idx * 3 },
  );
  LIFE.stationHandles[idx].push(hCatA, hCatB);
  mark(st.x - 1.9, st.z + 3.4, 3.2);
  mark(st.x + 2.1, st.z + 3.6, 3.2);

  // Crisp 2x Traditional Chinese paper signpost standing cleanly IN FRONT of the cats (zero overlap!)
  const signZ = st.z + 7.2;
  const [spPts, spPaint] = makeSignpostPiece(st.name, st.sub, st.accent);
  const hSign = H.popup(spPts, spPaint, { x: st.x + 0.1, z: signZ, yaw: 0.0, pxPerUnit: 96, back: 'kraft', order: 3 + idx * 3 });
  LIFE.stationHandles[idx].push(hSign);
  // Wide exclusion corridor in front of the signpost so no bush/tree ever blocks text
  mark(st.x + 0.1, signZ, 4.8);
  mark(st.x + 0.1, signZ + 3.0, 4.2);

  // Streetlamp beside the house (clear of signpost & cats)
  const lx = st.x - 4.3;
  const lz = st.z + 2.6;
  const hLamp = H.popup(...lampPost(), { x: lx, z: lz, scale: 1.28, order: 2 + idx * 3 });
  H.lamp(lx, 3.8, lz + 0.3, 0.9, 12);
  LIFE.stationHandles[idx].push(hLamp);
  mark(lx, lz, 1.8);

  // Framing accent trees around each station (Sakura cluster for cafe!)
  const useSakura = idx === 2 || idx === 1;
  const treeOffsets = [[-5.6, -2.5], [5.8, -1.8], [0.8, -5.8]];
  for (const [dx, dz] of treeOffsets) {
    const tx = st.x + dx;
    const tz = st.z + dz;
    if (inPond(tx, tz, 1.1)) continue;
    const hT = H.popup(...(useSakura ? sakuraTree() : greenTree()), { x: tx, z: tz, cross: true, sway: 0.7, order: 2 + idx * 3 });
    LIFE.stationHandles[idx].push(hT);
    mark(tx, tz, 2.5);
  }
});

// ---- 4. Ambient Forest, Sakura Groves, Flowers, Rocks & Foreground Macro Bushes ----
rnd = P2.rng(404);
const extraHandles = [];
for (let gz = -44; gz <= 26; gz += 7.2) {
  for (let gx = -46; gx <= 60; gx += 7.8) {
    const x = gx + (rnd() - 0.5) * 3.8;
    const z = gz + (rnd() - 0.5) * 3.4;
    if (!free(x, z, 0.6)) continue;
    const nearCafe = Math.hypot(x - 13, z + 11) < 22;
    const roll = rnd();
    if (roll < 0.38) {
      extraHandles.push(H.popup(...(nearCafe && rnd() < 0.65 ? sakuraTree() : greenTree()), { x, z, cross: true, sway: 0.75, order: 4 + Math.floor(rnd() * 6) }));
    } else if (roll < 0.66) {
      extraHandles.push(bushStack(x, z, { scale: between(0.85, 1.25), sakura: nearCafe && rnd() < 0.4, order: 3 + Math.floor(rnd() * 5) }));
    } else if (roll < 0.85) {
      const fpts = P2.roughen(mound(between(4.5, 6.0), 1.9, 10, 0.22), rnd);
      extraHandles.push(H.popup(fpts, EX.paintBush({ leaf: '#75915b' }, { bands: 0, flowers: true, motifs: false }), { x, z, yaw: (rnd() - 0.5) * 0.4, sway: 0.55, order: 4 + Math.floor(rnd() * 5) }));
      LIFE.flowers.push([x, z]);
    } else {
      const rpts = P2.roughen(mound(between(3.2, 4.6), between(1.9, 2.7), 4, 0.1), rnd);
      extraHandles.push(H.popup(rpts, EX.paintRock({ stone: '#b8a68d', ink: C.ink }), { x, z, yaw: (rnd() - 0.5) * 0.5, order: 3 + Math.floor(rnd() * 4) }));
    }
    mark(x, z, 2.8);
  }
}

// Foreground macro-blur bushes along the lower edge for authentic tilt-shift miniature depth
for (let x = -28; x <= 44; x += 11) {
  extraHandles.push(bushStack(x + (rnd() - 0.5) * 2.5, pathZ(x) + 12.2 + (rnd() - 0.5) * 1.4, { scale: 1.55, sakura: x > 4 && x < 24, order: 1 }));
}

// ---- 5. Tiny Life: Sakura Petals, Chimney Smoke Puffs, Butterflies, Night Fireflies ----
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 3.6, seed: 88, wind: [0.88, 0.42] });
life.fallers({ count: 55, cut: 'petal', colors: [C.sakuraA, C.sakuraB, C.sakuraC, '#fff6f8'], size: [0.22, 0.34], land: 8 });
life.flock({ size: 5, height: 3.8, colors: ['#faf2e4', '#efe3cf'] });
life.flyers({ count: 9, colors: ['#fff4d8', '#ffd26b', '#f2a4b6'], anchors: LIFE.flowers.slice(0, 10), roam: 1.6 });
life.puffs({ at: LIFE.chimneys, perEmitter: 3, life: 4.5, rise: 0.48, size: [0.22, 0.46], colors: ['#f5ecda', '#ece0c8'] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));

// ---- 6. Scripted 32.6s Pop-up Timeline & Continuous Smooth Camera Journey ----
const FILM_DUR = 32.6;

// Raise ambient forest softly on start & station-by-station hero pop-ups!
H.cue(0.1, () => {
  for (let i = 0; i < extraHandles.length; i++) {
    H.fold(extraHandles[i], true, 0.05 + (i % 10) * 0.09);
  }
});

STATIONS.forEach((st, idx) => {
  H.cue(st.foldAt, () => {
    LIFE.stationHandles[idx].forEach((h, k) => H.fold(h, true, k * 0.1));
  });
});

// Smooth continuous camera glide from Station 1 -> Station 2 -> Station 3 -> Station 4
const glide = glideSchedule({
  duration: FILM_DUR,
  fps: 60,
  holdStart: 2.2,
  easeIn: 2.2,
  easeOut: 2.4,
  holdEnd: 2.6,
  dips: [
    { at: 0.25, amount: 0.36, width: 0.11 }, // pause softly to admire Station 2
    { at: 0.56, amount: 0.38, width: 0.11 }, // pause softly at Cat Cafe
    { at: 0.85, amount: 0.32, width: 0.10 }, // settle warmly at Conservatory
  ],
});

function evalCamera(t) {
  const u = glide(Math.max(0, Math.min(FILM_DUR, t)));
  const x = -16 + u * 43; // -16 -> +27
// Slightly lower camera target z offset so all 4 unobstructed signposts sit cleanly in frame
  const z = 7.4 - u * 24.4 + Math.sin(u * Math.PI * 2) * 1.0;
  const azim = -0.14 + u * 0.28 + Math.sin(t * 0.22) * 0.03;
  const pitchDeg = 46 - Math.sin(u * Math.PI) * 3.0;
  const dist = 48 - Math.sin(u * Math.PI) * 3.5;
  return { pos: polarCameraPos({ target: [x, 1.4, z], azim, pitchDeg, dist, time: t, drift: 0.16 }), target: [x, 1.4, z], azim, pitchDeg, dist };
}

const cont = checkContinuity(evalCamera, { duration: FILM_DUR, fps: 30, maxPosStep: 1.5, maxDistStep: 1.5 });
if (!cont.ok) console.warn('Camera continuity check issues:', cont.issues);

H.setCameraController((t, dt, { camera, target, lights, fitShadow, shadowAt, setFocus }) => {
  const c = evalCamera(t);
  camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
  target.set(c.target[0], c.target[1], c.target[2]);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  setFocus(c.target[0], c.target[1], c.target[2]);
  if (shadowAt.distanceTo(target) > 2.5) {
    shadowAt.copy(target);
    fitShadow(lights, shadowAt);
  }

  // Dynamic day -> dusk -> starry night lighting progression!
  if (t < 15.2) {
    H.mixMood('day', 'day', 0);
    life.setNight(0);
  } else if (t < 22.8) {
    const k = smootherstep(15.2, 22.8, t);
    H.mixMood('day', 'dusk', k);
    life.setNight(k * 0.5);
  } else if (t < 28.4) {
    const k = smootherstep(22.8, 28.4, t);
    H.mixMood('dusk', 'night', k);
    life.setNight(0.5 + k * 0.5);
  } else {
    H.mixMood('night', 'night', 0);
    life.setNight(1.0);
  }
});

// Wire optional interactive buttons when opened in browser without ?capture
const livePlayer = createLivePlayer();
document.getElementById('btnReplay')?.addEventListener('click', () => {
  window.__papercraft?.restart?.();
});
let musicOn = false;
document.getElementById('btnAudio')?.addEventListener('click', async (e) => {
  musicOn = !musicOn;
  if (musicOn) {
    livePlayer.unlock();
    await livePlayer.start();
    e.currentTarget.textContent = '靜音配樂';
  } else {
    livePlayer.stop();
    e.currentTarget.textContent = '開啟配樂';
  }
});

H.start();
