import { useState } from 'react';
import {
  ArrowUpCircle,
  Car,
  Heart,
  Paintbrush,
  Radio,
  Shield,
  ShieldOff,
  Sparkles,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  ARMOR_TIER_BONUSES,
  ARMOR_TIER_COSTS,
  GARAGE_PAINT_OPTIONS,
  SPECIAL_ABILITY_CONFIGS,
  SPECIAL_ORDER,
  VEHICLE_DELIVERY_COSTS,
  VEHICLE_SPECS,
  WEAPONS,
  WEAPON_UPGRADE_COSTS,
  type SpecialAbilityId,
  type VehicleClassId,
  type WeaponId,
} from '../engine/combatAndVehicles';
import { RADIO_STATIONS, type RadioStationId } from '../engine/proceduralAudio';
import { PLAYER_OUTFITS } from '../engine/playerAvatar';

interface WeaponWheelProps {
  activeWeapon: WeaponId;
  weaponLevels: [number, number, number, number];
  armorTier: number;
  vehicleColorHex: number;
  cash: number;
  wantedStars: number;
  specialId: SpecialAbilityId;
  radioStation: RadioStationId;
  outfitId: string;
  helmetOn: boolean;
  onSelectWeapon: (id: WeaponId) => void;
  onUpgradeWeapon: (id: WeaponId) => void;
  onUpgradeArmorTier: () => void;
  onBuyVehicleColor: (hex: number) => void;
  onDeliverVehicle: (classId: VehicleClassId) => void;
  onBuyArmor: () => void;
  onBuyMedkit: () => void;
  onBribePolice: () => void;
  onSelectSpecial: (id: SpecialAbilityId) => void;
  onSelectRadio: (id: RadioStationId) => void;
  onSelectOutfit: (id: string) => void;
  onToggleHelmet: () => void;
  onClose: () => void;
}

type ShopTab = 'senjata' | 'kendaraan' | 'garasi';

const DELIVER_ORDER: VehicleClassId[] = ['sedan', 'buggy', 'bike', 'interceptor', 'striker', 'tank'];

export function WeaponWheel({
  activeWeapon,
  weaponLevels,
  armorTier,
  vehicleColorHex,
  cash,
  wantedStars,
  specialId,
  radioStation,
  outfitId,
  helmetOn,
  onSelectWeapon,
  onUpgradeWeapon,
  onUpgradeArmorTier,
  onBuyVehicleColor,
  onDeliverVehicle,
  onBuyArmor,
  onBuyMedkit,
  onBribePolice,
  onSelectSpecial,
  onSelectRadio,
  onSelectOutfit,
  onToggleHelmet,
  onClose,
}: WeaponWheelProps) {
  const [tab, setTab] = useState<ShopTab>('senjata');

  const nextArmorCost = armorTier < 3 ? ARMOR_TIER_COSTS[armorTier + 1] : 0;
  const nextArmorBonus = armorTier < 3 ? ARMOR_TIER_BONUSES[armorTier + 1] : ARMOR_TIER_BONUSES[3];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-2.5 sm:p-4 safe-x"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-white/18 bg-[#090e18]/95 p-3 sm:p-4 shadow-2xl text-slate-100 max-h-[calc(100dvh-1.5rem)] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/12">
          <div>
            <h2 className="font-display text-base font-bold tracking-wide text-white">
              Senjata, Kendaraan &amp; Garasi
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

        {/* 3 Compact Navigation Tabs */}
        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-900/90 p-1 border border-white/10">
          <button
            type="button"
            onClick={() => setTab('senjata')}
            className={`rounded-lg py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'senjata' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Senjata</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('kendaraan')}
            className={`rounded-lg py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'kendaraan' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            <span>Panggil</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('garasi')}
            className={`rounded-lg py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'garasi' ? 'bg-emerald-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Garasi &amp; Toko</span>
          </button>
        </div>

        {tab === 'senjata' && (
          <>
            {/* 4 Weapon Quadrants + Direct Lv.1..3 Upgrades */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {WEAPONS.map((w) => {
                const active = activeWeapon === w.id;
                const lv = weaponLevels[w.id] ?? 1;
                const dmgMult = lv === 3 ? 1.6 : lv === 2 ? 1.28 : 1.0;
                const rateMult = lv === 3 ? 0.78 : lv === 2 ? 0.88 : 1.0;
                const upgCost = lv < 3 ? WEAPON_UPGRADE_COSTS[lv] : 0;
                return (
                  <div
                    key={w.id}
                    onClick={() => {
                      onSelectWeapon(w.id as WeaponId);
                      onClose();
                    }}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                      active
                        ? 'bg-slate-800 border-white/60'
                        : 'bg-slate-900/80 border-white/10 hover:bg-slate-800/80'
                    }`}
                    style={active ? { borderColor: w.color } : undefined}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span style={{ color: w.color }}>{w.name}</span>
                        <span className="font-mono-tabular text-[10px] rounded bg-slate-950/70 px-1.5 py-0.5 text-amber-300">
                          Lv.{lv}
                        </span>
                      </div>
                      <div className="mt-1 text-[10px] font-mono-tabular text-slate-400">
                        DMG {Math.round(w.damage * dmgMult)} · {Math.round(1 / (w.fireRate * rateMult))}/s
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={lv >= 3}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpgradeWeapon(w.id as WeaponId);
                      }}
                      className={`w-full rounded-md py-1 px-2 text-[10px] font-semibold font-mono-tabular flex items-center justify-center gap-1 ${
                        lv >= 3
                          ? 'bg-slate-800/80 text-emerald-400 cursor-default'
                          : cash >= upgCost
                            ? 'bg-amber-400/20 hover:bg-amber-400/35 border border-amber-400/50 text-amber-200 cursor-pointer'
                            : 'bg-slate-800/60 text-slate-500 border border-white/5 cursor-pointer'
                      }`}
                    >
                      <ArrowUpCircle className="w-3 h-3" />
                      <span>{lv >= 3 ? 'MAX' : `Upgrade $${upgCost.toLocaleString()}`}</span>
                    </button>
                  </div>
                );
              })}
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
                        active
                          ? 'text-slate-950 border-transparent'
                          : 'bg-slate-900/80 text-slate-300 border-white/10 hover:bg-slate-800'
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
          </>
        )}

        {tab === 'kendaraan' && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DELIVER_ORDER.map((cid) => {
              const spec = VEHICLE_SPECS[cid];
              const cost = VEHICLE_DELIVERY_COSTS[cid];
              const affordable = cash >= cost;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => {
                    onDeliverVehicle(cid);
                    onClose();
                  }}
                  className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                    affordable
                      ? 'bg-slate-900/85 hover:bg-slate-800 border-white/15'
                      : 'bg-slate-900/50 border-white/8 opacity-75'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold truncate" style={{ color: spec.color }}>
                      {spec.name}
                    </div>
                    <div className="mt-0.5 text-[10px] font-mono-tabular text-slate-400">
                      {Math.round(spec.boostSpeed * 4.2)} km/h · ARM {spec.maxShield}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                    <span className="text-slate-300">Panggil</span>
                    <span className={affordable ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                      ${cost.toLocaleString()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'garasi' && (
          <div className="mt-3 space-y-3">
            {/* Metallic Garage Paint */}
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <Paintbrush className="w-3.5 h-3.5 text-amber-300" />
                  <span>Warna Cat Garasi</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-emerald-400">$150</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {GARAGE_PAINT_OPTIONS.map((p) => {
                  const selected = vehicleColorHex === p.hex;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onBuyVehicleColor(p.hex)}
                      title={p.name}
                      className={`h-9 rounded-lg border-2 flex items-center justify-center text-[9px] font-bold cursor-pointer ${
                        selected ? 'border-white scale-105' : 'border-white/20 hover:border-white/60'
                      }`}
                      style={{ backgroundColor: p.css }}
                    >
                      <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] text-white">
                        {selected ? '✓' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Character Outfit & Helmet Switcher */}
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold mb-2">
                <span className="flex items-center gap-1.5 text-slate-200">
                  <User className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Kostum &amp; Helm TPS</span>
                </span>
                <button
                  type="button"
                  onClick={onToggleHelmet}
                  className={`rounded-md px-2 py-1 text-[10px] font-semibold border cursor-pointer ${
                    helmetOn
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      : 'bg-slate-800 border-white/15 text-slate-300'
                  }`}
                >
                  Helm: {helmetOn ? 'Pakai' : 'Lepas'}
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {PLAYER_OUTFITS.map((o) => {
                  const selected = outfitId === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onSelectOutfit(o.id)}
                      title={o.name}
                      className={`h-9 rounded-lg border-2 flex items-center justify-center text-[10px] font-bold cursor-pointer ${
                        selected ? 'border-white scale-105' : 'border-white/20 hover:border-white/60'
                      }`}
                      style={{ backgroundColor: o.css }}
                    >
                      <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] text-white">
                        {selected ? '✓' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Armor Tier Reinforcement */}
            <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-cyan-200">
                  Baja Pelindung Lv.{armorTier}/3
                </div>
                <div className="text-[10px] font-mono-tabular text-slate-400">
                  {armorTier >= 3
                    ? `Bonus Maksimal: +${ARMOR_TIER_BONUSES[3]} Armor`
                    : `Berikutnya: +${nextArmorBonus} Armor Maks`}
                </div>
              </div>
              <button
                type="button"
                disabled={armorTier >= 3}
                onClick={onUpgradeArmorTier}
                className={`rounded-lg px-3 py-2 text-xs font-semibold font-mono-tabular shrink-0 ${
                  armorTier >= 3
                    ? 'bg-slate-800 text-emerald-400 cursor-default'
                    : 'bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-200 cursor-pointer'
                }`}
              >
                {armorTier >= 3 ? 'MAX' : `$${nextArmorCost.toLocaleString()}`}
              </button>
            </div>

            {/* Quick-Buy Field Supplies */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onBuyArmor}
                className="rounded-lg bg-[#0d2236] hover:bg-[#133352] border border-cyan-400/40 px-2 py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-semibold text-cyan-200 cursor-pointer"
              >
                <Shield className="w-4 h-4 text-cyan-300" />
                <span>Isi Armor</span>
                <span className="font-mono-tabular text-[10px] text-emerald-300">$200</span>
              </button>
              <button
                type="button"
                onClick={onBuyMedkit}
                className="rounded-lg bg-[#10291b] hover:bg-[#173e28] border border-emerald-400/40 px-2 py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-semibold text-emerald-200 cursor-pointer"
              >
                <Heart className="w-4 h-4 text-emerald-300" />
                <span>Medkit</span>
                <span className="font-mono-tabular text-[10px] text-emerald-300">$150</span>
              </button>
              <button
                type="button"
                onClick={onBribePolice}
                className={`rounded-lg border px-2 py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-semibold cursor-pointer ${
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
          </div>
        )}
      </div>
    </div>
  );
}
