interface TacticalCompassProps {
  yaw: number; // Camera YXZ Euler yaw in radians (0 = facing -Z = North 0°)
}

interface CompassTick {
  deg: number;
  label?: string;
  major: boolean;
}

const COMPASS_TICKS: CompassTick[] = [];
const CARDINALS: Record<number, string> = {
  0: 'N',
  45: 'NE',
  90: 'E',
  135: 'SE',
  180: 'S',
  225: 'SW',
  270: 'W',
  315: 'NW',
};

for (let deg = 0; deg < 360; deg += 15) {
  const cardinal = CARDINALS[deg];
  const isThirty = deg % 30 === 0;
  COMPASS_TICKS.push({
    deg,
    label: cardinal ?? (isThirty ? String(deg) : undefined),
    major: Boolean(cardinal) || isThirty,
  });
}

function headingLabel(deg: number): string {
  const rounded = Math.round(deg) % 360;
  if (rounded >= 338 || rounded < 23) return `N ${rounded}`;
  if (rounded < 68) return `NE ${rounded}`;
  if (rounded < 113) return `E ${rounded}`;
  if (rounded < 158) return `SE ${rounded}`;
  if (rounded < 203) return `S ${rounded}`;
  if (rounded < 248) return `SW ${rounded}`;
  if (rounded < 293) return `W ${rounded}`;
  return `NW ${rounded}`;
}

export function TacticalCompass({ yaw }: TacticalCompassProps) {
  // Three.js YXZ Euler: yaw = 0 looks along -Z (North = 0°); turning left increases yaw -> West (270°)
  const heading = (((-yaw * 180) / Math.PI) % 360 + 360) % 360;
  const pxPerDeg = 2.6;
  const visibleHalfDeg = 72;

  return (
    <div
      aria-label="Kompas Taktis"
      className="pointer-events-none select-none flex flex-col items-center w-[210px] sm:w-[320px]"
    >
      {/* Numeric heading indicator above center caret */}
      <div className="mb-0.5 rounded px-1.5 py-[1px] bg-[#090d14]/82 border border-white/15 font-mono-tabular text-[10px] sm:text-[11px] font-semibold tracking-wider text-amber-300 shadow">
        {headingLabel(heading)}°
      </div>

      {/* Horizontal scrolling ribbon */}
      <div className="relative w-full h-6 sm:h-7 overflow-hidden rounded bg-[#090d14]/70 border border-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        {/* Soft edge fade masks */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-10 z-10 bg-gradient-to-r from-[#090d14]/95 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-10 z-10 bg-gradient-to-l from-[#090d14]/95 to-transparent"
        />

        {/* Center caret notch */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[4px] border-r-[4px] border-t-[5px] border-l-transparent border-r-transparent border-t-amber-300"
        />

        {/* Tick items positioned relative to current heading */}
        <div className="absolute inset-0">
          {COMPASS_TICKS.map((tick) => {
            let delta = tick.deg - heading;
            while (delta > 180) delta -= 360;
            while (delta < -180) delta += 360;
            if (Math.abs(delta) > visibleHalfDeg) return null;

            const isMainCardinal =
              tick.deg === 0 || tick.deg === 90 || tick.deg === 180 || tick.deg === 270;
            const offsetPx = delta * pxPerDeg;

            return (
              <div
                key={tick.deg}
                style={{ transform: `translate(calc(-50% + ${offsetPx.toFixed(1)}px), 0)` }}
                className="absolute left-1/2 top-0 bottom-0 flex flex-col items-center justify-end pb-[2px]"
              >
                {tick.label && (
                  <span
                    className={`font-mono-tabular leading-none mb-[2px] ${
                      isMainCardinal
                        ? 'text-[11px] sm:text-xs font-bold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                        : tick.deg % 45 === 0
                          ? 'text-[9px] sm:text-[10px] font-semibold text-amber-200/90'
                          : 'text-[9px] sm:text-[10px] font-medium text-slate-300/85'
                    }`}
                  >
                    {tick.label}
                  </span>
                )}
                <span
                  className={`block w-px ${
                    isMainCardinal
                      ? 'h-2 bg-amber-300'
                      : tick.major
                        ? 'h-1.5 bg-white/60'
                        : 'h-1 bg-white/30'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
