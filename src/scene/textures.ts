import * as THREE from 'three';
import { AisleZone } from '../types/armory';

export function createConcreteFloorTexture(
  maxAnisotropy: number,
  repeatX = 10,
  repeatY = 8,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.2 + 0.4;
    const shade = Math.random() > 0.5 ? 255 : 0;
    const alpha = Math.random() * 0.035;
    ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha})`;
    ctx.fillRect(x, y, r, r);
  }

  const step = size / 4;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.lineWidth = 1.5;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const cx = gx * step;
      const cy = gy * step;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx, cy + 8);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createAisleSignTexture(
  zone: AisleZone,
  itemCount: number,
  maxAnisotropy: number,
  bayLabel?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#131720';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = zone.accentHex;
  ctx.fillRect(0, 0, canvas.width, 10);

  // Code plate
  ctx.fillStyle = zone.accentHex;
  ctx.fillRect(28, 38, 168, 116);

  ctx.fillStyle = '#ffffff';
  ctx.font = bayLabel ? '700 46px Outfit, monospace' : '700 60px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(bayLabel || zone.code, 112, 98);

  // Main title
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 52px "Noto Sans SC", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(zone.name, 224, 102);

  // Subtitle
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 28px "Plus Jakarta Sans", "Noto Sans SC", sans-serif';
  ctx.fillText(
    bayLabel
      ? `${zone.enName}  ·  本排货架 ${itemCount} 位`
      : `${zone.enName}  ·  共 ${itemCount} 位数字员工`,
    226,
    148,
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createVaultBrandTexture(
  totalEmployees: number,
  repoLabel: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 1536;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep obsidian radial studio backdrop
  const bgGrad = ctx.createRadialGradient(w / 2, h * 0.44, 40, w / 2, h * 0.5, w * 0.62);
  bgGrad.addColorStop(0, '#141d2e');
  bgGrad.addColorStop(0.55, '#0c111b');
  bgGrad.addColorStop(1, '#070a10');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural blueprint grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
  ctx.lineWidth = 1;
  const gridStep = 48;
  for (let x = 0; x <= w; x += gridStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += gridStep) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Subtle concentric geometric orbital rings behind centerpiece title
  ctx.save();
  ctx.translate(w / 2, h * 0.46);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.11)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 260, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 260, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, 320, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Outer precision hairline border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Glowing corner L-brackets (amber top, cyan bottom)
  const drawCorner = (x: number, y: number, dx: number, dy: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + dx * 46, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * 46);
    ctx.stroke();
  };
  drawCorner(24, 24, 1, 1, '#f59e0b');
  drawCorner(w - 24, 24, -1, 1, '#f59e0b');
  drawCorner(24, h - 24, 1, -1, '#22d3ee');
  drawCorner(w - 24, h - 24, -1, -1, '#22d3ee');

  // Top luminous accent line
  const topLineGrad = ctx.createLinearGradient(120, 0, w - 120, 0);
  topLineGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
  topLineGrad.addColorStop(0.25, 'rgba(34, 211, 238, 0.7)');
  topLineGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.95)');
  topLineGrad.addColorStop(0.75, 'rgba(34, 211, 238, 0.7)');
  topLineGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = topLineGrad;
  ctx.fillRect(120, 62, w - 240, 3);

  // Repo identity kicker with flanking rules
  const repoText = repoLabel.toUpperCase().slice(0, 42);
  ctx.font = '600 34px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(repoText, w / 2, 146);

  const textW = ctx.measureText(repoText).width;
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w / 2 - textW / 2 - 120, 134);
  ctx.lineTo(w / 2 - textW / 2 - 26, 134);
  ctx.moveTo(w / 2 + textW / 2 + 26, 134);
  ctx.lineTo(w / 2 + textW / 2 + 120, 134);
  ctx.stroke();

  // Hero Chinese title with subtle depth glow
  ctx.save();
  ctx.shadowColor = 'rgba(56, 189, 248, 0.32)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 132px "Noto Sans SC", Outfit, sans-serif';
  ctx.fillText('数字员工军械库', w / 2, 336);
  ctx.restore();

  // Illuminated metric bar
  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 44px "JetBrains Mono", "Noto Sans SC", sans-serif';
  ctx.fillText(`在架 ${totalEmployees} 位数字员工  ·  6 大货区  ·  19 专业方向`, w / 2, 444);

  // Subtitle
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 32px "Noto Sans SC", sans-serif';
  ctx.fillText('智能匹配领料  ·  走进 3D 货架亲手拿货  ·  一键结算打包', w / 2, 514);

  // 6-Zone architectural spectrum bar at bottom
  const zoneSpecs = [
    { code: 'A1 工程', color: '#d97706' },
    { code: 'A2 视觉', color: '#2563eb' },
    { code: 'A3 科研', color: '#059669' },
    { code: 'A4 增长', color: '#dc2626' },
    { code: 'A5 作战', color: '#4f46e5' },
    { code: 'A6 专精', color: '#0d9488' },
  ];
  const barTotalW = 1140;
  const startX = (w - barTotalW) / 2;
  const segW = barTotalW / zoneSpecs.length;
  zoneSpecs.forEach((z, idx) => {
    const sx = startX + idx * segW;
    ctx.fillStyle = z.color;
    ctx.fillRect(sx + 8, 608, segW - 16, 8);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 26px "JetBrains Mono", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(z.code, sx + segW / 2, 662);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createPackagingScreenTexture(
  selectedCount: number,
  totalCatalogCount: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = selectedCount > 0 ? '#f59e0b' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, canvas.width, 10);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 25px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ARMORY VAULT · 仓库总计 ${totalCatalogCount} 位`, canvas.width / 2, 68);

  ctx.fillStyle = selectedCount > 0 ? '#fbbf24' : '#e2e8f0';
  ctx.font = '700 84px Outfit, "JetBrains Mono", sans-serif';
  ctx.fillText(String(selectedCount), canvas.width / 2, 180);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 28px "Noto Sans SC", sans-serif';
  ctx.fillText(
    selectedCount > 0 ? '位数字员工已就绪 · 点击打开打包台' : '从六大货区挑选数字员工能力',
    canvas.width / 2,
    252,
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createReceptionScreenTexture(
  hasActiveSlip: boolean,
  pickedCount: number,
  totalSlipCount: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0d1520';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(0, 0, canvas.width, 10);

  ctx.fillStyle = '#67e8f9';
  ctx.font = '600 24px "JetBrains Mono", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SMART MATCHING DESK · 智能匹配柜台', canvas.width / 2, 68);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 48px "Noto Sans SC", Outfit, sans-serif';
  ctx.fillText(
    hasActiveSlip ? `领料进度 ${pickedCount} / ${totalSlipCount}` : '填写人设与需求',
    canvas.width / 2,
    166,
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 26px "Noto Sans SC", sans-serif';
  ctx.fillText(
    hasActiveSlip
      ? '按货位光束前往 3D 货架拿货勾选'
      : '点击柜台生成专属数字员工拿货单据',
    canvas.width / 2,
    244,
  );

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.1,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}
