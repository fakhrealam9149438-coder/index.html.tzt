export type GameMode = 'city' | 'snow' | 'mountain' | 'space';

export type CharacterId =
  | 'rocky'
  | 'ironman'
  | 'hulk'
  | 'spiderman'
  | 'thor'
  | 'doom';

export type WeaponId = 'pistol' | 'ak47' | 'mg' | 'laser' | 'rpg';

export type VehicleCategory =
  | 'car'
  | 'suv'
  | 'truck'
  | 'bike'
  | 'scooter'
  | 'rickshaw'
  | 'cycle'
  | 'tank'
  | 'jet'
  | 'plane'
  | 'heli'
  | 'boat'
  | 'ufo'
  | 'flyingbike';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  price: number;
  fireRate: number; // seconds between shots
  damage: number;
  speed: number;
  blastRadius: number;
  color: string;
  desc: string;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  scale: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  canFlyNative: boolean;
  label: string;
}

export interface CheatCodeDef {
  code: string;
  name: string;
  category:
    | 'Cars & SUVs'
    | 'Bikes & Desi Rides'
    | 'Heavy, Air & Space'
    | 'Characters & Companions'
    | 'Superpowers & Physics'
    | 'World, Weather & System';
}

export interface VehicleSpec {
  id: string;
  name: string;
  category: VehicleCategory;
  bodyColor: number;
  accentColor: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  length: number;
  width: number;
  height: number;
  wheelRadius: number;
  isGolden?: boolean;
  isNeon?: boolean;
  isPolice?: boolean;
  isAmbulance?: boolean;
  isTaxi?: boolean;
  isCanFly?: boolean;
  isBoat?: boolean;
}

export interface MinimapBlip {
  x: number;
  z: number;
  type: 'mansion' | 'rocket' | 'police' | 'traffic' | 'indiagate' | 'jet' | 'boat' | 'dino' | 'cash';
}

export interface HudSnapshot {
  cash: number;
  speedKmh: number;
  wantedStars: number;
  health: number;
  infiniteHealth: boolean;
  mode: GameMode;
  isNight: boolean;
  character: CharacterId;
  weapon: WeaponId;
  ownedWeapons: WeaponId[];
  inVehicle: boolean;
  vehicleName: string;
  nearVehicleName: string | null;
  nearRocket: boolean;
  rocketLaunched: boolean;
  rocketAltitude: number;
  flyMode: boolean;
  moonGravity: boolean;
  slowMotion: boolean;
  turboSpeed: boolean;
  ghostMode: boolean;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  zoneLabel: string;
  toast: string | null;
  blips: MinimapBlip[];
  timeSec: number;
  audioMuted: boolean;
}

export interface InputState {
  gas: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  fire: boolean;
  horn: boolean;
  ascend: boolean;
  descend: boolean;
}
