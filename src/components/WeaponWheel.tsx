import { Heart, Radio, Shield, ShieldOff, User, X } from 'lucide-react';
import {
  SPECIAL_ABILITY_CONFIGS,
  SPECIAL_ORDER,
  WEAPONS,
  type SpecialAbilityId,
  type WeaponId,
} from '../engine/combatAndVehicles';
import { RADIO_STATIONS, type RadioStationId } from '../engine/proceduralAudio';

interface WeaponWheelProps {
  activeWeapon: WeaponId;
  cash: number;
  wantedStars: number;
  specialId: SpecialAbilityId;
  radioStation: RadioStationId;
  onSelectWeapon: (id: WeaponId) => void;
  onBuyArmor: () => void;
  onBuyMedkit: () => void;
  onBribePolice: () => void;
  onSelectSpecial: (id: SpecialAbilityId) => void;
  onSelectRadio: (id: RadioStationId) => void;
  onClose: () => void;
}

export function WeaponWheel({
  activeWeapon,
  cash,
  wantedStars,
  specialId,
  radioStation,
  onSelectWeapon,
  onBuyArmor,
  onBuyMedkit,
  onBribePolice,
  onSelectSpecial,
  onSelectRadio,
  onClose,
}: WeaponWheelProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-white/18 bg-[#090e18]/95 p-4 shadow-2xl text-slate-100"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/12">
          <div>
            <h2 className="font-display text-base font-bold tracking-wide text-white">
              Senjata &amp; Perlengkapan
            </h2>
            <p className="text-[11px] font-mono-tabular text-emerald-400 font-semibold">
              Saldo: ${cash.toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Menu"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4 Weapon Quadrants */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {WEAPONS.map((w) => {
            const active = activeWeapon === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  onSelectWeapon(w.id as WeaponId);
                  onClose();
                }}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-800 border-white/60'
                    : 'bg-slate-900/80 border-white/10 hover:bg-slate-800/80'
                }`}
                style={active ? { borderColor: w.color } : undefined}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span style={{ color: w.color }}>{w.name}</span>
                  <span className="font-mono-tabular text-slate-400">#{w.id + 1}</span>
                </div>
                <div className="mt-1 text-[10px] font-mono-tabular text-slate-400">
                  DMG {w.damage} · {Math.round(1 / w.fireRate)}/s
                </div>
              </button>
            );
          })}
        </div>

        {/* Quick-Buy Shop (Armor, Medkit, Bribe Police) */}
        <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onBuyArmor}
            className="rounded-lg bg-[#0d2236] hover:bg-[#133352] border border-cyan-400/40 px-2 py-2 flex flex-col items-center gap-0.5 text-[11px] font-semibold text-cyan-200 cursor-pointer"
          >
            <Shield className="w-4 h-4 text-cyan-300" />
            <span>Armor</span>
            <span className="font-mono-tabular text-[10px] text-emerald-300">$200</span>
          </button>
          <button
            type="button"
            onClick={onBuyMedkit}
            className="rounded-lg bg-[#10291b] hover:bg-[#173e28] border border-emerald-400/40 px-2 py-2 flex flex-col items-center gap-0.5 text-[11px] font-semibold text-emerald-200 cursor-pointer"
          >
            <Heart className="w-4 h-4 text-emerald-300" />
            <span>Medkit</span>
            <span className="font-mono-tabular text-[10px] text-emerald-300">$150</span>
          </button>
          <button
            type="button"
            onClick={onBribePolice}
            className={`rounded-lg border px-2 py-2 flex flex-col items-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
              wantedStars > 0
                ? 'bg-[#2c1518] hover:bg-[#3f1e22] border-amber-400/60 text-amber-200'
                : 'bg-slate-900/60 border-white/10 text-slate-500'
            }`}
          >
            <ShieldOff className="w-4 h-4 text-amber-300" />
            <span>Suap Polisi</span>
            <span className="font-mono-tabular text-[10px] text-amber-300">$800</span>
          </button>
        </div>

        {/* 3 Playable Characters / Special Abilities (Z) */}
        <div className="mt-3 pt-3 border-t border-white/10">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-1.5">
            <User className="w-3.5 h-3.5" />
            <span>Kemampuan Khusus (Q / Z)</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {SPECIAL_ORDER.map((id) => {
              const cfg = SPECIAL_ABILITY_CONFIGS[id];
              const active = specialId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectSpecial(id)}
                  className={`rounded-lg border px-2 py-1.5 text-center text-[10px] font-semibold cursor-pointer ${
                    active ? 'text-slate-950 border-transparent' : 'bg-slate-900/80 text-slate-300 border-white/10 hover:bg-slate-800'
                  }`}
                  style={active ? { backgroundColor: cfg.color } : undefined}
                >
                  <div>{cfg.charName}</div>
                  <div className={active ? 'text-slate-900/80' : 'text-slate-400'}>{cfg.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Radio Station Selector (R) */}
        <div className="mt-3 pt-3 border-t border-white/10">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-1.5">
            <Radio className="w-3.5 h-3.5" />
            <span>Radio (R)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {RADIO_STATIONS.map((st) => {
              const active = radioStation === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onSelectRadio(st.id)}
                  className={`rounded-md border px-2 py-1.5 text-[10px] font-semibold cursor-pointer truncate ${
                    active
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-900/70 text-slate-400 border-white/10 hover:bg-slate-800'
                  }`}
                  style={active ? { borderColor: st.color, color: st.color } : undefined}
                >
                  {st.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
