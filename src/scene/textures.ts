import * as THREE from 'three';

export function createMoonTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size * 0.42, size * 0.38, 20, size * 0.5, size * 0.5, size * 0.52);
  grad.addColorStop(0, '#fffdf5');
  grad.addColorStop(0.55, '#f6eccd');
  grad.addColorStop(0.85, '#dfcbf2');
  grad.addColorStop(1, '#c8b4ea');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft stylized maria / craters
  const craters = [
    [160, 175, 58, 0.16],
    [290, 140, 42, 0.12],
    [340, 260, 66, 0.14],
    [210, 320, 48, 0.11],
    [130, 290, 30, 0.1],
    [255, 225, 24, 0.08],
    [380, 180, 28, 0.09],
  ];
  for (const [cx, cy, r, a] of craters) {
    const cg = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    cg.addColorStop(0, `rgba(110, 96, 155, ${a})`);
    cg.addColorStop(0.75, `rgba(130, 110, 175, ${a * 0.5})`);
    cg.addColorStop(1, 'rgba(130, 110, 175, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowSpriteTexture(innerColor = 'rgba(255,255,255,1)', outerColor = 'rgba(255,120,180,0)'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.32, innerColor.replace('1)', '0.55)'));
  grad.addColorStop(0.7, outerColor.replace('0)', '0.14)'));
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodTexture(baseHex = '#5d3e32', lineHex = '#3c251d'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = y % 128 === 0 ? 'rgba(255,220,190,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, 512, 64);
    ctx.fillStyle = lineHex;
    ctx.fillRect(0, y, 512, 3);
    for (let g = 0; g < 16; g++) {
      ctx.fillStyle = `rgba(255,235,215,${0.015 + Math.random() * 0.02})`;
      ctx.fillRect(0, y + Math.random() * 60, 512, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNewYearSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Dark royal backdrop with subtle shimmer border
  const bg = ctx.createLinearGradient(0, 0, 1024, 384);
  bg.addColorStop(0, '#130b2e');
  bg.addColorStop(0.5, '#25124a');
  bg.addColorStop(1, '#180d34');
  ctx.fillStyle = bg;
  ctx.roundRect(12, 12, 1000, 360, 36);
  ctx.fill();

  ctx.lineWidth = 10;
  const border = ctx.createLinearGradient(0, 0, 1024, 384);
  border.addColorStop(0, '#ffd166');
  border.addColorStop(0.5, '#ff6fa5');
  border.addColorStop(1, '#67e8f9');
  ctx.strokeStyle = border;
  ctx.roundRect(18, 18, 988, 348, 32);
  ctx.stroke();

  // Twinkle stars inside sign
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,120,0.8)' : 'rgba(255,140,200,0.75)';
    ctx.beginPath();
    ctx.arc(40 + Math.random() * 944, 38 + Math.random() * 308, 1.5 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // HAPPY NEW YEAR
  ctx.save();
  ctx.font = '800 84px Outfit, sans-serif';
  ctx.shadowColor = '#ff6fa5';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#fff5f9';
  ctx.fillText('HAPPY NEW YEAR', 512, 118);
  ctx.restore();

  // 2027 huge golden glowing letters
  ctx.save();
  ctx.font = '800 174px Outfit, sans-serif';
  const goldGrad = ctx.createLinearGradient(0, 165, 0, 340);
  goldGrad.addColorStop(0, '#fff7cc');
  goldGrad.addColorStop(0.45, '#ffd166');
  goldGrad.addColorStop(1, '#f59e0b');
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 42;
  ctx.fillStyle = goldGrad;
  ctx.fillText('2027', 512, 258);
  ctx.restore();

  // Tiny hearts flanking 2027
  ctx.font = '72px sans-serif';
  ctx.fillStyle = '#ff6fa5';
  ctx.fillText('♥', 195, 256);
  ctx.fillText('♥', 829, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function drawCountdownCanvas(
  canvas: HTMLCanvasElement,
  remainingMs: number,
  celebrating: boolean
) {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0f0a2a');
  bg.addColorStop(1, '#261044');
  ctx.fillStyle = bg;
  ctx.roundRect(6, 6, w - 12, h - 12, 24);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = celebrating ? '#ffd166' : '#c084fc';
  ctx.roundRect(8, 8, w - 16, h - 16, 22);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (remainingMs <= 0) {
    ctx.font = '700 28px Outfit, sans-serif';
    ctx.fillStyle = '#ffb3d1';
    ctx.fillText('WELCOME TO OUR FOREVER YEAR', w / 2, 46);
    ctx.save();
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 24;
    ctx.font = '800 72px Outfit, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('✨ 2027 ✨', w / 2, 114);
    ctx.restore();
    return;
  }

  const totalSec = Math.floor(remainingMs / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatted = `${pad(hrs)} : ${pad(mins)} : ${pad(secs)}`;

  ctx.font = '600 26px Outfit, sans-serif';
  ctx.fillStyle = '#d8b4fe';
  ctx.fillText('COUNTDOWN TO MIDNIGHT 2027', w / 2, 44);

  ctx.save();
  ctx.font = '800 84px Outfit, monospace';
  ctx.shadowColor = remainingMs <= 10500 ? '#ff4d6d' : '#67e8f9';
  ctx.shadowBlur = 24;
  ctx.fillStyle = remainingMs <= 10500 ? '#ffd166' : '#f0f9ff';
  ctx.fillText(formatted, w / 2, 116);
  ctx.restore();
}

export function createNameTagTexture(name: string, accent = '#ff6fa5', online = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 128);

  const label = name || 'Love';
  ctx.font = '700 44px Outfit, sans-serif';
  const metrics = ctx.measureText(label);
  const pillW = Math.min(460, Math.max(180, metrics.width + 100));
  const x = (512 - pillW) / 2;

  ctx.fillStyle = 'rgba(15, 11, 38, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, 22, pillW, 78, 39);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = online ? accent : '#64748b';
  ctx.stroke();

  // Status dot
  ctx.beginPath();
  ctx.arc(x + 36, 61, 11, 0, Math.PI * 2);
  ctx.fillStyle = online ? '#34d399' : '#94a3b8';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, 256 + 14, 62);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPhotoBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#1e1042');
  grad.addColorStop(0.5, '#3b1557');
  grad.addColorStop(1, '#171a4a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Bokek sparkles
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,209,102,0.35)' : i % 2 === 0 ? 'rgba(255,111,165,0.35)' : 'rgba(103,232,249,0.3)';
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 14, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 42px "Playfair Display", serif';
  ctx.fillStyle = '#ffd6e7';
  ctx.fillText('Just You & Me', 256, 128);
  ctx.save();
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 24;
  ctx.font = '800 102px Outfit, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('2027', 256, 236);
  ctx.restore();
  ctx.font = '600 32px Outfit, sans-serif';
  ctx.fillStyle = '#e9d5ff';
  ctx.fillText('MIDNIGHT ISLAND ♥', 256, 336);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
