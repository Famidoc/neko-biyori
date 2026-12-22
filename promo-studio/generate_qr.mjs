import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';

const TARGET_URL = 'https://famidoc.github.io/neko-biyori/';
const outDir = path.resolve(process.cwd(), 'promo-studio', '.tmp');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'qr-official.png');

await QRCode.toFile(outFile, TARGET_URL, {
  width: 640,
  margin: 2,
  errorCorrectionLevel: 'H',
  color: {
    dark: '#4A3728',
    light: '#FFFFFF',
  },
});

const stat = fs.statSync(outFile);
console.log(`QR generated: ${outFile} (${stat.size} bytes) -> ${TARGET_URL}`);
