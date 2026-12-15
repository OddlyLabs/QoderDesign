// Compose the README covers from the two actual library views and the first landscape.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './qoder-source.mjs';
import { version } from '../assets/js/kit.mjs';

async function dataURL(path, type) {
  const file = await readFile(join(root, path));
  return `data:${type};base64,${file.toString('base64')}`;
}

export async function renderCovers(page) {
  const landscape = await dataURL('examples/landscapes.webp', 'image/webp');
  const font = await dataURL('assets/fonts/web/InstrumentSans.woff2', 'font/woff2');
  const label = 'v' + version.split('.').slice(0, 2).join('.');
  await page.goto('about:blank');
  for (const mode of ['light', 'dark']) {
    const dark = mode === 'dark';
    const desktop = await dataURL(`docs/screenshots/library-${mode}.png`, 'image/png');
    const mobile = await dataURL(`docs/screenshots/library-mobile-${dark ? 'light' : 'dark'}.png`, 'image/png');
    const url = await page.evaluate(draw, { landscape, font, label, desktop, mobile, dark });
    await writeFile(join(root, `docs/cover-${mode}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  }
}

async function draw({ landscape, font, label, desktop, mobile, dark }) {
  const canvas = document.createElement('canvas');
  const w = 1344, h = 628;
  canvas.width = 2 * w;
  canvas.height = 2 * h;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.imageSmoothingQuality = 'high';
  async function image(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  }
  function wash(paint) {
    ctx.fillStyle = paint;
    ctx.fillRect(0, 0, w, h);
  }
  const forest = dark ? '#0e2723' : '#245142';
  wash(forest);
  ctx.drawImage(await image(landscape), 0, 0, 960, 292, 0, -10, 1786, 540);
  const sky = ctx.createLinearGradient(0, 0, 0, 530);
  sky.addColorStop(0, dark ? '#082521d9' : '#eef5eacc');
  sky.addColorStop(.39, dark ? '#0e27237a' : '#eef5ea33');
  sky.addColorStop(.84, dark ? '#0e272352' : '#24514200');
  sky.addColorStop(.98, forest);
  wash(sky);
  const shade = ctx.createRadialGradient(325, -70, 105, 325, -70, 660);
  shade.addColorStop(.45, dark ? '#143432' : '#e9f0e4');
  shade.addColorStop(1, dark ? '#14343200' : '#e9f0e400');
  wash(shade);
  if (dark) {
    ctx.save();
    ctx.fillStyle = '#fff6cece';
    ctx.shadowColor = '#ffefa283';
    ctx.shadowBlur = 86;
    ctx.beginPath();
    ctx.arc(1151, 151, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const face = new FontFace('Cover', `url(${font})`, { weight: '400 700' });
  document.fonts.add(await face.load());
  ctx.font = '600 66px Cover';
  ctx.letterSpacing = '-2.1px';
  ctx.fillStyle = dark ? '#f4f8ee' : '#17352b';
  const title = 'Qoder Design Kit';
  ctx.fillText(title, 69, 102);
  const left = 92 + ctx.measureText(title).width;
  ctx.font = '500 24px Cover';
  ctx.letterSpacing = '0px';
  ctx.beginPath();
  ctx.roundRect(left, 61, ctx.measureText(label).width + 28, 39, 20);
  ctx.strokeStyle = dark ? '#c5e3d277' : '#315b4a77';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillText(label, left + 14, 89);
  async function windowShot(src, x, y, width, radius) {
    const img = await image(src);
    const height = width * img.height / img.width;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.shadowColor = 'rgba(6,19,14,.36)';
    ctx.shadowBlur = 85;
    ctx.shadowOffsetY = 19;
    ctx.fillStyle = '#1e352f';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255,255,255,.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();
    ctx.drawImage(img, x, y, width, height);
    ctx.restore();
  }
  await windowShot(desktop, 72, 160, 1040, 18);
  await windowShot(mobile, 1020, 276, 252, 23);
  return canvas.toDataURL('image/webp', .94);
}
