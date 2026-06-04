/**
 * PWA图标自动生成脚本
 * 运行: node scripts/generate-icons.mjs
 * 生成: static/icon-192.png, static/icon-512.png
 */
import sharp from 'sharp';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { writeFileSync, mkdirSync, existsSync } from 'fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const outDir = join(root, 'static');

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

const sizes = [
  { size: 192, name: 'icon-192.png' },
  { size: 512, name: 'icon-512.png' }
];

// 创建SVG图标（圆角蓝色背景 + 白色大脑emoji）
function createSvg(size) {
  const r = size * 0.2;  // 圆角半径
  const fontSize = size * 0.5;
  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#4A90D9"/>
      <stop offset="100%" style="stop-color:#357ABD"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${r}" ry="${r}" fill="url(#bg)"/>
  <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle"
        font-size="${fontSize}" font-family="Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif">🧠</text>
</svg>`;
}

async function main() {
  console.log('🖼️  生成PWA图标...');
  
  for (const { size, name } of sizes) {
    const svg = createSvg(size);
    const outPath = join(outDir, name);
    
    await sharp(Buffer.from(svg))
      .resize(size, size)
      .png()
      .toFile(outPath);
    
    console.log(`  ✅ ${name} (${size}x${size})`);
  }
  
  console.log('✨ 图标生成完成！');
}

main().catch(err => {
  console.error('❌ 生成失败:', err);
  process.exit(1);
});
