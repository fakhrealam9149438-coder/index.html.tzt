import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  DoorOpen,
  Flame,
  Mountain,
  Plane,
  Rocket,
  ShoppingBag,
  Smartphone,
  Snowflake,
  Star,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GunShopModal } from './components/GunShopModal';
import { Minimap } from './components/Minimap';
import { PhoneModal } from './components/PhoneModal';
import { CHARACTERS, WEAPONS } from './game/data';
import { DesiWorldEngine } from './game/engine';
import { GameMode, HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  cash: 12500,
  speedKmh: 0,
  wantedStars: 0,
  health: 100,
  infiniteHealth: false,
  mode: 'city',
  isNight: false,
  character: 'rocky',
  weapon: 'pistol',
  ownedWeapons: ['pistol'],
  inVehicle: false,
  vehicleName: 'On Foot',
  nearVehicleName: null,
  nearRocket: false,
  rocketLaunched: false,
  rocketAltitude: 0,
  flyMode: false,
  moonGravity: false,
  slowMotion: false,
  turboSpeed: false,
  ghostMode: false,
  playerX: -12,
  playerY: 0.2,
  playerZ: 14,
  playerYaw: Math.PI * 0.5,
  zoneLabel: "Rocky's Mansion",
  toast: null,
  blips: [],
  timeSec: 0,
  audioMuted: false,
};

const MODES: { id: GameMode; label: string; icon: React.ReactNode }[] = [
  { id: 'city', label: 'City', icon: <Sun className="h-3.5 w-3.5" /> },
  { id: 'snow', label: 'Snow', icon: <Snowflake className="h-3.5 w-3.5" /> },
  { id: 'mountain', label: 'Mountain', icon: <Mountain className="h-3.5 w-3.5" /> },
  { id: 'space', label: 'Space', icon: <Rocket className="h-3.5 w-3.5" /> },
];

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DesiWorldEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new DesiWorldEngine(el, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const bindHold = (field: 'gas' | 'brake' | 'left' | 'right' | 'fire' | 'horn' | 'ascend' | 'descend') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      engineRef.current?.unlockAudio();
      if (engineRef.current) engineRef.current.input[field] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      if (engineRef.current) engineRef.current.input[field] = false;
    },
    onPointerLeave: () => {
      if (engineRef.current) engineRef.current.input[field] = false;
    },
    onPointerCancel: () => {
      if (engineRef.current) engineRef.current.input[field] = false;
    },
  });

  const activeChar = CHARACTERS.find((c) => c.id === hud.character) || CHARACTERS[0];
  const activeWeapon = WEAPONS.find((w) => w.id === hud.weapon) || WEAPONS[0];
  const showAirControls =
    hud.flyMode ||
    hud.mode === 'space' ||
    hud.vehicleName.includes('Jet') ||
    hud.vehicleName.includes('Airplane') ||
    hud.vehicleName.includes('Helicopter') ||
    hud.vehicleName.includes('Spaceship') ||
    hud.vehicleName.includes('Flying Bike');

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950 select-none">
      {/* Isolated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle Launch Banner (non-blocking, instant dismiss) */}
      {!started && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4">
          <div className="pointer-events-auto flex max-w-sm flex-col items-center rounded-2xl border border-amber-400/50 bg-slate-950/92 px-6 py-5 text-center shadow-2xl">
            <h1 className="font-display text-2xl font-bold tracking-wide text-amber-400">
              Desi Open World 3D
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-300">
              India Edition · Mansion · Bullet · India Gate · Chandrayaan-3
            </p>
            <button
              type="button"
              onClick={() => {
                engineRef.current?.unlockAudio();
                setStarted(true);
              }}
              className="touch-btn mt-4 w-full rounded-xl bg-amber-500 px-6 py-2.5 font-display text-base font-bold text-slate-950 shadow-lg hover:bg-amber-400"
            >
              Play Now
            </button>
          </div>
        </div>
      )}

      {/* ── TOP-LEFT HUD: Radar Minimap, Cash, Speedometer, Character & Gun ── */}
      <div className="pointer-events-none fixed top-2.5 left-2.5 z-20 flex items-start gap-2.5">
        <Minimap
          playerX={hud.playerX}
          playerZ={hud.playerZ}
          playerYaw={hud.playerYaw}
          blips={hud.blips}
          wantedStars={hud.wantedStars}
          timeSec={hud.timeSec}
        />

        <div className="flex flex-col gap-1">
          <div className="rounded-xl border border-emerald-400/35 bg-slate-950/82 px-2.5 py-1 shadow-md">
            <div className="font-mono-num text-sm sm:text-base font-bold text-emerald-400 leading-tight">
              ₹{hud.cash.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] font-medium text-slate-300 leading-tight">
              {hud.zoneLabel}
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/82 px-2.5 py-1">
            <div>
              <span className="font-mono-num text-sm font-bold text-amber-400">
                {hud.speedKmh}
              </span>
              <span className="ml-0.5 text-[9px] font-semibold text-slate-400">km/h</span>
            </div>
            <span className="h-3.5 w-px bg-slate-700" aria-hidden="true" />
            <div className="text-[10px] leading-tight">
              <div className="font-bold text-white whitespace-nowrap">{activeChar.name}</div>
              <div className="text-amber-300 whitespace-nowrap">{activeWeapon.name}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── TOP-RIGHT HUD: 5-Star Wanted, Mode Switcher, Quick Action Buttons ── */}
      <div className="pointer-events-none fixed top-2.5 right-2.5 z-20 flex flex-col items-end gap-1.5">
        {/* Wanted Stars + Sound */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-slate-950/82 px-2.5 py-1">
          <div className="flex items-center gap-0.5" aria-label={`Wanted level ${hud.wantedStars} stars`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                className={`h-3.5 w-3.5 ${
                  n <= hud.wantedStars
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-600'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            className="text-slate-300 hover:text-white"
            aria-label="Toggle Sound"
          >
            {hud.audioMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Dynamic Mode Switcher */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950/84 p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => engineRef.current?.setMode(m.id)}
              className={`touch-btn flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${
                hud.mode === m.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              {m.icon}
              <span className="hidden sm:inline">{m.label}</span>
            </button>
          ))}
        </div>

        {/* Quick Buttons: Fly, Switch, Thunder, Shop, Phone */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => engineRef.current?.toggleFlyMode()}
            className={`touch-btn flex flex-col items-center justify-center rounded-xl border px-2 py-1 text-[9px] font-bold ${
              hud.flyMode
                ? 'border-sky-400 bg-sky-500 text-slate-950'
                : 'border-white/15 bg-slate-950/86 text-white hover:bg-slate-800'
            }`}
          >
            <Plane className="h-3.5 w-3.5" />
            Fly
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.cycleCharacter()}
            className="touch-btn flex flex-col items-center justify-center rounded-xl border border-white/15 bg-slate-950/86 px-2 py-1 text-[9px] font-bold text-white hover:bg-slate-800"
          >
            <Users className="h-3.5 w-3.5 text-amber-400" />
            Switch
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.triggerThunder()}
            className="touch-btn flex flex-col items-center justify-center rounded-xl border border-sky-400/40 bg-slate-950/86 px-2 py-1 text-[9px] font-bold text-sky-300 hover:bg-slate-800"
          >
            <Zap className="h-3.5 w-3.5" />
            Thunder
          </button>
          <button
            type="button"
            onClick={() => setShopOpen(true)}
            className="touch-btn flex flex-col items-center justify-center rounded-xl border border-amber-400/40 bg-slate-950/86 px-2 py-1 text-[9px] font-bold text-amber-300 hover:bg-slate-800"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Shop
          </button>
          <button
            type="button"
            onClick={() => setPhoneOpen(true)}
            className="touch-btn flex flex-col items-center justify-center rounded-xl border border-emerald-400/50 bg-slate-950/86 px-2 py-1 text-[9px] font-bold text-emerald-300 hover:bg-slate-800"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Phone
          </button>
        </div>
      </div>

      {/* ── CENTER TOAST NOTIFICATION ── */}
      {hud.toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-amber-400/45 bg-slate-950/90 px-4 py-1.5 text-xs font-bold text-amber-300 shadow-lg whitespace-nowrap">
          {hud.toast}
        </div>
      )}

      {/* ── BOTTOM-LEFT TOUCH CONTROLS: Left, Right, Horn ── */}
      <div className="pointer-events-auto fixed bottom-3 left-3 z-20 flex items-end gap-2">
        <button
          type="button"
          {...bindHold('left')}
          className="touch-btn flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-white/20 bg-slate-950/82 text-white shadow-lg"
          aria-label="Turn Left"
        >
          <ChevronLeft className="h-8 w-8" />
        </button>
        <button
          type="button"
          {...bindHold('right')}
          className="touch-btn flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-white/20 bg-slate-950/82 text-white shadow-lg"
          aria-label="Turn Right"
        >
          <ChevronRight className="h-8 w-8" />
        </button>
        <button
          type="button"
          {...bindHold('horn')}
          className="touch-btn flex h-11 px-3 items-center justify-center rounded-xl border border-amber-400/45 bg-slate-950/82 text-xs font-bold text-amber-300 shadow-lg"
        >
          Horn
        </button>
      </div>

      {/* ── BOTTOM-RIGHT TOUCH CONTROLS: Ascend/Descend (Air), Fire, Exit/Enter, Brake, Gas ── */}
      <div className="pointer-events-auto fixed right-3 bottom-3 z-20 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          {showAirControls && (
            <>
              <button
                type="button"
                {...bindHold('ascend')}
                className="touch-btn flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/50 bg-sky-950/90 text-sky-300"
                aria-label="Ascend"
              >
                <ChevronUp className="h-6 w-6" />
              </button>
              <button
                type="button"
                {...bindHold('descend')}
                className="touch-btn flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/50 bg-sky-950/90 text-sky-300"
                aria-label="Descend"
              >
                <ChevronDown className="h-6 w-6" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => engineRef.current?.handleEnterExit()}
            className="touch-btn flex h-11 items-center gap-1.5 rounded-xl border border-amber-400/60 bg-slate-950/88 px-3 text-xs font-bold text-amber-300 shadow-lg"
          >
            {hud.nearRocket ? (
              <>
                <Rocket className="h-4 w-4 text-orange-400" />
                Launch
              </>
            ) : hud.inVehicle ? (
              <>
                <DoorOpen className="h-4 w-4" />
                Exit
              </>
            ) : (
              <>
                <DoorOpen className="h-4 w-4" />
                {hud.nearVehicleName ? `Ride` : 'Enter'}
              </>
            )}
          </button>

          <button
            type="button"
            {...bindHold('fire')}
            className="touch-btn flex h-12 w-12 items-center justify-center rounded-full border-2 border-rose-400/70 bg-rose-600/90 text-white shadow-lg"
            aria-label="Fire Weapon"
          >
            <Crosshair className="h-6 w-6" />
          </button>
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            {...bindHold('brake')}
            className="touch-btn flex h-14 w-16 sm:h-16 sm:w-20 flex-col items-center justify-center rounded-2xl border border-rose-400/50 bg-rose-950/88 text-xs font-bold text-rose-200 shadow-lg"
          >
            Brake
          </button>
          <button
            type="button"
            {...bindHold('gas')}
            className="touch-btn gas-pedal flex h-20 w-18 sm:h-22 sm:w-20 flex-col items-center justify-center rounded-2xl border border-emerald-200/50 font-display text-sm font-bold text-white"
          >
            <Flame className="h-5 w-5 mb-0.5" />
            GAS
          </button>
        </div>
      </div>

      {/* Modals */}
      <PhoneModal
        open={phoneOpen}
        onClose={() => setPhoneOpen(false)}
        onDial={(code) => engineRef.current?.executeCheat(code) || { ok: false, message: 'Engine loading' }}
      />
      <GunShopModal
        open={shopOpen}
        onClose={() => setShopOpen(false)}
        cash={hud.cash}
        activeWeapon={hud.weapon}
        ownedWeapons={hud.ownedWeapons}
        onBuyOrEquip={(id) => engineRef.current?.buyOrEquipWeapon(id)}
      />
    </div>
  );
}
