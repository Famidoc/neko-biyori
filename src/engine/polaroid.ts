import { BREEDS } from '../data/breeds';
import { CAT_ANCHORS } from '../data/catAnchors';
import type { CatBreedId, CatPose, CatRecord, TimeOfDay } from '../data/types';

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
  accId: string,
  size: number,
): void {
  const anchor = CAT_ANCHORS[breed];
  const s = size / 768;
  const [nx, ny] = anchor.neck;
  const [hx, hy] = anchor.hat;

  ctx.save();
  ctx.translate(-size / 2, -size / 2);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (accId === 'red-bandana') {
    ctx.translate(nx, ny);
    ctx.fillStyle = '#D9534F';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-68, 6);
    ctx.quadraticCurveTo(0, 28, 68, 6);
    ctx.lineTo(14, 78);
    ctx.quadraticCurveTo(0, 90, -14, 78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'gold-bell') {
    ctx.translate(nx, ny);
    ctx.strokeStyle = '#9E4739';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-82, -8);
    ctx.quadraticCurveTo(0, 28, 82, -8);
    ctx.stroke();
    ctx.fillStyle = '#F5C451';
    ctx.strokeStyle = '#5D4037';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, 24, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'bow-tie') {
    ctx.translate(nx, ny + 10);
    ctx.fillStyle = '#6D9DC5';
    ctx.strokeStyle = '#4E342E';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-50, -24);
    ctx.lineTo(-44, 24);
    ctx.closePath();
    ctx.moveTo(0, 0);
    ctx.lineTo(50, -24);
    ctx.lineTo(44, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'knit-scarf') {
    ctx.translate(nx, ny);
    ctx.fillStyle = '#EFE2CE';
    ctx.strokeStyle = '#5D4037';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(-86, -14, 172, 40, 20);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(22, 18, 42, 68, 14);
    ctx.fill();
    ctx.stroke();
  } else if (accId === 'straw-hat') {
    ctx.translate(hx, hy);
    ctx.rotate(((anchor.headTiltDeg - 4) * Math.PI) / 180);
    ctx.fillStyle = '#EBD09B';
    ctx.strokeStyle = '#5D4037';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, 18, 105, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 12, 62, 44, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#B85D43';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-60, 4);
    ctx.lineTo(60, 4);
    ctx.stroke();
  }

  ctx.restore();
}

export interface PolaroidInput {
  cat: CatRecord;
  pose: CatPose;
  timeOfDay: TimeOfDay;
  placedFurniture: string[];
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

  if (timeOfDay === 'night' && !lampOn) {
    ctx.fillStyle = 'rgba(12, 16, 36, 0.45)';
    ctx.fillRect(px, py, pw, ph);
  }

  // 2. Placed furniture
  const furniturePlacements: Record<string, { x: number; y: number; size: number }> = {
    'succulent-pot': { x: px + pw * 0.19, y: py + ph * 0.48, size: 120 },
    'scratch-post': { x: px + pw * 0.78, y: py + ph * 0.56, size: 220 },
    'yarn-basket': { x: px + pw * 0.22, y: py + ph * 0.72, size: 155 },
    'cardboard-box': { x: px + pw * 0.73, y: py + ph * 0.72, size: 210 },
    'plush-cushion': { x: px + pw * 0.49, y: py + ph * 0.75, size: 270 },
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
    drawAccessoryOnCanvas(ctx, cat.breed, accId, catSize);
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
