import * as THREE from 'three';
import { buildChandrayaanRocket, buildMetroTrain, buildTRex, DinoRig } from './models';
import { ProceduralTextures } from './textures';

export interface StuntRamp {
  x: number;
  z: number;
  width: number;
  length: number;
  height: number;
  dirX: number;
  dirZ: number;
  cooldown: number;
}

export interface CashPickup {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  respawnTimer: number;
}

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface WorldRefs {
  group: THREE.Group;
  oceanMesh: THREE.Mesh;
  oceanBaseY: Float32Array;
  metroTrain: THREE.Group;
  rocketGroup: THREE.Group;
  rocketFlame: THREE.Group;
  rocketPadPos: THREE.Vector3;
  dinos: { rig: DinoRig; homeX: number; homeZ: number; angle: number; speed: number; radius: number }[];
  ramps: StuntRamp[];
  pickups: CashPickup[];
  colliders: ColliderBox[];
  snowPoints: THREE.Points;
  spaceGroup: THREE.Group;
  earthMesh: THREE.Mesh;
  starPoints: THREE.Points;
  buildingEmissiveMats: THREE.MeshStandardMaterial[];
  groundHeightAt: (x: number, z: number) => number;
  isWaterAt: (x: number, z: number) => boolean;
}

export const MANSION_HOME = new THREE.Vector3(-12, 0.2, 14);
export const BULLET_SPAWN = new THREE.Vector3(-14, 0.2, 24.5);
export const ROCKET_PAD = new THREE.Vector3(106, 0.2, 118);
export const JET_SPAWN = new THREE.Vector3(62, 0.2, 108);
export const AIRLINER_SPAWN = new THREE.Vector3(62, 0.2, 168);
export const BOAT_SPAWN = new THREE.Vector3(182, 0.1, 12);
export const SPACE_MOON_Y = 210;

export function groundHeightAt(x: number, z: number): number {
  // Smooth tall mountains & snow-capped peaks to the North (z < -130)
  if (z < -130) {
    const t = Math.min(1, (-130 - z) / 145);
    const wave =
      Math.sin(x * 0.025) * 0.45 +
      Math.cos(z * 0.03 + 1.1) * 0.35 +
      Math.sin((x + z) * 0.018) * 0.3;
    const ridge = Math.pow(t, 1.35) * (46 + wave * 24);
    // Dramatic twin peak
    const p1 = Math.exp(-((x + 70) * (x + 70) + (z + 215) * (z + 215)) / 3600) * 58;
    const p2 = Math.exp(-((x - 55) * (x - 55) + (z + 225) * (z + 225)) / 4200) * 62;
    return Math.max(0, ridge + p1 + p2);
  }
  // Rolling green hills far West (x < -145)
  if (x < -145) {
    const t = Math.min(1, (-145 - x) / 110);
    return t * (20 + Math.sin(z * 0.035) * 8 + Math.cos(x * 0.04) * 5);
  }
  // Ocean bed slopes gently below water on East side (x > 152)
  if (x > 152) {
    const t = Math.min(1, (x - 152) / 35);
    return -t * 4.5;
  }
  return 0;
}

export function isWaterAt(x: number, z: number): boolean {
  return x > 154 && z > -150 && z < 280;
}

function addRoadStrip(
  parent: THREE.Group,
  x: number,
  z: number,
  width: number,
  length: number,
  horizontal: boolean,
  textures: ProceduralTextures
) {
  const mat = new THREE.MeshStandardMaterial({
    map: textures.asphalt.clone(),
    roughness: 0.86,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  mat.map!.needsUpdate = true;
  mat.map!.wrapS = THREE.RepeatWrapping;
  mat.map!.wrapT = THREE.RepeatWrapping;
  mat.map!.repeat.set(1, Math.max(1, Math.round(length / 18)));

  const geo = new THREE.PlaneGeometry(width, length);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  if (horizontal) mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, 0.08, z);
  mesh.receiveShadow = true;
  parent.add(mesh);

  // Sidewalks flanking road
  const swMat = new THREE.MeshStandardMaterial({ map: textures.sidewalk, roughness: 0.9, metalness: 0.02 });
  const swW = 2.6;
  [-1, 1].forEach((side) => {
    const sw = new THREE.Mesh(
      new THREE.BoxGeometry(horizontal ? length : swW, 0.16, horizontal ? swW : length),
      swMat
    );
    if (horizontal) {
      sw.position.set(x, 0.08, z + side * (width / 2 + swW / 2));
    } else {
      sw.position.set(x + side * (width / 2 + swW / 2), 0.08, z);
    }
    sw.receiveShadow = true;
    parent.add(sw);
  });
}

function buildMansion(parent: THREE.Group, textures: ProceduralTextures, colliders: ColliderBox[]) {
  const m = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: textures.mansionWall, roughness: 0.65, metalness: 0.04 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.68 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x93c5fd, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.65 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x3b7a32, roughness: 0.92 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.3, metalness: 0.1 });

  // Compound paved courtyard floor
  const yard = new THREE.Mesh(new THREE.BoxGeometry(44, 0.12, 46), marbleMat);
  yard.position.set(-28, 0.06, 14);
  yard.receiveShadow = true;
  m.add(yard);

  // Garden lawn patches
  const lawn1 = new THREE.Mesh(new THREE.BoxGeometry(14, 0.14, 14), grassMat);
  lawn1.position.set(-18, 0.07, 1);
  m.add(lawn1);
  const lawn2 = new THREE.Mesh(new THREE.BoxGeometry(11, 0.14, 14), grassMat);
  lawn2.position.set(-40, 0.07, 27);
  m.add(lawn2);

  // Compound boundary walls (leave wide open driveway entrance at x=-6, z=8..28)
  const makeWall = (w: number, h: number, d: number, x: number, z: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    wall.position.set(x, h / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    m.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.28, d + 0.3), darkTrim);
    cap.position.set(x, h + 0.14, z);
    m.add(cap);
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, maxY: h });
  };
  makeWall(44, 2.8, 0.8, -28, -9); // North wall
  makeWall(44, 2.8, 0.8, -28, 37); // South wall
  makeWall(0.8, 2.8, 46, -50, 14); // West back wall
  makeWall(0.8, 2.8, 16, -6, -1); // Front North segment
  makeWall(0.8, 2.8, 8, -6, 33); // Front South segment

  // Glowing Grand Entrance Gate Pillars
  [7.2, 28.8].forEach((gz) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.4, 1.5), wallMat);
    pillar.position.set(-6, 2.2, gz);
    pillar.castShadow = true;
    m.add(pillar);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 1.1), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
    lamp.position.set(-6, 4.68, gz);
    m.add(lamp);
  });
  const arch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 23.1), darkTrim);
  arch.position.set(-6, 4.65, 18);
  m.add(arch);
  const archGold = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 22.8), goldMat);
  archGold.position.set(-6, 4.2, 18);
  m.add(archGold);

  // Main Multi-Story Luxury Mansion Body
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(20, 5.2, 20), wallMat);
  f1.position.set(-34, 2.6, 8);
  f1.castShadow = true;
  f1.receiveShadow = true;
  m.add(f1);
  colliders.push({ minX: -44, maxX: -24, minZ: -2, maxZ: 18, maxY: 16 });

  const slab1 = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.65, 23), darkTrim);
  slab1.position.set(-33, 5.4, 8);
  slab1.castShadow = true;
  m.add(slab1);

  const f2 = new THREE.Mesh(new THREE.BoxGeometry(18, 4.8, 17), wallMat);
  f2.position.set(-35, 8.1, 8);
  f2.castShadow = true;
  m.add(f2);

  // Wide Front Balcony with Glass Railing & Glowing Soffit
  const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 18.5), glassMat);
  balconyRail.position.set(-21.4, 6.35, 8);
  m.add(balconyRail);
  const balconyTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 18.6), goldMat);
  balconyTop.position.set(-21.4, 7.0, 8);
  m.add(balconyTop);

  // Grand Portico Columns
  [1, 6, 11, 15].forEach((cz) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 5.2, 12), marbleMat);
    col.position.set(-22.2, 2.6, cz);
    col.castShadow = true;
    m.add(col);
  });

  // Grand Front Wood Door + Warm Windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.6, 3.2), woodMat);
  door.position.set(-23.9, 1.8, 8);
  m.add(door);
  const winGlow = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  [2.5, 13.5].forEach((wz) => {
    const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.8, 3.4), winGlow);
    w1.position.set(-23.9, 2.5, wz);
    m.add(w1);
    const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.6, 4.0), winGlow);
    w2.position.set(-25.9, 8.2, wz + 0.5);
    m.add(w2);
  });

  // Rooftop Terrace + Pergola + Warm Strip Lights
  const roof = new THREE.Mesh(new THREE.BoxGeometry(21, 0.7, 20), darkTrim);
  roof.position.set(-34, 10.8, 8);
  roof.castShadow = true;
  m.add(roof);
  const pergola = new THREE.Mesh(new THREE.BoxGeometry(10, 0.35, 10), woodMat);
  pergola.position.set(-34, 14.2, 8);
  m.add(pergola);
  [
    [-38.5, 3.5],
    [-29.5, 3.5],
    [-38.5, 12.5],
    [-29.5, 12.5],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 0.42), darkTrim);
    p.position.set(px, 12.5, pz);
    m.add(p);
  });
  const roofStrip = new THREE.Mesh(new THREE.BoxGeometry(20.6, 0.16, 19.6), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  roofStrip.position.set(-34, 10.42, 8);
  m.add(roofStrip);

  // Private Covered Garage (attached SE side, open toward driveway)
  const garRoof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.55, 11), darkTrim);
  garRoof.position.set(-16, 4.2, 24.5);
  garRoof.castShadow = true;
  m.add(garRoof);
  const garBack = new THREE.Mesh(new THREE.BoxGeometry(12, 4.1, 0.6), wallMat);
  garBack.position.set(-16, 2.05, 29.8);
  m.add(garBack);
  const garSide = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.1, 11), wallMat);
  garSide.position.set(-21.7, 2.05, 24.5);
  m.add(garSide);
  // Open front pillar
  const gp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.1, 0.6), goldMat);
  gp.position.set(-10.3, 2.05, 19.3);
  m.add(gp);
  const gp2 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.1, 0.6), goldMat);
  gp2.position.set(-10.3, 2.05, 29.8);
  m.add(gp2);
  // Warm garage light panel
  const gLight = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 2), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
  gLight.position.set(-16, 3.88, 24.5);
  m.add(gLight);

  // Swimming Pool beside the house (sparkling tile water)
  const poolBorder = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.28, 9.6), marbleMat);
  poolBorder.position.set(-30, 0.14, 26.8);
  m.add(poolBorder);
  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(11.8, 7.8),
    new THREE.MeshPhysicalMaterial({
      map: textures.poolWater,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
    })
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(-30, 0.3, 26.8);
  m.add(poolWater);

  parent.add(m);
}

function buildIndiaGate(parent: THREE.Group, textures: ProceduralTextures, colliders: ColliderBox[]) {
  const g = new THREE.Group();
  g.position.set(0, 0, -95);
  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.sandstone, roughness: 0.72, metalness: 0.06 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x9c6c46, roughness: 0.8 });

  // Two massive piers straddling the road (clear opening width = 14m)
  [-10.5, 10.5].forEach((px) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.2, 11.2), darkStone);
    base.position.set(px, 1.1, 0);
    base.castShadow = true;
    g.add(base);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(6.2, 19, 9.6), stoneMat);
    pier.position.set(px, 11.5, 0);
    pier.castShadow = true;
    g.add(pier);
    colliders.push({ minX: px - 3.6, maxX: px + 3.6, minZ: -95 - 5.5, maxZ: -95 + 5.5, maxY: 22 });
  });

  // Top arch entablature & stepped dome cornice
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(27.6, 5.2, 9.8), stoneMat);
  lintel.position.set(0, 22.8, 0);
  lintel.castShadow = true;
  g.add(lintel);
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(29.2, 1.4, 11.2), darkStone);
  cornice.position.set(0, 25.8, 0);
  g.add(cornice);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(21, 2.2, 8.2), stoneMat);
  crown.position.set(0, 27.6, 0);
  g.add(crown);
  const finial = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 1.6, 16), darkStone);
  finial.position.set(0, 29.4, 0);
  g.add(finial);

  // Subtle decorative tricolor banner strip on front & back
  const sMat = new THREE.MeshBasicMaterial({ color: 0xff6b00 });
  const wMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const grMat = new THREE.MeshBasicMaterial({ color: 0x138808 });
  [-4.96, 4.96].forEach((fz) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(20, 0.55, 0.12), sMat);
    o.position.set(0, 23.6, fz);
    const w = new THREE.Mesh(new THREE.BoxGeometry(20, 0.55, 0.12), wMat);
    w.position.set(0, 23.05, fz);
    const gr = new THREE.Mesh(new THREE.BoxGeometry(20, 0.55, 0.12), grMat);
    gr.position.set(0, 22.5, fz);
    g.add(o, w, gr);
  });

  parent.add(g);
}

function buildIndianShop(
  parent: THREE.Group,
  x: number,
  z: number,
  color: number,
  signTex: THREE.CanvasTexture,
  textures: ProceduralTextures,
  colliders: ColliderBox[]
) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const w = 12;
  const h = 6.2;
  const d = 14;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.72, map: textures.mansionWall })
  );
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Colorful striped awning facing West (toward road)
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.22, d - 0.6),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 })
  );
  awning.position.set(-w / 2 - 1.1, 3.6, 0);
  awning.rotation.z = 0.2;
  g.add(awning);

  // Shop illuminated doorway
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.1, 6.2), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  door.position.set(-w / 2 - 0.05, 1.55, 0);
  g.add(door);

  // Clear glowing signboard facing West (toward Main Avenue)
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, 3.6),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(-w / 2 - 0.22, h + 1.55, 0);
  g.add(sign);
  const signBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 3.8, 12.0),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
  );
  signBack.position.set(-w / 2 - 0.02, h + 1.55, 0);
  g.add(signBack);

  colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, maxY: h });
  parent.add(g);
}

export function buildOpenWorld(textures: ProceduralTextures): WorldRefs {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const buildingEmissiveMats: THREE.MeshStandardMaterial[] = [];

  // ── 1. CONTINUOUS TERRAIN HEIGHTFIELD (Grass -> Hills -> Snow Peaks) ──
  const terrainGeo = new THREE.PlaneGeometry(660, 660, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const vy = groundHeightAt(vx, vz);
    posAttr.setY(i, vy);

    if (vy > 34) {
      // Snow-capped mountain peak
      col.setHex(0xeef5fb);
    } else if (vy > 18) {
      col.setHex(0x6c7c66);
    } else if (vy > 4) {
      col.setHex(0x4b7f3c);
    } else if (vx > 136 && vx < 158) {
      // Sandy beach shore
      col.setHex(0xd6be8c);
    } else if (vx >= 158) {
      col.setHex(0x7c8f88);
    } else {
      col.setHex(0x558442);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.grass,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // ── 2. ROAD NETWORK ──
  addRoadStrip(group, 0, 5, 16, 300, false, textures); // Main Avenue (N-S)
  addRoadStrip(group, 0, -24, 15, 290, true, textures); // Cross Avenue (E-W)
  addRoadStrip(group, 15, 70, 15, 250, true, textures); // South Boulevard (E-W)

  // ── 3. ROCKY'S HUGE LUXURY MANSION ──
  buildMansion(group, textures, colliders);

  // ── 4. INDIA GATE ARCH ──
  buildIndiaGate(group, textures, colliders);

  // ── 5. INDIAN SHOPS ("देशी ढाबा", "चाय की दुकान", "रॉकी मोटर्स") ──
  buildIndianShop(group, 21, -2, 0xfef3c7, textures.signDhaba, textures, colliders);
  buildIndianShop(group, 21, 18, 0xdcfce7, textures.signChai, textures, colliders);
  buildIndianShop(group, 21, 38, 0xe0f2fe, textures.signMotors, textures, colliders);

  // ── 6. CITY HIGH-RISE BUILDINGS ──
  const bldgCoords: [number, number, number, number, number][] = [
    // [x, z, w, h, d]
    [48, -5, 18, 28, 16],
    [76, -5, 20, 38, 18],
    [108, -5, 22, 24, 18],
    [48, 25, 18, 22, 16],
    [78, 25, 22, 34, 18],
    [110, 25, 18, 26, 16],
    [48, 48, 18, 19, 14],
    [82, 48, 20, 26, 14],
    [114, 48, 18, 20, 14],
    [-40, -45, 20, 28, 18],
    [-70, -45, 22, 36, 18],
    [-102, -45, 20, 24, 16],
    [-38, -78, 18, 32, 18],
    [-72, -78, 22, 44, 18],
    [42, -78, 20, 42, 18],
    [76, -78, 24, 34, 18],
    [110, -78, 20, 26, 18],
    [-68, 12, 18, 26, 18],
    [-98, 12, 20, 32, 18],
    [-68, 42, 18, 22, 16],
    [-98, 42, 20, 28, 16],
    [-125, -5, 18, 20, 18],
  ];
  bldgCoords.forEach(([bx, bz, bw, bh, bd], idx) => {
    const tex = textures.buildingDay[idx % textures.buildingDay.length];
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffe0a3,
      emissiveMap: textures.buildingEmissive,
      emissiveIntensity: 0.25,
      roughness: 0.48,
      metalness: 0.25,
    });
    buildingEmissiveMats.push(mat);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    mesh.position.set(bx, bh / 2, bz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Rooftop mechanical crown (avoids plain box look)
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.65, 1.8, bd * 0.65),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.35 })
    );
    crown.position.set(bx, bh + 0.9, bz);
    group.add(crown);
    colliders.push({ minX: bx - bw / 2, maxX: bx + bw / 2, minZ: bz - bd / 2, maxZ: bz + bd / 2, maxY: bh });
  });

  // ── 7. ELEVATED METRO TRACK + MOVING 4-COACH TRAIN ──
  const metroZ = -56;
  const trackDeck = new THREE.Mesh(
    new THREE.BoxGeometry(290, 1.1, 6.2),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 })
  );
  trackDeck.position.set(0, 10.2, metroZ);
  trackDeck.castShadow = true;
  group.add(trackDeck);
  for (let px = -126; px <= 126; px += 28) {
    const pier = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.35, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 })
    );
    pier.position.set(px, 5, metroZ);
    pier.castShadow = true;
    group.add(pier);
  }
  const metroTrain = buildMetroTrain();
  metroTrain.rotation.y = Math.PI / 2;
  metroTrain.position.set(-60, 10.8, metroZ);
  group.add(metroTrain);

  // ── 8. OCEAN ZONE (East, animated reflective waves + Pier) ──
  const oceanGeo = new THREE.PlaneGeometry(310, 480, 28, 36);
  oceanGeo.rotateX(-Math.PI / 2);
  const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
  const oceanBaseY = new Float32Array(oPos.count);
  for (let i = 0; i < oPos.count; i++) {
    oceanBaseY[i] = 0;
  }
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    bumpMap: textures.oceanBump,
    bumpScale: 0.35,
    roughness: 0.14,
    metalness: 0.25,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.9,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(308, -0.5, 50);
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // Wooden beach pier leading to Speed Boat
  const pierWood = new THREE.Mesh(
    new THREE.BoxGeometry(30, 0.45, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 })
  );
  pierWood.position.set(164, 0.45, 12);
  group.add(pierWood);

  // ── 9. JURASSIC PARK ZONE (South-West) ──
  const jpCenter = new THREE.Vector3(-82, 0, 122);
  const jpArch = new THREE.Group();
  jpArch.position.set(jpCenter.x + 28, 0, jpCenter.z - 28);
  jpArch.rotation.y = Math.PI / 4;
  [-5.5, 5.5].forEach((px) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 9.5, 1.8), new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }));
    p.position.set(px, 4.75, 0);
    p.castShadow = true;
    jpArch.add(p);
  });
  const jpSign = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 3.4), new THREE.MeshBasicMaterial({ map: textures.signJurassic, side: THREE.DoubleSide }));
  jpSign.position.set(0, 8.6, 0);
  jpArch.add(jpSign);
  group.add(jpArch);

  // Jurassic fence boundary
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
  const jpPosts: [number, number][] = [
    [-115, 92], [-95, 92], [-75, 92],
    [-115, 152], [-95, 152], [-75, 152], [-55, 152],
    [-115, 112], [-115, 132],
  ];
  jpPosts.forEach(([fx, fz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 4.2, 8), fenceMat);
    post.position.set(fx, 2.1, fz);
    group.add(post);
  });

  // Animated Roaming Dinosaurs
  const dinos: WorldRefs['dinos'] = [
    { rig: buildTRex(textures, 1.05), homeX: -84, homeZ: 120, angle: 0.4, speed: 0.32, radius: 14 },
    { rig: buildTRex(textures, 0.85), homeX: -98, homeZ: 136, angle: 2.2, speed: 0.4, radius: 11 },
    { rig: buildTRex(textures, 1.15), homeX: -66, homeZ: 132, angle: 4.1, speed: 0.28, radius: 10 },
  ];
  dinos.forEach((d) => {
    d.rig.group.position.set(d.homeX, 0, d.homeZ);
    group.add(d.rig.group);
  });

  // ── 10. AIRPORT RUNWAY & ISRO CHANDRAYAAN-3 LAUNCH PAD ──
  const runwayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(19, 128),
    new THREE.MeshStandardMaterial({ map: textures.runway, roughness: 0.84, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.set(62, 0.1, 148);
  runwayMesh.receiveShadow = true;
  group.add(runwayMesh);

  // ISRO Concrete Apron & Gantry
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(38, 0.28, 38),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82 })
  );
  apron.position.set(ROCKET_PAD.x, 0.14, ROCKET_PAD.z);
  apron.receiveShadow = true;
  group.add(apron);

  const gantryMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.52, metalness: 0.55 });
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(3.2, 34, 3.2), gantryMat);
  gantry.position.set(ROCKET_PAD.x + 8.5, 17, ROCKET_PAD.z);
  gantry.castShadow = true;
  group.add(gantry);
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.8, 1.2), gantryMat);
  arm1.position.set(ROCKET_PAD.x + 4.8, 22, ROCKET_PAD.z);
  group.add(arm1);

  const isroSign = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 4),
    new THREE.MeshBasicMaterial({ map: textures.signIsro, side: THREE.DoubleSide })
  );
  isroSign.position.set(ROCKET_PAD.x, 4.2, ROCKET_PAD.z - 19);
  group.add(isroSign);

  const { group: rocketGroup, flame: rocketFlame } = buildChandrayaanRocket(textures);
  rocketGroup.position.copy(ROCKET_PAD);
  group.add(rocketGroup);

  // ── 11. INSTANCED TREES & STREET LIGHTS ──
  const treePositions: [number, number, number][] = [];
  const randSeed = (i: number) => {
    const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let i = 0; i < 110; i++) {
    const rx = (randSeed(i * 2) - 0.5) * 320;
    const rz = (randSeed(i * 3 + 1) - 0.5) * 340 - 40;
    // Skip roads, mansion, runway, ocean
    if (Math.abs(rx) < 14) continue;
    if (Math.abs(rz + 24) < 13 || Math.abs(rz - 70) < 13) continue;
    if (rx > -54 && rx < -2 && rz > -12 && rz < 40) continue;
    if (rx > 48 && rx < 132 && rz > 86 && rz < 215) continue;
    if (rx > 136) continue;
    if (Math.abs(rz + 56) < 8) continue;
    treePositions.push([rx, groundHeightAt(rx, rz), rz]);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.92 });
  const crownGeo = new THREE.ConeGeometry(2.3, 5.2, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x2f6b29, roughness: 0.88 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  const dummy = new THREE.Object3D();
  const cTint = new THREE.Color();
  treePositions.forEach(([tx, ty, tz], i) => {
    const sc = 0.85 + randSeed(i * 7) * 0.45;
    dummy.position.set(tx, ty + 1.6 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = randSeed(i * 11) * Math.PI * 2;
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 4.8 * sc, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    cTint.setHex(ty > 22 ? 0x648870 : ty > 10 ? 0x285a2f : 0x3b7d31);
    crowns.setColorAt(i, cTint);
  });
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  // Street lights along Main Avenue
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 6.5, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const lightZs = [-80, -45, -10, 20, 50, 88, 120];
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lightZs.length * 2);
  let pi = 0;
  lightZs.forEach((lz) => {
    [-10.2, 10.2].forEach((lx) => {
      dummy.position.set(lx, 3.25, lz);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(pi++, dummy.matrix);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.35), bulbMat);
      bulb.position.set(lx + (lx < 0 ? 0.5 : -0.5), 6.5, lz);
      group.add(bulb);
    });
  });
  poles.computeBoundingSphere();
  group.add(poles);

  // ── 12. STUNT RAMPS (₹1,000 Air Launch Bonus) ──
  const ramps: StuntRamp[] = [
    { x: 0, z: -42, width: 6, length: 9, height: 2.8, dirX: 0, dirZ: -1, cooldown: 0 },
    { x: 0, z: 46, width: 6, length: 9, height: 2.8, dirX: 0, dirZ: -1, cooldown: 0 },
    { x: 35, z: 70, width: 6, length: 9, height: 2.8, dirX: 1, dirZ: 0, cooldown: 0 },
    { x: 122, z: 70, width: 6, length: 9, height: 3.1, dirX: 1, dirZ: 0, cooldown: 0 },
  ];
  const rampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.2 });
  ramps.forEach((r) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.4, r.length), rampMat);
    mesh.position.set(r.x, r.height * 0.45, r.z);
    if (r.dirZ !== 0) {
      mesh.rotation.x = r.dirZ < 0 ? 0.32 : -0.32;
    } else {
      mesh.rotation.y = Math.PI / 2;
      mesh.rotation.x = r.dirX > 0 ? -0.32 : 0.32;
    }
    mesh.castShadow = true;
    group.add(mesh);
  });

  // ── 13. GLOWING CASH PICKUPS (₹2,500) ──
  const pickupCoords: [number, number, number][] = [
    [-2, 1.2, 14],
    [0, 1.2, -14],
    [0, 1.2, -88],
    [12, 1.2, 6],
    [12, 1.2, 32],
    [52, 1.2, 70],
    [106, 1.2, 92],
    [62, 1.2, 128],
    [-68, 1.2, 108],
    [-88, 1.2, 130],
    [144, 1.2, 12],
    [0, 1.2 + groundHeightAt(0, -175), -175],
    [0, SPACE_MOON_Y + 1.4, -22],
    [25, SPACE_MOON_Y + 1.4, 18],
  ];
  const cashMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    metalness: 0.85,
    roughness: 0.2,
  });
  const pickups: CashPickup[] = pickupCoords.map(([px, py, pz]) => {
    const pg = new THREE.Group();
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.24, 14), cashMat);
    coin.rotation.x = Math.PI / 2;
    pg.add(coin);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.08, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    pg.add(ring);
    pg.position.set(px, py, pz);
    group.add(pg);
    return { mesh: pg, x: px, y: py, z: pz, collected: false, respawnTimer: 0 };
  });

  // ── 14. SPACE ZONE (Moon surface, glowing Earth, starfield) ──
  const spaceGroup = new THREE.Group();
  const moonDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(165, 175, 6, 40),
    new THREE.MeshStandardMaterial({ map: textures.moon, roughness: 0.95, metalness: 0.02 })
  );
  moonDisc.position.set(0, SPACE_MOON_Y - 3, 0);
  moonDisc.receiveShadow = true;
  spaceGroup.add(moonDisc);

  // Subtle Lunar Flag / Rover marker near arrival pad
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8 }));
  flagPole.position.set(12, SPACE_MOON_Y + 3, -10);
  spaceGroup.add(flagPole);
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(3, 0.65, 0.08), new THREE.MeshBasicMaterial({ color: 0xff6b00 }));
  f1.position.set(13.5, SPACE_MOON_Y + 5.6, -10);
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(3, 0.65, 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  f2.position.set(13.5, SPACE_MOON_Y + 4.95, -10);
  const f3 = new THREE.Mesh(new THREE.BoxGeometry(3, 0.65, 0.08), new THREE.MeshBasicMaterial({ color: 0x138808 }));
  f3.position.set(13.5, SPACE_MOON_Y + 4.3, -10);
  spaceGroup.add(f1, f2, f3);

  // Giant glowing Earth hanging above Moon horizon
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(28, 28, 20),
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.55,
      roughness: 0.5,
    })
  );
  earthMesh.position.set(-85, SPACE_MOON_Y + 75, -145);
  spaceGroup.add(earthMesh);

  // Starfield surrounding high altitude / Space mode
  const starCount = 1100;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 210 + Math.random() * 140;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = SPACE_MOON_Y + 25 + r * Math.cos(ph) * 0.7;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: true })
  );
  starPoints.visible = false;
  spaceGroup.add(starPoints);
  group.add(spaceGroup);

  // ── 15. FALLING SNOW PARTICLES ──
  const snowCount = 700;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 140;
    snowPos[i * 3 + 1] = Math.random() * 60;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 140;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.55, transparent: true, opacity: 0.85 })
  );
  snowPoints.visible = false;
  group.add(snowPoints);

  return {
    group,
    oceanMesh,
    oceanBaseY,
    metroTrain,
    rocketGroup,
    rocketFlame,
    rocketPadPos: ROCKET_PAD.clone(),
    dinos,
    ramps,
    pickups,
    colliders,
    snowPoints,
    spaceGroup,
    earthMesh,
    starPoints,
    buildingEmissiveMats,
    groundHeightAt,
    isWaterAt,
  };
}
