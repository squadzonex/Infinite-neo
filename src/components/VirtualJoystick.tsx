import { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onMove: (x: number, y: number) => void;
  size?: number;
}

export function VirtualJoystick({ onMove, size = 112 }: VirtualJoystickProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const [sprinting, setSprinting] = useState(false);

  const maxRadius = size * 0.36;

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    const nx = dx / maxRadius;
    const ny = -dy / maxRadius;
    setKnobOffset({ x: dx, y: dy });
    setSprinting(Math.hypot(nx, ny) > 0.85);
    onMove(nx, ny);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setSprinting(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const knobSize = Math.round(size * 0.42);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Joystick Analog 360 Gerak & Lari Otomatis"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{ width: size, height: size }}
      className={`touch-none-strict relative rounded-full border flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)] transition-colors ${
        sprinting
          ? 'bg-[#1c1306]/60 border-amber-400/75'
          : active
            ? 'bg-[#081224]/65 border-cyan-400/70'
            : 'bg-[#080d18]/45 border-white/22'
      }`}
    >
      {/* Subtle auto-sprint outer ring cue */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-1.5 rounded-full border border-dashed transition-opacity ${
          active ? (sprinting ? 'border-amber-300/60 opacity-100' : 'border-white/20 opacity-70') : 'opacity-0'
        }`}
      />

      {/* Directional guide ticks */}
      <span className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/35" />
      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/35" />
      <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/35" />
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/35" />

      {/* Inner thumb knob */}
      <div
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`pointer-events-none rounded-full border shadow-lg transition-colors ${
          sprinting
            ? 'bg-amber-400/85 border-amber-100'
            : active
              ? 'bg-cyan-400/85 border-cyan-200'
              : 'bg-slate-200/40 border-white/40'
        }`}
      />

      {/* Subtle Lari hint when pulled past edge */}
      {sprinting && (
        <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] font-semibold tracking-wide text-amber-300">
          Lari
        </span>
      )}
    </div>
  );
}
