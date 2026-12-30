import * as THREE from 'three';
import { CHARACTERS } from './data';
import { ProceduralTextures } from './textures';
import { CharacterId, VehicleSpec } from './types';

export interface CharacterRig {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  body: THREE.Object3D;
  cape?: THREE.Object3D;
  thrusterGlow?: THREE.Object3D;
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  rotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  afterburner?: THREE.Object3D;
  lightRed?: THREE.Mesh;
  lightBlue?: THREE.Mesh;
  turret?: THREE.Object3D;
}

export interface DinoRig {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  tail: THREE.Object3D;
  jaw: THREE.Object3D;
}

export function buildCharacter(id: CharacterId, textures: ProceduralTextures): CharacterRig {
  const def = CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
  const group = new THREE.Group();
  const s = def.scale;

  // Contact shadow disc
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15 * s, 1.15 * s), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const body = new THREE.Group();
  group.add(body);

  const isMetal = id === 'ironman' || id === 'doom' || id === 'thor';
  const mainMat = new THREE.MeshStandardMaterial({
    color: def.primaryColor,
    roughness: isMetal ? 0.25 : 0.68,
    metalness: isMetal ? 0.8 : 0.08,
  });
  const secMat = new THREE.MeshStandardMaterial({
    color: def.secondaryColor,
    roughness: id === 'ironman' ? 0.22 : 0.55,
    metalness: id === 'ironman' || id === 'doom' ? 0.82 : 0.12,
  });
  const skinColor =
    id === 'hulk' ? 0x16a34a : id === 'ironman' ? 0xfacc15 : id === 'spiderman' ? 0xdc2626 : id === 'doom' ? 0x94a3b8 : 0xe0ac84;
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: id === 'ironman' || id === 'doom' ? 0.2 : 0.62,
    metalness: id === 'ironman' || id === 'doom' ? 0.85 : 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    emissive: id === 'ironman' || id === 'thor' || id === 'doom' ? def.accentColor : 0x000000,
    emissiveIntensity: id === 'ironman' ? 1.5 : id === 'thor' || id === 'doom' ? 0.7 : 0,
    roughness: 0.3,
    metalness: 0.5,
  });

  const widthMul = id === 'hulk' ? 1.25 : 1.0;

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56 * widthMul * s, 0.72 * s, 0.32 * widthMul * s), mainMat);
  torso.position.y = 1.22 * s;
  torso.castShadow = true;
  body.add(torso);

  // Chest / Belt / Emblem detail
  if (id === 'ironman') {
    const reactor = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.09 * s, 0.05 * s, 12), accentMat);
    reactor.rotation.x = Math.PI / 2;
    reactor.position.set(0, 1.32 * s, 0.16 * widthMul * s);
    body.add(reactor);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.28 * s, 0.06 * s), secMat);
    chestPlate.position.set(0, 1.36 * s, 0.14 * s);
    body.add(chestPlate);
  } else if (id === 'rocky') {
    // Open golden chain + collar jacket vibe
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.66 * s, 0.34 * s), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
    shirt.position.y = 1.22 * s;
    body.add(shirt);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.11 * s, 0.02 * s, 6, 12), secMat);
    chain.position.set(0, 1.44 * s, 0.17 * s);
    body.add(chain);
  } else if (id === 'spiderman') {
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.26 * s, 0.05 * s), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }));
    emblem.position.set(0, 1.32 * s, 0.16 * s);
    body.add(emblem);
  } else if (id === 'thor') {
    const discMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
    [-0.14, 0.14].forEach((xOff) => {
      [1.18, 1.4].forEach((yOff) => {
        const d = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * s, 0.065 * s, 0.04 * s, 10), discMat);
        d.rotation.x = Math.PI / 2;
        d.position.set(xOff * s, yOff * s, 0.16 * s);
        body.add(d);
      });
    });
  }

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 12, 10), skinMat);
  head.position.y = 1.8 * s;
  head.castShadow = true;
  body.add(head);

  if (id === 'rocky') {
    // Stylish hair & dark shades
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.16 * s, 0.42 * s), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }));
    hair.position.set(0, 1.97 * s, -0.02 * s);
    body.add(hair);
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.08 * s, 0.12 * s), new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.9, roughness: 0.1 }));
    shades.position.set(0, 1.82 * s, 0.19 * s);
    body.add(shades);
  } else if (id === 'ironman') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.06 * s, 0.1 * s), accentMat);
    visor.position.set(0, 1.82 * s, 0.19 * s);
    body.add(visor);
  } else if (id === 'spiderman') {
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    [-0.08, 0.08].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.06 * s, 0.05 * s), eyeMat);
      eye.position.set(x * s, 1.83 * s, 0.2 * s);
      body.add(eye);
    });
  } else if (id === 'thor') {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.44 * s, 0.28 * s, 0.34 * s), new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.7 }));
    hair.position.set(0, 1.88 * s, -0.08 * s);
    body.add(hair);
  } else if (id === 'doom') {
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.48 * s, 0.5 * s), mainMat);
    hood.position.set(0, 1.83 * s, -0.02 * s);
    body.add(hood);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    [-0.07, 0.07].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.04 * s, 0.04 * s), eyeMat);
      eye.position.set(x * s, 1.82 * s, 0.23 * s);
      body.add(eye);
    });
  } else if (id === 'hulk') {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.14 * s, 0.38 * s), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));
    hair.position.set(0, 1.98 * s, 0);
    body.add(hair);
  }

  // Cape for Thor & Dr. Doom
  let cape: THREE.Object3D | undefined;
  if (id === 'thor' || id === 'doom') {
    const capeMat = new THREE.MeshStandardMaterial({
      color: id === 'thor' ? 0xb91c1c : 0x14532d,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const capePivot = new THREE.Group();
    capePivot.position.set(0, 1.54 * s, -0.17 * s);
    const capeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.66 * s, 1.25 * s), capeMat);
    capeMesh.position.y = -0.6 * s;
    capePivot.rotation.x = 0.12;
    capePivot.add(capeMesh);
    body.add(capePivot);
    cape = capePivot;
  }

  // Arms pivoted at shoulder
  const armMat = id === 'rocky' ? mainMat : id === 'hulk' ? skinMat : id === 'spiderman' ? secMat : mainMat;
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (0.37 * widthMul) * s, 1.5 * s, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18 * widthMul * s, 0.62 * s, 0.18 * widthMul * s), armMat);
    arm.position.y = -0.28 * s;
    arm.castShadow = true;
    pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15 * widthMul * s, 0.15 * s, 0.15 * widthMul * s), id === 'doom' ? secMat : skinMat);
    hand.position.y = -0.62 * s;
    pivot.add(hand);

    // Thor's Mjolnir hammer on right hand
    if (id === 'thor' && side === 1) {
      const hammer = new THREE.Group();
      hammer.position.set(0, -0.68 * s, 0.16 * s);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028 * s, 0.028 * s, 0.42 * s, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
      handle.rotation.x = Math.PI / 2;
      hammer.add(handle);
      const headM = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.2 * s, 0.32 * s), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 }));
      headM.position.z = 0.22 * s;
      hammer.add(headM);
      pivot.add(hammer);
    }

    body.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs pivoted at hip
  const legMat = id === 'rocky' ? new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }) : secMat;
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (0.16 * widthMul) * s, 0.86 * s, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.21 * widthMul * s, 0.76 * s, 0.22 * widthMul * s), legMat);
    leg.position.y = -0.38 * s;
    leg.castShadow = true;
    pivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.23 * widthMul * s, 0.14 * s, 0.32 * s), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }));
    boot.position.set(0, -0.79 * s, 0.05 * s);
    pivot.add(boot);
    body.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Fly mode thruster glow ring
  const thrusterGlow = new THREE.Group();
  const glowMat = new THREE.MeshBasicMaterial({ color: id === 'doom' ? 0x10b981 : 0x38bdf8, transparent: true, opacity: 0.85 });
  const t1 = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.6 * s, 8), glowMat);
  t1.rotation.x = Math.PI;
  t1.position.set(-0.18 * s, -0.15 * s, 0);
  const t2 = t1.clone();
  t2.position.x = 0.18 * s;
  thrusterGlow.add(t1, t2);
  thrusterGlow.visible = false;
  body.add(thrusterGlow);

  return { group, leftLeg, rightLeg, leftArm, rightArm, body, cape, thrusterGlow };
}

function makeWheel(radius: number, width: number, rimColor = 0xd4d4d8): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.25, metalness: 0.88 });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 14), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 10), rimMat);
  rim.rotation.z = Math.PI / 2;
  g.add(rim);
  const hub = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, radius * 0.18, radius * 0.9), rimMat);
  g.add(hub);
  return g;
}

export function buildVehicle(spec: VehicleSpec, textures: ProceduralTextures): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  let rotor: THREE.Object3D | undefined;
  let tailRotor: THREE.Object3D | undefined;
  let afterburner: THREE.Object3D | undefined;
  let lightRed: THREE.Mesh | undefined;
  let lightBlue: THREE.Mesh | undefined;
  let turret: THREE.Object3D | undefined;

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.45, spec.length * 1.25),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.48 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.bodyColor,
    roughness: spec.isGolden ? 0.14 : spec.category === 'tank' ? 0.78 : 0.24,
    metalness: spec.isGolden ? 0.96 : spec.category === 'tank' ? 0.25 : 0.65,
    clearcoat: spec.category === 'car' || spec.category === 'bike' || spec.category === 'suv' ? 0.9 : 0.1,
    clearcoatRoughness: 0.15,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    emissive: spec.isNeon || spec.category === 'ufo' || spec.category === 'flyingbike' ? spec.accentColor : 0x000000,
    emissiveIntensity: spec.isNeon || spec.category === 'ufo' || spec.category === 'flyingbike' ? 1.4 : 0,
    roughness: 0.35,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.9,
    clearcoat: 1.0,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.15 });

  // ── BIKES / SCOOTER / CYCLE / FLYING BIKE ──
  if (spec.category === 'bike' || spec.category === 'scooter' || spec.category === 'cycle' || spec.category === 'flyingbike') {
    const r = spec.wheelRadius;
    const isBullet = spec.id === 'bullet';
    const wFront = makeWheel(r, 0.14, isBullet ? 0xe2e8f0 : 0x334155);
    wFront.position.set(0, r, spec.length * 0.38);
    const wRear = makeWheel(r, 0.16, isBullet ? 0xe2e8f0 : 0x334155);
    wRear.position.set(0, r, -spec.length * 0.36);
    group.add(wFront, wRear);
    wheels.push(wFront, wRear);

    // Frame / Engine block
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, spec.category === 'cycle' ? 0.12 : 0.42, spec.length * 0.55),
      accentMat
    );
    frame.position.set(0, r + 0.25, 0);
    frame.castShadow = true;
    group.add(frame);

    // Teardrop Fuel Tank (especially iconic for Bullet 350)
    const tank = new THREE.Mesh(
      new THREE.BoxGeometry(isBullet ? 0.38 : 0.32, isBullet ? 0.28 : 0.24, spec.category === 'scooter' ? 0.3 : 0.72),
      bodyMat
    );
    tank.position.set(0, r + 0.56, 0.12);
    tank.castShadow = true;
    group.add(tank);

    // Seat
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.12, 0.78),
      new THREE.MeshStandardMaterial({ color: isBullet ? 0x5c3317 : 0x18181b, roughness: 0.75 })
    );
    seat.position.set(0, r + 0.46, -0.34);
    group.add(seat);

    // Front forks + Handlebar + Headlamp
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, 0.08), chromeMat);
    fork.position.set(0, r + 0.38, spec.length * 0.28);
    fork.rotation.x = -0.32;
    group.add(fork);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.84, 8), chromeMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, r + 0.8, spec.length * 0.18);
    group.add(handle);

    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 12), headMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, r + 0.62, spec.length * 0.36);
    group.add(lamp);

    // Iconic Bullet chrome exhaust pipe
    if (spec.category !== 'cycle') {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 1.35, 10), chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(0.22, r + 0.04, -0.28);
      group.add(exhaust);
    }

    if (spec.category === 'flyingbike') {
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.07, 0.36), accentMat);
      wingL.position.set(0, r + 0.3, -0.15);
      group.add(wingL);
      const ab = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.1, 8), new THREE.MeshBasicMaterial({ color: 0x06b6d4 }));
      ab.rotation.x = -Math.PI / 2;
      ab.position.set(0, r + 0.3, -1.55);
      group.add(ab);
      afterburner = ab;
    }

    return { group, wheels, afterburner };
  }

  // ── AUTO RICKSHAW / E-RICKSHAW ──
  if (spec.category === 'rickshaw') {
    const r = spec.wheelRadius;
    const wf = makeWheel(r, 0.16);
    wf.position.set(0, r, 1.05);
    const wbl = makeWheel(r, 0.18);
    wbl.position.set(-0.62, r, -0.82);
    const wbr = makeWheel(r, 0.18);
    wbr.position.set(0.62, r, -0.82);
    group.add(wf, wbl, wbr);
    wheels.push(wf, wbl, wbr);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.65, 2.4), bodyMat);
    chassis.position.set(0, r + 0.36, -0.08);
    chassis.castShadow = true;
    group.add(chassis);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.24, 2.35), accentMat);
    canopy.position.set(0, 1.66, -0.12);
    canopy.castShadow = true;
    group.add(canopy);

    // Pillars
    [
      [-0.58, 0.72],
      [0.58, 0.72],
      [-0.58, -1.12],
      [0.58, -1.12],
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.96, 6), chromeMat);
      p.position.set(px, 1.2, pz);
      group.add(p);
    });

    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.06), glassMat);
    shield.position.set(0, 1.22, 0.85);
    group.add(shield);

    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), headMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, 0.68, 1.15);
    group.add(lamp);

    return { group, wheels };
  }

  // ── SPEED BOAT ──
  if (spec.category === 'boat') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.65, spec.length * 0.78), bodyMat);
    hull.position.set(0, 0.4, -0.3);
    hull.castShadow = true;
    group.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(spec.width * 0.72, 2.1, 4), bodyMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1, 1, 0.46);
    bow.position.set(0, 0.42, spec.length * 0.44);
    group.add(bow);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.width + 0.04, 0.18, spec.length * 0.72), accentMat);
    stripe.position.set(0, 0.56, -0.2);
    group.add(stripe);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.76, 0.48, 0.1), glassMat);
    wind.position.set(0, 0.96, 0.55);
    wind.rotation.x = -0.5;
    group.add(wind);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.76, 0.25, 2.2), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    deck.position.set(0, 0.78, -0.8);
    group.add(deck);
    return { group, wheels };
  }

  // ── FIGHTER JET / COMMERCIAL AIRLINER ──
  if (spec.category === 'jet' || spec.category === 'plane') {
    const isJet = spec.category === 'jet';
    const fuse = new THREE.Mesh(
      new THREE.CylinderGeometry(isJet ? 0.68 : 1.35, isJet ? 0.8 : 1.35, spec.length * 0.82, 14),
      bodyMat
    );
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = isJet ? 1.35 : 2.1;
    fuse.castShadow = true;
    group.add(fuse);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(isJet ? 0.68 : 1.35, isJet ? 2.8 : 3.2, 14), isJet ? accentMat : bodyMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, isJet ? 1.35 : 2.1, spec.length * 0.41 + (isJet ? 1.4 : 1.6));
    group.add(nose);

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(isJet ? 0.55 : 0.95, 12, 8), glassMat);
    cockpit.scale.set(0.85, 0.62, 1.85);
    cockpit.position.set(0, isJet ? 1.92 : 2.75, spec.length * 0.24);
    group.add(cockpit);

    const wings = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width, 0.16, isJet ? 3.2 : 2.6),
      isJet ? bodyMat : accentMat
    );
    wings.position.set(0, isJet ? 1.25 : 1.85, -0.4);
    wings.castShadow = true;
    group.add(wings);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, isJet ? 1.8 : 2.8, 2.0), accentMat);
    tailFin.position.set(0, isJet ? 2.4 : 3.8, -spec.length * 0.34);
    group.add(tailFin);

    const hStab = new THREE.Mesh(new THREE.BoxGeometry(isJet ? 3.4 : 5.2, 0.14, 1.3), bodyMat);
    hStab.position.set(0, isJet ? 1.4 : 2.2, -spec.length * 0.36);
    group.add(hStab);

    const ab = new THREE.Mesh(new THREE.ConeGeometry(isJet ? 0.45 : 0.65, 2.8, 10), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    ab.rotation.x = -Math.PI / 2;
    ab.position.set(0, isJet ? 1.35 : 2.1, -spec.length * 0.56);
    group.add(ab);
    afterburner = ab;

    // Landing gear wheels
    const gw = makeWheel(0.35, 0.2);
    gw.position.set(0, 0.35, spec.length * 0.28);
    const gl = makeWheel(0.35, 0.2);
    gl.position.set(-1.3, 0.35, -0.4);
    const gr = makeWheel(0.35, 0.2);
    gr.position.set(1.3, 0.35, -0.4);
    group.add(gw, gl, gr);
    wheels.push(gw, gl, gr);

    return { group, wheels, afterburner };
  }

  // ── ATTACK HELICOPTER ──
  if (spec.category === 'heli') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 3.8), bodyMat);
    body.position.set(0, 1.45, 0.2);
    body.castShadow = true;
    group.add(body);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.72, 1.45), glassMat);
    glass.position.set(0, 1.7, 1.55);
    group.add(glass);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 4.2), bodyMat);
    boom.position.set(0, 1.6, -3.1);
    group.add(boom);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.2, 0.8), accentMat);
    fin.position.set(0, 2.1, -5.0);
    group.add(fin);

    // Skids
    [-0.95, 0.95].forEach((x) => {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 8), chromeMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(x, 0.14, 0.2);
      group.add(skid);
    });

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 8), chromeMat);
    mast.position.set(0, 2.4, 0.1);
    group.add(mast);

    const rGroup = new THREE.Group();
    rGroup.position.set(0, 2.75, 0.1);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.28), accentMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 7.2), accentMat);
    rGroup.add(b1, b2);
    group.add(rGroup);
    rotor = rGroup;

    const trGroup = new THREE.Group();
    trGroup.position.set(0.25, 2.2, -5.0);
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.18), accentMat);
    trGroup.add(tb);
    group.add(trGroup);
    tailRotor = trGroup;

    return { group, wheels, rotor, tailRotor };
  }

  // ── ALIEN SPACESHIP UFO ──
  if (spec.category === 'ufo') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.58, 22), chromeMat);
    disc.position.y = 1.6;
    disc.castShadow = true;
    group.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.16, 10, 24), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.6;
    group.add(ring);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 16, 12), glassMat);
    dome.scale.set(1, 0.65, 1);
    dome.position.y = 1.95;
    group.add(dome);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 1.8, 1.4, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
    );
    beam.position.y = 0.7;
    group.add(beam);
    afterburner = beam;
    return { group, wheels, afterburner };
  }

  // ── ARMY TANK ──
  if (spec.category === 'tank') {
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x1e2022, roughness: 0.92 });
    [-1.25, 1.25].forEach((x) => {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.95, 5.8), treadMat);
      tread.position.set(x, 0.48, 0);
      tread.castShadow = true;
      group.add(tread);
    });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 5.6), bodyMat);
    hull.position.set(0, 0.95, 0);
    hull.castShadow = true;
    group.add(hull);
    const tGroup = new THREE.Group();
    tGroup.position.set(0, 1.75, 0);
    const tBody = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.75, 2.2), accentMat);
    tBody.castShadow = true;
    tGroup.add(tBody);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 10), chromeMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.08, 2.45);
    tGroup.add(barrel);
    group.add(tGroup);
    turret = tGroup;
    return { group, wheels, turret };
  }

  // ── CARS, SUVS, MONSTER TRUCK, BUS, CARGO TRUCK ──
  const r = spec.wheelRadius;
  const wOffX = spec.width * 0.48;
  const wOffZ = spec.length * 0.32;
  const wheelCoords: [number, number][] = [
    [-wOffX, wOffZ],
    [wOffX, wOffZ],
    [-wOffX, -wOffZ],
    [wOffX, -wOffZ],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const w = makeWheel(r, spec.category === 'truck' ? 0.45 : 0.28, spec.isGolden ? 0xfbbf24 : 0xd4d4d8);
    w.position.set(wx, r, wz);
    group.add(w);
    wheels.push(w);
  });

  const groundClear = r * 0.78 + (spec.id === 'monstertruck' ? 0.55 : 0.12);
  const lowerH = spec.category === 'truck' ? spec.height * 0.48 : spec.height * 0.44;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(spec.width, lowerH, spec.length), bodyMat);
  lower.position.set(0, groundClear + lowerH / 2, 0);
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  // Upper cabin
  const isTruck = spec.id === 'truck';
  const isBus = spec.id === 'bus';
  const cabLen = isBus ? spec.length * 0.94 : isTruck ? spec.length * 0.3 : spec.category === 'suv' ? spec.length * 0.68 : spec.length * 0.52;
  const cabH = spec.height * 0.48;
  const cabZ = isTruck ? spec.length * 0.3 : isBus ? 0 : -spec.length * 0.08;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.9, cabH, cabLen), isBus ? accentMat : bodyMat);
  cabin.position.set(0, groundClear + lowerH + cabH / 2 - 0.05, cabZ);
  cabin.castShadow = true;
  group.add(cabin);

  // Cargo container for truck
  if (isTruck) {
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 1.02, spec.height * 0.68, spec.length * 0.64),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.62 })
    );
    cargo.position.set(0, groundClear + lowerH + spec.height * 0.25, -spec.length * 0.18);
    cargo.castShadow = true;
    group.add(cargo);
  }

  // Windshield & rear glass
  const wind = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.84, cabH * 0.72, cabLen * 0.96), glassMat);
  wind.position.set(0, groundClear + lowerH + cabH * 0.45, cabZ);
  group.add(wind);

  // Sport car spoiler
  if (spec.category === 'car' && !spec.isTaxi) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 0.08, 0.32), accentMat);
    sp.position.set(0, groundClear + lowerH + 0.35, -spec.length * 0.44);
    group.add(sp);
  }

  // Headlights & Taillights
  [-spec.width * 0.34, spec.width * 0.34].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headMat);
    hl.position.set(hx, groundClear + lowerH * 0.56, spec.length * 0.5 + 0.02);
    group.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), tailMat);
    tl.position.set(hx, groundClear + lowerH * 0.56, -spec.length * 0.5 - 0.02);
    group.add(tl);
  });

  // Neon underglow strip
  if (spec.isNeon) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.18, 0.06, spec.length * 0.9),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
    );
    strip.position.y = 0.16;
    group.add(strip);
  }

  // Police lightbar
  if (spec.isPolice || spec.isAmbulance) {
    const barY = groundClear + lowerH + cabH + 0.08;
    const redL = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.18, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    redL.position.set(-0.28, barY, cabZ);
    const blueL = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.18, 0.28),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
    );
    blueL.position.set(0.28, barY, cabZ);
    group.add(redL, blueL);
    lightRed = redL;
    lightBlue = blueL;
  }

  // Taxi roof sign
  if (spec.isTaxi) {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.22, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x111827 })
    );
    sign.position.set(0, groundClear + lowerH + cabH + 0.1, cabZ);
    group.add(sign);
  }

  return { group, wheels, lightRed, lightBlue };
}

export function buildTRex(textures: ProceduralTextures, scale = 1.0): DinoRig {
  const group = new THREE.Group();
  const s = scale;
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.78 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0x84a955, roughness: 0.85 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5 * s, 9 * s),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.45 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  group.add(shadow);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.2 * s, 2.4 * s, 4.2 * s), skinMat);
  torso.position.set(0, 3.8 * s, 0);
  torso.castShadow = true;
  group.add(torso);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(1.9 * s, 1.2 * s, 3.6 * s), bellyMat);
  belly.position.set(0, 3.1 * s, 0.1 * s);
  group.add(belly);

  // Neck + Head + Jaw
  const neck = new THREE.Mesh(new THREE.BoxGeometry(1.3 * s, 2.2 * s, 1.6 * s), skinMat);
  neck.position.set(0, 5.2 * s, 2.2 * s);
  neck.rotation.x = 0.35;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(1.6 * s, 1.15 * s, 2.6 * s), skinMat);
  head.position.set(0, 6.2 * s, 3.4 * s);
  head.castShadow = true;
  group.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  [-0.78, 0.78].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.22 * s, 0.22 * s), eyeMat);
    eye.position.set(x * s, 6.45 * s, 3.1 * s);
    group.add(eye);
  });

  const jaw = new THREE.Group();
  jaw.position.set(0, 5.65 * s, 2.7 * s);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(1.3 * s, 0.45 * s, 2.1 * s), bellyMat);
  jawMesh.position.set(0, 0, 0.85 * s);
  jaw.add(jawMesh);
  group.add(jaw);

  // Tail
  const tail = new THREE.Group();
  tail.position.set(0, 3.9 * s, -2.0 * s);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(1.4 * s, 1.3 * s, 3.2 * s), skinMat);
  t1.position.set(0, -0.1 * s, -1.6 * s);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.8 * s, 0.75 * s, 2.8 * s), skinMat);
  t2.position.set(0, -0.25 * s, -4.1 * s);
  tail.add(t1, t2);
  group.add(tail);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const p = new THREE.Group();
    p.position.set(side * 1.15 * s, 2.8 * s, -0.4 * s);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.8 * s, 2.2 * s, 1.2 * s), skinMat);
    thigh.position.y = -1.0 * s;
    thigh.castShadow = true;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.7 * s, 1.8 * s), skinMat);
    foot.position.set(0, -2.45 * s, 0.35 * s);
    p.add(thigh, foot);
    group.add(p);
    return p;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return { group, leftLeg, rightLeg, tail, jaw };
}

export function buildHorse(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.78 });
  const mane = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 2.8),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.45 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.78, 1.9), coat);
  body.position.set(0, 1.35, 0);
  body.castShadow = true;
  g.add(body);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.48), coat);
  neck.position.set(0, 1.9, 0.85);
  neck.rotation.x = 0.42;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.78), coat);
  head.position.set(0, 2.25, 1.25);
  g.add(head);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.75, 0.2), mane);
  tail.position.set(0, 1.2, -1.0);
  g.add(tail);
  [
    [-0.26, 0.7],
    [0.26, 0.7],
    [-0.26, -0.7],
    [0.26, -0.7],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.0, 0.18), coat);
    leg.position.set(lx, 0.5, lz);
    leg.castShadow = true;
    g.add(leg);
  });
  return g;
}

export function buildDog(textures: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.82 });
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 1.3),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.42 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.92), fur);
  body.position.set(0, 0.52, 0);
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.42), fur);
  head.position.set(0, 0.76, 0.5);
  g.add(head);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.1), fur);
  tail.position.set(0, 0.74, -0.48);
  tail.rotation.x = -0.5;
  g.add(tail);
  [
    [-0.14, 0.32],
    [0.14, 0.32],
    [-0.14, -0.32],
    [0.14, -0.32],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), fur);
    leg.position.set(lx, 0.17, lz);
    g.add(leg);
  });
  return g;
}

export function buildChandrayaanRocket(textures: ProceduralTextures): {
  group: THREE.Group;
  flame: THREE.Group;
} {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.rocketLivery,
    roughness: 0.32,
    metalness: 0.35,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4, metalness: 0.2 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.8 });

  // Core LVM3 stage
  const core = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 22, 18), bodyMat);
  core.position.y = 14;
  core.castShadow = true;
  group.add(core);

  // Cryogenic upper stage + fairing
  const fairingBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.1, 3.2, 18), whiteMat);
  fairingBase.position.y = 26.6;
  group.add(fairingBase);
  const fairingBody = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 5.5, 18), whiteMat);
  fairingBody.position.y = 30.8;
  group.add(fairingBody);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6.2, 18), orangeMat);
  nose.position.y = 36.6;
  group.add(nose);

  // Two S200 strap-on solid rocket boosters
  [-3.25, 3.25].forEach((bx) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.2, 16, 14), whiteMat);
    b.position.set(bx, 11, 0);
    b.castShadow = true;
    group.add(b);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 1.8, 14), orangeMat);
    band.position.set(bx, 14, 0);
    group.add(band);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.9, 14), orangeMat);
    cap.position.set(bx, 20.45, 0);
    group.add(cap);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.05, 2.2, 12), darkMetal);
    nozzle.position.set(bx, 2.1, 0);
    group.add(nozzle);
  });

  // Core nozzle
  const coreNozzle = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.7, 2.8, 14), darkMetal);
  coreNozzle.position.y = 2.0;
  group.add(coreNozzle);

  // Dynamic Launch Flame Plume
  const flame = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  outer.rotation.x = Math.PI;
  outer.position.y = -7;
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 13, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 })
  );
  inner.rotation.x = Math.PI;
  inner.position.y = -5;
  flame.add(outer, inner);
  flame.visible = false;
  group.add(flame);

  return { group, flame };
}

export function buildMetroTrain(): THREE.Group {
  const train = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.4 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });

  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 14.5;
    const coach = new THREE.Group();
    coach.position.z = z;
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.1, 13.4), whiteMat);
    body.position.y = 1.85;
    coach.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.72, 13.45), blueMat);
    stripe.position.y = 1.25;
    coach.add(stripe);
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.9, 11.8), glassMat);
    win.position.y = 2.4;
    coach.add(win);
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.4, 5.5), new THREE.MeshStandardMaterial({ color: 0x94a3b8 }));
    ac.position.y = 3.55;
    coach.add(ac);
    train.add(coach);
  }
  return train;
}
