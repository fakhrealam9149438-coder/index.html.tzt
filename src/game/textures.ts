import * as THREE from 'three';

export interface ProceduralTextures {
  asphalt: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  snow: THREE.CanvasTexture;
  moon: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  sandstone: THREE.CanvasTexture;
  mansionWall: THREE.CanvasTexture;
  buildingDay: THREE.CanvasTexture[];
  buildingEmissive: THREE.CanvasTexture;
  poolWater: THREE.CanvasTexture;
  oceanBump: THREE.CanvasTexture;
  runway: THREE.CanvasTexture;
  rocketLivery: THREE.CanvasTexture;
  signDhaba: THREE.CanvasTexture;
  signChai: THREE.CanvasTexture;
  signMotors: THREE.CanvasTexture;
  signJurassic: THREE.CanvasTexture;
  signIsro: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  aniso: number,
  isColor = true,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, aniso);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function addNoise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, base?: [number, number, number]) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    if (base) {
      d[i] = Math.min(255, Math.max(0, base[0] + n));
      d[i + 1] = Math.min(255, Math.max(0, base[1] + n));
      d[i + 2] = Math.min(255, Math.max(0, base[2] + n));
      d[i + 3] = 255;
    } else {
      d[i] = Math.min(255, Math.max(0, d[i] + n));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
    }
  }
  ctx.putImageData(img, 0, 0);
}

function createAsphalt(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#2c3037';
  ctx.fillRect(0, 0, 256, 256);
  addNoise(ctx, 256, 256, 28);

  // Subtle tire wear tracks
  ctx.fillStyle = 'rgba(18, 20, 24, 0.25)';
  ctx.fillRect(46, 0, 44, 256);
  ctx.fillRect(166, 0, 44, 256);

  // White edge lines
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(10, 0, 7, 256);
  ctx.fillRect(239, 0, 7, 256);

  // Double dashed yellow Indian highway center stripe
  ctx.fillStyle = '#f5b700';
  for (let y = 0; y < 256; y += 64) {
    ctx.fillRect(122, y + 6, 4, 38);
    ctx.fillRect(130, y + 6, 4, 38);
  }
  const tex = finalizeTexture(c, aniso, true, 1, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSidewalk(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#a8a29e';
  ctx.fillRect(0, 0, 128, 128);
  addNoise(ctx, 128, 128, 18);
  ctx.strokeStyle = '#78716c';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  // Subtle kerb stripes on edge
  const tex = finalizeTexture(c, aniso, true, 4, 4);
  return tex;
}

function createGrass(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#4e7c3e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? '#5c8f47' : '#3e6631';
    ctx.fillRect(x, y, 3 + Math.random() * 5, 3 + Math.random() * 5);
  }
  addNoise(ctx, 256, 256, 16);
  return finalizeTexture(c, aniso, true, 24, 24);
}

function createSnow(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#e8f1f8';
  ctx.fillRect(0, 0, 128, 128);
  addNoise(ctx, 128, 128, 16);
  return finalizeTexture(c, aniso, true, 20, 20);
}

function createMoon(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b909a';
  ctx.fillRect(0, 0, 256, 256);
  addNoise(ctx, 256, 256, 24);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 6 + Math.random() * 22;
    const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, 'rgba(72, 76, 84, 0.7)');
    g.addColorStop(0.75, 'rgba(98, 102, 112, 0.5)');
    g.addColorStop(1, 'rgba(175, 180, 190, 0.55)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, aniso, true, 8, 8);
}

function createSand(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#d6be8c';
  ctx.fillRect(0, 0, 128, 128);
  addNoise(ctx, 128, 128, 18);
  return finalizeTexture(c, aniso, true, 12, 12);
}

function createSandstone(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c89b6e';
  ctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const y = row * 32;
    const offset = (row % 2) * 32;
    for (let x = -32; x < 256; x += 64) {
      const shade = 185 + Math.floor(Math.random() * 28);
      ctx.fillStyle = `rgb(${shade}, ${shade - 44}, ${shade - 84})`;
      ctx.fillRect(x + offset + 1, y + 1, 62, 30);
    }
  }
  addNoise(ctx, 256, 256, 12);
  return finalizeTexture(c, aniso, true, 2, 2);
}

function createMansionWall(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f3ece0';
  ctx.fillRect(0, 0, 256, 256);
  addNoise(ctx, 256, 256, 10);
  // Subtle architectural groove lines
  ctx.fillStyle = 'rgba(180, 165, 140, 0.25)';
  for (let y = 0; y < 256; y += 64) {
    ctx.fillRect(0, y, 256, 3);
  }
  return finalizeTexture(c, aniso, true, 2, 1);
}

function createBuildingFacade(aniso: number, baseColor: string, trimColor: string, windowTone: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 512);
  addNoise(ctx, 256, 512, 10);

  // Horizontal floor bands
  const rows = 10;
  const cols = 4;
  const rowH = 512 / rows;
  const colW = 256 / cols;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, r * rowH, 256, 6);
    for (let col = 0; col < cols; col++) {
      const wx = col * colW + 10;
      const wy = r * rowH + 12;
      const ww = colW - 20;
      const wh = rowH - 20;
      const lit = Math.random() > 0.35;
      const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (lit) {
        grad.addColorStop(0, windowTone);
        grad.addColorStop(1, '#1e293b');
      } else {
        grad.addColorStop(0, '#334155');
        grad.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(wx, wy, ww, wh);
      // Window frame mullion
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.stroke();
    }
  }
  return finalizeTexture(c, aniso, true, 1, 1);
}

function createBuildingEmissive(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 512);
  const rows = 10;
  const cols = 4;
  const rowH = 512 / rows;
  const colW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if (Math.random() > 0.42) {
        ctx.fillStyle = Math.random() > 0.4 ? '#ffd285' : '#9edbff';
        ctx.fillRect(col * colW + 12, r * rowH + 14, colW - 24, rowH - 24);
      }
    }
  }
  return finalizeTexture(c, aniso, true, 1, 1);
}

function createPoolWater(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#0ea5e9');
  g.addColorStop(1, '#0284c7');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  // Caustic ripples
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 12 + Math.random() * 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  return finalizeTexture(c, aniso, true, 2, 2);
}

function createOceanBump(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const v =
        Math.sin((x / 256) * Math.PI * 6) * 35 +
        Math.cos((y / 256) * Math.PI * 8) * 35 +
        Math.sin(((x + y) / 256) * Math.PI * 10) * 20;
      const g = Math.floor(128 + v);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finalizeTexture(c, aniso, false, 10, 10);
}

function createRunway(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#272b33';
  ctx.fillRect(0, 0, 256, 512);
  addNoise(ctx, 256, 512, 22);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(234, 0, 8, 512);
  for (let y = 16; y < 512; y += 72) {
    ctx.fillRect(122, y, 12, 42);
  }
  // Piano keys threshold markings
  for (let x = 36; x < 220; x += 28) {
    ctx.fillRect(x, 24, 16, 48);
    ctx.fillRect(x, 440, 16, 48);
  }
  return finalizeTexture(c, aniso, true, 1, 1);
}

function createRocketLivery(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 512);

  // Subtle panel seams
  ctx.strokeStyle = 'rgba(100,116,139,0.28)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Indian Tricolor band
  ctx.fillStyle = '#ff6b00';
  ctx.fillRect(0, 90, 256, 30);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 120, 256, 30);
  ctx.fillStyle = '#138808';
  ctx.fillRect(0, 150, 256, 30);

  // Ashoka Chakra circle
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(128, 135, 11, 0, Math.PI * 2);
  ctx.stroke();

  // ISRO / LVM3 vertical lettering
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ISRO', 128, 250);
  ctx.fillStyle = '#ea580c';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('LVM3 · M4', 128, 290);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('INDIA', 128, 390);

  return finalizeTexture(c, aniso, true, 1, 1);
}

function createSignboard(aniso: number, text: string, subtitle: string, bg: string, border: string, textColor: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = textColor;
  ctx.font = 'bold 62px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);

  ctx.fillStyle = border;
  ctx.font = 'bold 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 256, 124);
  return finalizeTexture(c, aniso, true, 1, 1);
}

function createContactShadow(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.58)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(c, aniso, true, 1, 1);
}

export function createProceduralTextures(maxAniso: number): ProceduralTextures {
  const asphalt = createAsphalt(maxAniso);
  const sidewalk = createSidewalk(maxAniso);
  const grass = createGrass(maxAniso);
  const snow = createSnow(maxAniso);
  const moon = createMoon(maxAniso);
  const sand = createSand(maxAniso);
  const sandstone = createSandstone(maxAniso);
  const mansionWall = createMansionWall(maxAniso);
  const buildingDay = [
    createBuildingFacade(maxAniso, '#e2e8f0', '#94a3b8', '#bae6fd'),
    createBuildingFacade(maxAniso, '#d6c7b2', '#8c7a62', '#fde68a'),
    createBuildingFacade(maxAniso, '#cbd5e1', '#64748b', '#a5f3fc'),
    createBuildingFacade(maxAniso, '#e5d3c5', '#9c7c66', '#fed7aa'),
  ];
  const buildingEmissive = createBuildingEmissive(maxAniso);
  const poolWater = createPoolWater(maxAniso);
  const oceanBump = createOceanBump(maxAniso);
  const runway = createRunway(maxAniso);
  const rocketLivery = createRocketLivery(maxAniso);
  const signDhaba = createSignboard(maxAniso, 'देशी ढाबा', 'FRESH INDIAN FOOD · 24 HRS', '#9a3412', '#fbbf24', '#fef3c7');
  const signChai = createSignboard(maxAniso, 'चाय की दुकान', 'MASALA CHAI & SAMOSA', '#14532d', '#4ade80', '#ffffff');
  const signMotors = createSignboard(maxAniso, 'रॉकी मोटर्स', 'BULLET · SUPERCAR · CUSTOM', '#1e3a8a', '#38bdf8', '#facc15');
  const signJurassic = createSignboard(maxAniso, 'JURASSIC PARK', 'DANGER: LIVE DINOSAURS', '#1f2937', '#f59e0b', '#ef4444');
  const signIsro = createSignboard(maxAniso, 'ISRO LAUNCH PAD', 'CHANDRAYAAN-3 · MISSION', '#0f172a', '#ff6b00', '#f8fafc');
  const contactShadow = createContactShadow(maxAniso);

  return {
    asphalt,
    sidewalk,
    grass,
    snow,
    moon,
    sand,
    sandstone,
    mansionWall,
    buildingDay,
    buildingEmissive,
    poolWater,
    oceanBump,
    runway,
    rocketLivery,
    signDhaba,
    signChai,
    signMotors,
    signJurassic,
    signIsro,
    contactShadow,
    dispose() {
      [
        asphalt,
        sidewalk,
        grass,
        snow,
        moon,
        sand,
        sandstone,
        mansionWall,
        ...buildingDay,
        buildingEmissive,
        poolWater,
        oceanBump,
        runway,
        rocketLivery,
        signDhaba,
        signChai,
        signMotors,
        signJurassic,
        signIsro,
        contactShadow,
      ].forEach((t) => t.dispose());
    },
  };
}

export function createSkyGradientTexture(topHex: string, midHex: string, horizonHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, topHex);
  g.addColorStop(0.55, midHex);
  g.addColorStop(1, horizonHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
