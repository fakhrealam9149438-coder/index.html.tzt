import React, { useState } from 'react';
import { Delete, List, PhoneCall, Smartphone, X } from 'lucide-react';
import { CHEAT_CODES } from '../game/data';

interface PhoneModalProps {
  open: boolean;
  onClose: () => void;
  onDial: (code: string) => { ok: boolean; message: string };
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
const CATEGORIES = [
  'All',
  'Cars & SUVs',
  'Bikes & Desi Rides',
  'Heavy, Air & Space',
  'Characters & Companions',
  'Superpowers & Physics',
  'World, Weather & System',
] as const;

export const PhoneModal: React.FC<PhoneModalProps> = ({ open, onClose, onDial }) => {
  const [digits, setDigits] = useState('');
  const [showList, setShowList] = useState(false);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (!open) return null;

  const dialCode = (code: string) => {
    const res = onDial(code);
    setFeedback({ ok: res.ok, text: `${code}: ${res.message}` });
    setDigits('');
    if (res.ok) {
      setTimeout(() => onClose(), 550);
    }
  };

  const filtered =
    category === 'All' ? CHEAT_CODES : CHEAT_CODES.filter((c) => c.category === category);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4">
      <div className="flex w-full max-w-[330px] sm:max-w-[380px] flex-col overflow-hidden rounded-3xl border-2 border-slate-700 bg-slate-950 shadow-2xl">
        {/* Phone Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-amber-400" />
            <span className="font-display text-sm font-bold text-white">
              Desi Dialer · {CHEAT_CODES.length} Cheats
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowList((v) => !v)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                showList ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              {showList ? 'Keypad' : 'Cheat List'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700"
              aria-label="Close Phone"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showList ? (
          <div className="flex flex-col p-3 max-h-[72vh]">
            <div className="modal-scroll flex gap-1.5 overflow-x-auto pb-2 shrink-0">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    category === cat
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {cat === 'All' ? 'All (61)' : cat}
                </button>
              ))}
            </div>
            <div className="modal-scroll grid gap-1.5 overflow-y-auto pr-1 mt-1">
              {filtered.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => dialCode(c.code)}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-left hover:border-amber-400/70 hover:bg-slate-800 transition-colors"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-bold text-white truncate">{c.name}</div>
                    <div className="text-[10px] text-slate-400">{c.category}</div>
                  </div>
                  <span className="font-mono-num shrink-0 rounded-md bg-emerald-500/15 px-2 py-1 text-xs font-bold text-emerald-400">
                    {c.code}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-3.5">
            {/* Number Display */}
            <div className="mb-3 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-center">
              <div className="font-mono-num min-h-[34px] text-2xl font-bold tracking-widest text-amber-400">
                {digits || '----'}
              </div>
              {feedback && (
                <div
                  className={`mt-1 text-xs font-semibold ${
                    feedback.ok ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>

            {/* Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    if (digits.length < 6) setDigits((d) => d + k);
                  }}
                  className="touch-btn h-11 rounded-xl bg-slate-800/95 font-mono-num text-lg font-bold text-white hover:bg-slate-700"
                >
                  {k}
                </button>
              ))}
            </div>

            {/* Call / Backspace Row */}
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDigits('')}
                className="touch-btn h-11 rounded-xl bg-slate-800 text-xs font-bold text-slate-300 hover:bg-slate-700"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => dialCode(digits)}
                disabled={digits.length < 4}
                className="touch-btn flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500"
              >
                <PhoneCall className="h-4 w-4" /> Call
              </button>
              <button
                type="button"
                onClick={() => setDigits((d) => d.slice(0, -1))}
                className="touch-btn flex h-11 items-center justify-center rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700"
                aria-label="Backspace"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
