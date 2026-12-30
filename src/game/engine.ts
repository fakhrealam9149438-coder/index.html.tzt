import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { CHARACTERS, VEHICLE_SPECS, WEAPONS } from './data';
import { buildCharacter, buildDog, buildHorse, buildTRex, buildVehicle, CharacterRig, VehicleRig } from './models';
import { createProceduralTextures, createSkyGradientTexture, ProceduralTextures } from './textures';
import { CharacterId, GameMode, HudSnapshot, InputState, MinimapBlip, VehicleSpec, WeaponId } from './types';
import {
  AIRLINER_SPAWN,
  BOAT_SPAWN,
  buildOpenWorld,
  BULLET_SPAWN,
  JET_SPAWN,
  MANSION_HOME,
  ROCKET_PAD,
  SPACE_MOON_Y,
  WorldRefs,
} from './world';

interface ActiveVehicle {
  spec: VehicleSpec;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  isTraffic?: boolean;
  isPolice?: boolean;
  trafficDir?: number;
  trafficAxis?: 'x' | 'z';
  trafficLane?: number;
  health: number;
  destroyed: boolean;
  respawnTimer: number;
  blastVelY?: number;
}

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  weapon: WeaponId;
}

interface ExplosionFx {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface Companion {
  group: THREE.Group;
  kind: 'guard' | 'trex' | 'horse' | 'dog';
  offsetX: number;
  offsetZ: number;
  phase: number;
}

const _camTargetPos = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();

const STORAGE_CASH_KEY = 'desi_ow_cash_v1';
const STORAGE_WEAPONS_KEY = 'desi_ow_weapons_v1';

export class DesiWorldEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextures;
  private skyTexCache: Record<string, THREE.CanvasTexture> = {};
  private world: WorldRefs;
  private audio = new SoundEngine();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;
  private hudTimer = 0;
  private simTime = 0;

  // Player state
  private characterId: CharacterId = 'rocky';
  private playerRig: CharacterRig;
  private px = MANSION_HOME.x;
  private py = MANSION_HOME.y;
  private pz = MANSION_HOME.z;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pYaw = Math.PI * 0.5; // Facing east toward Main Avenue & road
  private onGround = true;
  private walkPhase = 0;

  // Vehicle & Rocket state
  private vehicles: ActiveVehicle[] = [];
  private activeVehicle: ActiveVehicle | null = null;
  private rocketLaunched = false;
  private rocketBoarding = false;
  private rocketAlt = 0;
  private rocketVel = 0;

  // Combat, Weapons & FX
  private cash = 12500;
  private weaponId: WeaponId = 'pistol';
  private ownedWeapons: WeaponId[] = ['pistol'];
  private fireCooldown = 0;
  private projectiles: Projectile[] = [];
  private explosions: ExplosionFx[] = [];
  private lightningMesh: THREE.Mesh;
  private lightningTimer = 0;
  private snapRingMesh: THREE.Mesh;
  private snapRingAge = 99;
  private webLineMesh: THREE.Line;
  private webLineTimer = 0;

  // Companions
  private companions: Companion[] = [];

  // Modes & Cheats
  private mode: GameMode = 'city';
  private isNight = false;
  private wantedStars = 0;
  private health = 100;
  private infiniteHealth = false;
  private flyMode = false;
  private moonGravity = false;
  private slowMotion = false;
  private turboSpeed = false;
  private ghostMode = false;
  private snowfallCheat = false;
  private toastMsg: string | null = null;
  private toastTimer = 0;

  // Camera drag / look offset
  private camYawOffset = 0;
  private isDragging = false;
  private lastPointerX = 0;
  private camShake = 0;

  public input: InputState = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    fire: false,
    horn: false,
    ascend: false,
    descend: false,
  };

  private hornLatch = false;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // Load saved cash & weapons safely
    try {
      const savedCash = localStorage.getItem(STORAGE_CASH_KEY);
      if (savedCash !== null) {
        const parsed = parseInt(savedCash, 10);
        if (!Number.isNaN(parsed) && parsed >= 0) this.cash = parsed;
      }
      const savedW = localStorage.getItem(STORAGE_WEAPONS_KEY);
      if (savedW) {
        const arr = JSON.parse(savedW);
        if (Array.isArray(arr) && arr.length > 0) this.ownedWeapons = arr;
      }
    } catch {
      // ignore storage errors
    }

    // Detect software WebGL (for render cost only)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x9bd0f5, 0.0028);
    this.scene.fog = this.fog;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.4, 650);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.8));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Handle context loss gracefully
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    // Studio RoomEnvironment reflection for metallic cars, Bullet chrome, golden supercar
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Lighting rig (warm sun + cool sky hemisphere)
    this.hemiLight = new THREE.HemisphereLight(0xbbe0ff, 0x6b5b47, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    this.sunLight.position.set(55, 95, 45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    const d = 65;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Procedural Textures & World
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.skyTexCache = {
      city: createSkyGradientTexture('#1e64b7', '#67b0e8', '#d9eefc'),
      snow: createSkyGradientTexture('#587594', '#9cb4cb', '#e2ebf4'),
      mountain: createSkyGradientTexture('#225c9b', '#6cb2d8', '#cfe8da'),
      night: createSkyGradientTexture('#050914', '#0f1b33', '#1e2f4f'),
      space: createSkyGradientTexture('#000000', '#03050a', '#070b18'),
    };
    this.scene.background = this.skyTexCache.city;

    this.world = buildOpenWorld(this.textures);
    this.scene.add(this.world.group);

    // Player character
    this.playerRig = buildCharacter(this.characterId, this.textures);
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.scene.add(this.playerRig.group);

    // Superpower FX meshes
    this.lightningMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 1.8, 120, 8),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.95 })
    );
    this.lightningMesh.visible = false;
    this.scene.add(this.lightningMesh);

    this.snapRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(1, 3.2, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.snapRingMesh.rotation.x = -Math.PI / 2;
    this.snapRingMesh.visible = false;
    this.scene.add(this.snapRingMesh);

    const webGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.webLineMesh = new THREE.Line(webGeo, new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 2 }));
    this.webLineMesh.visible = false;
    this.scene.add(this.webLineMesh);

    // Spawn key hero vehicles + traffic + police
    this.spawnInitialVehicles();

    // Immediate crisp camera framing behind Rocky inside his mansion looking at garage Bullet & main gate
    this.camera.position.set(this.px - 9, this.py + 5.2, this.pz - 1);
    this.camera.lookAt(this.px + 6, this.py + 2, this.pz + 4);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    this.emitHud();
    this.tick();
  }

  private saveProgress() {
    try {
      localStorage.setItem(STORAGE_CASH_KEY, String(Math.floor(this.cash)));
      localStorage.setItem(STORAGE_WEAPONS_KEY, JSON.stringify(this.ownedWeapons));
    } catch {
      // ignore storage errors
    }
  }

  private spawnVehicle(spec: VehicleSpec, x: number, y: number, z: number, yaw: number, opts?: Partial<ActiveVehicle>): ActiveVehicle {
    const rig = buildVehicle(spec, this.textures);
    rig.group.position.set(x, y, z);
    rig.group.rotation.y = yaw;
    this.scene.add(rig.group);
    const v: ActiveVehicle = {
      spec,
      rig,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      pitch: 0,
      roll: 0,
      speed: 0,
      health: spec.category === 'tank' ? 350 : 100,
      destroyed: false,
      respawnTimer: 0,
      ...opts,
    };
    this.vehicles.push(v);
    return v;
  }

  private spawnInitialVehicles() {
    // Rocky's custom Bullet 350 parked right inside his covered garage!
    this.spawnVehicle(VEHICLE_SPECS['2001'], BULLET_SPAWN.x, 0.2, BULLET_SPAWN.z, Math.PI * 0.5);
    // Bonus Thar 4x4 parked on Mansion driveway
    this.spawnVehicle(VEHICLE_SPECS['1002'], -16, 0.2, 8, Math.PI * 0.5);
    // Fighter Jet & Commercial Airliner on the runway
    this.spawnVehicle(VEHICLE_SPECS['3004'], JET_SPAWN.x, 0.2, JET_SPAWN.z, 0);
    this.spawnVehicle(VEHICLE_SPECS['3005'], AIRLINER_SPAWN.x, 0.2, AIRLINER_SPAWN.z, Math.PI);
    // Drivable Speed Boat waiting at the Ocean Pier
    this.spawnVehicle(VEHICLE_SPECS['3007'], BOAT_SPAWN.x, 0.0, BOAT_SPAWN.z, Math.PI * 0.5);

    // Moving Indian Traffic Cars along Main Avenue & Cross Avenue
    const trafficSpecs = [
      VEHICLE_SPECS['1014'], // Taxi
      VEHICLE_SPECS['2008'], // Auto Rickshaw
      VEHICLE_SPECS['1003'], // Scorpio
      VEHICLE_SPECS['1001'], // Supercar
      VEHICLE_SPECS['3001'], // City Bus
      VEHICLE_SPECS['1004'], // Fortuner
      VEHICLE_SPECS['1015'], // Ambulance
      VEHICLE_SPECS['1012'], // Neon Drift
    ];
    trafficSpecs.forEach((sp, i) => {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir = i % 4 < 2 ? 1 : -1;
      if (axis === 'z') {
        const lane = dir > 0 ? 4.2 : -4.2;
        const z = -100 + i * 30;
        this.spawnVehicle(sp, lane, 0.15, z, dir > 0 ? 0 : Math.PI, {
          isTraffic: true,
          trafficAxis: 'z',
          trafficDir: dir,
          trafficLane: lane,
        });
      } else {
        const lane = dir > 0 ? -24 + 3.8 : -24 - 3.8;
        const x = -90 + i * 26;
        this.spawnVehicle(sp, x, 0.15, lane, dir > 0 ? Math.PI / 2 : -Math.PI / 2, {
          isTraffic: true,
          trafficAxis: 'x',
          trafficDir: dir,
          trafficLane: lane,
        });
      }
    });

    // Two patrolling Police SUVs
    this.spawnVehicle(VEHICLE_SPECS['1009'], 4.2, 0.15, -35, 0, {
      isTraffic: true,
      isPolice: true,
      trafficAxis: 'z',
      trafficDir: 1,
      trafficLane: 4.2,
    });
    this.spawnVehicle(VEHICLE_SPECS['1009'], -4.2, 0.15, 58, Math.PI, {
      isTraffic: true,
      isPolice: true,
      trafficAxis: 'z',
      trafficDir: -1,
      trafficLane: -4.2,
    });
  }

  public unlockAudio() {
    this.audio.unlock();
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.emitHud();
    return next;
  }

  public showToast(msg: string, duration = 2.4) {
    this.toastMsg = msg;
    this.toastTimer = duration;
    this.emitHud();
  }

  public setCharacter(id: CharacterId) {
    this.characterId = id;
    const oldVisible = this.playerRig.group.visible;
    this.scene.remove(this.playerRig.group);
    this.playerRig = buildCharacter(id, this.textures);
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.y = this.pYaw;
    this.playerRig.group.visible = oldVisible;
    this.scene.add(this.playerRig.group);
    const def = CHARACTERS.find((c) => c.id === id);
    if (def?.canFlyNative) {
      this.flyMode = true;
    }
    this.showToast(`Switched to ${def?.name || id}`);
  }

  public cycleCharacter() {
    const idx = CHARACTERS.findIndex((c) => c.id === this.characterId);
    const next = CHARACTERS[(idx + 1) % CHARACTERS.length];
    this.setCharacter(next.id);
  }

  public buyOrEquipWeapon(id: WeaponId): boolean {
    const def = WEAPONS.find((w) => w.id === id);
    if (!def) return false;
    if (this.ownedWeapons.includes(id)) {
      this.weaponId = id;
      this.showToast(`Equipped ${def.name}`);
      return true;
    }
    if (this.cash < def.price) {
      this.showToast(`Need ₹${def.price.toLocaleString('en-IN')} for ${def.name}`);
      return false;
    }
    this.cash -= def.price;
    this.ownedWeapons.push(id);
    this.weaponId = id;
    this.saveProgress();
    this.audio.playCash();
    this.showToast(`Bought & Equipped ${def.name}!`);
    return true;
  }

  public setMode(mode: GameMode) {
    this.mode = mode;
    if (mode === 'city') {
      this.isNight = false;
      this.world.snowPoints.visible = this.snowfallCheat;
      this.world.starPoints.visible = false;
      if (this.py > SPACE_MOON_Y - 40) {
        this.teleport(MANSION_HOME.x, MANSION_HOME.y, MANSION_HOME.z);
      }
      this.showToast('City Mode · Daytime India');
    } else if (mode === 'snow') {
      this.isNight = false;
      this.world.snowPoints.visible = true;
      this.world.starPoints.visible = false;
      if (this.py > SPACE_MOON_Y - 40) {
        this.teleport(0, 0.2, -35);
      }
      this.showToast('Snow Mode · Snowfall Active');
    } else if (mode === 'mountain') {
      this.isNight = false;
      this.world.snowPoints.visible = false;
      this.world.starPoints.visible = false;
      const my = this.world.groundHeightAt(-10, -165);
      this.teleport(-10, my + 0.5, -165);
      this.showToast('Mountain Mode · Green Hills & Peaks');
    } else if (mode === 'space') {
      this.world.snowPoints.visible = false;
      this.world.starPoints.visible = true;
      this.flyMode = true;
      this.moonGravity = true;
      this.rocketBoarding = false;
      this.teleport(0, SPACE_MOON_Y + 0.5, 0);
      this.showToast('Space Mode · Moon Surface & Low Gravity');
    }
    this.applyAtmosphere();
    this.emitHud();
  }

  private applyAtmosphere() {
    const inSpace = this.mode === 'space' || this.py > 145;
    if (inSpace) {
      this.scene.background = this.skyTexCache.space;
      this.fog.color.setHex(0x040712);
      this.fog.density = 0.0014;
      this.sunLight.intensity = 1.85;
      this.sunLight.color.setHex(0xf8fafc);
      this.hemiLight.intensity = 0.55;
      this.world.starPoints.visible = true;
      this.world.buildingEmissiveMats.forEach((m) => (m.emissiveIntensity = 0.85));
      return;
    }

    this.world.starPoints.visible = false;
    if (this.isNight) {
      this.scene.background = this.skyTexCache.night;
      this.fog.color.setHex(0x101c34);
      this.fog.density = 0.0038;
      this.sunLight.intensity = 0.52;
      this.sunLight.color.setHex(0x93c5fd);
      this.hemiLight.intensity = 0.42;
      this.world.buildingEmissiveMats.forEach((m) => (m.emissiveIntensity = 1.25));
    } else if (this.mode === 'snow') {
      this.scene.background = this.skyTexCache.snow;
      this.fog.color.setHex(0xcbd9e6);
      this.fog.density = 0.0046;
      this.sunLight.intensity = 1.35;
      this.sunLight.color.setHex(0xf1f5f9);
      this.hemiLight.intensity = 0.9;
      this.world.buildingEmissiveMats.forEach((m) => (m.emissiveIntensity = 0.25));
    } else if (this.mode === 'mountain') {
      this.scene.background = this.skyTexCache.mountain;
      this.fog.color.setHex(0xa6cde0);
      this.fog.density = 0.0022;
      this.sunLight.intensity = 1.75;
      this.sunLight.color.setHex(0xfff4dd);
      this.hemiLight.intensity = 0.85;
      this.world.buildingEmissiveMats.forEach((m) => (m.emissiveIntensity = 0.15));
    } else {
      this.scene.background = this.skyTexCache.city;
      this.fog.color.setHex(0x9fd1f5);
      this.fog.density = 0.0026;
      this.sunLight.intensity = 1.65;
      this.sunLight.color.setHex(0xfff1d6);
      this.hemiLight.intensity = 0.78;
      this.world.buildingEmissiveMats.forEach((m) => (m.emissiveIntensity = 0.2));
    }
  }

  public teleport(x: number, y: number, z: number) {
    if (this.activeVehicle) {
      this.activeVehicle.x = x;
      this.activeVehicle.y = y;
      this.activeVehicle.z = z;
      this.activeVehicle.vx = 0;
      this.activeVehicle.vy = 0;
      this.activeVehicle.vz = 0;
      this.activeVehicle.speed = 0;
      this.activeVehicle.rig.group.position.set(x, y, z);
    }
    this.px = x;
    this.py = y;
    this.pz = z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.playerRig.group.position.set(x, y, z);
  }

  public toggleFlyMode() {
    this.flyMode = !this.flyMode;
    this.pvy = this.flyMode ? 8 : 0;
    this.showToast(this.flyMode ? 'Fly Mode ON (Hold Gas/Space to soar)' : 'Fly Mode OFF');
    this.emitHud();
  }

  public triggerThunder() {
    this.audio.unlock();
    this.audio.playThunder();
    const tx = this.px + Math.sin(this.pYaw) * 14;
    const tz = this.pz + Math.cos(this.pYaw) * 14;
    this.lightningMesh.position.set(tx, this.py + 58, tz);
    this.lightningMesh.visible = true;
    this.lightningTimer = 0.35;
    this.camShake = 0.9;
    this.spawnExplosion(tx, this.py + 1.2, tz, 11);

    let blasted = 0;
    this.vehicles.forEach((v) => {
      if (v === this.activeVehicle || v.destroyed) return;
      const dist = Math.hypot(v.x - tx, v.z - tz);
      if (dist < 28) {
        this.blastVehicle(v);
        blasted++;
      }
    });
    this.showToast(blasted > 0 ? `Thor Lightning! Blasted ${blasted} (+₹${blasted * 500})` : 'Thor Lightning Strike!');
  }

  public triggerThanosSnap() {
    this.audio.unlock();
    this.audio.playSnap();
    this.snapRingMesh.position.set(this.px, this.py + 0.6, this.pz);
    this.snapRingAge = 0;
    this.snapRingMesh.visible = true;
    this.camShake = 1.2;

    let count = 0;
    this.vehicles.forEach((v) => {
      if (v === this.activeVehicle || v.destroyed) return;
      const dist = Math.hypot(v.x - this.px, v.z - this.pz);
      if (dist < 58) {
        v.blastVelY = 22 + Math.random() * 14;
        this.blastVehicle(v);
        count++;
      }
    });
    this.showToast(count > 0 ? `Thanos Snap! ${count} blasted (+₹${count * 500})` : 'Thanos Snap! Shockwave Unleashed');
  }

  public triggerWebJump() {
    this.audio.unlock();
    this.audio.playWebJump();
    const wx = this.px + Math.sin(this.pYaw) * 26;
    const wz = this.pz + Math.cos(this.pYaw) * 26;
    const pts = this.webLineMesh.geometry.attributes.position as THREE.BufferAttribute;
    pts.setXYZ(0, this.px, this.py + 1.5, this.pz);
    pts.setXYZ(1, wx, this.py + 28, wz);
    pts.needsUpdate = true;
    this.webLineMesh.visible = true;
    this.webLineTimer = 0.45;
    this.pvy = 24;
    this.pvx = Math.sin(this.pYaw) * 32;
    this.pvz = Math.cos(this.pYaw) * 32;
    this.onGround = false;
    this.showToast('Web Jump!');
  }

  public launchChandrayaan() {
    this.audio.unlock();
    this.audio.playRocketLaunch();
    this.rocketLaunched = true;
    this.rocketBoarding = true;
    this.rocketVel = 8;
    this.rocketAlt = 0;
    this.world.rocketFlame.visible = true;
    this.activeVehicle = null;
    this.playerRig.group.visible = false;
    this.camShake = 1.4;
    this.showToast('Chandrayaan-3 Liftoff! Heading to Space!');
  }

  public handleEnterExit() {
    this.audio.unlock();
    if (this.rocketBoarding) {
      this.rocketBoarding = false;
      this.playerRig.group.visible = true;
      this.showToast('Exited Rocket');
      return;
    }

    if (this.activeVehicle) {
      const v = this.activeVehicle;
      this.activeVehicle = null;
      this.px = v.x - Math.cos(v.yaw) * (v.spec.width * 0.9 + 1.4);
      this.pz = v.z + Math.sin(v.yaw) * (v.spec.width * 0.9 + 1.4);
      this.py = Math.max(v.y, this.currentFloorY(this.px, this.pz, v.y)) + 0.1;
      this.pYaw = v.yaw;
      this.playerRig.group.position.set(this.px, this.py, this.pz);
      this.playerRig.group.visible = true;
      this.showToast(`Exited ${v.spec.name}`);
      this.emitHud();
      return;
    }

    // Near Chandrayaan-3 launch pad? Board & Launch!
    const dRocket = Math.hypot(this.px - ROCKET_PAD.x, this.pz - ROCKET_PAD.z);
    if (dRocket < 18 && !this.rocketLaunched && this.py < 40) {
      this.launchChandrayaan();
      return;
    }

    // Find nearest vehicle
    let best: ActiveVehicle | null = null;
    let bestD = 9.5;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = Math.hypot(v.x - this.px, v.z - this.pz);
      if (d < bestD && Math.abs(v.y - this.py) < 6.5) {
        bestD = d;
        best = v;
      }
    }
    if (best) {
      this.activeVehicle = best;
      best.isTraffic = false;
      this.playerRig.group.visible = false;
      this.showToast(`Entered ${best.spec.name}`);
      this.emitHud();
    } else {
      this.showToast('Move closer to a vehicle or Rocket');
    }
  }

  public executeCheat(rawCode: string): { ok: boolean; message: string } {
    const code = rawCode.trim();
    this.audio.unlock();

    // 1. Vehicle spawn cheats (1001–1015, 2001–2010, 3001–3008, 3010)
    if (VEHICLE_SPECS[code]) {
      const spec = VEHICLE_SPECS[code];
      const sx = this.px + Math.sin(this.pYaw) * 6.5;
      const sz = this.pz + Math.cos(this.pYaw) * 6.5;
      const sy = spec.isBoat && this.world.isWaterAt(sx, sz) ? 0.1 : Math.max(this.py, this.currentFloorY(sx, sz, this.py)) + 0.3;
      const v = this.spawnVehicle(spec, sx, sy, sz, this.pYaw);
      // Automatically enter spawned vehicle for snappy mobile fun
      this.activeVehicle = v;
      this.playerRig.group.visible = false;
      this.audio.playCash();
      this.showToast(`Spawned ${spec.name}!`);
      return { ok: true, message: `Spawned ${spec.name}` };
    }

    // 2. Special codes
    switch (code) {
      case '3009':
        this.teleport(ROCKET_PAD.x - 10, ROCKET_PAD.y, ROCKET_PAD.z - 12);
        this.rocketLaunched = false;
        this.rocketAlt = 0;
        this.world.rocketGroup.position.copy(ROCKET_PAD);
        this.launchChandrayaan();
        return { ok: true, message: 'Chandrayaan-3 Launching to Space!' };
      case '4001':
        this.setCharacter('ironman');
        return { ok: true, message: 'Iron Man Activated' };
      case '4002':
        this.setCharacter('hulk');
        return { ok: true, message: 'Hulk (Giant 1.7x) Activated' };
      case '4003':
        this.setCharacter('rocky');
        return { ok: true, message: 'Rocky Activated' };
      case '4004':
        this.setCharacter('spiderman');
        return { ok: true, message: 'Spider-Man Activated' };
      case '4005':
        this.setCharacter('thor');
        return { ok: true, message: 'Thor Activated' };
      case '4006':
        this.setCharacter('doom');
        return { ok: true, message: 'Dr. Doom Activated' };
      case '4007':
        for (let i = 0; i < 3; i++) {
          const rig = buildCharacter('rocky', this.textures);
          rig.group.position.set(this.px + (i - 1) * 2.5, this.py, this.pz - 3);
          this.scene.add(rig.group);
          this.companions.push({ group: rig.group, kind: 'guard', offsetX: (i - 1) * 2.8, offsetZ: -2.8, phase: i * 1.4 });
        }
        this.showToast('Bodyguard Squad Deployed!');
        return { ok: true, message: 'Bodyguard Squad Spawned' };
      case '4008': {
        const dRig = buildTRex(this.textures, 0.9);
        dRig.group.position.set(this.px + 6, this.py, this.pz + 6);
        this.scene.add(dRig.group);
        this.companions.push({ group: dRig.group, kind: 'trex', offsetX: 6.5, offsetZ: -5.5, phase: 0 });
        this.showToast('Companion T-Rex Spawned!');
        return { ok: true, message: 'T-Rex Dinosaur Spawned' };
      }
      case '4009': {
        const h = buildHorse(this.textures);
        h.position.set(this.px + 3, this.py, this.pz + 3);
        this.scene.add(h);
        this.companions.push({ group: h, kind: 'horse', offsetX: 3.2, offsetZ: -2.2, phase: 0.7 });
        this.showToast('Horse Companion Spawned!');
        return { ok: true, message: 'Horse Spawned' };
      }
      case '4010': {
        const dog = buildDog(this.textures);
        dog.position.set(this.px + 2, this.py, this.pz + 2);
        this.scene.add(dog);
        this.companions.push({ group: dog, kind: 'dog', offsetX: -2.2, offsetZ: -1.8, phase: 1.9 });
        this.showToast('Pet Dog Spawned!');
        return { ok: true, message: 'Pet Dog Spawned' };
      }
      case '5001':
        this.toggleFlyMode();
        return { ok: true, message: this.flyMode ? 'Fly Mode ON' : 'Fly Mode OFF' };
      case '5002':
        this.pvy = 22;
        this.onGround = false;
        this.showToast('Super Jump!');
        return { ok: true, message: 'Super Jump Activated' };
      case '5003':
        this.moonGravity = !this.moonGravity;
        this.showToast(this.moonGravity ? 'Moon Gravity ON' : 'Earth Gravity Restored');
        return { ok: true, message: this.moonGravity ? 'Moon Gravity ON' : 'Moon Gravity OFF' };
      case '5004':
        this.triggerThanosSnap();
        return { ok: true, message: 'Thanos Snap Executed!' };
      case '5005':
        this.triggerThunder();
        return { ok: true, message: 'Thor Lightning Strike!' };
      case '5006':
        this.triggerWebJump();
        return { ok: true, message: 'Web Jump Executed!' };
      case '5007':
        this.slowMotion = !this.slowMotion;
        this.showToast(this.slowMotion ? 'Slow Motion ON' : 'Normal Speed');
        return { ok: true, message: this.slowMotion ? 'Slow Motion ON' : 'Slow Motion OFF' };
      case '5008':
        this.turboSpeed = !this.turboSpeed;
        this.showToast(this.turboSpeed ? 'Turbo Speed 1.7x ON!' : 'Turbo Speed OFF');
        return { ok: true, message: this.turboSpeed ? 'Turbo Speed ON' : 'Turbo Speed OFF' };
      case '5009':
        this.ghostMode = !this.ghostMode;
        this.showToast(this.ghostMode ? 'Ghost Mode ON (Pass through walls)' : 'Ghost Mode OFF');
        return { ok: true, message: this.ghostMode ? 'Ghost Mode ON' : 'Ghost Mode OFF' };
      case '5010':
        this.infiniteHealth = !this.infiniteHealth;
        this.health = 100;
        this.showToast(this.infiniteHealth ? 'Infinite Health ON' : 'Infinite Health OFF');
        return { ok: true, message: this.infiniteHealth ? 'Infinite Health ON' : 'Infinite Health OFF' };
      case '6001':
        this.wantedStars = 0;
        this.showToast('Police Wanted Level Cleared!');
        return { ok: true, message: 'Wanted Cleared' };
      case '6002':
        this.wantedStars = 5;
        this.showToast('Max 5-Star Police Alert!');
        return { ok: true, message: '5-Star Wanted Activated' };
      case '6003':
        this.isNight = !this.isNight;
        this.applyAtmosphere();
        this.showToast(this.isNight ? 'Night Mode ON' : 'Day Mode ON');
        return { ok: true, message: this.isNight ? 'Night Mode' : 'Day Mode' };
      case '6004':
        this.snowfallCheat = !this.snowfallCheat;
        this.world.snowPoints.visible = this.snowfallCheat || this.mode === 'snow';
        this.showToast(this.snowfallCheat ? 'Snowfall Weather ON' : 'Snowfall Weather OFF');
        return { ok: true, message: this.snowfallCheat ? 'Snowfall ON' : 'Snowfall OFF' };
      case '6005':
        this.mode = 'city';
        this.moonGravity = false;
        this.flyMode = false;
        this.rocketBoarding = false;
        this.playerRig.group.visible = !this.activeVehicle;
        this.applyAtmosphere();
        this.teleport(MANSION_HOME.x, MANSION_HOME.y, MANSION_HOME.z);
        this.showToast('Teleported to Rocky’s Mansion!');
        return { ok: true, message: 'Reset to Mansion Home' };
      case '9999':
        this.cash += 50000;
        this.saveProgress();
        this.audio.playCash();
        this.showToast('+₹50,000 Cash Credited!');
        return { ok: true, message: '+₹50,000 Added!' };
      default:
        this.showToast(`Invalid Cheat Code: ${code}`);
        return { ok: false, message: 'Invalid code' };
    }
  }

  public fireWeapon() {
    if (this.fireCooldown > 0) return;
    this.audio.unlock();
    const def = WEAPONS.find((w) => w.id === this.weaponId) || WEAPONS[0];
    this.fireCooldown = def.fireRate;
    this.audio.playWeapon(def.id);

    const originX = this.activeVehicle ? this.activeVehicle.x : this.px;
    const originY = (this.activeVehicle ? this.activeVehicle.y : this.py) + 1.5;
    const originZ = this.activeVehicle ? this.activeVehicle.z : this.pz;
    const yaw = this.activeVehicle ? this.activeVehicle.yaw : this.pYaw;

    const sx = originX + Math.sin(yaw) * 2.2;
    const sz = originZ + Math.cos(yaw) * 2.2;

    const geo =
      def.id === 'laser'
        ? new THREE.CylinderGeometry(0.14, 0.14, 3.2, 6)
        : def.id === 'rpg'
        ? new THREE.CylinderGeometry(0.22, 0.24, 1.8, 8)
        : new THREE.SphereGeometry(0.18, 6, 6);
    if (def.id === 'laser' || def.id === 'rpg') {
      geo.rotateX(Math.PI / 2);
    }
    const mat = new THREE.MeshBasicMaterial({ color: def.color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(sx, originY, sz);
    mesh.rotation.y = yaw;
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      x: sx,
      y: originY,
      z: sz,
      vx: Math.sin(yaw) * def.speed,
      vy: 0,
      vz: Math.cos(yaw) * def.speed,
      life: 2.2,
      weapon: def.id,
    });
  }

  private spawnExplosion(x: number, y: number, z: number, maxScale = 7) {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 })
    );
    sphere.position.set(x, y, z);
    this.scene.add(sphere);
    this.explosions.push({ mesh: sphere, age: 0, maxAge: 0.55, maxScale });
  }

  private blastVehicle(v: ActiveVehicle) {
    if (v.destroyed) return;
    v.destroyed = true;
    v.respawnTimer = 14;
    v.rig.group.visible = false;
    this.audio.playExplosion(1.1);
    this.spawnExplosion(v.x, v.y + 1.4, v.z, 8.5);
    this.cash += 500;
    this.saveProgress();
    if (this.wantedStars < 5 && Math.random() < 0.55) {
      this.wantedStars = Math.min(5, this.wantedStars + 1);
    }
    this.showToast('BOOM! +₹500');
  }

  private currentFloorY(x: number, z: number, currentY: number): number {
    // Space Moon deck
    if (currentY > SPACE_MOON_Y - 35 || this.mode === 'space') {
      const d = Math.hypot(x, z);
      if (d < 168) return SPACE_MOON_Y;
    }
    if (this.world.isWaterAt(x, z)) {
      return -0.2;
    }
    return this.world.groundHeightAt(x, z);
  }

  private isCollidingWall(x: number, z: number, y: number): boolean {
    if (this.ghostMode || y > 20) return false;
    for (const c of this.world.colliders) {
      if (y < c.maxY && x > c.minX - 0.8 && x < c.maxX + 0.8 && z > c.minZ - 0.8 && z < c.maxZ + 0.8) {
        return true;
      }
    }
    return false;
  }

  private getZoneLabel(): string {
    if (this.py > 140 || this.mode === 'space') return 'Moon · Space Zone';
    if (this.px > -50 && this.px < -5 && this.pz > -10 && this.pz < 38) return "Rocky's Mansion";
    if (Math.hypot(this.px, this.pz + 95) < 35) return 'India Gate';
    if (this.px > 8 && this.px < 36 && this.pz > -15 && this.pz < 48) return 'Indian Market';
    if (this.px > 48 && this.px < 82 && this.pz > 82 && this.pz < 215) return 'Airport Runway';
    if (this.px > 82 && this.px < 138 && this.pz > 92 && this.pz < 146) return 'ISRO Launch Pad';
    if (this.px > 148) return 'Arabian Sea';
    if (this.px < -52 && this.pz > 88) return 'Jurassic Park';
    if (this.pz < -130) return 'Himalaya Peaks';
    return 'New Delhi City';
  }

  private tick = () => {
    if (this.disposed) return;

    const rawDt = Math.min(0.05, this.clock.getDelta());
    const dt = rawDt * (this.slowMotion ? 0.35 : 1.0);
    this.simTime += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= rawDt;
      if (this.toastTimer <= 0) this.toastMsg = null;
    }

    if (this.fireCooldown > 0) this.fireCooldown -= rawDt;
    if (this.input.fire && !this.rocketBoarding) {
      this.fireWeapon();
    }

    if (this.input.horn && !this.hornLatch) {
      this.hornLatch = true;
      this.audio.unlock();
      this.audio.playHorn();
    } else if (!this.input.horn) {
      this.hornLatch = false;
    }

    // Update animated world props (Ocean waves, Metro train, Dinosaurs, Pickups, Snow, Earth)
    this.updateWorldAnimations(dt);

    // Update Rocket Launch sequence
    if (this.rocketLaunched) {
      this.rocketVel = Math.min(48, this.rocketVel + dt * 14);
      this.rocketAlt += this.rocketVel * dt;
      this.world.rocketGroup.position.y = ROCKET_PAD.y + this.rocketAlt;
      this.world.rocketFlame.scale.y = 0.8 + Math.random() * 0.45;
      if (this.rocketBoarding) {
        this.px = ROCKET_PAD.x;
        this.py = ROCKET_PAD.y + this.rocketAlt + 18;
        this.pz = ROCKET_PAD.z;
        if (this.rocketAlt > 195) {
          this.setMode('space');
          this.rocketBoarding = false;
          this.playerRig.group.visible = true;
        }
      }
    }

    // Update player OR active vehicle
    if (!this.rocketBoarding) {
      if (this.activeVehicle) {
        this.updateDrivenVehicle(this.activeVehicle, dt);
      } else {
        this.updatePlayerOnFoot(dt);
      }
    }

    // Update AI Traffic & Police
    this.updateTraffic(dt);

    // Update Companions
    this.updateCompanions(dt);

    // Update Projectiles & Explosions
    this.updateProjectiles(dt);
    this.updateFx(rawDt);

    // Update Camera smoothly
    this.updateCamera(rawDt);

    // Keep shadow map frustum tightly centered on player
    this.sunLight.position.set(this.px + 50, this.py + 85, this.pz + 42);
    this.sunLight.target.position.set(this.px, this.py, this.pz);

    // Engine Audio
    if (this.activeVehicle) {
      const spRatio = Math.abs(this.activeVehicle.speed) / Math.max(1, this.activeVehicle.spec.maxSpeed);
      this.audio.updateEngine(
        true,
        spRatio,
        Boolean(this.activeVehicle.spec.isCanFly),
        this.activeVehicle.spec.id === 'bullet'
      );
    } else {
      this.audio.updateEngine(false, 0, false, false);
    }

    this.renderer.render(this.scene, this.camera);

    // Throttled HUD updates (~16Hz for butter smooth mobile perf)
    this.hudTimer += rawDt;
    if (this.hudTimer > 0.062) {
      this.hudTimer = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.rafId = window.setTimeout(cb, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private updatePlayerOnFoot(dt: number) {
    const speedMul = this.turboSpeed ? 1.8 : 1.0;
    const moveSpeed = (this.flyMode ? 28 : 12.5) * speedMul;
    const turnSpeed = 2.6;

    if (this.input.left) this.pYaw += turnSpeed * dt;
    if (this.input.right) this.pYaw -= turnSpeed * dt;

    let fwd = 0;
    if (this.input.gas) fwd += 1;
    if (this.input.brake) fwd -= 1;

    const targetVx = Math.sin(this.pYaw) * fwd * moveSpeed;
    const targetVz = Math.cos(this.pYaw) * fwd * moveSpeed;
    this.pvx = THREE.MathUtils.damp(this.pvx, targetVx, 8, dt);
    this.pvz = THREE.MathUtils.damp(this.pvz, targetVz, 8, dt);

    const nextX = THREE.MathUtils.clamp(this.px + this.pvx * dt, -260, 420);
    const nextZ = THREE.MathUtils.clamp(this.pz + this.pvz * dt, -270, 260);
    if (!this.isCollidingWall(nextX, nextZ, this.py)) {
      this.px = nextX;
      this.pz = nextZ;
    }

    const grav = this.moonGravity ? 6.5 : 28;
    if (this.flyMode) {
      let targetVy = 0;
      if (this.input.ascend) targetVy = 24;
      else if (this.input.descend) targetVy = -18;
      else if (fwd > 0 && this.mode === 'space') targetVy = 0;
      this.pvy = THREE.MathUtils.damp(this.pvy, targetVy, 6, dt);
      this.py += this.pvy * dt;
      const floorY = this.currentFloorY(this.px, this.pz, this.py);
      if (this.py < floorY) {
        this.py = floorY;
        this.pvy = 0;
      }
      if (this.py > 145 && this.mode !== 'space') {
        this.applyAtmosphere();
      }
      this.onGround = this.py <= floorY + 0.1;
    } else {
      if (this.input.ascend && this.onGround) {
        this.pvy = this.moonGravity ? 14 : 11.5;
        this.onGround = false;
      }
      this.pvy -= grav * dt;
      this.py += this.pvy * dt;
      const floorY = this.currentFloorY(this.px, this.pz, this.py);
      if (this.py <= floorY) {
        this.py = floorY;
        this.pvy = 0;
        this.onGround = true;
      }
    }

    // Limb walk/fly animation
    const hSpeed = Math.hypot(this.pvx, this.pvz);
    if (this.playerRig.thrusterGlow) {
      this.playerRig.thrusterGlow.visible = this.flyMode && !this.onGround;
    }
    if (!this.onGround && this.flyMode) {
      this.playerRig.leftLeg.rotation.x = 0.2;
      this.playerRig.rightLeg.rotation.x = -0.15;
      this.playerRig.leftArm.rotation.x = -0.4;
      this.playerRig.rightArm.rotation.x = -0.4;
      this.playerRig.body.rotation.x = fwd > 0 ? 0.45 : 0;
    } else {
      this.playerRig.body.rotation.x = THREE.MathUtils.damp(this.playerRig.body.rotation.x, 0, 10, dt);
      if (hSpeed > 0.6) {
        this.walkPhase += dt * hSpeed * 1.1;
        this.playerRig.leftLeg.rotation.x = Math.sin(this.walkPhase) * 0.65;
        this.playerRig.rightLeg.rotation.x = -Math.sin(this.walkPhase) * 0.65;
        this.playerRig.leftArm.rotation.x = -Math.sin(this.walkPhase) * 0.5;
        this.playerRig.rightArm.rotation.x = Math.sin(this.walkPhase) * 0.5;
      } else {
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 10, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 10, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 10, dt);
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 10, dt);
      }
    }
    if (this.playerRig.cape) {
      this.playerRig.cape.rotation.x = 0.16 + Math.min(0.9, hSpeed * 0.04) + Math.sin(this.simTime * 7) * 0.08;
    }

    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.y = this.pYaw;

    // Collect glowing cash pickups
    this.checkPickups(this.px, this.py, this.pz);
  }

  private updateDrivenVehicle(v: ActiveVehicle, dt: number) {
    const sp = v.spec;
    const mul = this.turboSpeed ? 1.65 : 1.0;
    const maxS = sp.maxSpeed * mul;

    let throttle = 0;
    if (this.input.gas) throttle += 1;
    if (this.input.brake) throttle -= 1;

    if (throttle > 0) {
      v.speed = Math.min(maxS, v.speed + sp.accel * mul * dt);
    } else if (throttle < 0) {
      v.speed = Math.max(-maxS * 0.45, v.speed - sp.accel * 1.4 * dt);
    } else {
      v.speed = THREE.MathUtils.damp(v.speed, 0, 1.8, dt);
    }

    const steerInput = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0);
    const steerStrength = sp.isCanFly || sp.isBoat ? 1 : Math.min(1, Math.abs(v.speed) / 8 + 0.15);
    const dirSign = v.speed >= -0.5 ? 1 : -1;
    v.yaw += steerInput * sp.turnRate * steerStrength * dirSign * dt;

    v.vx = Math.sin(v.yaw) * v.speed;
    v.vz = Math.cos(v.yaw) * v.speed;

    const nextX = THREE.MathUtils.clamp(v.x + v.vx * dt, -260, 420);
    const nextZ = THREE.MathUtils.clamp(v.z + v.vz * dt, -270, 260);
    const allowWater = Boolean(sp.isBoat || sp.isCanFly || this.flyMode || v.y > 4);
    const hitWall = this.isCollidingWall(nextX, nextZ, v.y);

    if (!hitWall && (allowWater || !this.world.isWaterAt(nextX, nextZ))) {
      v.x = nextX;
      v.z = nextZ;
    } else {
      v.speed *= -0.35;
    }

    // Air/Space flight vs ground driving
    const isAirVehicle = Boolean(sp.isCanFly || this.flyMode);
    if (isAirVehicle) {
      let targetVy = 0;
      if (this.input.ascend) targetVy = 28;
      else if (this.input.descend) targetVy = -22;
      else if ((sp.category === 'jet' || sp.category === 'plane') && v.speed > 32) {
        // Automatic realistic takeoff lift!
        targetVy = Math.min(14, (v.speed - 30) * 0.45);
      }
      v.vy = THREE.MathUtils.damp(v.vy, targetVy, 5, dt);
      v.y += v.vy * dt;
      const floorY = this.currentFloorY(v.x, v.z, v.y);
      if (v.y < floorY) {
        v.y = floorY;
        v.vy = 0;
      }
      // Flying high reaches Space Zone seamlessly!
      if (v.y > 195 && this.mode !== 'space') {
        this.mode = 'space';
        this.moonGravity = true;
        this.applyAtmosphere();
        this.showToast('Reached Space Zone! Moon Surface Ahead');
      }
      v.pitch = THREE.MathUtils.damp(v.pitch, -THREE.MathUtils.clamp(v.vy * 0.015, -0.32, 0.32), 6, dt);
    } else {
      const grav = this.moonGravity ? 7.5 : 30;
      v.vy -= grav * dt;
      v.y += v.vy * dt;
      const floorY = sp.isBoat && this.world.isWaterAt(v.x, v.z) ? 0.05 + Math.sin(this.simTime * 2.5 + v.x * 0.1) * 0.18 : this.currentFloorY(v.x, v.z, v.y);
      if (v.y <= floorY) {
        v.y = floorY;
        v.vy = 0;
      }
      v.pitch = THREE.MathUtils.damp(v.pitch, 0, 8, dt);

      // Stunt ramp launches (₹1,000 bonus!)
      for (const ramp of this.world.ramps) {
        if (ramp.cooldown > 0) {
          ramp.cooldown -= dt;
          continue;
        }
        if (
          Math.abs(v.x - ramp.x) < ramp.width * 0.65 &&
          Math.abs(v.z - ramp.z) < ramp.length * 0.6 &&
          Math.abs(v.speed) > 10 &&
          v.y < ramp.height + 1.5
        ) {
          v.vy = Math.min(26, 12 + Math.abs(v.speed) * 0.35);
          ramp.cooldown = 3.0;
          this.cash += 1000;
          this.saveProgress();
          this.audio.playCash();
          this.showToast('STUNT JUMP! +₹1,000');
        }
      }
    }

    // Visual banking / bike leaning / wheel spin
    const leanFactor = sp.category === 'bike' || sp.category === 'scooter' || sp.category === 'flyingbike' ? 0.28 : 0.07;
    v.roll = THREE.MathUtils.damp(v.roll, -steerInput * leanFactor * Math.min(1, Math.abs(v.speed) / 14), 8, dt);

    v.rig.group.position.set(v.x, v.y, v.z);
    v.rig.group.rotation.order = 'YXZ';
    v.rig.group.rotation.y = v.yaw;
    v.rig.group.rotation.x = v.pitch;
    v.rig.group.rotation.z = v.roll;

    const wheelSpin = (v.speed / Math.max(0.25, sp.wheelRadius)) * dt;
    for (const w of v.rig.wheels) w.rotation.x += wheelSpin;
    if (v.rig.rotor) v.rig.rotor.rotation.y += dt * 18;
    if (v.rig.tailRotor) v.rig.tailRotor.rotation.x += dt * 24;
    if (v.rig.afterburner) {
      const ratio = Math.max(0.2, Math.abs(v.speed) / maxS);
      v.rig.afterburner.scale.set(1, 0.7 + ratio * 0.9 + Math.random() * 0.25, 1);
    }

    // Sync player anchor to vehicle
    this.px = v.x;
    this.py = v.y;
    this.pz = v.z;
    this.pYaw = v.yaw;

    this.checkPickups(v.x, v.y, v.z);
  }

  private updateTraffic(dt: number) {
    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;

      if (v.destroyed) {
        v.respawnTimer -= dt;
        if (v.respawnTimer <= 0) {
          v.destroyed = false;
          v.rig.group.visible = true;
          v.y = this.currentFloorY(v.x, v.z, 0) + 0.2;
          v.blastVelY = 0;
        }
        continue;
      }

      if (v.isPolice && v.rig.lightRed && v.rig.lightBlue) {
        const flash = Math.floor(this.simTime * 7) % 2 === 0;
        v.rig.lightRed.visible = flash || this.wantedStars === 0;
        v.rig.lightBlue.visible = !flash || this.wantedStars === 0;
      }

      if (!v.isTraffic) continue;

      // Police chase behavior when wanted > 0
      if (v.isPolice && this.wantedStars > 0 && this.py < 40) {
        const dx = this.px - v.x;
        const dz = this.pz - v.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 8 && dist < 180) {
          const ty = Math.atan2(dx, dz);
          v.yaw = THREE.MathUtils.damp(v.yaw, ty, 3, dt);
          const sp = 14 + this.wantedStars * 3.5;
          v.x += Math.sin(v.yaw) * sp * dt;
          v.z += Math.cos(v.yaw) * sp * dt;
          v.y = this.currentFloorY(v.x, v.z, v.y) + 0.1;
          v.rig.group.position.set(v.x, v.y, v.z);
          v.rig.group.rotation.y = v.yaw;
          for (const w of v.rig.wheels) w.rotation.x += dt * sp * 2;
          continue;
        }
      }

      const sp = 11.5;
      if (v.trafficAxis === 'z') {
        v.z += (v.trafficDir || 1) * sp * dt;
        if (v.z > 135) v.z = -125;
        if (v.z < -125) v.z = 135;
      } else if (v.trafficAxis === 'x') {
        v.x += (v.trafficDir || 1) * sp * dt;
        if (v.x > 132) v.x = -120;
        if (v.x < -120) v.x = 132;
      }
      v.rig.group.position.set(v.x, v.y, v.z);
      for (const w of v.rig.wheels) w.rotation.x += dt * sp * 1.8;
    }
  }

  private updateCompanions(dt: number) {
    for (const c of this.companions) {
      const tx = this.px + Math.cos(this.pYaw) * c.offsetX + Math.sin(this.pYaw) * c.offsetZ;
      const tz = this.pz - Math.sin(this.pYaw) * c.offsetX + Math.cos(this.pYaw) * c.offsetZ;
      const dx = tx - c.group.position.x;
      const dz = tz - c.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 1.2) {
        c.group.position.x += dx * Math.min(1, dt * 3.8);
        c.group.position.z += dz * Math.min(1, dt * 3.8);
        c.group.rotation.y = Math.atan2(dx, dz);
      }
      const gy = this.currentFloorY(c.group.position.x, c.group.position.z, this.py);
      c.group.position.y = gy + Math.abs(Math.sin(this.simTime * 5 + c.phase)) * (dist > 1.5 ? 0.22 : 0.02);
    }
  }

  private updateWorldAnimations(dt: number) {
    // 1. Ocean wave vertices
    const oPos = this.world.oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < oPos.count; i++) {
      const ox = oPos.getX(i);
      const oz = oPos.getZ(i);
      oPos.setY(i, Math.sin(ox * 0.06 + this.simTime * 2.1) * 0.42 + Math.cos(oz * 0.07 + this.simTime * 1.6) * 0.36);
    }
    oPos.needsUpdate = true;

    // 2. Elevated Metro 4-coach train gliding back & forth
    const mx = Math.sin(this.simTime * 0.24) * 110;
    this.world.metroTrain.position.x = mx;

    // 3. Jurassic Park roaming T-Rex dinosaurs
    for (const d of this.world.dinos) {
      d.angle += d.speed * dt;
      const nx = d.homeX + Math.cos(d.angle) * d.radius;
      const nz = d.homeZ + Math.sin(d.angle) * d.radius;
      d.rig.group.position.set(nx, 0, nz);
      d.rig.group.rotation.y = Math.atan2(-Math.sin(d.angle), Math.cos(d.angle));
      const step = Math.sin(this.simTime * 5.2 + d.angle) * 0.45;
      d.rig.leftLeg.rotation.x = step;
      d.rig.rightLeg.rotation.x = -step;
      d.rig.tail.rotation.y = Math.sin(this.simTime * 3.1) * 0.22;
      d.rig.jaw.rotation.x = Math.max(0, Math.sin(this.simTime * 2.4)) * 0.25;
    }

    // 4. Glowing cash pickups spin & respawn
    for (const p of this.world.pickups) {
      if (p.collected) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.collected = false;
          p.mesh.visible = true;
        }
        continue;
      }
      p.mesh.rotation.y += dt * 2.2;
      p.mesh.position.y = p.y + Math.sin(this.simTime * 3 + p.x) * 0.28;
    }

    // 5. Falling snow particles centered around player
    if (this.world.snowPoints.visible) {
      const sPos = this.world.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      this.world.snowPoints.position.set(this.px, Math.max(0, this.py - 8), this.pz);
      for (let i = 0; i < sPos.count; i++) {
        let sy = sPos.getY(i) - dt * 11.5;
        if (sy < -5) sy = 55;
        sPos.setY(i, sy);
      }
      sPos.needsUpdate = true;
    }

    // 6. Slowly rotating Earth in Space Zone
    this.world.earthMesh.rotation.y += dt * 0.08;
  }

  private checkPickups(x: number, y: number, z: number) {
    for (const p of this.world.pickups) {
      if (p.collected) continue;
      if (Math.hypot(x - p.x, z - p.z) < 4.0 && Math.abs(y - p.y) < 5.0) {
        p.collected = true;
        p.respawnTimer = 25;
        p.mesh.visible = false;
        this.cash += 2500;
        this.saveProgress();
        this.audio.playCash();
        this.showToast('Cash Pickup! +₹2,500');
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let hit = false;
      const wDef = WEAPONS.find((w) => w.id === p.weapon) || WEAPONS[0];
      for (const v of this.vehicles) {
        if (v === this.activeVehicle || v.destroyed) continue;
        if (Math.hypot(v.x - p.x, v.z - p.z) < Math.max(2.6, v.spec.length * 0.65) && Math.abs(v.y + 1.4 - p.y) < 4.5) {
          hit = true;
          this.spawnExplosion(p.x, p.y, p.z, wDef.blastRadius);
          this.blastVehicle(v);
          break;
        }
      }

      if (hit || p.life <= 0) {
        if (!hit && p.weapon === 'rpg') {
          this.spawnExplosion(p.x, p.y, p.z, 12);
          this.audio.playExplosion(1.0);
        }
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateFx(dt: number) {
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const fx = this.explosions[i];
      fx.age += dt;
      const t = fx.age / fx.maxAge;
      if (t >= 1) {
        this.scene.remove(fx.mesh);
        fx.mesh.geometry.dispose();
        (fx.mesh.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
        continue;
      }
      const s = 0.5 + fx.maxScale * Math.pow(t, 0.55);
      fx.mesh.scale.set(s, s, s);
      (fx.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
    }

    if (this.lightningTimer > 0) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) this.lightningMesh.visible = false;
    }
    if (this.webLineTimer > 0) {
      this.webLineTimer -= dt;
      if (this.webLineTimer <= 0) this.webLineMesh.visible = false;
    }
    if (this.snapRingAge < 1.1) {
      this.snapRingAge += dt;
      const sc = 1 + this.snapRingAge * 46;
      this.snapRingMesh.scale.set(sc, sc, sc);
      (this.snapRingMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - this.snapRingAge / 1.1);
      if (this.snapRingAge >= 1.1) this.snapRingMesh.visible = false;
    }
    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - dt * 2.8);
  }

  private updateCamera(dt: number) {
    const yaw = this.pYaw + this.camYawOffset;
    const isAir = Boolean(this.activeVehicle?.spec.isCanFly || this.rocketBoarding);
    const dist = this.rocketBoarding ? 46 : this.activeVehicle ? Math.max(10, this.activeVehicle.spec.length * 2.35) : 9.2;
    const height = this.rocketBoarding ? 14 : this.activeVehicle ? Math.max(4.4, this.activeVehicle.spec.height * 2.2) : 4.6;

    _desiredCamPos.set(
      this.px - Math.sin(yaw) * dist,
      this.py + height + (isAir ? 2 : 0),
      this.pz - Math.cos(yaw) * dist
    );
    _camTargetPos.copy(_desiredCamPos);

    if (this.camShake > 0) {
      _camTargetPos.x += (Math.random() - 0.5) * this.camShake;
      _camTargetPos.y += (Math.random() - 0.5) * this.camShake;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 7.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 7.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 7.5, dt);

    // Subtle speed FOV boost
    const sp = this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0;
    const targetFov = THREE.MathUtils.clamp(62 + sp * 0.22, 62, 80);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    _lookAtPos.set(
      this.px + Math.sin(this.pYaw) * 5,
      this.py + (this.rocketBoarding ? 16 : 2.1),
      this.pz + Math.cos(this.pYaw) * 5
    );
    this.camera.lookAt(_lookAtPos);
  }

  private emitHud() {
    let nearVehicleName: string | null = null;
    if (!this.activeVehicle) {
      let bestD = 9.5;
      for (const v of this.vehicles) {
        if (v.destroyed) continue;
        const d = Math.hypot(v.x - this.px, v.z - this.pz);
        if (d < bestD) {
          bestD = d;
          nearVehicleName = v.spec.name;
        }
      }
    }
    const nearRocket = Math.hypot(this.px - ROCKET_PAD.x, this.pz - ROCKET_PAD.z) < 18 && !this.rocketLaunched && this.py < 40;

    const blips: MinimapBlip[] = [
      { x: MANSION_HOME.x, z: MANSION_HOME.z, type: 'mansion' },
      { x: ROCKET_PAD.x, z: ROCKET_PAD.z, type: 'rocket' },
      { x: 0, z: -95, type: 'indiagate' },
      { x: JET_SPAWN.x, z: JET_SPAWN.z, type: 'jet' },
      { x: BOAT_SPAWN.x, z: BOAT_SPAWN.z, type: 'boat' },
    ];
    for (const v of this.vehicles) {
      if (v.destroyed || v === this.activeVehicle) continue;
      if (v.isPolice) blips.push({ x: v.x, z: v.z, type: 'police' });
      else if (v.isTraffic) blips.push({ x: v.x, z: v.z, type: 'traffic' });
    }
    for (const p of this.world.pickups) {
      if (!p.collected) blips.push({ x: p.x, z: p.z, type: 'cash' });
    }

    const speedKmh = this.rocketBoarding
      ? Math.round(this.rocketVel * 18)
      : this.activeVehicle
      ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6)
      : Math.round(Math.hypot(this.pvx, this.pvz) * 3.6);

    this.onHudUpdate({
      cash: Math.floor(this.cash),
      speedKmh,
      wantedStars: this.wantedStars,
      health: this.health,
      infiniteHealth: this.infiniteHealth,
      mode: this.mode,
      isNight: this.isNight,
      character: this.characterId,
      weapon: this.weaponId,
      ownedWeapons: [...this.ownedWeapons],
      inVehicle: Boolean(this.activeVehicle),
      vehicleName: this.activeVehicle ? this.activeVehicle.spec.name : 'On Foot',
      nearVehicleName,
      nearRocket,
      rocketLaunched: this.rocketLaunched,
      rocketAltitude: Math.round(this.rocketAlt),
      flyMode: this.flyMode,
      moonGravity: this.moonGravity,
      slowMotion: this.slowMotion,
      turboSpeed: this.turboSpeed,
      ghostMode: this.ghostMode,
      playerX: this.px,
      playerY: this.py,
      playerZ: this.pz,
      playerYaw: this.pYaw,
      zoneLabel: this.getZoneLabel(),
      toast: this.toastMsg,
      blips,
      timeSec: this.simTime,
      audioMuted: this.audio.isMuted(),
    });
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.unlock();
    this.isDragging = true;
    this.lastPointerX = e.clientX;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.camYawOffset -= dx * 0.005;
  };

  private handlePointerUp = () => {
    this.isDragging = false;
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') this.input.gas = true;
    if (k === 's' || k === 'arrowdown') this.input.brake = true;
    if (k === 'a' || k === 'arrowleft') this.input.left = true;
    if (k === 'd' || k === 'arrowright') this.input.right = true;
    if (k === ' ') this.input.ascend = true;
    if (k === 'shift') this.input.descend = true;
    if (k === 'e' || k === 'control') this.input.fire = true;
    if (k === 'h') this.input.horn = true;
    if (k === 'f') this.handleEnterExit();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') this.input.gas = false;
    if (k === 's' || k === 'arrowdown') this.input.brake = false;
    if (k === 'a' || k === 'arrowleft') this.input.left = false;
    if (k === 'd' || k === 'arrowright') this.input.right = false;
    if (k === ' ') this.input.ascend = false;
    if (k === 'shift') this.input.descend = false;
    if (k === 'e' || k === 'control') this.input.fire = false;
    if (k === 'h') this.input.horn = false;
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    clearTimeout(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.audio.dispose();
    this.textures.dispose();
    Object.values(this.skyTexCache).forEach((t) => t.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    void _tmpVec;
  }
}
