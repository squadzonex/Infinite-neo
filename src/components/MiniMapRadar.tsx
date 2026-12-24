import { useEffect, useRef } from 'react';
import type { RadarBuildingRect } from '../engine/cityChunks';
import type { RadarBlip } from '../engine/combatAndVehicles';

interface MiniMapRadarProps {
  px: number;
  pz: number;
  yaw: number;
  buildings: RadarBuildingRect[];
  blips: RadarBlip[];
  width?: number;
  height?: number;
  hpPct?: number;
  shieldPct?: number;
  specialPct?: number;
  wantedStars?: number;
  wantedEvading?: boolean;
  waypoint?: { x: number; z: number } | null;
  onClickMap?: () => void;
}

const RADAR_RANGE_METERS = 92;

export function MiniMapRadar({
  px,
  pz,
  yaw,
  buildings,
  blips,
  width = 186,
  height = 114,
  hpPct = 100,
  shieldPct = 100,
  specialPct = 100,
  wantedStars = 0,
  wantedEvading = false,
  waypoint = null,
  onClickMap,
}: MiniMapRadarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cx = width / 2;
    const cy = height / 2;
    const scale = (Math.min(width, height) * 0.56) / RADAR_RANGE_METERS * 1.15;
    const policeFlashBlue = Math.floor(Date.now() / 260) % 2 === 0;

    ctx.clearRect(0, 0, width, height);

    // Dark charcoal map background
    ctx.fillStyle = wantedStars > 0 && !wantedEvading ? (policeFlashBlue ? 'rgba(12, 20, 42, 0.9)' : 'rgba(38, 12, 18, 0.9)') : 'rgba(12, 16, 22, 0.88)';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(yaw);

    // Draw road grid lines every 64m
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
    ctx.lineWidth = 4;
    const startX = Math.floor((px - RADAR_RANGE_METERS * 1.5) / 64) * 64;
    const endX = Math.ceil((px + RADAR_RANGE_METERS * 1.5) / 64) * 64;
    const startZ = Math.floor((pz - RADAR_RANGE_METERS * 1.5) / 64) * 64;
    const endZ = Math.ceil((pz + RADAR_RANGE_METERS * 1.5) / 64) * 64;

    ctx.beginPath();
    for (let gx = startX; gx <= endX; gx += 64) {
      const rx = (gx - px) * scale;
      ctx.moveTo(rx, -RADAR_RANGE_METERS * 2);
      ctx.lineTo(rx, RADAR_RANGE_METERS * 2);
    }
    for (let gz = startZ; gz <= endZ; gz += 64) {
      const rz = (gz - pz) * scale;
      ctx.moveTo(-RADAR_RANGE_METERS * 2, rz);
      ctx.lineTo(RADAR_RANGE_METERS * 2, rz);
    }
    ctx.stroke();

    // Draw nearby building blocks
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      const x1 = (b.minX - px) * scale;
      const z1 = (b.minZ - pz) * scale;
      const w = (b.maxX - b.minX) * scale;
      const h = (b.maxZ - b.minZ) * scale;
      ctx.fillStyle =
        b.district === 'park'
          ? 'rgba(34, 197, 94, 0.36)'
          : b.district === 'harbor'
            ? 'rgba(249, 115, 22, 0.32)'
            : b.archetype === 4
              ? 'rgba(148, 163, 184, 0.34)'
              : b.archetype === 2
                ? 'rgba(120, 113, 108, 0.34)'
                : 'rgba(100, 116, 139, 0.36)';
      ctx.fillRect(x1, z1, w, h);
    }

    // Magenta GPS Route Line (Manhattan L-path along city streets to waypoint)
    if (waypoint) {
      const wx = (waypoint.x - px) * scale;
      const wz = (waypoint.z - pz) * scale;
      ctx.strokeStyle = 'rgba(217, 70, 239, 0.92)';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      if (Math.abs(wx) > Math.abs(wz)) {
        ctx.lineTo(wx, 0);
        ctx.lineTo(wx, wz);
      } else {
        ctx.lineTo(0, wz);
        ctx.lineTo(wx, wz);
      }
      ctx.stroke();
    }

    // Draw radar blips + police search cones
    for (let i = 0; i < blips.length; i++) {
      const blip = blips[i];
      const bx = (blip.x - px) * scale;
      const bz = (blip.z - pz) * scale;

      if (blip.policeCone) {
        ctx.save();
        ctx.translate(bx, bz);
        ctx.rotate(-(blip.yaw ?? 0));
        ctx.fillStyle = policeFlashBlue ? 'rgba(59, 130, 246, 0.28)' : 'rgba(239, 68, 68, 0.28)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 22, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (blip.kind === 'mission') {
        ctx.fillStyle = '#e879f9';
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, bz, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'boss') {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.6;
        ctx.save();
        ctx.translate(bx, bz);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeRect(-5, -5, 10, 10);
        ctx.restore();
      } else if (blip.kind === 'police') {
        ctx.fillStyle = policeFlashBlue ? '#3b82f6' : '#ef4444';
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1;
        ctx.fillRect(bx - 3.3, bz - 3.3, 6.6, 6.6);
        ctx.strokeRect(bx - 3.3, bz - 3.3, 6.6, 6.6);
      } else if (blip.kind === 'courier') {
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, bz, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'stunt') {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, bz, 3.2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (blip.kind === 'pin') {
        ctx.fillStyle = '#22d3ee';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, bz, 4.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'briefcase') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx - 3.2, bz - 2.6, 6.4, 5.2);
      } else if (blip.kind === 'property') {
        ctx.fillStyle = blip.owned ? '#22c55e' : '#f59e0b';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx, bz - 4.2);
        ctx.lineTo(bx + 3.8, bz - 0.8);
        ctx.lineTo(bx + 3.8, bz + 3.6);
        ctx.lineTo(bx - 3.8, bz + 3.6);
        ctx.lineTo(bx - 3.8, bz - 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (blip.kind === 'vehicle') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx - 2.8, bz - 2.8, 5.6, 5.6);
      } else if (blip.kind === 'drone_aggro') {
        ctx.fillStyle = policeFlashBlue ? '#ef4444' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(bx, bz, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'drone_patrol') {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(bx, bz, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'robot_aggro' || blip.kind === 'robot_patrol') {
        ctx.fillStyle =
          blip.kind === 'robot_aggro'
            ? policeFlashBlue
              ? '#f97316'
              : '#ef4444'
            : '#fbbf24';
        ctx.save();
        ctx.translate(bx, bz);
        ctx.rotate(Math.PI / 4);
        const s = blip.kind === 'robot_aggro' ? 5.6 : 4.4;
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.restore();
      } else if (blip.kind === 'hp') {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(bx, bz, 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(bx, bz, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // Clamped edge directional marker when GPS waypoint lies outside minimap bounds
    if (waypoint) {
      const dx = waypoint.x - px;
      const dz = waypoint.z - pz;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const rx = (dx * cosY - dz * sinY) * scale;
      const rz = (dx * sinY + dz * cosY) * scale;
      const maxX = cx - 7;
      const maxY = cy - 7;
      if (Math.abs(rx) > maxX || Math.abs(rz) > maxY) {
        const clamped = Math.max(Math.abs(rx) / maxX, Math.abs(rz) / maxY);
        const ex = cx + rx / clamped;
        const ey = cy + rz / clamped;
        ctx.fillStyle = '#f0abfc';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ex, ey, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Player white arrow pointing UP
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6.5);
    ctx.lineTo(cx + 5, cy + 5.2);
    ctx.lineTo(cx, cy + 2.5);
    ctx.lineTo(cx - 5, cy + 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // North marker pill on border
    const nX = cx + Math.sin(yaw) * (cx - 10);
    const nY = cy - Math.cos(yaw) * (cy - 10);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(nX - 6, nY - 6, 12, 12);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nX, nY + 0.5);
  }, [px, pz, yaw, buildings, blips, width, height, wantedStars, wantedEvading, waypoint]);

  return (
    <div
      style={{ width }}
      onClick={onClickMap}
      title={onClickMap ? 'Klik untuk buka Peta Kota (M)' : undefined}
      className={`rounded-sm border-2 border-black/85 bg-[#090d16]/95 shadow-[0_6px_20px_rgba(0,0,0,0.65)] overflow-hidden shrink-0 ${
        onClickMap ? 'cursor-pointer pointer-events-auto hover:border-cyan-400/70 transition-colors' : ''
      }`}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={{ width, height, display: 'block' }}
        aria-label="Peta Radar"
      />
      {/* Stacked Health / Armor / Special Ability Bars */}
      <div className="grid grid-cols-12 gap-[2px] bg-black/95 p-[2px] h-[9px]">
        <div className="col-span-5 bg-[#17351e] overflow-hidden">
          <div
            className="h-full transition-all duration-100"
            style={{
              width: `${Math.max(0, Math.min(100, hpPct))}%`,
              backgroundColor: hpPct < 30 ? '#ef4444' : '#4ade80',
            }}
          />
        </div>
        <div className="col-span-4 bg-[#102d3e] overflow-hidden">
          <div
            className="h-full bg-[#38bdf8] transition-all duration-100"
            style={{ width: `${Math.max(0, Math.min(100, shieldPct))}%` }}
          />
        </div>
        <div className="col-span-3 bg-[#3c310e] overflow-hidden">
          <div
            className="h-full bg-[#facc15] transition-all duration-100"
            style={{ width: `${Math.max(0, Math.min(100, specialPct))}%` }}
          />
        </div>
      </div>
    </div>
  );
}
