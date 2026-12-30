import React from 'react';
import { Check, Crosshair, X } from 'lucide-react';
import { WEAPONS } from '../game/data';
import { WeaponId } from '../game/types';

interface GunShopModalProps {
  open: boolean;
  onClose: () => void;
  cash: number;
  activeWeapon: WeaponId;
  ownedWeapons: WeaponId[];
  onBuyOrEquip: (id: WeaponId) => void;
}

export const GunShopModal: React.FC<GunShopModalProps> = ({
  open,
  onClose,
  cash,
  activeWeapon,
  ownedWeapons,
  onBuyOrEquip,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3">
      <div className="w-full max-w-lg rounded-2xl border border-amber-500/40 bg-slate-950/96 p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <Crosshair className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white">
                Rocky Armory · Gun Shop
              </h2>
              <p className="text-xs text-slate-400">
                Cash:{' '}
                <span className="font-mono-num font-bold text-emerald-400">
                  ₹{cash.toLocaleString('en-IN')}
                </span>{' '}
                · ₹500 per vehicle blast
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
            aria-label="Close Gun Shop"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="modal-scroll mt-3 grid max-h-[66vh] gap-2 overflow-y-auto pr-1">
          {WEAPONS.map((w) => {
            const owned = ownedWeapons.includes(w.id);
            const equipped = activeWeapon === w.id;
            const canAfford = cash >= w.price;
            return (
              <div
                key={w.id}
                className={`flex items-center justify-between rounded-xl border p-3 ${
                  equipped
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/90'
                }`}
              >
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: w.color }}
                    />
                    <span className="font-display text-sm font-bold text-white truncate">
                      {w.name}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{w.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onBuyOrEquip(w.id)}
                  disabled={!owned && !canAfford}
                  className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-colors ${
                    equipped
                      ? 'bg-emerald-500 text-slate-950'
                      : owned
                      ? 'bg-slate-700 text-white hover:bg-slate-600'
                      : canAfford
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {equipped ? (
                    <span className="flex items-center gap-1">
                      <Check className="h-3.5 w-3.5" /> Equipped
                    </span>
                  ) : owned ? (
                    'Equip'
                  ) : w.price === 0 ? (
                    'Free'
                  ) : (
                    `Buy ₹${w.price.toLocaleString('en-IN')}`
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
