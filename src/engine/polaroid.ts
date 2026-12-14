import { BREEDS } from '../data/breeds';
import { CAT_ANCHORS } from '../data/catAnchors';
import type { CatBreedId, CatPose, CatRecord, FurniturePlacement, TimeOfDay } from '../data/types';
import { getWindowsillSpritePlacement, SUCCULENT_POT_IMG_X } from './roomProjection';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const ir = img.width / img.height;
  const dr = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (ir > dr) {
    sw = img.height * dr;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dr;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawAccessoryOnCanvas(
  ctx: CanvasRenderingContext2D,
  breed: CatBreedId,
  pose: CatPose,
  accId: string,
  size: number,
): void {
  const anchor = CAT_ANCHORS[breed];
  const s = size / 768;
  const [nx, ny] = anchor.neck;
  const [hx, hy] = anchor.hat;

  const [lx, ly] = anchor.leftEye;
  const [rx, ry] = anchor.rightEye;
  const eyeDist = Math.hypot(rx - lx, ry - ly);
  const eyeAngle = Math.atan2(ry - ly, rx - lx);

  ctx.save();
  ctx.translate(-size / 2, -size / 2);
  ctx.scale(s, s);
  if (pose === 'sleeping') {
    ctx.translate(0, 69);
    ctx.scale(1, 0.91);
  } else if (pose === 'eating') {
    ctx.translate(384, 700);
    ctx.rotate((-3.2 * Math.PI) / 180);
    ctx.translate(-384, -700);
  } else if (pose === 'playful') {
    ctx.translate(0, -14);
    ctx.translate(384, 680);
    ctx.rotate((3.8 * Math.PI) / 180);
    ctx.translate(-384, -680);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (accId === 'red-bandana') {
    ctx.translate(nx, ny);
    ctx.fillStyle = '#D4463E';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-72, 6);
    ctx.quadraticCurveTo(0, 32, 72, 6);
    ctx.lineTo(18, 82);
    ctx.quadraticCurveTo(0, 96, -18, 82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'gold-bell') {
    ctx.translate(nx, ny);
    ctx.strokeStyle = '#7B2E26';
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(-84, -10);
    ctx.quadraticCurveTo(0, 28, 84, -10);
    ctx.stroke();
    ctx.fillStyle = '#F0B93A';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 32, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'bow-tie') {
    ctx.translate(nx, ny + 10);
    ctx.fillStyle = '#6395C2';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-64, -26);
    ctx.lineTo(-56, 26);
    ctx.closePath();
    ctx.moveTo(0, 0);
    ctx.lineTo(64, -26);
    ctx.lineTo(56, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'knit-scarf') {
    ctx.translate(nx, ny);
    ctx.fillStyle = '#EFE2CE';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(-88, -14, 176, 40, 20);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(14, 16, 44, 72, 14);
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'cape-cloak') {
    ctx.translate(nx, ny);
    ctx.fillStyle = '#C93D36';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-84, -10);
    ctx.quadraticCurveTo(0, 24, 84, -10);
    ctx.lineTo(120, 86);
    ctx.quadraticCurveTo(0, 116, -120, 86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF7EB';
    ctx.beginPath();
    ctx.ellipse(0, 14, 78, 22, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2C14E';
    ctx.beginPath();
    ctx.arc(0, 26, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'straw-hat') {
    ctx.translate(hx, hy);
    ctx.rotate(((anchor.headTiltDeg - 4) * Math.PI) / 180);
    ctx.fillStyle = '#ECCD88';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, 18, 112, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 14, 65, 46, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#C75C46';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-62, 6);
    ctx.lineTo(62, 6);
    ctx.stroke();
  } else if (accId === 'beret-hat') {
    ctx.translate(hx + 6, hy - 6);
    ctx.rotate(((anchor.headTiltDeg - 12) * Math.PI) / 180);
    ctx.fillStyle = '#C97843';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, -10, 88, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#593522';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-68, 14);
    ctx.quadraticCurveTo(0, 26, 68, 14);
    ctx.stroke();
  } else if (accId === 'sakura-clip') {
    ctx.translate(hx + 66, hy + 18);
    ctx.fillStyle = '#F7AEBF';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate((Math.PI * 2 * i) / 5);
      ctx.beginPath();
      ctx.ellipse(0, -15, 7, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#F7C752';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (accId === 'flower-wreath') {
    ctx.translate(hx, hy + 10);
    ctx.rotate(((anchor.headTiltDeg - 4) * Math.PI) / 180);
    ctx.strokeStyle = '#5D8252';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-84, 12);
    ctx.quadraticCurveTo(0, -16, 84, 12);
    ctx.stroke();
    [-52, 0, 52].forEach((fx, idx) => {
      const fy = idx === 1 ? -6 : 2;
      ctx.fillStyle = '#FFFDF8';
      ctx.strokeStyle = '#4E342E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(fx, fy, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F6C344';
      ctx.beginPath();
      ctx.arc(fx, fy, 6, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (accId === 'crown-mini') {
    ctx.translate(hx, hy + 8);
    ctx.rotate(((anchor.headTiltDeg - 4) * Math.PI) / 180);
    ctx.fillStyle = '#F0B93A';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-44, 18);
    ctx.lineTo(-52, -24);
    ctx.lineTo(-22, -4);
    ctx.lineTo(0, -36);
    ctx.lineTo(22, -4);
    ctx.lineTo(52, -24);
    ctx.lineTo(44, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D94848';
    ctx.beginPath();
    ctx.arc(0, 4, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (accId === 'round-glasses') {
    const r = Math.max(28, eyeDist * 0.34);
    ctx.translate((lx + rx) / 2, (ly + ry) / 2);
    ctx.rotate(eyeAngle);
    ctx.strokeStyle = '#7A4F2B';
    ctx.lineWidth = 5.5;
    ctx.fillStyle = 'rgba(232, 246, 255, 0.24)';
    ctx.beginPath();
    ctx.arc(-eyeDist / 2, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(eyeDist / 2, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-eyeDist / 2 + r, -4);
    ctx.quadraticCurveTo(0, -14, eyeDist / 2 - r, -4);
    ctx.stroke();
  } else if (accId === 'star-sunglasses') {
    const w = Math.max(36, eyeDist * 0.41);
    const h = w * 0.72;
    ctx.translate((lx + rx) / 2, (ly + ry) / 2);
    ctx.rotate(eyeAngle);
    ctx.fillStyle = '#6E452C';
    ctx.strokeStyle = '#FFF6E8';
    ctx.lineWidth = 6;
    [-eyeDist / 2, eyeDist / 2].forEach((cx) => {
      ctx.beginPath();
      ctx.roundRect(cx - w, -h * 0.85, w * 2, h * 1.75, h * 0.65);
      ctx.fill();
      ctx.stroke();
    });
  }

  ctx.restore();
}

export interface PolaroidInput {
  cat: CatRecord;
  pose: CatPose;
  timeOfDay: TimeOfDay;
  placedFurniture: string[];
  furnitureLayout?: Record<string, FurniturePlacement>;
  lampOn: boolean;
  isChubbyOrange: boolean;
  hasNightEyes: boolean;
  caption?: string;
  nowMs?: number;
}

export async function renderPolaroidBlob(input: PolaroidInput): Promise<{ blob: Blob; caption: string }> {
  const {
    cat,
    pose,
    timeOfDay,
    placedFurniture,
    furnitureLayout,
    lampOn,
    isChubbyOrange,
    hasNightEyes,
    nowMs = Date.now(),
  } = input;

  const width = 900;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Warm vintage paper Polaroid card background
  ctx.fillStyle = '#FDF9F2';
  ctx.fillRect(0, 0, width, height);

  // Subtle paper border
  ctx.strokeStyle = '#E6DAC8';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  const px = 48;
  const py = 48;
  const pw = width - 96; // 804
  const ph = 780;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 14);
  ctx.clip();

  // 1. Room background
  const roomImg = await loadImage(`./assets/rooms/${timeOfDay}.webp`);
  drawCover(ctx, roomImg, px, py, pw, ph);

  if (!lampOn) {
    ctx.fillStyle =
      timeOfDay === 'night' ? 'rgba(12, 16, 36, 0.45)' : 'rgba(43, 31, 22, 0.30)';
    ctx.fillRect(px, py, pw, ph);
  }

  // 2. Placed furniture
  const customPotX = furnitureLayout?.['succulent-pot']?.x ?? SUCCULENT_POT_IMG_X;
  const potPlaced = getWindowsillSpritePlacement({
    imgX: customPotX,
    stageW: pw,
    stageH: ph,
    spriteHeightPx: 112,
    kind: 'pot',
  });
  const floorSlot = (id: string, defX: number, defY: number, size: number) => {
    const custom = furnitureLayout?.[id];
    const xPct = custom ? custom.x : defX * 100;
    const bottomPct = custom ? custom.y : (1 - defY) * 100;
    return {
      x: px + (xPct / 100) * pw,
      y: py + ph - (bottomPct / 100) * ph - size / 2,
      size,
    };
  };
  const furniturePlacements: Record<string, { x: number; y: number; size: number }> = {
    'succulent-pot': {
      x: px + (potPlaced.xPct / 100) * pw,
      y: py + ph - (potPlaced.bottomPct / 100) * ph - 112 / 2,
      size: 112,
    },
    'scratch-post': floorSlot('scratch-post', 0.85, 0.72, 220),
    'yarn-basket': floorSlot('yarn-basket', 0.18, 0.82, 155),
    'cardboard-box': floorSlot('cardboard-box', 0.66, 0.77, 210),
    'plush-cushion': floorSlot('plush-cushion', 0.50, 0.84, 270),
  };

  for (const itemId of placedFurniture) {
    const pos = furniturePlacements[itemId];
    if (!pos) continue;
    try {
      const fImg = await loadImage(`./assets/items/${itemId}.webp`);
      ctx.drawImage(fImg, pos.x - pos.size / 2, pos.y - pos.size / 2, pos.size, pos.size);
    } catch {
      // ignore missing optional item
    }
  }

  // 3. Cat sprite
  const catImg = await loadImage(`./assets/cats/${cat.breed}/${pose}.webp`);
  const catSize = 420;
  const catCx = px + pw * 0.5;
  const catCy = py + ph * 0.68;

  ctx.save();
  ctx.translate(catCx, catCy);
  if (isChubbyOrange) {
    ctx.scale(1.09, 0.98);
  }
  ctx.drawImage(catImg, -catSize / 2, -catSize / 2, catSize, catSize);

  // Accessories
  for (const accId of cat.equippedAccessories) {
    drawAccessoryOnCanvas(ctx, cat.breed, pose, accId, catSize);
  }

  // Black cat glowing night eyes egg
  if (hasNightEyes) {
    const anchor = CAT_ANCHORS[cat.breed];
    const s = catSize / 768;
    ctx.fillStyle = '#FFE066';
    ctx.shadowColor = '#FFD13B';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.ellipse(
      -catSize / 2 + anchor.leftEye[0] * s,
      -catSize / 2 + anchor.leftEye[1] * s,
      9,
      8,
      0,
      0,
      Math.PI * 2,
    );
    ctx.ellipse(
      -catSize / 2 + anchor.rightEye[0] * s,
      -catSize / 2 + anchor.rightEye[1] * s,
      9,
      8,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();

  // Gentle vintage photo vignette
  const grad = ctx.createRadialGradient(
    px + pw / 2,
    py + ph / 2,
    pw * 0.3,
    px + pw / 2,
    py + ph / 2,
    pw * 0.75,
  );
  grad.addColorStop(0, 'rgba(255,245,230,0)');
  grad.addColorStop(1, 'rgba(65,42,24,0.16)');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, pw, ph);

  ctx.restore();

  // Caption area
  const d = new Date(nowMs);
  const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  const breedName = BREEDS[cat.breed].name;
  const defaultCaption =
    input.caption ||
    (isChubbyOrange
      ? `今天也是圓滾滾又幸福的 ${cat.name}`
      : `窗邊好時光，和 ${cat.name} 在一起的日常`);

  ctx.fillStyle = '#4A3728';
  ctx.font = '700 38px "Zen Maru Gothic", "Noto Sans TC", sans-serif';
  ctx.fillText(`${cat.name}`, 58, 912);

  ctx.fillStyle = '#8C705A';
  ctx.font = '500 24px "Zen Maru Gothic", "Noto Sans TC", sans-serif';
  const metaText = `${breedName} · ${dateStr}`;
  const metaW = ctx.measureText(metaText).width;
  ctx.fillText(metaText, width - 58 - metaW, 910);

  ctx.fillStyle = '#6E5544';
  ctx.font = '500 28px "Zen Maru Gothic", "Noto Sans TC", sans-serif';
  ctx.fillText(`「${defaultCaption}」`, 58, 972);

  ctx.fillStyle = '#B59B84';
  ctx.font = '500 20px "Zen Maru Gothic", "Noto Sans TC", sans-serif';
  ctx.fillText('貓咪日和 Neko Biyori', 58, 1024);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to export Polaroid PNG'))),
      'image/png',
    );
  });

  return { blob, caption: defaultCaption };
}
