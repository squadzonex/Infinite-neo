import { useEffect, useRef } from 'react';
import { MapPin, Trash2, X } from 'lucide-react';
import type { RadarBuildingRect } from '../engine/cityChunks';
import type { PlayerStats, RadarBlip } from '../engine/combatAndVehicles';

interface WorldMapModalProps {
  px: number;
  pz: number;
  yaw: number;
  districtName: string;
  districtColor: string;
  buildings: RadarBuildingRect[];
  blips: RadarBlip[];
  missionWaypoint: { x: number; z: number } | null;
  missionTitle: string;
  customPin: { x: number; z: number } | null;
  stats: PlayerStats;
  missionsCompleted: number;
  stuntsCompleted: number;
  rankLevel: number;
  rankTitle: string;
  rankColor: string;
  rankXp: number;
  nextRankXp: number;
  ownedPropertiesCount: number;
  passiveIncomePerCycle: number;
  onSetCustomPin: (x: number, z: number) => void;
  onClearCustomPin: () => void;
  onClose: () => void;
}

const MAP_RANGE_METERS = 240;

export function WorldMapModal({
  px,
  pz,
  yaw,
  districtName,
  districtColor,
  buildings,
  blips,
  missionWaypoint,
  missionTitle,
  customPin,
  stats,
  missionsCompleted,
  stuntsCompleted,
  rankLevel,
  rankTitle,
  rankColor,
  rankXp,
  nextRankXp,
  ownedPropertiesCount,
  passiveIncomePerCycle,
  onSetCustomPin,
  onClearCustomPin,
  onClose,
}: WorldMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const size = 460;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size / 2;
    const scale = half / MAP_RANGE_METERS;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, size, size);

    // Road grid (North-up orientation on full world map)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 6;
    const startX = Math.floor((px - MAP_RANGE_METERS) / 64) * 64;
    const endX = Math.ceil((px + MAP_RANGE_METERS) / 64) * 64;
    const startZ = Math.floor((pz - MAP_RANGE_METERS) / 64) * 64;
    const endZ = Math.ceil((pz + MAP_RANGE_METERS) / 64) * 64;

    ctx.beginPath();
    for (let gx = startX; gx <= endX; gx += 64) {
      const sx = half + (gx - px) * scale;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, size);
    }
    for (let gz = startZ; gz <= endZ; gz += 64) {
      const sz = half + (gz - pz) * scale;
      ctx.moveTo(0, sz);
      ctx.lineTo(size, sz);
    }
    ctx.stroke();

    // Buildings & District colors
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const x1 = half + (b.minX - px) * scale;
      const z1 = half + (b.minZ - pz) * scale;
      const w = (b.maxX - b.minX) * scale;
      const h = (b.maxZ - b.minZ) * scale;
      ctx.fillStyle =
        b.district === 'park'
          ? 'rgba(34, 197, 94, 0.38)'
          : b.district === 'harbor'
            ? 'rgba(249, 115, 22, 0.34)'
            : 'rgba(100, 116, 139, 0.42)';
      ctx.fillRect(x1, z1, w, h);
    }

    // Active GPS route (custom pin or mission waypoint)
    const activeTarget = customPin ?? missionWaypoint;
    if (activeTarget) {
      const tx = half + (activeTarget.x - px) * scale;
      const tz = half + (activeTarget.z - pz) * scale;
      ctx.strokeStyle = customPin ? 'rgba(34, 211, 238, 0.88)' : 'rgba(217, 70, 239, 0.88)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(half, half);
      if (Math.abs(tx - half) > Math.abs(tz - half)) {
        ctx.lineTo(tx, half);
        ctx.lineTo(tx, tz);
      } else {
        ctx.lineTo(half, tz);
        ctx.lineTo(tx, tz);
      }
      ctx.stroke();
    }

    // Radar / World Blips
    for (let i = 0; i < blips.length; i++) {
      const blip = blips[i];
      const bx = half + (blip.x - px) * scale;
      const bz = half + (blip.z - pz) * scale;
      if (bx < -12 || bx > size + 12 || bz < -12 || bz > size + 12) continue;

      if (blip.kind === 'mission') {
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(bx, bz, 6.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'pin') {
        ctx.fillStyle = '#22d3ee';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, bz, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'boss') {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.fillRect(bx - 5, bz - 5, 10, 10);
        ctx.strokeRect(bx - 5, bz - 5, 10, 10);
      } else if (blip.kind === 'courier') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(bx, bz, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'stunt') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, bz, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (blip.kind === 'property') {
        ctx.fillStyle = blip.owned ? '#22c55e' : '#f59e0b';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx, bz - 6);
        ctx.lineTo(bx + 5.2, bz - 1);
        ctx.lineTo(bx + 5.2, bz + 5);
        ctx.lineTo(bx - 5.2, bz + 5);
        ctx.lineTo(bx - 5.2, bz - 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'police') {
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(bx - 3.2, bz - 3.2, 6.4, 6.4);
      } else if (blip.kind === 'vehicle') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx - 2.4, bz - 2.4, 4.8, 4.8);
      }
    }

    // Player heading arrow at center
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // North badge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(size - 32, 8, 24, 20);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('U', size - 20, 18);
  }, [px, pz, yaw, buildings, blips, missionWaypoint, customPin]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * size;
    const cy = ((e.clientY - rect.top) / rect.height) * size;
    const scale = (size / 2) / MAP_RANGE_METERS;
    const worldX = px + (cx - size / 2) / scale;
    const worldZ = pz + (cy - size / 2) / scale;
    onSetCustomPin(worldX, worldZ);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-2.5 sm:p-4 safe-x"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl border border-white/18 bg-[#090e18]/96 p-3 sm:p-4 shadow-2xl text-slate-100 max-h-[calc(100dvh-1.5rem)] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-2 pb-2.5 sm:pb-3 border-b border-white/12">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2 className="font-display text-sm sm:text-lg font-bold text-white">
                Peta Kota &amp; Statistik
              </h2>
              <span
                className="rounded px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold bg-slate-900 border border-white/10"
                style={{ color: districtColor }}
              >
                {districtName}
              </span>
            </div>
            <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 truncate">
              Klik peta untuk Pin GPS · Misi: {missionTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Peta"
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
          {/* Interactive Map Canvas */}
          <div className="md:col-span-7 flex flex-col items-center">
            <canvas
              ref={canvasRef}
              width={size}
              height={size}
              onClick={handleCanvasClick}
              className="w-full max-w-[min(360px,54dvh)] md:max-w-[min(400px,62dvh)] aspect-square rounded-xl border border-white/15 cursor-crosshair bg-[#070b14]"
            />
            <div className="mt-2 w-full max-w-[min(360px,54dvh)] md:max-w-[min(400px,62dvh)] flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-300">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-fuchsia-400 inline-block" /> Misi
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> Pin GPS
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" /> Properti
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-orange-400/70 inline-block" /> Industri
                </span>
              </div>
              {customPin ? (
                <button
                  type="button"
                  onClick={onClearCustomPin}
                  className="flex items-center gap-1 rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus Pin</span>
                </button>
              ) : (
                <span className="flex items-center gap-1 text-cyan-300">
                  <MapPin className="w-3 h-3" /> Klik Peta = Pin
                </span>
              )}
            </div>
          </div>

          {/* Career Statistics Panel */}
          <div className="md:col-span-5 grid grid-cols-2 md:grid-cols-1 gap-2">
            <div className="col-span-2 md:col-span-1 rounded-xl bg-slate-900/90 border border-white/15 px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span style={{ color: rankColor }}>Lv.{rankLevel} {rankTitle}</span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {rankXp} / {nextRankXp} XP
                </span>
              </div>
            </div>
            {[
              { label: 'Properti Dimiliki', val: `${ownedPropertiesCount}/4 (+$${passiveIncomePerCycle}/20d)`, color: 'text-emerald-300' },
              { label: 'Total Eliminasi', val: stats.kills.toLocaleString(), color: 'text-red-300' },
              { label: 'Misi Selesai', val: missionsCompleted.toLocaleString(), color: 'text-fuchsia-300' },
              { label: 'Stunt & Cincin', val: stuntsCompleted.toLocaleString(), color: 'text-amber-300' },
              { label: 'Kendaraan Dicuri', val: stats.vehiclesStolen.toLocaleString(), color: 'text-cyan-300' },
              { label: 'Total Pendapatan', val: `$${stats.totalCashEarned.toLocaleString()}`, color: 'text-emerald-400' },
              { label: 'Jarak Jelajah', val: `${(stats.distanceM / 1000).toFixed(2)} km`, color: 'text-slate-200' },
              { label: 'Buronan Tertinggi', val: `${stats.highestWanted}★`, color: 'text-amber-400' },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl bg-slate-900/80 border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
              >
                <span className="text-[11px] text-slate-400 truncate">{s.label}</span>
                <span className={`font-mono-tabular text-xs font-bold shrink-0 ${s.color}`}>{s.val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
