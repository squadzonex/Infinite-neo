import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bomb,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  Hand,
  MapPin,
  Moon,
  Move3d,
  Radio,
  RefreshCw,
  Shield,
  ShoppingBag,
  Star,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { MiniMapRadar } from './components/MiniMapRadar';
import { TacticalCompass } from './components/TacticalCompass';
import { VirtualJoystick } from './components/VirtualJoystick';
import { WeaponWheel } from './components/WeaponWheel';
import { WorldMapModal } from './components/WorldMapModal';
import { TIME_PRESETS } from './engine/atmosphere';
import { NeoMetropolisEngine, type TelemetrySnapshot } from './engine/cityEngine';
import {
  DIFFICULTY_CONFIGS,
  DIFFICULTY_ORDER,
  SPECIAL_ABILITY_CONFIGS,
  VEHICLE_SPECS,
  WEAPONS,
  type DifficultyId,
  type GrenadeType,
  type SpecialAbilityId,
  type WeaponId,
} from './engine/combatAndVehicles';
import { RADIO_STATIONS, type RadioStationId } from './engine/proceduralAudio';
import {
  detectDeviceProfile,
  QUALITY_PROFILES,
  QUALITY_TIER_ORDER,
  type QualityTierId,
} from './engine/deviceProfile';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  fps: 60,
  x: 0,
  y: 1.7,
  z: 16,
  yaw: 0,
  cx: 0,
  cz: 0,
  activeChunks: 25,
  qualityTier: 'desktop',
  isLocked: false,
  isTouchExploring: false,
  isPhotoMode: false,
  isFreeCam: false,
  isMuted: false,
  gameStarted: false,
  isPaused: false,
  spawnProtectionLeft: 0,
  timeOfDay: 9.5,
  timeLabel: '09:30',
  timeSpeed: 1,
  isNight: false,
  fov: 68,
  radioStation: 0,
  combat: {
    weaponId: 0,
    weaponLevels: [1, 1, 1, 1],
    activeGrenade: 'frag',
    fragCount: 4,
    empCount: 2,
    meleeReady: 1,
    armorTier: 0,
    vehicleColorHex: 0xe6a600,
    hp: 100,
    maxHp: 100,
    shield: 100,
    maxShield: 100,
    streak: 0,
    isDead: false,
    activeVehicle: null,
    vehicleFlightMode: false,
    vehicleSpeedKmh: 0,
    vehicleAltitudeM: 0,
    secondaryReady: 1,
    nearbyVehicleName: null,
    nearbyVehicleId: null,
    hitmarkerActive: false,
    hitmarkerKill: false,
    damageFlash: 0,
    damageNumbers: [],
    isAds: false,
    adsZoom: 1,
    spawnProtectionLeft: 0,
    difficulty: 'normal',
    cash: 500,
    wantedStars: 0,
    wantedEvading: false,
    wantedEvadePct: 0,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 0,
    specialId: 'bullet_time',
    specialEnergy: 100,
    specialActive: false,
    mission: {
      kind: 'deliver',
      title: 'Kirim Kendaraan Curian',
      detail: 'Curi kendaraan & capai titik GPS magenta',
      progress: 0,
      target: 1,
      reward: 1500,
      waypointX: 64,
      waypointZ: -64,
      distanceM: 90,
    },
    missionsCompleted: 0,
    stuntsCompleted: 0,
    toastText: null,
    toastColor: '#facc15',
    lastHospitalFee: 0,
    timeScale: 1,
    thirdPersonMode: false,
    outfitId: 'neon_blue',
    helmetOn: true,
    districtName: 'Pusat Kota Neo',
    districtColor: '#38bdf8',
    customPin: null,
    missionTimerLeft: 0,
    rankLevel: 1,
    rankTitle: 'Pendatang Kota',
    rankColor: '#94a3b8',
    rankXp: 0,
    nextRankXp: 200,
    ownedProperties: [],
    passiveIncomePerCycle: 0,
    passiveIncomeTimerPct: 0,
    savedVehicles: [],
    stats: {
      kills: 0,
      totalCashEarned: 0,
      vehiclesStolen: 0,
      distanceM: 0,
      highestWanted: 0,
    },
  },
  radarBuildings: [],
  radarBlips: [],
};

function useDeviceMode() {
  const [device, setDevice] = useState(() => {
    if (typeof window === 'undefined') {
      return { isTouch: false, isPhone: false, isCompactHeight: false, isLandscape: true };
    }
    const isTouch =
      window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    const w = window.innerWidth;
    const h = window.innerHeight;
    return {
      isTouch,
      isPhone: w < 640 || Math.min(w, h) < 520,
      isCompactHeight: h < 500,
      isLandscape: w > h,
    };
  });

  useEffect(() => {
    const update = () => {
      const isTouch =
        window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
      const w = window.innerWidth;
      const h = window.innerHeight;
      setDevice({
        isTouch,
        isPhone: w < 640 || Math.min(w, h) < 520,
        isCompactHeight: h < 500,
        isLandscape: w > h,
      });
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return device;
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NeoMetropolisEngine | null>(null);
  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastPosRef = useRef({ x: 0, y: 0 });

  const { isTouch, isPhone, isCompactHeight, isLandscape } = useDeviceMode();
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(() => ({
    ...INITIAL_TELEMETRY,
    qualityTier: detectDeviceProfile(),
  }));
  const [qualityTier, setQualityTier] = useState<QualityTierId>(() => detectDeviceProfile());
  const [hudHidden, setHudHidden] = useState(false);
  const [fogMultiplier, setFogMultiplier] = useState(1.0);
  const [fov, setFov] = useState(68);
  const [hasEnteredOnce, setHasEnteredOnce] = useState(false);
  const [photoDockCollapsed, setPhotoDockCollapsed] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  const photoModeRef = useRef(false);

  const openWeaponWheel = useCallback((open: boolean) => {
    setWheelOpen(open);
    if (open) {
      setMapOpen(false);
      if (document.pointerLockElement) document.exitPointerLock?.();
    }
    engineRef.current?.setWeaponWheelSlowMo(open);
  }, []);

  const toggleMapModal = useCallback((open: boolean) => {
    setMapOpen(open);
    if (open) {
      setWheelOpen(false);
      if (document.pointerLockElement) document.exitPointerLock?.();
    }
    engineRef.current?.setWeaponWheelSlowMo(open);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Tab' && !photoModeRef.current) {
        e.preventDefault();
        openWeaponWheel(true);
      } else if (e.code === 'KeyM' && !e.repeat && !photoModeRef.current) {
        e.preventDefault();
        setMapOpen((prev) => {
          const next = !prev;
          if (next) {
            setWheelOpen(false);
            if (document.pointerLockElement) document.exitPointerLock?.();
          }
          engineRef.current?.setWeaponWheelSlowMo(next);
          return next;
        });
      } else if (e.code === 'Escape') {
        openWeaponWheel(false);
        toggleMapModal(false);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Tab') {
        openWeaponWheel(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [openWeaponWheel, toggleMapModal]);

  const togglePhotoMode = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !photoModeRef.current;
    photoModeRef.current = next;
    engine.setPhotoMode(next, true);
    setPhotoDockCollapsed(false);
    if (next) setHasEnteredOnce(true);
  }, []);

  const toggleHud = useCallback(() => {
    setHudHidden((prev) => !prev);
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new NeoMetropolisEngine(mountEl, {
      onTelemetry: (snap) => {
        photoModeRef.current = snap.isPhotoMode;
        setTelemetry(snap);
        setQualityTier(snap.qualityTier);
        setFov(snap.fov);
        if (snap.isLocked || snap.isTouchExploring) setHasEnteredOnce(true);
      },
      onPhotoModeShortcut: () => togglePhotoMode(),
      onHideHudShortcut: () => toggleHud(),
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [togglePhotoMode, toggleHud]);

  const combat = telemetry.combat;
  const activeVehSpec = combat.activeVehicle ? VEHICLE_SPECS[combat.activeVehicle] : null;
  const isExploring = telemetry.isLocked || telemetry.isTouchExploring;
  const showTouchControls =
    !hudHidden &&
    isTouch &&
    !combat.isDead &&
    ((!telemetry.isPhotoMode && telemetry.isTouchExploring) ||
      (telemetry.isPhotoMode && telemetry.isFreeCam && photoDockCollapsed));

  const handleStartExplore = () => {
    setHasEnteredOnce(true);
    if (photoModeRef.current) {
      photoModeRef.current = false;
      engineRef.current?.setPhotoMode(false);
    }
    if (isTouch) engineRef.current?.startTouchExploration();
    else engineRef.current?.lockPointer();
  };

  const handleRespawn = () => {
    engineRef.current?.respawnPlayer();
    if (!isTouch) engineRef.current?.lockPointer();
  };

  const handleQualityTierChange = (tier: QualityTierId) => {
    setQualityTier(tier);
    engineRef.current?.setQualityTier(tier);
  };

  const handleDifficultyChange = (id: DifficultyId) => {
    engineRef.current?.setDifficulty(id);
  };

  const handleTimeChange = (hours: number) => {
    engineRef.current?.setTimeOfDay(hours);
  };

  const handleTimeSpeedChange = (mult: number) => {
    engineRef.current?.setTimeSpeed(mult);
  };

  const handleFogChange = (value: number) => {
    setFogMultiplier(value);
    engineRef.current?.setFogDensityMultiplier(value);
  };

  const handleFovChange = (value: number) => {
    setFov(value);
    engineRef.current?.setFov(value);
  };

  const handleFreeCamToggle = (enabled: boolean) => {
    engineRef.current?.setFreeCam(enabled);
  };

  const handleScreenshot = () => {
    engineRef.current?.captureScreenshot();
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const handleJoystickMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return;
    if (lookPointerIdRef.current !== null) return;
    lookPointerIdRef.current = e.pointerId;
    lookLastPosRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleTouchLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - lookLastPosRef.current.x;
    const dy = e.clientY - lookLastPosRef.current.y;
    lookLastPosRef.current = { x: e.clientX, y: e.clientY };
    engineRef.current?.rotateLookBy(dx, dy);
  };

  const handleTouchLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    lookPointerIdRef.current = null;
  };

  const activeProfile = QUALITY_PROFILES[qualityTier];
  const joystickSize = isPhone
    ? isCompactHeight
      ? 84
      : isLandscape
        ? 92
        : 100
    : isTouch
      ? 112
      : 122;
  const mapWidth = isPhone
    ? isCompactHeight
      ? 108
      : 122
    : isTouch
      ? 156
      : 196;
  const mapHeight = isPhone
    ? isCompactHeight
      ? 64
      : 74
    : isTouch
      ? 92
      : 118;
  const hpPct = Math.max(0, Math.min(100, (combat.hp / combat.maxHp) * 100));
  const shieldPct = Math.max(0, Math.min(100, (combat.shield / combat.maxShield) * 100));
  const specialCfg = SPECIAL_ABILITY_CONFIGS[combat.specialId];
  const activeRadio = RADIO_STATIONS[telemetry.radioStation] ?? RADIO_STATIONS[0];
  const hasWaypoint = combat.mission.kind !== 'hunt';
  const radarWaypoint =
    combat.customPin ??
    (hasWaypoint ? { x: combat.mission.waypointX, z: combat.mission.waypointZ } : null);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#04070d]">
      {/* WebGL Canvas Mount */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0 touch-none-strict" />

      {/* Red Damage Vignette Overlay */}
      {combat.damageFlash > 0.02 && (
        <div
          aria-hidden="true"
          style={{
            opacity: Math.min(0.85, combat.damageFlash),
            boxShadow: 'inset 0 0 110px 42px rgba(239, 68, 68, 0.85)',
          }}
          className="pointer-events-none fixed inset-0 z-[12] transition-opacity duration-75"
        />
      )}

      {/* Floating 3D-Projected Damage Numbers */}
      {!hudHidden && !telemetry.isPhotoMode && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[14] overflow-hidden">
          {combat.damageNumbers.map((pop) => (
            <span
              key={pop.id}
              style={{
                left: `${pop.sx}%`,
                top: `${pop.sy}%`,
                color: pop.color,
                opacity: pop.life,
                transform: `translate(-50%, -50%) scale(${pop.isKill ? 1.28 : 1.0})`,
              }}
              className="absolute font-display font-bold text-sm sm:text-base drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
            >
              {pop.isKill ? `KO +${pop.amount}` : pop.amount}
            </span>
          ))}
        </div>
      )}

      {/* Dedicated Right-Side Touch-Look Surface */}
      {showTouchControls && (
        <div
          aria-hidden="true"
          onPointerDown={handleTouchLookDown}
          onPointerMove={handleTouchLookMove}
          onPointerUp={handleTouchLookEnd}
          onPointerCancel={handleTouchLookEnd}
          className="fixed top-20 bottom-0 right-0 w-1/2 z-[15] touch-none-strict"
        />
      )}

      {/* ADS Red Dot Sight / 4x Tactical Sniper Scope Overlay */}
      {!hudHidden &&
        isExploring &&
        !telemetry.isPhotoMode &&
        !combat.isDead &&
        !activeVehSpec &&
        combat.isAds && (
          combat.adsZoom === 4 ? (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-[13] flex items-center justify-center overflow-hidden"
            >
              {/* Circular matte black scope housing vignette */}
              <div
                className="relative rounded-full border-[3px] border-slate-900 shadow-[0_0_0_9999px_rgba(4,7,11,0.96),inset_0_0_42px_rgba(0,0,0,0.85)]"
                style={{ width: 'min(74vmin, 560px)', height: 'min(74vmin, 560px)' }}
              >
                {/* Thin black tactical crosshair lines */}
                <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-black/85" />
                <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-black/85" />
                {/* Mil-dot range stadia ticks */}
                <div className="absolute left-1/2 -translate-x-1/2 top-[56%] w-2.5 h-[1.5px] bg-black/80" />
                <div className="absolute left-1/2 -translate-x-1/2 top-[62%] w-3.5 h-[1.5px] bg-black/80" />
                <div className="absolute left-1/2 -translate-x-1/2 top-[68%] w-4.5 h-[1.5px] bg-black/80" />
                <div className="absolute left-1/2 -translate-x-1/2 top-[74%] w-2.5 h-[1.5px] bg-black/80" />
                <div className="absolute top-1/2 -translate-y-1/2 left-[38%] w-[1.5px] h-2.5 bg-black/80" />
                <div className="absolute top-1/2 -translate-y-1/2 left-[62%] w-[1.5px] h-2.5 bg-black/80" />
                {/* Glowing center aiming dot */}
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.95)]" />
                <span className="absolute bottom-5 left-1/2 -translate-x-1/2 font-mono-tabular text-[10px] tracking-widest text-amber-200/80">
                  4× MIL-DOT
                </span>
              </div>
            </div>
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-[13] flex items-center justify-center"
            >
              {/* Crisp Red Dot Sight optic housing */}
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border border-red-400/35 shadow-[0_0_24px_rgba(239,68,68,0.12),inset_0_0_16px_rgba(0,0,0,0.28)] flex items-center justify-center">
                <div className="w-12 h-12 rounded-full border border-red-500/45 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.95)]" />
                </div>
                <span className="absolute -bottom-5 font-mono-tabular text-[9px] tracking-wider text-red-200/80">
                  2× RDS
                </span>
              </div>
            </div>
          )
        )}

      {/* Center Reticle + Hitmarker Crossflash */}
      {!hudHidden && isExploring && !telemetry.isPhotoMode && !combat.isDead && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[14] flex items-center justify-center"
        >
          <div className="relative flex items-center justify-center">
            {!combat.isAds && (
              <div
                className="w-2 h-2 rounded-full border border-white/85 shadow-[0_0_6px_rgba(34,211,238,0.85)]"
                style={{
                  borderColor: activeVehSpec ? activeVehSpec.color : WEAPONS[combat.weaponId].color,
                }}
              />
            )}
            {combat.hitmarkerActive && (
              <div
                className={`absolute w-7 h-7 transition-transform ${
                  combat.hitmarkerKill ? 'scale-125' : 'scale-100'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-2.5 h-0.5 rotate-45 ${
                    combat.hitmarkerKill ? 'bg-amber-300' : 'bg-white'
                  }`}
                />
                <span
                  className={`absolute top-1 right-1 w-2.5 h-0.5 -rotate-45 ${
                    combat.hitmarkerKill ? 'bg-amber-300' : 'bg-white'
                  }`}
                />
                <span
                  className={`absolute bottom-1 left-1 w-2.5 h-0.5 -rotate-45 ${
                    combat.hitmarkerKill ? 'bg-amber-300' : 'bg-white'
                  }`}
                />
                <span
                  className={`absolute bottom-1 right-1 w-2.5 h-0.5 rotate-45 ${
                    combat.hitmarkerKill ? 'bg-amber-300' : 'bg-white'
                  }`}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top HUD: Info + Mission Objective (Left/Center) + Cash / 5 Wanted Stars / Quick Actions (Right) */}
      {!hudHidden && (
        <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 safe-top safe-x flex items-start justify-between gap-2 max-w-full">
          {/* Top-Left: Compact Telemetry + Touch Minimap (HP & Tablet) */}
          <div
            className={`pointer-events-auto flex min-w-0 ${
              isTouch && isCompactHeight
                ? 'flex-row items-start gap-1.5 max-w-[56vw]'
                : 'flex-col items-start gap-1.5 max-w-[48vw] sm:max-w-[270px] md:max-w-[290px]'
            }`}
          >
            {!telemetry.isPhotoMode && isTouch && (
              <div className="shrink-0">
                <MiniMapRadar
                  px={telemetry.x}
                  pz={telemetry.z}
                  yaw={telemetry.yaw}
                  buildings={telemetry.radarBuildings}
                  blips={telemetry.radarBlips}
                  width={mapWidth}
                  height={mapHeight}
                  hpPct={hpPct}
                  shieldPct={shieldPct}
                  specialPct={combat.specialEnergy}
                  wantedStars={combat.wantedStars}
                  wantedEvading={combat.wantedEvading}
                  waypoint={radarWaypoint}
                  onClickMap={() => toggleMapModal(true)}
                />
              </div>
            )}
            <div className="min-w-0 max-w-full rounded-lg bg-[#080d18]/82 border border-white/12 px-2 py-1 sm:px-3 sm:py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                <span className="font-display text-[11px] sm:text-sm font-semibold tracking-wide text-slate-100 truncate">
                  {isPhone || isTouch ? 'Neo-Metropolis' : 'Infinite Neo-Metropolis'}
                </span>
                <span
                  className="rounded bg-slate-900/90 border border-white/10 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-semibold truncate max-w-[118px] sm:max-w-[150px]"
                  style={{ color: combat.districtColor }}
                >
                  {combat.districtName}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[9px] sm:text-xs text-slate-300 font-mono-tabular">
                <span className="inline-flex items-center gap-1 text-amber-200">
                  {telemetry.isNight ? (
                    <Moon className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-cyan-300" />
                  ) : (
                    <Sun className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300" />
                  )}
                  {telemetry.timeLabel}
                </span>
                {!isCompactHeight && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span>({telemetry.cx},{telemetry.cz})</span>
                  </>
                )}
                {!isPhone && !isTouch && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span>{activeProfile.shortLabel}</span>
                    <span className="text-slate-600">·</span>
                    <span>{telemetry.activeChunks}C</span>
                  </>
                )}
                <span className="text-slate-600">·</span>
                <span
                  className="font-semibold"
                  style={{ color: DIFFICULTY_CONFIGS[combat.difficulty].color }}
                >
                  {DIFFICULTY_CONFIGS[combat.difficulty].label}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-cyan-300">{telemetry.fps} FPS</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9px] sm:text-[10px] font-mono-tabular">
                <span className="font-bold" style={{ color: combat.rankColor }}>
                  Lv.{combat.rankLevel} {combat.rankTitle}
                </span>
                {combat.passiveIncomePerCycle > 0 && (
                  <span className="text-emerald-400 font-semibold">
                    +${combat.passiveIncomePerCycle}/20d
                  </span>
                )}
              </div>
              {combat.streak > 0 && (
                <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-amber-300">
                  <Flame className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  <span>{combat.streak} Eliminasi</span>
                </div>
              )}
              {combat.spawnProtectionLeft > 0 && isExploring && !telemetry.isPhotoMode && !combat.isDead && (
                <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-cyan-500/20 border border-cyan-400/50 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-mono-tabular font-semibold text-cyan-200 ml-1">
                  <Shield className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  <span>Aman {combat.spawnProtectionLeft.toFixed(1)}s</span>
                </div>
              )}
            </div>
          </div>

          {/* Top-Center: Active Mission Objective + Compass (Tablet/Desktop) */}
          {!telemetry.isPhotoMode && (
            <div className="hidden md:flex flex-1 min-w-0 flex-col items-center gap-1 pt-0.5 pointer-events-auto max-w-[360px]">
              {!isCompactHeight && <TacticalCompass yaw={telemetry.yaw} />}
              {!combat.isDead && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleMission()}
                  title="Ganti Kontrak Misi (G)"
                  className="max-w-full flex items-center gap-1.5 rounded-md bg-[#0a0f1c]/88 border border-fuchsia-400/45 px-2.5 py-1 text-[11px] text-slate-100 hover:bg-[#161f38] cursor-pointer"
                >
                  <span className="font-semibold text-fuchsia-300 truncate">{combat.mission.title}</span>
                  <span className="font-mono-tabular text-slate-300 shrink-0">
                    {combat.mission.progress}/{combat.mission.target}
                  </span>
                  {hasWaypoint && (
                    <span className="font-mono-tabular text-fuchsia-200 shrink-0">
                      {combat.mission.distanceM}m
                    </span>
                  )}
                  {combat.missionTimerLeft > 0 && (
                    <span
                      className={`font-mono-tabular font-bold shrink-0 ${
                        combat.missionTimerLeft <= 10 ? 'text-red-400' : 'text-amber-300'
                      }`}
                    >
                      {Math.ceil(combat.missionTimerLeft)}d
                    </span>
                  )}
                  <span className="font-mono-tabular text-emerald-400 font-semibold shrink-0">
                    +${combat.mission.reward.toLocaleString()}
                  </span>
                </button>
              )}
              {!combat.isDead && combat.bossName && combat.bossMaxHp > 0 && (
                <div className="w-56 max-w-full rounded-md bg-[#1a090c]/92 border border-red-500/75 px-2.5 py-1 shadow-lg">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-wide text-red-200">
                    <span className="truncate">{combat.bossName}</span>
                    <span className="font-mono-tabular shrink-0">{combat.bossHp}/{combat.bossMaxHp}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-red-950 overflow-hidden">
                    <div
                      className="h-full bg-red-500 transition-all duration-100"
                      style={{ width: `${Math.max(0, Math.min(100, (combat.bossHp / combat.bossMaxHp) * 100))}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top-Right: Cash ($), 5 Wanted Stars & Quick Actions */}
          <div className="pointer-events-auto flex flex-col items-end gap-1 shrink-0 max-w-[48vw] sm:max-w-none">
            <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5">
              {!telemetry.isPhotoMode && (
                <>
                  <button
                    type="button"
                    onClick={() => toggleMapModal(!mapOpen)}
                    title="Peta Kota & Statistik (M)"
                    aria-label="Peta Kota"
                    className={`min-h-[34px] min-w-[34px] sm:min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg border px-2 sm:px-2.5 text-xs font-semibold cursor-pointer ${
                      mapOpen
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-[#080d18]/85 border-cyan-400/45 text-cyan-200 hover:bg-[#0f1c2e]'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden md:inline">Peta</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openWeaponWheel(!wheelOpen)}
                    title="Senjata & Toko (Tab)"
                    aria-label="Senjata dan Toko"
                    className="min-h-[34px] min-w-[34px] sm:min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg bg-[#080d18]/85 border border-emerald-400/45 px-2 sm:px-2.5 text-xs font-semibold text-emerald-300 hover:bg-[#0f1c2e] cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden md:inline">Senjata</span>
                  </button>
                </>
              )}

              {activeVehSpec && !telemetry.isPhotoMode && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleRadioStation()}
                  title="Ganti Radio (R)"
                  aria-label="Ganti Radio"
                  className="min-h-[34px] min-w-[34px] sm:min-h-[38px] flex items-center justify-center gap-1 rounded-lg bg-[#080d18]/85 border px-2 sm:px-2.5 text-[11px] font-semibold cursor-pointer"
                  style={{ borderColor: activeRadio.color, color: activeRadio.color }}
                >
                  <Radio className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden lg:inline">{activeRadio.name}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleMute}
                title="Audio (N)"
                aria-label={telemetry.isMuted ? 'Nyalakan Audio' : 'Bisukan Audio'}
                className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg bg-[#080d18]/82 border border-white/14 px-1.5 sm:px-2 text-xs text-slate-200 hover:bg-[#0f172a] cursor-pointer"
              >
                {telemetry.isMuted ? (
                  <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400" />
                )}
              </button>

              <button
                type="button"
                onClick={togglePhotoMode}
                aria-label="Photo Mode"
                className={`min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center gap-1.5 rounded-lg border px-2 sm:px-2.5 text-xs font-medium cursor-pointer ${
                  telemetry.isPhotoMode
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                    : 'bg-[#080d18]/82 text-slate-100 border-white/14 hover:bg-[#0f172a]'
                }`}
              >
                <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden md:inline">{telemetry.isPhotoMode ? 'Keluar' : 'Foto'}</span>
              </button>

              <button
                type="button"
                onClick={toggleHud}
                title="Sembunyikan HUD (H)"
                aria-label="Sembunyikan HUD"
                className="min-h-[34px] min-w-[34px] sm:min-h-[38px] sm:min-w-[38px] flex items-center justify-center rounded-lg bg-[#080d18]/82 border border-white/14 px-1.5 sm:px-2 text-xs text-slate-200 hover:bg-[#0f172a] cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>

            {/* Cash Counter ($) & 5 Wanted Stars */}
            {!telemetry.isPhotoMode && (
              <div className="mt-0.5 flex flex-col items-end pr-0.5">
                <div className="rounded bg-black/45 px-1.5 py-0.5 font-display font-bold text-sm sm:text-xl md:text-2xl leading-none tracking-tight text-[#4ade80] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] font-mono-tabular">
                  ${combat.cash.toLocaleString()}
                </div>
                <div
                  className={`mt-1 flex items-center gap-0.5 rounded px-1.5 py-0.5 ${
                    combat.wantedStars > 0
                      ? combat.wantedEvading
                        ? 'bg-[#090e18]/85 border border-cyan-400/60'
                        : 'bg-[#2a0c12]/85 border border-red-400/70'
                      : 'bg-black/35'
                  }`}
                >
                  {[1, 2, 3, 4, 5].map((starIdx) => {
                    const lit = starIdx <= combat.wantedStars;
                    return (
                      <Star
                        key={starIdx}
                        className={`w-3 h-3 sm:w-4 sm:h-4 ${
                          lit
                            ? combat.wantedEvading
                              ? 'text-cyan-300 fill-cyan-300'
                              : 'text-amber-300 fill-amber-300'
                            : 'text-slate-600/70'
                        }`}
                      />
                    );
                  })}
                  {combat.wantedEvading && combat.wantedStars > 0 && (
                    <span className="ml-1 font-mono-tabular text-[9px] text-cyan-200 font-semibold">
                      KABUR
                    </span>
                  )}
                </div>
                {combat.wantedEvading && combat.wantedStars > 0 && (
                  <div className="mt-0.5 w-20 sm:w-24 h-1 rounded-full bg-slate-900/90 overflow-hidden">
                    <div
                      className="h-full bg-cyan-400 transition-all duration-150"
                      style={{ width: `${Math.round(combat.wantedEvadePct * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </header>
      )}

      {/* Mobile Compact Mission & Boss Strip (visible on < md so phones never miss mission info) */}
      {!hudHidden && !telemetry.isPhotoMode && !combat.isDead && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-20 flex md:hidden flex-col items-center gap-1 max-w-[92vw] ${
            isCompactHeight ? 'top-[86px]' : 'top-[144px] sm:top-[162px]'
          }`}
        >
          <button
            type="button"
            onClick={() => engineRef.current?.cycleMission()}
            className="pointer-events-auto max-w-full flex items-center gap-1.5 rounded-md bg-[#0a0f1c]/82 border border-fuchsia-400/40 px-2.5 py-0.5 text-[10px] text-slate-100 cursor-pointer"
          >
            <span className="font-semibold text-fuchsia-300 truncate max-w-[140px]">
              {combat.mission.title}
            </span>
            <span className="font-mono-tabular text-slate-300 shrink-0">
              {combat.mission.progress}/{combat.mission.target}
            </span>
            {hasWaypoint && (
              <span className="font-mono-tabular text-fuchsia-200 shrink-0">
                {combat.mission.distanceM}m
              </span>
            )}
            {combat.missionTimerLeft > 0 && (
              <span
                className={`font-mono-tabular font-bold shrink-0 ${
                  combat.missionTimerLeft <= 10 ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {Math.ceil(combat.missionTimerLeft)}d
              </span>
            )}
          </button>
          {combat.bossName && combat.bossMaxHp > 0 && (
            <div className="w-44 max-w-full rounded bg-[#1a090c]/90 border border-red-500/75 px-2 py-0.5">
              <div className="flex items-center justify-between gap-1 text-[9px] font-bold text-red-200">
                <span className="truncate">{combat.bossName}</span>
                <span className="font-mono-tabular shrink-0">{combat.bossHp}</span>
              </div>
              <div className="mt-0.5 h-1 w-full rounded-full bg-red-950 overflow-hidden">
                <div
                  className="h-full bg-red-500"
                  style={{ width: `${Math.max(0, Math.min(100, (combat.bossHp / combat.bossMaxHp) * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Event Toast Banner (MISSION PASSED, STUNT JUMP, WANTED, SPECIAL) */}
      {!hudHidden && !telemetry.isPhotoMode && combat.toastText && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed top-24 sm:top-28 left-1/2 -translate-x-1/2 z-[25] max-w-[92vw]"
        >
          <div
            className="rounded-lg bg-[#080d18]/92 border-2 px-3 sm:px-4 py-1.5 font-display text-xs sm:text-base font-bold tracking-wide shadow-2xl text-center whitespace-normal break-words"
            style={{ borderColor: combat.toastColor, color: combat.toastColor }}
          >
            {combat.toastText}
          </div>
        </div>
      )}

      {/* Desktop Bottom-Left Minimap + Stacked Bars + Special Toggle (never overlaps Touch UI) */}
      {!hudHidden && !isTouch && !telemetry.isPhotoMode && (
        <div className="pointer-events-none fixed bottom-14 left-4 z-20 flex flex-col items-start gap-1.5">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleSpecial()}
              title="Aktifkan Special Ability (Q)"
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                combat.specialActive
                  ? 'text-slate-950 border-transparent'
                  : 'bg-[#080d18]/86 text-slate-200 border-white/15 hover:bg-slate-800'
              }`}
              style={combat.specialActive ? { backgroundColor: specialCfg.color } : undefined}
            >
              Q · {specialCfg.label} ({combat.specialEnergy}%)
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.cycleSpecial()}
              title="Ganti Karakter (Z)"
              className="rounded-md bg-[#080d18]/86 border border-white/15 px-2 py-1 text-[10px] font-mono-tabular text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Z · {specialCfg.charName}
            </button>
            {!combat.activeVehicle && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleCameraPerspective()}
                title="Ganti Kamera FPS / TPS (V)"
                className={`rounded-md border px-2 py-1 text-[10px] font-mono-tabular cursor-pointer ${
                  combat.thirdPersonMode
                    ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                    : 'bg-[#080d18]/86 border-white/15 text-slate-300 hover:bg-slate-800'
                }`}
              >
                V · {combat.thirdPersonMode ? 'TPS' : 'FPS'}
              </button>
            )}
          </div>
          <MiniMapRadar
            px={telemetry.x}
            pz={telemetry.z}
            yaw={telemetry.yaw}
            buildings={telemetry.radarBuildings}
            blips={telemetry.radarBlips}
            width={mapWidth}
            height={mapHeight}
            hpPct={hpPct}
            shieldPct={shieldPct}
            specialPct={combat.specialEnergy}
            wantedStars={combat.wantedStars}
            wantedEvading={combat.wantedEvading}
            waypoint={radarWaypoint}
            onClickMap={() => toggleMapModal(true)}
          />
        </div>
      )}

      {/* Radial Weapon & Quick Shop Modal */}
      {wheelOpen && !telemetry.isPhotoMode && !combat.isDead && (
        <WeaponWheel
          activeWeapon={combat.weaponId}
          weaponLevels={combat.weaponLevels}
          fragCount={combat.fragCount}
          empCount={combat.empCount}
          armorTier={combat.armorTier}
          vehicleColorHex={combat.vehicleColorHex}
          cash={combat.cash}
          wantedStars={combat.wantedStars}
          specialId={combat.specialId}
          radioStation={telemetry.radioStation}
          outfitId={combat.outfitId}
          helmetOn={combat.helmetOn}
          rankLevel={combat.rankLevel}
          rankTitle={combat.rankTitle}
          rankColor={combat.rankColor}
          ownedProperties={combat.ownedProperties}
          passiveIncomePerCycle={combat.passiveIncomePerCycle}
          savedVehicles={combat.savedVehicles}
          onSelectWeapon={(id) => engineRef.current?.setWeapon(id)}
          onUpgradeWeapon={(id) => engineRef.current?.upgradeWeapon(id)}
          onBuyGrenade={(kind: GrenadeType) => engineRef.current?.buyGrenade(kind)}
          onUpgradeArmorTier={() => engineRef.current?.upgradeArmorTier()}
          onBuyVehicleColor={(hex) => engineRef.current?.buyVehicleColor(hex)}
          onDeliverVehicle={(classId) => engineRef.current?.deliverVehicle(classId)}
          onSaveCurrentVehicle={() => engineRef.current?.saveCurrentVehicle()}
          onSummonSavedVehicle={(slotIndex) => engineRef.current?.summonSavedVehicle(slotIndex)}
          onDeleteSavedVehicle={(slotIndex) => engineRef.current?.deleteSavedVehicle(slotIndex)}
          onBuyProperty={(id) => engineRef.current?.buyProperty(id)}
          onBuyArmor={() => engineRef.current?.buyArmor()}
          onBuyMedkit={() => engineRef.current?.buyMedkit()}
          onBribePolice={() => engineRef.current?.bribePolice()}
          onSelectSpecial={(id: SpecialAbilityId) => engineRef.current?.setSpecialId(id)}
          onSelectRadio={(id: RadioStationId) => engineRef.current?.setRadioStation(id)}
          onSelectOutfit={(id) => engineRef.current?.setOutfit(id)}
          onToggleHelmet={() => engineRef.current?.toggleHelmet()}
          onClose={() => openWeaponWheel(false)}
        />
      )}

      {/* Full-Screen City World Map & Career Stats Modal */}
      {mapOpen && !telemetry.isPhotoMode && !combat.isDead && (
        <WorldMapModal
          px={telemetry.x}
          pz={telemetry.z}
          yaw={telemetry.yaw}
          districtName={combat.districtName}
          districtColor={combat.districtColor}
          buildings={telemetry.radarBuildings}
          blips={telemetry.radarBlips}
          missionWaypoint={
            hasWaypoint ? { x: combat.mission.waypointX, z: combat.mission.waypointZ } : null
          }
          missionTitle={combat.mission.title}
          customPin={combat.customPin}
          stats={combat.stats}
          missionsCompleted={combat.missionsCompleted}
          stuntsCompleted={combat.stuntsCompleted}
          rankLevel={combat.rankLevel}
          rankTitle={combat.rankTitle}
          rankColor={combat.rankColor}
          rankXp={combat.rankXp}
          nextRankXp={combat.nextRankXp}
          ownedPropertiesCount={combat.ownedProperties.length}
          passiveIncomePerCycle={combat.passiveIncomePerCycle}
          onSetCustomPin={(x, z) => engineRef.current?.setCustomPin(x, z)}
          onClearCustomPin={() => engineRef.current?.clearCustomPin()}
          onClose={() => toggleMapModal(false)}
        />
      )}

      {/* Nearby Vehicle Enter Prompt */}
      {!hudHidden &&
        isExploring &&
        !telemetry.isPhotoMode &&
        !combat.isDead &&
        !combat.activeVehicle &&
        combat.nearbyVehicleName && (
          <div
            className={`fixed left-1/2 -translate-x-1/2 z-20 max-w-[90vw] ${
              isTouch ? (isCompactHeight ? 'bottom-32' : 'bottom-40') : 'bottom-24'
            }`}
          >
            <button
              type="button"
              onClick={() => engineRef.current?.toggleVehicle()}
              className="max-w-full flex items-center gap-2 rounded-xl bg-[#071324]/88 border border-cyan-400/60 px-3.5 py-2 text-xs sm:text-sm font-semibold text-cyan-200 shadow-lg hover:bg-cyan-500/20 cursor-pointer"
            >
              <Car className="w-4 h-4 text-cyan-300 shrink-0" />
              <span className="truncate">
                {isTouch ? 'Ketuk Curi:' : 'Tekan F Curi:'} {combat.nearbyVehicleName}
              </span>
            </button>
          </div>
        )}

      {/* Desktop Survival HUD (Vehicle Cockpit OR On-Foot 4-Weapon Bar; hidden on Touch tablets/phones) */}
      {!hudHidden && isExploring && !telemetry.isPhotoMode && !combat.isDead && !isTouch && (
        <div className="pointer-events-none fixed bottom-14 right-4 z-20 w-64 max-w-[calc(100vw-2rem)]">
          <div className="pointer-events-auto rounded-xl bg-[#070d19]/84 border border-white/14 p-2.5 shadow-xl">
            <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-300 mb-1.5">
              <span className="text-emerald-300">HP {combat.hp}</span>
              <span className="text-cyan-300">ARM {combat.shield}</span>
              <span className="text-amber-300">SPC {combat.specialEnergy}%</span>
            </div>

            {activeVehSpec ? (
              <div className="pt-1.5 border-t border-white/10">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span style={{ color: activeVehSpec.color }} className="truncate">
                    {activeVehSpec.name}
                  </span>
                  <span className="font-mono-tabular text-slate-200 shrink-0">
                    {combat.vehicleSpeedKmh} km/h · <span className="text-cyan-300">ALT {combat.vehicleAltitudeM}m</span>
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-300">
                  <Zap className="w-3 h-3 text-amber-300 shrink-0" />
                  <span className="truncate">{activeVehSpec.secondaryName}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{ width: `${Math.round(combat.secondaryReady * 100)}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleVehicleFlight()}
                    title="Ganti Mode Darat / Terbang (B)"
                    className={`rounded px-1.5 py-0.5 text-[9px] font-bold cursor-pointer shrink-0 ${
                      combat.vehicleFlightMode
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                        : 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                    }`}
                  >
                    B · {combat.vehicleFlightMode ? 'TERBANG' : 'DARAT'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-1.5 border-t border-white/10 space-y-1.5">
                <div className="grid grid-cols-4 gap-1">
                  {WEAPONS.map((w) => {
                    const active = combat.weaponId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => engineRef.current?.setWeapon(w.id as WeaponId)}
                        className={`rounded-md px-1 py-1 text-[10px] font-semibold border transition-colors cursor-pointer truncate ${
                          active
                            ? 'bg-slate-800 text-white border-white/40'
                            : 'bg-slate-900/60 text-slate-400 border-transparent hover:text-slate-200'
                        }`}
                        style={active ? { borderColor: w.color, color: w.color } : undefined}
                      >
                        {w.id + 1} {w.shortName}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.throwGrenade()}
                    title="Lempar Granat (E)"
                    className={`flex-1 rounded-md border px-2 py-1 flex items-center justify-center gap-1 cursor-pointer ${
                      combat.activeGrenade === 'frag'
                        ? 'bg-orange-500/15 border-orange-400/50 text-orange-200'
                        : 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    }`}
                  >
                    <Bomb className="w-3 h-3 shrink-0" />
                    <span>
                      E · {combat.activeGrenade === 'frag' ? `Frag ${combat.fragCount}` : `EMP ${combat.empCount}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.cycleGrenadeType()}
                    title="Ganti Frag / EMP (T)"
                    className="rounded-md bg-slate-900/80 border border-white/15 px-1.5 py-1 text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    T
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerMelee()}
                    title="Pukulan Jarak Dekat (X)"
                    className="rounded-md bg-amber-500/15 border border-amber-400/50 px-2 py-1 text-amber-200 hover:bg-amber-500/25 flex items-center gap-1 cursor-pointer"
                  >
                    <Hand className="w-3 h-3 shrink-0" />
                    <span>X</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Restore HUD Button */}
      {hudHidden && (
        <button
          type="button"
          onClick={toggleHud}
          className="fixed bottom-4 right-4 z-30 min-h-[42px] flex items-center gap-1.5 rounded-lg bg-[#080d18]/72 border border-white/18 px-3.5 py-2 text-xs text-slate-200 cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          <span>Tampilkan HUD</span>
        </button>
      )}

      {/* Dramatic Respawn Screen when HP === 0 */}
      {combat.isDead && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#190508]/80 p-3 sm:p-4">
          <div className="max-w-md w-full max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-xl bg-[#0a0b10]/92 border-y-4 border-red-600 p-5 sm:p-7 text-center shadow-2xl">
            <h2 className="font-display text-4xl sm:text-6xl font-black tracking-widest text-[#ef4444] drop-shadow-[0_4px_18px_rgba(239,68,68,0.55)]">
              WASTED
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-slate-300 font-mono-tabular">
              Biaya Rumah Sakit: <span className="text-red-400 font-semibold">-${combat.lastHospitalFee}</span> · Misi Selesai: {combat.missionsCompleted} · Stunt: {combat.stuntsCompleted}
            </p>
            <button
              type="button"
              onClick={handleRespawn}
              className="mt-5 min-h-[46px] w-full flex items-center justify-center gap-2 rounded-lg bg-slate-100 hover:bg-white text-slate-950 font-bold text-sm tracking-wide cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Bangkit Kembali</span>
            </button>
          </div>
        </div>
      )}

      {/* Initial / Paused Exploration Overlay */}
      {!hudHidden && !isExploring && !telemetry.isPhotoMode && !combat.isDead && (
        <div
          onClick={isTouch ? handleStartExplore : undefined}
          className="fixed inset-0 z-10 flex items-center justify-center p-3 sm:p-4 pointer-events-none"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto max-w-md w-full max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl bg-[#070c17]/90 border border-white/14 p-4 sm:p-6 text-center shadow-2xl"
          >
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              Infinite Neo-Metropolis
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-300">
              {telemetry.gameStarted || hasEnteredOnce
                ? 'Permainan dijeda.'
                : 'Jelajahi kota, kendarai berbagai kendaraan, dan selesaikan misi.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-1">Mode:</span>
              {DIFFICULTY_ORDER.map((diffId) => {
                const cfg = DIFFICULTY_CONFIGS[diffId];
                const active = combat.difficulty === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => handleDifficultyChange(diffId)}
                    className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'text-slate-950 border-transparent'
                        : 'bg-slate-800/80 text-slate-300 border-white/10 hover:bg-slate-700'
                    }`}
                    style={active ? { backgroundColor: cfg.color } : undefined}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleStartExplore}
                className="min-h-[46px] flex-1 px-5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                {telemetry.gameStarted || hasEnteredOnce ? 'Lanjutkan' : 'Masuk Kota'}
              </button>
              <button
                type="button"
                onClick={togglePhotoMode}
                className="min-h-[46px] flex-1 px-5 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-white/12 font-medium text-sm cursor-pointer"
              >
                Photo Mode
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ergonomic Touch Controls (HP & Tablet Portrait/Landscape) */}
      {showTouchControls && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 safe-bottom safe-x flex items-end justify-between gap-2 pb-2 sm:pb-3">
          {/* Bottom-Left: 360 Analog Joystick */}
          <div className="pointer-events-auto shrink-0">
            <VirtualJoystick onMove={handleJoystickMove} size={joystickSize} />
          </div>

          {/* Bottom-Right: Wrapped Upper Utility Pills + Lower Primary Action Cluster */}
          <div className="pointer-events-auto flex flex-col items-end gap-1.5 min-w-0 max-w-[calc(100vw-124px)] sm:max-w-[calc(100vw-164px)]">
            {/* Upper Row: Vehicle Enter/Exit & Weapon Switch (flex-wrap prevents horizontal clipping) */}
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {!telemetry.isPhotoMode && (
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.toggleSpecial()}
                  aria-label="Aktifkan Special Ability"
                  className={`touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-full border text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap ${
                    combat.specialActive
                      ? 'text-slate-950 border-transparent'
                      : 'bg-[#1a1506]/75 border-amber-300/60 text-amber-200'
                  }`}
                  style={combat.specialActive ? { backgroundColor: specialCfg.color } : undefined}
                >
                  <span>SPC {combat.specialEnergy}%</span>
                </button>
              )}

              {(combat.activeVehicle || combat.nearbyVehicleName) && (
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.toggleVehicle()}
                  aria-label={combat.activeVehicle ? 'Turun Kendaraan' : 'Curi Kendaraan'}
                  className="touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-full bg-[#081528]/65 border border-cyan-400/65 text-cyan-200 flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap"
                >
                  <Car className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>{combat.activeVehicle ? 'Turun' : 'Curi'}</span>
                </button>
              )}

              {!telemetry.isPhotoMode && !combat.activeVehicle && (
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.toggleAds()}
                  aria-label="Bidik Scope"
                  className={`touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-full border text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap ${
                    combat.isAds
                      ? 'bg-red-500/80 border-red-300 text-white'
                      : 'bg-[#080d18]/65 border-amber-300/60 text-amber-200'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{combat.weaponId === 2 ? 'Scope 4×' : 'Bidik'}</span>
                </button>
              )}

              {!telemetry.isPhotoMode && !combat.activeVehicle && (
                <>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.triggerMelee()}
                    aria-label="Pukul Jarak Dekat"
                    className="touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 rounded-full bg-[#1f1606]/70 border border-amber-400/65 text-amber-200 flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap"
                  >
                    <Hand className="w-3.5 h-3.5" />
                    <span>Pukul</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.throwGrenade()}
                    aria-label="Lempar Granat"
                    className={`touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 rounded-full border flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${
                      combat.activeGrenade === 'frag'
                        ? 'bg-[#261106]/75 border-orange-400/70 text-orange-200'
                        : 'bg-[#071e2b]/75 border-cyan-400/70 text-cyan-200'
                    }`}
                  >
                    <Bomb className="w-3.5 h-3.5" />
                    <span>
                      {combat.activeGrenade === 'frag' ? `Frag ${combat.fragCount}` : `EMP ${combat.empCount}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.cycleGrenadeType()}
                    aria-label="Ganti Tipe Granat"
                    className="touch-none-strict min-h-[38px] sm:min-h-[42px] px-2 rounded-full bg-[#080d18]/70 border border-white/25 text-slate-200 text-[10px] font-semibold whitespace-nowrap"
                  >
                    {combat.activeGrenade === 'frag' ? '→EMP' : '→Frag'}
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.toggleCameraPerspective()}
                    aria-label="Ganti Kamera FPS atau TPS"
                    className={`touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 rounded-full border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${
                      combat.thirdPersonMode
                        ? 'bg-cyan-500/25 border-cyan-400/70 text-cyan-200'
                        : 'bg-[#080d18]/65 border-white/25 text-slate-200'
                    }`}
                  >
                    {combat.thirdPersonMode ? 'TPS' : 'FPS'}
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.cycleWeapon()}
                    aria-label="Ganti Senjata"
                    className="touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-full bg-[#080d18]/60 border border-white/25 text-slate-100 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap"
                    style={{ borderColor: WEAPONS[combat.weaponId].color }}
                  >
                    {combat.weaponId + 1}: {WEAPONS[combat.weaponId].shortName}
                  </button>
                </>
              )}

              {!telemetry.isPhotoMode && combat.activeVehicle && (
                <>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.toggleVehicleFlight()}
                    aria-label="Mode Terbang atau Darat"
                    className={`touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-full border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${
                      combat.vehicleFlightMode
                        ? 'bg-cyan-500/25 border-cyan-400/70 text-cyan-200'
                        : 'bg-[#1a1608]/75 border-amber-400/70 text-amber-200'
                    }`}
                  >
                    {combat.vehicleFlightMode ? 'Terbang' : 'Darat'}
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.triggerSecondary()}
                    aria-label="Skill Kendaraan"
                    className="touch-none-strict min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3 rounded-full bg-[#1f1306]/65 border border-amber-400/70 text-amber-200 flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Skill</span>
                  </button>
                </>
              )}
            </div>

            {/* Lower Primary Row: Free-Cam / Flight Up-Down + Fire */}
            {telemetry.isPhotoMode && telemetry.isFreeCam ? (
              <div className={`flex ${isLandscape ? 'flex-row' : 'flex-col'} gap-2`}>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setTouchVertical(1)}
                  onPointerUp={() => engineRef.current?.setTouchVertical(0)}
                  onPointerCancel={() => engineRef.current?.setTouchVertical(0)}
                  onPointerLeave={() => engineRef.current?.setTouchVertical(0)}
                  className="touch-none-strict w-13 h-13 rounded-full bg-[#080d18]/55 border border-white/22 text-slate-100 flex flex-col items-center justify-center text-[10px]"
                >
                  <ArrowUp className="w-5 h-5" />
                  <span>Naik</span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setTouchVertical(-1)}
                  onPointerUp={() => engineRef.current?.setTouchVertical(0)}
                  onPointerCancel={() => engineRef.current?.setTouchVertical(0)}
                  onPointerLeave={() => engineRef.current?.setTouchVertical(0)}
                  className="touch-none-strict w-13 h-13 rounded-full bg-[#080d18]/55 border border-white/22 text-slate-100 flex flex-col items-center justify-center text-[10px]"
                >
                  <ArrowDown className="w-5 h-5" />
                  <span>Turun</span>
                </button>
              </div>
            ) : (
              <div className="flex items-end gap-2">
                {combat.activeVehicle ? (
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onPointerDown={() => engineRef.current?.setTouchVertical(1)}
                      onPointerUp={() => engineRef.current?.setTouchVertical(0)}
                      onPointerCancel={() => engineRef.current?.setTouchVertical(0)}
                      onPointerLeave={() => engineRef.current?.setTouchVertical(0)}
                      aria-label="Terbang Naik"
                      className="touch-none-strict w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#081528]/65 border border-cyan-400/65 active:bg-cyan-500/40 text-cyan-200 flex flex-col items-center justify-center text-[9px] font-semibold"
                    >
                      <ArrowUp className="w-4 h-4" />
                      <span>Naik</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => engineRef.current?.setTouchVertical(-1)}
                      onPointerUp={() => engineRef.current?.setTouchVertical(0)}
                      onPointerCancel={() => engineRef.current?.setTouchVertical(0)}
                      onPointerLeave={() => engineRef.current?.setTouchVertical(0)}
                      aria-label="Terbang Turun"
                      className="touch-none-strict w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-[#081528]/65 border border-cyan-400/50 active:bg-cyan-500/40 text-cyan-200 flex flex-col items-center justify-center text-[9px] font-semibold"
                    >
                      <ArrowDown className="w-4 h-4" />
                      <span>Turun</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onPointerDown={() => engineRef.current?.triggerJump()}
                    aria-label="Lompat"
                    className={`touch-none-strict rounded-full bg-[#080d18]/55 border border-cyan-400/50 text-cyan-200 flex flex-col items-center justify-center text-[10px] font-semibold ${
                      isCompactHeight ? 'w-11 h-11' : 'w-13 h-13 sm:w-14 sm:h-14'
                    }`}
                  >
                    <ArrowUp className="w-4 h-4" />
                    <span>Lompat</span>
                  </button>
                )}
                <button
                  type="button"
                  onPointerDown={() => engineRef.current?.setTouchFire(true)}
                  onPointerUp={() => engineRef.current?.setTouchFire(false)}
                  onPointerCancel={() => engineRef.current?.setTouchFire(false)}
                  onPointerLeave={() => engineRef.current?.setTouchFire(false)}
                  aria-label="Tembak"
                  className={`touch-none-strict rounded-full bg-[#2a0b12]/65 border-2 border-red-400/80 active:bg-red-500/45 text-red-100 flex flex-col items-center justify-center text-[11px] font-bold shadow-lg ${
                    isCompactHeight ? 'w-14 h-14' : 'w-16 h-16 sm:w-18 sm:h-18'
                  }`}
                >
                  <Crosshair className="w-5 h-5" />
                  <span>Tembak</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Desktop Keyboard Guide Bar */}
      {!hudHidden && !isTouch && !telemetry.isPhotoMode && (
        <div className="pointer-events-none fixed bottom-2.5 left-1/2 -translate-x-1/2 z-20 max-w-[96vw]">
          <div className="rounded-lg bg-[#080d18]/86 border border-white/10 px-3 py-1 text-[11px] text-slate-300 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center">
            <span>WASD</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">F Curi</span>
            {combat.activeVehicle && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-cyan-300">B {combat.vehicleFlightMode ? 'Darat' : 'Terbang'}</span>
              </>
            )}
            <span className="text-slate-600">·</span>
            <span className="text-orange-300">E Granat</span>
            <span className="text-slate-600">·</span>
            <span className="text-cyan-300">T Tipe</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">X Pukul</span>
            <span className="text-slate-600">·</span>
            <span className="text-cyan-200">V {combat.thirdPersonMode ? 'FPS' : 'TPS'}</span>
            <span className="text-slate-600">·</span>
            <span className="text-cyan-300">M Peta</span>
            <span className="text-slate-600">·</span>
            <span className="text-emerald-300">Tab Senjata</span>
            <span className="text-slate-600">·</span>
            <span className="text-sky-300">Q Special</span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-200">Z Karakter</span>
            <span className="text-slate-600">·</span>
            <span className="text-fuchsia-300">G Misi</span>
            <span className="text-slate-600">·</span>
            <span className="text-pink-300">R Radio</span>
            <span className="text-slate-600">·</span>
            <span className="text-red-300">Klik Tembak</span>
            <span className="text-slate-600">·</span>
            <span className="text-cyan-300">P Foto</span>
          </div>
        </div>
      )}

      {/* Photo Mode Bottom Dock */}
      {!hudHidden && telemetry.isPhotoMode && (
        <section
          aria-label="Photo Mode Controls"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 z-20 safe-bottom w-full sm:w-[min(940px,94vw)] sm:bottom-4 px-2 sm:px-0"
        >
          <div className="flex justify-center mb-1.5">
            <button
              type="button"
              onClick={() => setPhotoDockCollapsed((prev) => !prev)}
              className="min-h-[36px] flex items-center gap-1.5 rounded-full bg-[#070c17]/90 border border-white/15 px-3.5 py-1 text-xs font-medium text-slate-200 cursor-pointer"
            >
              {photoDockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Buka Panel Foto</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isTouch ? 'Sembunyikan Panel & Terbang' : 'Perkecil Panel'}</span>
                </>
              )}
            </button>
          </div>

          {!photoDockCollapsed && (
            <div className="max-h-[60dvh] sm:max-h-[68dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#070c17]/92 border border-white/12 p-3 sm:p-4 shadow-2xl">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="text-xs font-medium text-slate-400 mr-1">Profil:</span>
                  {QUALITY_TIER_ORDER.map((tierKey) => {
                    const active = qualityTier === tierKey;
                    return (
                      <button
                        key={tierKey}
                        type="button"
                        onClick={() => handleQualityTierChange(tierKey)}
                        className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-emerald-400 text-slate-950 font-semibold'
                            : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {QUALITY_PROFILES[tierKey].label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="text-xs font-medium text-slate-400">Mode:</span>
                  {DIFFICULTY_ORDER.map((diffId) => {
                    const cfg = DIFFICULTY_CONFIGS[diffId];
                    const active = combat.difficulty === diffId;
                    return (
                      <button
                        key={diffId}
                        type="button"
                        onClick={() => handleDifficultyChange(diffId)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          active
                            ? 'text-slate-950'
                            : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                        }`}
                        style={active ? { backgroundColor: cfg.color } : undefined}
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 py-3 border-b border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-400 mr-1">Waktu:</span>
                  {TIME_PRESETS.map((preset) => {
                    const active = Math.abs(telemetry.timeOfDay - preset.hour) < 1.25;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleTimeChange(preset.hour)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                          active
                            ? 'bg-cyan-400 text-slate-950 font-semibold'
                            : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  <span className="text-slate-600 mx-0.5">|</span>
                  {[
                    { label: 'Jeda', value: 0 },
                    { label: '1×', value: 1 },
                    { label: '4×', value: 4 },
                    { label: '16×', value: 16 },
                  ].map((spd) => {
                    const active = telemetry.timeSpeed === spd.value;
                    return (
                      <button
                        key={spd.value}
                        type="button"
                        onClick={() => handleTimeSpeedChange(spd.value)}
                        className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-mono-tabular cursor-pointer ${
                          active
                            ? 'bg-amber-400 text-slate-950 font-semibold'
                            : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {spd.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleFreeCamToggle(!telemetry.isFreeCam)}
                  className={`min-h-[36px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    telemetry.isFreeCam
                      ? 'bg-amber-400/15 text-amber-300 border-amber-400/40'
                      : 'bg-slate-800/80 text-slate-300 border-white/10'
                  }`}
                >
                  <Move3d className="w-3.5 h-3.5" />
                  <span>{telemetry.isFreeCam ? 'Free-Cam: Aktif' : 'Kamera Jalan'}</span>
                </button>
              </div>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300">Jam (Siang / Malam)</span>
                    <span className="font-mono-tabular text-amber-300">
                      {telemetry.timeLabel}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={23.95}
                    step={0.05}
                    value={telemetry.timeOfDay}
                    onChange={(e) => handleTimeChange(parseFloat(e.target.value))}
                    className="neo-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300">Kepadatan Kabut</span>
                    <span className="font-mono-tabular text-cyan-300">
                      {fogMultiplier.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.4}
                    step={0.05}
                    value={fogMultiplier}
                    onChange={(e) => handleFogChange(parseFloat(e.target.value))}
                    className="neo-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-300">Lensa Kamera (FOV)</span>
                    <span className="font-mono-tabular text-cyan-300">{fov}°</span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={100}
                    step={1}
                    value={fov}
                    onChange={(e) => handleFovChange(parseInt(e.target.value, 10))}
                    className="neo-slider w-full"
                  />
                </div>
              </div>

              <div className="mt-3.5 pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-[11px] text-slate-400">
                  {telemetry.isFreeCam
                    ? isTouch
                      ? 'Sembunyikan panel untuk terbang · Cubit 2 jari zoom'
                      : 'Seret mouse putar · WASD terbang · E/Spasi naik · Q/C turun'
                    : 'Aktifkan Free-Cam untuk sudut foto bebas.'}
                </div>
                <div className="flex items-center gap-2 sm:ml-auto">
                  <button
                    type="button"
                    onClick={toggleHud}
                    className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Tutup HUD</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleScreenshot}
                    className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Simpan Foto</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
