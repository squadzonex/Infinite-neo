import * as THREE from 'three';
import type { InfiniteCityManager } from './cityChunks';
import { PedestrianCrowd } from './pedestrians';
import { PLAYER_OUTFITS, PlayerAvatar } from './playerAvatar';
import type { ProceduralAudioEngine, VehicleAudioClass } from './proceduralAudio';
import {
  createAeroCanardGeo,
  createBuggyFenderFlareGeo,
  createCurvedCabinGlassGeo,
  createDeltaJetHullGeo,
  createDuctedFanGeo,
  createGunshipHullGeo,
  createHoverSpeederHullGeo,
  createHumanoidChestGeo,
  createHumanoidHelmetGeo,
  createSecurityDroneBodyGeo,
  createSportsSedanGeos,
  createTacticalBuggyHullGeo,
  createTwinBoomShuttleHullGeo,
  createWheelGeometry,
  normalizeGeo,
} from './proceduralGeometry';
import { StreetPropsManager, type DestructibleHitEvent } from './streetProps';

export type WeaponId = 0 | 1 | 2 | 3;
export type GrenadeType = 'frag' | 'emp';
export type DifficultyId = 'easy' | 'normal' | 'hard';
export type VehicleClassId = 'interceptor' | 'tank' | 'bike' | 'sedan' | 'buggy' | 'striker';
export type SpecialAbilityId = 'bullet_time' | 'driving_focus' | 'rage_mode';
export type MissionKind = 'deliver' | 'hunt' | 'heist' | 'race' | 'chase' | 'gang_raid';

export const GRENADE_COSTS: Record<GrenadeType, number> = {
  frag: 120,
  emp: 150,
};

export interface CityPropertyDef {
  id: string;
  name: string;
  district: string;
  x: number;
  z: number;
  price: number;
  incomePerCycle: number;
  color: string;
  colorHex: number;
}

export const CITY_PROPERTIES: CityPropertyDef[] = [
  {
    id: 'apt_downtown',
    name: 'Apartemen Neo Pusat',
    district: 'Pusat Kota Neo',
    x: 11.5,
    z: -52.5,
    price: 2500,
    incomePerCycle: 180,
    color: '#38bdf8',
    colorHex: 0x38bdf8,
  },
  {
    id: 'club_park',
    name: 'Klub Malam Taman',
    district: 'Taman Emerald',
    x: -180.5,
    z: -116.5,
    price: 4200,
    incomePerCycle: 320,
    color: '#4ade80',
    colorHex: 0x4ade80,
  },
  {
    id: 'depot_harbor',
    name: 'Gudang Logistik Pelabuhan',
    district: 'Pelabuhan Industri',
    x: 180.5,
    z: 116.5,
    price: 6500,
    incomePerCycle: 520,
    color: '#f97316',
    colorHex: 0xf97316,
  },
  {
    id: 'penthouse_sky',
    name: 'Penthouse Menara Langit',
    district: 'Pusat Kota Neo',
    x: -116.5,
    z: 139.5,
    price: 9500,
    incomePerCycle: 820,
    color: '#e879f9',
    colorHex: 0xe879f9,
  },
];

export interface SavedVehicleSlot {
  slot: number;
  classId: VehicleClassId;
  colorHex: number;
}

export interface PlayerRankDef {
  level: number;
  title: string;
  minXp: number;
  missionBonusPct: number;
  color: string;
}

export const PLAYER_RANKS: PlayerRankDef[] = [
  { level: 1, title: 'Pendatang Kota', minXp: 0, missionBonusPct: 0, color: '#94a3b8' },
  { level: 2, title: 'Kurir Jalanan', minXp: 200, missionBonusPct: 10, color: '#38bdf8' },
  { level: 3, title: 'Penakluk Distrik', minXp: 550, missionBonusPct: 20, color: '#4ade80' },
  { level: 4, title: 'Kapten Sindikat', minXp: 1100, missionBonusPct: 35, color: '#facc15' },
  { level: 5, title: 'Komandan Elite', minXp: 1900, missionBonusPct: 50, color: '#f97316' },
  { level: 6, title: 'Penguasa Neo-Metropolis', minXp: 3000, missionBonusPct: 75, color: '#e879f9' },
];

export function getRankForXp(xp: number) {
  let current = PLAYER_RANKS[0];
  let next = PLAYER_RANKS[1];
  for (let i = 0; i < PLAYER_RANKS.length; i++) {
    if (xp >= PLAYER_RANKS[i].minXp) {
      current = PLAYER_RANKS[i];
      next = PLAYER_RANKS[Math.min(PLAYER_RANKS.length - 1, i + 1)];
    }
  }
  return {
    ...current,
    nextRankXp: current.level === PLAYER_RANKS[PLAYER_RANKS.length - 1].level ? current.minXp : next.minXp,
  };
}

export interface PlayerStats {
  kills: number;
  totalCashEarned: number;
  vehiclesStolen: number;
  distanceM: number;
  highestWanted: number;
}

export interface SpecialAbilityConfig {
  id: SpecialAbilityId;
  charName: string;
  label: string;
  shortDesc: string;
  color: string;
  drainRate: number;
  regenRate: number;
}

export const SPECIAL_ABILITY_CONFIGS: Record<SpecialAbilityId, SpecialAbilityConfig> = {
  bullet_time: {
    id: 'bullet_time',
    charName: 'Michael-X',
    label: 'Bullet Time',
    shortDesc: 'Waktu lambat 0.35× untuk menembak akurat',
    color: '#38bdf8',
    drainRate: 24,
    regenRate: 9,
  },
  driving_focus: {
    id: 'driving_focus',
    charName: 'Franklin-V',
    label: 'Driving Focus',
    shortDesc: 'Slow-mo 0.45× & belokan kendaraan ekstra tajam',
    color: '#4ade80',
    drainRate: 22,
    regenRate: 10,
  },
  rage_mode: {
    id: 'rage_mode',
    charName: 'Trevor-Z',
    label: 'Rage Mode',
    shortDesc: 'Damage 2× & tahan serangan 50%',
    color: '#fb923c',
    drainRate: 26,
    regenRate: 8.5,
  },
};

export const SPECIAL_ORDER: SpecialAbilityId[] = ['bullet_time', 'driving_focus', 'rage_mode'];

export interface MissionSnapshot {
  kind: MissionKind;
  title: string;
  detail: string;
  progress: number;
  target: number;
  reward: number;
  waypointX: number;
  waypointZ: number;
  distanceM: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  fireIntervalMult: number;
  aggroRange: number;
  shieldRegenRate: number;
  enemyCountMult: number;
  color: string;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    enemyHpMult: 0.7,
    enemyDmgMult: 0.55,
    fireIntervalMult: 1.55,
    aggroRange: 34,
    shieldRegenRate: 34,
    enemyCountMult: 0.65,
    color: '#4ade80',
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    enemyHpMult: 1.0,
    enemyDmgMult: 1.0,
    fireIntervalMult: 1.0,
    aggroRange: 46,
    shieldRegenRate: 22,
    enemyCountMult: 1.0,
    color: '#38bdf8',
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    enemyHpMult: 1.55,
    enemyDmgMult: 1.55,
    fireIntervalMult: 0.68,
    aggroRange: 62,
    shieldRegenRate: 14,
    enemyCountMult: 1.0,
    color: '#f87171',
  },
};

export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'normal', 'hard'];

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  fireRate: number; // seconds per shot
  damage: number;
  color: string;
  colorHex: number;
}

export const WEAPONS: WeaponDef[] = [
  { id: 0, name: 'Pulse Rifle', shortName: 'Pulse', fireRate: 0.12, damage: 22, color: '#22d3ee', colorHex: 0x22d3ee },
  { id: 1, name: 'Scatter Blaster', shortName: 'Scatter', fireRate: 0.56, damage: 16, color: '#f97316', colorHex: 0xf97316 },
  { id: 2, name: 'Railgun Sniper', shortName: 'Railgun', fireRate: 0.92, damage: 95, color: '#c084fc', colorHex: 0xc084fc },
  { id: 3, name: 'Plasma Launcher', shortName: 'Plasma', fireRate: 0.78, damage: 78, color: '#4ade80', colorHex: 0x4ade80 },
];

export const WEAPON_UPGRADE_COSTS = [0, 600, 1200] as const; // Lv1->2 = $600, Lv2->3 = $1200
export const ARMOR_TIER_COSTS = [0, 500, 1000, 1800] as const;
export const ARMOR_TIER_BONUSES = [0, 25, 55, 95] as const;

export const GARAGE_PAINT_OPTIONS = [
  { id: 'taxi', name: 'Kuning', hex: 0xe6a600, css: '#e6a600' },
  { id: 'crimson', name: 'Merah', hex: 0xc92a2a, css: '#c92a2a' },
  { id: 'cobalt', name: 'Biru', hex: 0x2563eb, css: '#2563eb' },
  { id: 'emerald', name: 'Hijau', hex: 0x16a34a, css: '#16a34a' },
  { id: 'stealth', name: 'Gelap', hex: 0x1f2937, css: '#334155' },
  { id: 'silver', name: 'Perak', hex: 0xcbd5e1, css: '#cbd5e1' },
] as const;

export const VEHICLE_DELIVERY_COSTS: Record<VehicleClassId, number> = {
  sedan: 250,
  buggy: 350,
  bike: 450,
  interceptor: 750,
  striker: 900,
  tank: 1200,
};

export interface VehicleSpec {
  id: VehicleClassId;
  name: string;
  primaryName: string;
  secondaryName: string;
  maxSpeed: number;
  boostSpeed: number;
  accel: number;
  turnRate: number;
  ascendSpeed: number;
  hoverY: number;
  maxShield: number;
  camDist: number;
  camHeight: number;
  primaryCooldown: number;
  secondaryCooldown: number;
  radius: number;
  color: string;
}

export const VEHICLE_SPECS: Record<VehicleClassId, VehicleSpec> = {
  interceptor: {
    id: 'interceptor',
    name: 'Aero-Interceptor VTOL',
    primaryName: 'Dual Pulse Cannon',
    secondaryName: 'EMP Burst',
    maxSpeed: 48,
    boostSpeed: 78,
    accel: 42,
    turnRate: 2.35,
    ascendSpeed: 28,
    hoverY: 1.55,
    maxShield: 135,
    camDist: 8.6,
    camHeight: 2.4,
    primaryCooldown: 0.13,
    secondaryCooldown: 4.5,
    radius: 2.15,
    color: '#22d3ee',
  },
  tank: {
    id: 'tank',
    name: 'Heavy Gunship',
    primaryName: '360° Plasma Cannon',
    secondaryName: 'Homing Missiles',
    maxSpeed: 34,
    boostSpeed: 54,
    accel: 26,
    turnRate: 1.55,
    ascendSpeed: 20,
    hoverY: 1.85,
    maxShield: 200,
    camDist: 10.6,
    camHeight: 3.1,
    primaryCooldown: 0.65,
    secondaryCooldown: 5.0,
    radius: 2.6,
    color: '#f59e0b',
  },
  bike: {
    id: 'bike',
    name: 'Hover-Speeder Bike',
    primaryName: 'Twin Laser Repeaters',
    secondaryName: 'Turbo Dash',
    maxSpeed: 54,
    boostSpeed: 88,
    accel: 58,
    turnRate: 3.05,
    ascendSpeed: 32,
    hoverY: 1.45,
    maxShield: 105,
    camDist: 6.4,
    camHeight: 1.9,
    primaryCooldown: 0.11,
    secondaryCooldown: 3.0,
    radius: 1.25,
    color: '#e879f9',
  },
  sedan: {
    id: 'sedan',
    name: 'Neo-Cab Sedan',
    primaryName: 'Dual Hood Blasters',
    secondaryName: 'Nitro Surge',
    maxSpeed: 42,
    boostSpeed: 68,
    accel: 36,
    turnRate: 2.15,
    ascendSpeed: 22,
    hoverY: 0.78,
    maxShield: 125,
    camDist: 7.4,
    camHeight: 2.25,
    primaryCooldown: 0.16,
    secondaryCooldown: 3.8,
    radius: 1.75,
    color: '#facc15',
  },
  buggy: {
    id: 'buggy',
    name: 'Strike Buggy',
    primaryName: 'Roof Autocannon',
    secondaryName: 'Shockwave Slam',
    maxSpeed: 46,
    boostSpeed: 72,
    accel: 44,
    turnRate: 2.65,
    ascendSpeed: 24,
    hoverY: 0.92,
    maxShield: 165,
    camDist: 7.6,
    camHeight: 2.35,
    primaryCooldown: 0.14,
    secondaryCooldown: 4.2,
    radius: 1.85,
    color: '#4ade80',
  },
  striker: {
    id: 'striker',
    name: 'Valkyrie Shuttle',
    primaryName: 'Twin Plasma Lance',
    secondaryName: 'EMP Pulse',
    maxSpeed: 44,
    boostSpeed: 74,
    accel: 32,
    turnRate: 1.85,
    ascendSpeed: 28,
    hoverY: 1.7,
    maxShield: 185,
    camDist: 9.8,
    camHeight: 2.85,
    primaryCooldown: 0.24,
    secondaryCooldown: 4.6,
    radius: 2.4,
    color: '#93c5fd',
  },
};

export interface FloatingDamage {
  id: number;
  amount: number;
  sx: number; // 0..1 screen X
  sy: number; // 0..1 screen Y
  color: string;
  isKill: boolean;
  life: number;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind:
    | 'vehicle'
    | 'police'
    | 'drone_patrol'
    | 'drone_aggro'
    | 'robot_patrol'
    | 'robot_aggro'
    | 'boss'
    | 'hp'
    | 'shield'
    | 'mission'
    | 'briefcase'
    | 'courier'
    | 'stunt'
    | 'property'
    | 'pin';
  policeCone?: boolean;
  owned?: boolean;
  yaw?: number;
}

export interface CombatSnapshot {
  difficulty: DifficultyId;
  weaponId: WeaponId;
  weaponLevels: [number, number, number, number];
  activeGrenade: GrenadeType;
  fragCount: number;
  empCount: number;
  meleeReady: number;
  armorTier: number;
  vehicleColorHex: number;
  thirdPersonMode: boolean;
  outfitId: string;
  helmetOn: boolean;
  districtName: string;
  districtColor: string;
  customPin: { x: number; z: number } | null;
  missionTimerLeft: number;
  rankLevel: number;
  rankTitle: string;
  rankColor: string;
  rankXp: number;
  nextRankXp: number;
  ownedProperties: string[];
  passiveIncomePerCycle: number;
  passiveIncomeTimerPct: number;
  savedVehicles: SavedVehicleSlot[];
  stats: PlayerStats;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  streak: number;
  isDead: boolean;
  activeVehicle: VehicleClassId | null;
  vehicleFlightMode: boolean;
  vehicleSpeedKmh: number;
  vehicleAltitudeM: number;
  secondaryReady: number; // 0..1
  nearbyVehicleName: string | null;
  nearbyVehicleId: VehicleClassId | null;
  hitmarkerActive: boolean;
  hitmarkerKill: boolean;
  damageFlash: number; // 0..1
  damageNumbers: FloatingDamage[];
  isAds: boolean;
  adsZoom: 1 | 2 | 4;
  spawnProtectionLeft: number;
  // Core city gameplay state
  cash: number;
  wantedStars: number; // 0..5
  wantedEvading: boolean;
  wantedEvadePct: number; // 0..1
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  specialId: SpecialAbilityId;
  specialEnergy: number; // 0..100
  specialActive: boolean;
  mission: MissionSnapshot;
  missionsCompleted: number;
  stuntsCompleted: number;
  toastText: string | null;
  toastColor: string;
  lastHospitalFee: number;
  timeScale: number;
}

interface PilotableVehicle {
  id: VehicleClassId;
  spec: VehicleSpec;
  group: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  bank: number;
  pitch: number;
  speed: number;
  velX: number;
  velY: number;
  velZ: number;
  primaryTimer: number;
  secondaryTimer: number;
  dashTimer: number;
  empStunTimer?: number;
  cruiseSpeed: number;
  flightMode: boolean;
  isTraffic?: boolean;
  isPolice?: boolean;
  trafficAxis: 'x' | 'z';
  trafficDir: 1 | -1;
  turnCooldown: number;
  policeFireTimer: number;
  thrusterMat: THREE.MeshBasicMaterial;
  primaryBodyMat?: THREE.MeshPhysicalMaterial;
  policeStrobeL?: THREE.MeshBasicMaterial;
  policeStrobeR?: THREE.MeshBasicMaterial;
  vtolFans: THREE.Object3D[];
  wheels: { steerPivot: THREE.Object3D; spinMesh: THREE.Object3D; isFront: boolean; radius: number }[];
  turretYawGroup: THREE.Group;
  turretPitchGroup: THREE.Group;
  muzzleAnchors: THREE.Object3D[];
  trailMesh?: THREE.Mesh;
}

interface EnemyDrone {
  active: boolean;
  isGunship: boolean;
  group: THREE.Group;
  rotorGroup: THREE.Group;
  eyeMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  hp: number;
  maxHp: number;
  phase: 'patrol' | 'aggro';
  fireCooldown: number;
  stunTimer: number;
  bobPhase: number;
}

interface EnemyRobot {
  active: boolean;
  tier: 'standard' | 'enforcer' | 'boss';
  group: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  headGroup: THREE.Group;
  visorMat: THREE.MeshBasicMaterial;
  armorMat: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  homeX: number;
  homeZ: number;
  patrolAngle: number;
  stridePhase: number;
  yaw: number;
  hp: number;
  maxHp: number;
  phase: 'patrol' | 'aggro';
  fireCooldown: number;
  stunTimer: number;
  stompCooldown: number;
}

interface Projectile {
  active: boolean;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fromPlayer: boolean;
  damage: number;
  splashRadius: number;
  life: number;
  homingTargetIdx: number;
  colorHex: number;
}

interface PickupOrb {
  active: boolean;
  kind: 'hp' | 'shield';
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  bobPhase: number;
  respawnTimer: number;
}

interface ShockRing {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  duration: number;
  maxScale: number;
}

interface BeamFx {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  duration: number;
}

interface BurstParticle {
  active: boolean;
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  duration: number;
}

interface DamagePopInternal {
  id: number;
  amount: number;
  worldPos: THREE.Vector3;
  color: string;
  isKill: boolean;
  age: number;
  duration: number;
}

interface ThrownGrenade {
  active: boolean;
  kind: GrenadeType;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
}

interface PropertyMarker {
  def: CityPropertyDef;
  group: THREE.Group;
  crystal: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  crystalMat: THREE.MeshStandardMaterial;
  healCooldown: number;
}

const MAX_DRONES = 18;
const MAX_ROBOTS = 10;
const MAX_PROJECTILES = 84;
const MAX_GRENADES = 8;
const MAX_PICKUPS = 20;
const MAX_RINGS = 10;
const MAX_BEAMS = 6;
const MAX_PARTICLES = 72;
const PASSIVE_INCOME_CYCLE = 20;
const GTA_SAVE_KEY = 'neo_metropolis_gta_save_v1';

const _tmpVec = new THREE.Vector3();
const _tmpVec2 = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _aimPoint = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _camPivot = new THREE.Vector3();
const _turretWorldPos = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();

export class CombatAndVehicleSystem {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private city: InfiniteCityManager;
  private audio: ProceduralAudioEngine;

  // Shared Geometries & Materials (strict pool, zero runtime leak)
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];
  private geoCache = new Map<string, THREE.BufferGeometry>();
  private commonVehMats: {
    darkSteel: THREE.MeshStandardMaterial;
    frameSteel: THREE.MeshStandardMaterial;
    bedlinerMat: THREE.MeshStandardMaterial;
    tireRubberMat: THREE.MeshStandardMaterial;
    alloyMat: THREE.MeshStandardMaterial;
    darkAlloyMat: THREE.MeshStandardMaterial;
    chromeMat: THREE.MeshStandardMaterial;
    brakeDiscMat: THREE.MeshStandardMaterial;
    caliperRedMat: THREE.MeshStandardMaterial;
    interiorMat: THREE.MeshStandardMaterial;
    canopyMat: THREE.MeshPhysicalMaterial;
    amberMat: THREE.MeshStandardMaterial;
    ledMat: THREE.MeshStandardMaterial;
    tailLedMat: THREE.MeshStandardMaterial;
    greenNavMat: THREE.MeshBasicMaterial;
    redNavMat: THREE.MeshBasicMaterial;
  } | null = null;

  // Walking Pedestrian Crowd, Third-Person Player Avatar & Street Props / Traffic Lights
  private pedestrians: PedestrianCrowd;
  private avatar: PlayerAvatar;
  private streetProps: StreetPropsManager;
  private thirdPersonMode = false;
  private outfitId = PLAYER_OUTFITS[0].id;
  private helmetOn = true;
  private lastWalkPos = new THREE.Vector3(0, 1.7, 16);
  private lastWalkYaw = 0;

  // 4 First-Person 3D Viewmodel Weapons + Upgrade Levels
  private weaponMount = new THREE.Group();
  private weaponModels: THREE.Group[] = [];
  private muzzleLight: THREE.Mesh;
  private muzzleTimer = 0;
  private activeWeapon: WeaponId = 0;
  private weaponLevels: [number, number, number, number] = [1, 1, 1, 1];
  private armorTier = 0;
  private garageColorHex = 0xe6a600;
  private weaponCooldown = 0;
  private meleeCooldown = 0;
  private fpsMeleeTimer = 0;
  private grenadeThrowCooldown = 0;
  private activeGrenade: GrenadeType = 'frag';
  private fragCount = 4;
  private empCount = 2;
  private recoilKick = 0;
  private swayTime = 0;
  private isAds = false;
  private adsBlend = 0;

  // Pilotable & Street-Traffic Combat Vehicle Instances
  private vehicles: PilotableVehicle[] = [];
  private activeVehicle: PilotableVehicle | null = null;
  private nearbyVehicle: PilotableVehicle | null = null;

  // Pooled AI Drones, Combat Robots & Titan Boss Mech
  private drones: EnemyDrone[] = [];
  private robots: EnemyRobot[] = [];
  private bossMech!: EnemyRobot;
  private bossSpawnCooldown = 0;
  private droneCap = MAX_DRONES;
  private robotCap = MAX_ROBOTS;
  private difficulty: DifficultyId = 'normal';

  // Pooled VFX, Grenades & Pickups
  private projectiles: Projectile[] = [];
  private grenades: ThrownGrenade[] = [];
  private pickups: PickupOrb[] = [];
  private rings: ShockRing[] = [];
  private beams: BeamFx[] = [];
  private particles: BurstParticle[] = [];

  // Survival State
  private hp = 100;
  private maxHp = 100;
  private shield = 100;
  private maxShield = 100;
  private timeSinceHit = 10;
  private isDead = false;
  private streak = 0;
  private hitmarkerTimer = 0;
  private hitmarkerKill = false;
  private damageFlash = 0;

  // Floating damage popups
  private damagePops: DamagePopInternal[] = [];
  private nextPopId = 1;

  // Camera shake & Spawn Protection timer mirror
  private shakeIntensity = 0;
  private lastSpawnProtectionLeft = 0;

  // === City Gameplay Systems: Wanted 5★, Cash $, Specials, Missions, Stunts, GPS Pin, Stats ===
  private cash = 500;
  private missionsCompleted = 0;
  private stuntsCompleted = 0;
  private lastHospitalFee = 0;
  private stats: PlayerStats = {
    kills: 0,
    totalCashEarned: 0,
    vehiclesStolen: 0,
    distanceM: 0,
    highestWanted: 0,
  };

  private wantedHeat = 0; // 0..500 (100 per star)
  private wantedStars = 0; // 0..5
  private wantedEvading = false;
  private wantedEvadeTimer = 0;
  private wantedEvadeDuration = 12;

  private specialId: SpecialAbilityId = 'bullet_time';
  private specialEnergy = 100;
  private specialActive = false;
  private wheelSlowMo = false;
  private stuntSlowTimer = 0;
  private vehicleAirTime = 0;
  private stuntLaunchSpeed = 0;

  private toastText: string | null = null;
  private toastColor = '#facc15';
  private toastTimer = 0;

  private missionKind: MissionKind = 'deliver';
  private missionProgress = 0;
  private missionTarget = 1;
  private missionReward = 1500;
  private missionTitle = 'Kirim Kendaraan Curian';
  private missionDetail = 'Curi kendaraan & capai titik GPS magenta';
  private waypoint = new THREE.Vector3(64, 0, -64);
  private missionBeacon: THREE.Group;
  private briefcases: { active: boolean; pos: THREE.Vector3; mesh: THREE.Mesh }[] = [];

  // Race checkpoints, Rogue Courier Chase, Gang Raid Outpost, Stunt Rings & Custom GPS Pin
  private stuntRings: { active: boolean; pos: THREE.Vector3; mesh: THREE.Mesh; cooldown: number }[] = [];
  private raceCheckpoints: { active: boolean; pos: THREE.Vector3; mesh: THREE.Mesh }[] = [];
  private missionTimerLeft = 0;
  private rogueCourier!: {
    active: boolean;
    group: THREE.Group;
    pos: THREE.Vector3;
    yaw: number;
    axis: 'x' | 'z';
    dir: 1 | -1;
    hp: number;
    maxHp: number;
    turnCd: number;
  };
  private gangOutpost!: { active: boolean; center: THREE.Vector3; mesh: THREE.Group };
  private customPin: { x: number; z: number } | null = null;
  private pinBeacon!: THREE.Group;

  // === Long-Term Progression: Rank XP, Passive-Income Properties, Personal Garage Slots ===
  private rankXp = 0;
  private ownedProperties = new Set<string>();
  private propertyMarkers: PropertyMarker[] = [];
  private passiveIncomeTimer = 0;
  private savedVehicles: SavedVehicleSlot[] = [];

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    city: InfiniteCityManager,
    audio: ProceduralAudioEngine,
    initialDroneCap: number
  ) {
    this.scene = scene;
    this.camera = camera;
    this.city = city;
    this.audio = audio;
    this.droneCap = THREE.MathUtils.clamp(initialDroneCap, 0, MAX_DRONES);

    // Attach 3D viewmodel weapon mount directly to camera
    this.camera.add(this.weaponMount);
    this.scene.add(this.camera);

    const muzzleGeo = new THREE.SphereGeometry(0.085, 8, 6);
    const muzzleMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.5, 3.2, 2.2),
      transparent: true,
      opacity: 0.95,
    });
    this.sharedGeos.push(muzzleGeo);
    this.sharedMats.push(muzzleMat);
    this.muzzleLight = new THREE.Mesh(muzzleGeo, muzzleMat);
    this.muzzleLight.visible = false;
    this.weaponMount.add(this.muzzleLight);

    this.missionBeacon = this.buildMissionBeacon();
    this.pinBeacon = this.buildCustomPinBeacon();
    this.buildBriefcasePool();
    this.buildStuntRings();
    this.buildRaceCheckpoints();
    this.buildRogueCourier();
    this.buildGangOutpost();
    this.loadProgress();
    this.buildPropertyMarkers();
    this.maxShield = 100 + ARMOR_TIER_BONUSES[this.armorTier];
    this.shield = this.maxShield;
    this.pedestrians = new PedestrianCrowd(scene, initialDroneCap >= 12 ? 24 : 16);
    this.avatar = new PlayerAvatar(scene);
    this.avatar.setOutfit(this.outfitId, this.helmetOn);
    this.streetProps = new StreetPropsManager(scene);
    this.buildViewmodelWeapons();
    this.buildVehicles();
    this.buildDronePool();
    this.buildRobotPool();
    this.buildProjectileAndFxPools();
    this.buildPickupPool();
    this.spawnInitialAroundPlayer(new THREE.Vector3(0, 1.7, 16));
    this.startMission('deliver', new THREE.Vector3(0, 1.7, 16));
  }

  private loadProgress() {
    try {
      const raw = localStorage.getItem(GTA_SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<{
        cash: number;
        missionsCompleted: number;
        stuntsCompleted: number;
        weaponLevels: number[];
        armorTier: number;
        garageColorHex: number;
        outfitId: string;
        helmetOn: boolean;
        fragCount: number;
        empCount: number;
        rankXp: number;
        ownedProperties: string[];
        savedVehicles: SavedVehicleSlot[];
        stats: Partial<PlayerStats>;
      }>;
      if (typeof parsed.cash === 'number' && Number.isFinite(parsed.cash)) {
        this.cash = Math.max(0, Math.round(parsed.cash));
      }
      if (typeof parsed.missionsCompleted === 'number') {
        this.missionsCompleted = Math.max(0, Math.round(parsed.missionsCompleted));
      }
      if (typeof parsed.stuntsCompleted === 'number') {
        this.stuntsCompleted = Math.max(0, Math.round(parsed.stuntsCompleted));
      }
      if (Array.isArray(parsed.weaponLevels) && parsed.weaponLevels.length === 4) {
        this.weaponLevels = [
          THREE.MathUtils.clamp(Math.round(parsed.weaponLevels[0] ?? 1), 1, 3),
          THREE.MathUtils.clamp(Math.round(parsed.weaponLevels[1] ?? 1), 1, 3),
          THREE.MathUtils.clamp(Math.round(parsed.weaponLevels[2] ?? 1), 1, 3),
          THREE.MathUtils.clamp(Math.round(parsed.weaponLevels[3] ?? 1), 1, 3),
        ];
      }
      if (typeof parsed.armorTier === 'number') {
        this.armorTier = THREE.MathUtils.clamp(Math.round(parsed.armorTier), 0, 3);
      }
      if (typeof parsed.garageColorHex === 'number') {
        this.garageColorHex = parsed.garageColorHex;
      }
      if (typeof parsed.outfitId === 'string' && PLAYER_OUTFITS.some((o) => o.id === parsed.outfitId)) {
        this.outfitId = parsed.outfitId;
      }
      if (typeof parsed.helmetOn === 'boolean') {
        this.helmetOn = parsed.helmetOn;
      }
      if (typeof parsed.fragCount === 'number') {
        this.fragCount = THREE.MathUtils.clamp(Math.round(parsed.fragCount), 0, 12);
      }
      if (typeof parsed.empCount === 'number') {
        this.empCount = THREE.MathUtils.clamp(Math.round(parsed.empCount), 0, 12);
      }
      if (typeof parsed.rankXp === 'number' && Number.isFinite(parsed.rankXp)) {
        this.rankXp = Math.max(0, Math.round(parsed.rankXp));
      }
      if (Array.isArray(parsed.ownedProperties)) {
        for (const pid of parsed.ownedProperties) {
          if (CITY_PROPERTIES.some((p) => p.id === pid)) {
            this.ownedProperties.add(pid);
          }
        }
      }
      if (Array.isArray(parsed.savedVehicles)) {
        this.savedVehicles = parsed.savedVehicles
          .filter((sv) => sv && typeof sv.slot === 'number' && sv.classId in VEHICLE_SPECS)
          .slice(0, 3)
          .map((sv, idx) => ({
            slot: idx,
            classId: sv.classId,
            colorHex: typeof sv.colorHex === 'number' ? sv.colorHex : 0xe6a600,
          }));
      }
      if (parsed.stats) {
        this.stats = {
          kills: Math.max(0, Math.round(parsed.stats.kills ?? 0)),
          totalCashEarned: Math.max(0, Math.round(parsed.stats.totalCashEarned ?? 0)),
          vehiclesStolen: Math.max(0, Math.round(parsed.stats.vehiclesStolen ?? 0)),
          distanceM: Math.max(0, Math.round(parsed.stats.distanceM ?? 0)),
          highestWanted: THREE.MathUtils.clamp(Math.round(parsed.stats.highestWanted ?? 0), 0, 5),
        };
      }
    } catch {
      // Ignore storage failures
    }
  }

  private saveProgress() {
    try {
      localStorage.setItem(
        GTA_SAVE_KEY,
        JSON.stringify({
          cash: this.cash,
          missionsCompleted: this.missionsCompleted,
          stuntsCompleted: this.stuntsCompleted,
          weaponLevels: this.weaponLevels,
          armorTier: this.armorTier,
          garageColorHex: this.garageColorHex,
          outfitId: this.outfitId,
          helmetOn: this.helmetOn,
          fragCount: this.fragCount,
          empCount: this.empCount,
          rankXp: this.rankXp,
          ownedProperties: Array.from(this.ownedProperties),
          savedVehicles: this.savedVehicles,
          stats: {
            ...this.stats,
            distanceM: Math.round(this.stats.distanceM),
          },
        })
      );
    } catch {
      // Ignore storage failures
    }
  }

  private showToast(text: string, color = '#facc15', duration = 3.2) {
    this.toastText = text;
    this.toastColor = color;
    this.toastTimer = duration;
  }

  private buildMissionBeacon(): THREE.Group {
    const grp = new THREE.Group();
    const beamGeo = this.trackGeo(new THREE.CylinderGeometry(1.1, 3.2, 65, 16, 1, true));
    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe879f9,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 32.5;
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(4.2, 0.28, 6, 28));
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf0abfc }));
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.4;
    grp.add(beam, ring);
    grp.visible = false;
    this.scene.add(grp);
    return grp;
  }

  private buildBriefcasePool() {
    const geo = this.trackGeo(new THREE.BoxGeometry(0.95, 0.65, 0.28));
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.9,
        roughness: 0.28,
        metalness: 0.72,
      })
    );
    for (let i = 0; i < 3; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.briefcases.push({ active: false, pos: new THREE.Vector3(), mesh });
    }
  }

  private buildCustomPinBeacon(): THREE.Group {
    const grp = new THREE.Group();
    const beamGeo = this.trackGeo(new THREE.CylinderGeometry(0.6, 1.8, 70, 12, 1, true));
    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 35;
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(2.4, 0.22, 6, 22));
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.45;
    grp.add(beam, ring);
    grp.visible = false;
    this.scene.add(grp);
    return grp;
  }

  private buildStuntRings() {
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(3.4, 0.24, 8, 24));
    const ringMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      this.scene.add(mesh);
      const item = { active: true, pos: new THREE.Vector3(), mesh, cooldown: 0 };
      this.placeStuntRing(item, new THREE.Vector3(0, 1.7, 16), i);
      this.stuntRings.push(item);
    }
  }

  private placeStuntRing(ring: { active: boolean; pos: THREE.Vector3; mesh: THREE.Mesh; cooldown: number }, center: THREE.Vector3, seed: number) {
    const roadX = this.snapRoadCoord(center.x + ((seed % 2 === 0 ? 1 : -1) * 64));
    const roadZ = this.snapRoadCoord(center.z + ((seed < 2 ? -1 : 1) * 64));
    const high = seed % 2 === 0;
    ring.pos.set(roadX, high ? 9.5 + (seed % 3) * 2.5 : 3.2, roadZ + (high ? 0 : 18));
    ring.mesh.position.copy(ring.pos);
    ring.mesh.rotation.y = seed % 2 === 0 ? 0 : Math.PI / 2;
    ring.active = true;
    ring.cooldown = 0;
    ring.mesh.visible = true;
  }

  private buildRaceCheckpoints() {
    const geo = this.trackGeo(new THREE.TorusGeometry(4.5, 0.3, 8, 28));
    const mat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.raceCheckpoints.push({ active: false, pos: new THREE.Vector3(), mesh });
    }
  }

  private buildRogueCourier() {
    const built = this.createVehicleMesh('sedan', 0xf97316, false);
    built.group.visible = false;
    this.scene.add(built.group);
    this.rogueCourier = {
      active: false,
      group: built.group,
      pos: new THREE.Vector3(),
      yaw: 0,
      axis: 'z',
      dir: 1,
      hp: 260,
      maxHp: 260,
      turnCd: 0,
    };
  }

  private buildGangOutpost() {
    const grp = new THREE.Group();
    const coreGeo = this.trackGeo(new THREE.OctahedronGeometry(1.4, 0));
    const coreMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(6.5, 0.22, 6, 26));
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.y = 2.6;
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.35;
    grp.add(core, ring);
    grp.visible = false;
    this.scene.add(grp);
    this.gangOutpost = { active: false, center: new THREE.Vector3(), mesh: grp };
  }

  private buildPropertyMarkers() {
    const padGeo = this.trackGeo(new THREE.RingGeometry(1.8, 2.35, 24));
    padGeo.rotateX(-Math.PI / 2);
    const crystalGeo = this.trackGeo(new THREE.OctahedronGeometry(0.95, 0));

    for (const def of CITY_PROPERTIES) {
      const owned = this.ownedProperties.has(def.id);
      const grp = new THREE.Group();
      const surfY = this.city.getSurfaceHeight(def.x, def.z, 0, 0.8);
      grp.position.set(def.x, surfY, def.z);

      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: owned ? 0x22c55e : def.colorHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: owned ? 0.85 : 0.6,
        })
      );
      const pad = new THREE.Mesh(padGeo, ringMat);
      pad.position.y = 0.08;

      const crystalMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: owned ? 0x4ade80 : def.colorHex,
          emissive: owned ? 0x22c55e : def.colorHex,
          emissiveIntensity: owned ? 1.2 : 0.65,
          roughness: 0.25,
          metalness: 0.6,
        })
      );
      const crystal = new THREE.Mesh(crystalGeo, crystalMat);
      crystal.position.y = 2.4;

      grp.add(pad, crystal);
      this.scene.add(grp);
      this.propertyMarkers.push({
        def,
        group: grp,
        crystal,
        ringMat,
        crystalMat,
        healCooldown: 0,
      });
    }
  }

  private refreshPropertyVisual(id: string) {
    const pm = this.propertyMarkers.find((m) => m.def.id === id);
    if (!pm) return;
    const owned = this.ownedProperties.has(id);
    pm.ringMat.color.setHex(owned ? 0x22c55e : pm.def.colorHex);
    pm.ringMat.opacity = owned ? 0.85 : 0.6;
    pm.crystalMat.color.setHex(owned ? 0x4ade80 : pm.def.colorHex);
    pm.crystalMat.emissive.setHex(owned ? 0x22c55e : pm.def.colorHex);
    pm.crystalMat.emissiveIntensity = owned ? 1.2 : 0.65;
  }

  private grantRankXp(xp: number) {
    if (xp <= 0) return;
    const prevRank = getRankForXp(this.rankXp);
    this.rankXp += Math.round(xp);
    const nextRank = getRankForXp(this.rankXp);
    if (nextRank.level > prevRank.level) {
      this.audio.playCashChime();
      this.showToast(
        `NAIK PANGKAT Lv.${nextRank.level}: ${nextRank.title} (+${nextRank.missionBonusPct}% Misi)`,
        nextRank.color,
        4.2
      );
    }
  }

  private snapRoadCoord(val: number): number {
    return Math.round(val / 64) * 64;
  }

  private addCash(amount: number) {
    if (amount <= 0) return;
    this.cash += amount;
    this.stats.totalCashEarned += amount;
  }

  private startMission(kind: MissionKind, center: THREE.Vector3) {
    this.missionKind = kind;
    this.missionProgress = 0;
    this.missionTimerLeft = 0;
    for (const bc of this.briefcases) {
      bc.active = false;
      bc.mesh.visible = false;
    }
    for (const rc of this.raceCheckpoints) {
      rc.active = false;
      rc.mesh.visible = false;
    }
    this.rogueCourier.active = false;
    this.rogueCourier.group.visible = false;
    this.gangOutpost.active = false;
    this.gangOutpost.mesh.visible = false;

    if (kind === 'deliver') {
      this.missionTarget = 1;
      this.missionReward = 1500;
      this.missionTitle = 'Kirim Kendaraan Curian';
      this.missionDetail = 'Curi kendaraan & capai titik GPS magenta';
      const dx = (Math.random() < 0.5 ? -1 : 1) * (128 + Math.round(Math.random()) * 64);
      const dz = (Math.random() < 0.5 ? -1 : 1) * (128 + Math.round(Math.random()) * 64);
      this.waypoint.set(this.snapRoadCoord(center.x + dx), 0, this.snapRoadCoord(center.z + dz));
      this.missionBeacon.position.copy(this.waypoint);
      this.missionBeacon.visible = true;
    } else if (kind === 'hunt') {
      this.missionTarget = 3;
      this.missionReward = 1200;
      this.missionTitle = 'Operasi Pembersihan';
      this.missionDetail = 'Lumpuhkan 3 robot atau drone keamanan';
      this.missionBeacon.visible = false;
      this.waypoint.set(center.x, 0, center.z);
    } else if (kind === 'heist') {
      this.missionTarget = 3;
      this.missionReward = 2000;
      this.missionTitle = 'Heist Koper Uang';
      this.missionDetail = 'Ambil 3 koper emas yang tersebar di jalanan';
      const offsets: [number, number][] = [
        [64, -32],
        [-64, -64],
        [32, 64],
      ];
      for (let i = 0; i < 3; i++) {
        const bx = this.snapRoadCoord(center.x + offsets[i][0]);
        const bz = this.snapRoadCoord(center.z + offsets[i][1]) + (i === 0 ? -12 : 12);
        const bc = this.briefcases[i];
        bc.active = true;
        bc.pos.set(bx, 1.15, bz);
        bc.mesh.position.copy(bc.pos);
        bc.mesh.visible = true;
      }
      this.waypoint.copy(this.briefcases[0].pos);
      this.missionBeacon.position.set(this.waypoint.x, 0, this.waypoint.z);
      this.missionBeacon.visible = true;
    } else if (kind === 'race') {
      this.missionTarget = 5;
      this.missionReward = 2200;
      this.missionTimerLeft = 75;
      this.missionTitle = 'Balapan Checkpoint Kota';
      this.missionDetail = 'Lewati 5 cincin biru sebelum waktu habis';
      const baseX = this.snapRoadCoord(center.x);
      const baseZ = this.snapRoadCoord(center.z);
      const pathOffsets: [number, number, boolean][] = [
        [0, -64, false],
        [64, -64, true],
        [64, -128, false],
        [0, -128, true],
        [-64, -64, false],
      ];
      for (let i = 0; i < 5; i++) {
        const rc = this.raceCheckpoints[i];
        rc.active = i === 0;
        rc.pos.set(baseX + pathOffsets[i][0], 3.2, baseZ + pathOffsets[i][1]);
        rc.mesh.position.copy(rc.pos);
        rc.mesh.rotation.y = pathOffsets[i][2] ? Math.PI / 2 : 0;
        rc.mesh.visible = i === 0;
      }
      this.waypoint.copy(this.raceCheckpoints[0].pos);
      this.missionBeacon.position.set(this.waypoint.x, 0, this.waypoint.z);
      this.missionBeacon.visible = true;
    } else if (kind === 'chase') {
      this.missionTarget = 1;
      this.missionReward = 2500;
      this.missionTimerLeft = 80;
      this.missionTitle = 'Kejar Kurir Kabur';
      this.missionDetail = 'Tembak atau tabrak mobil oranye yang melarikan diri';
      const rx = this.snapRoadCoord(center.x + 64) + 4.2;
      const rz = this.snapRoadCoord(center.z - 64);
      const rc = this.rogueCourier;
      rc.active = true;
      rc.axis = 'z';
      rc.dir = -1;
      rc.yaw = 0;
      rc.maxHp = Math.round(280 * DIFFICULTY_CONFIGS[this.difficulty].enemyHpMult);
      rc.hp = rc.maxHp;
      rc.turnCd = 0;
      rc.pos.set(rx, 0.35, rz);
      rc.group.position.copy(rc.pos);
      rc.group.rotation.set(0, rc.yaw, 0);
      rc.group.visible = true;
      this.waypoint.copy(rc.pos);
      this.missionBeacon.visible = false;
    } else {
      // gang_raid
      this.missionTarget = 4;
      this.missionReward = 2800;
      this.missionTitle = 'Serbuan Markas Geng Robot';
      this.missionDetail = 'Lumpuhkan 4 unit geng robot di markas merah';
      const gx = this.snapRoadCoord(center.x + (Math.random() < 0.5 ? 64 : -64));
      const gz = this.snapRoadCoord(center.z - 64);
      this.gangOutpost.active = true;
      this.gangOutpost.center.set(gx, 0, gz);
      this.gangOutpost.mesh.position.set(gx, 0, gz);
      this.gangOutpost.mesh.visible = true;
      // Bring up to 4 active robots right around the outpost!
      for (let i = 0; i < Math.min(4, this.robotCap); i++) {
        const r = this.robots[i];
        const ang = (i / 4) * Math.PI * 2;
        const rx = gx + Math.cos(ang) * 7.5;
        const rz = gz + Math.sin(ang) * 7.5;
        r.active = true;
        r.tier = i < 2 ? 'enforcer' : 'standard';
        r.armorMat.color.setHex(i < 2 ? 0x6b1d2f : 0x3a4654);
        r.group.scale.setScalar(i < 2 ? 1.22 : 1.0);
        r.maxHp = Math.round((i < 2 ? 220 : 130) * DIFFICULTY_CONFIGS[this.difficulty].enemyHpMult);
        r.hp = r.maxHp;
        r.pos.set(rx, this.city.getSurfaceHeight(rx, rz, 0, 1.0), rz);
        r.homeX = rx;
        r.homeZ = rz;
        r.phase = 'aggro';
        r.stunTimer = 0;
        r.group.position.copy(r.pos);
        r.group.visible = true;
      }
      this.waypoint.set(gx, 0, gz);
      this.missionBeacon.position.set(gx, 0, gz);
      this.missionBeacon.visible = true;
    }
  }

  public cycleMission() {
    const order: MissionKind[] = ['deliver', 'hunt', 'heist', 'race', 'chase', 'gang_raid'];
    const next = order[(order.indexOf(this.missionKind) + 1) % order.length];
    this.startMission(next, this.camera.position);
    this.showToast(`Misi Baru: ${this.missionTitle}`, '#f0abfc', 2.8);
  }

  private completeMission() {
    this.missionsCompleted++;
    const rank = getRankForXp(this.rankXp);
    const payout = Math.round(this.missionReward * (1 + rank.missionBonusPct / 100));
    this.addCash(payout);
    this.grantRankXp(160);
    this.saveProgress();
    this.audio.playCashChime();
    this.showToast(
      `MISSION PASSED +$${payout.toLocaleString()}${rank.missionBonusPct > 0 ? ` (+${rank.missionBonusPct}%)` : ''}`,
      '#facc15',
      4.0
    );
    const order: MissionKind[] = ['deliver', 'hunt', 'heist', 'race', 'chase', 'gang_raid'];
    const next = order[(order.indexOf(this.missionKind) + 1) % order.length];
    this.startMission(next, this.camera.position);
  }

  private addHeat(amount: number) {
    this.wantedHeat = Math.min(500, this.wantedHeat + amount);
    const newStars = Math.min(5, Math.floor(this.wantedHeat / 100));
    if (newStars > this.wantedStars) {
      this.wantedStars = newStars;
      this.stats.highestWanted = Math.max(this.stats.highestWanted, this.wantedStars);
      this.showToast(`WANTED ★${this.wantedStars}`, '#ef4444', 2.4);
    } else if (this.wantedStars === 0 && this.wantedHeat >= 45) {
      this.wantedStars = 1;
      this.wantedHeat = Math.max(this.wantedHeat, 100);
      this.stats.highestWanted = Math.max(this.stats.highestWanted, 1);
      this.showToast('WANTED ★1', '#ef4444', 2.4);
    }
    this.wantedEvading = false;
    this.wantedEvadeTimer = 0;
  }

  public clearWanted(paidBribe = false) {
    if (this.wantedStars === 0 && this.wantedHeat === 0) return;
    if (!paidBribe) {
      const bonus = this.wantedStars * 250;
      this.cash += bonus;
      this.saveProgress();
      this.audio.playCashChime();
      this.showToast(`LOLOS POLISI +$${bonus.toLocaleString()}`, '#4ade80', 3.4);
    } else {
      this.showToast('POLISI DISUAP · WANTED 0★', '#38bdf8', 2.8);
    }
    this.wantedHeat = 0;
    this.wantedStars = 0;
    this.wantedEvading = false;
    this.wantedEvadeTimer = 0;
    for (let i = 0; i < this.droneCap; i++) {
      this.drones[i].phase = 'patrol';
      this.drones[i].eyeMat.color.setRGB(0.25, 2.2, 3.6);
    }
    for (let i = 0; i < this.robotCap; i++) {
      this.robots[i].phase = 'patrol';
      this.robots[i].visorMat.color.setRGB(0.35, 2.2, 3.4);
    }
    if (this.bossMech && this.bossMech.active) {
      this.bossMech.active = false;
      this.bossMech.group.visible = false;
      this.bossMech.stunTimer = -2.0;
    }
  }

  public setSpecialId(id: SpecialAbilityId) {
    this.specialId = id;
    this.specialActive = false;
    this.showToast(`Karakter: ${SPECIAL_ABILITY_CONFIGS[id].charName} (${SPECIAL_ABILITY_CONFIGS[id].label})`, SPECIAL_ABILITY_CONFIGS[id].color, 2.2);
  }

  public cycleSpecial() {
    const next = SPECIAL_ORDER[(SPECIAL_ORDER.indexOf(this.specialId) + 1) % SPECIAL_ORDER.length];
    this.setSpecialId(next);
  }

  public toggleSpecial() {
    if (this.isDead) return;
    if (this.specialActive) {
      this.specialActive = false;
      return;
    }
    if (this.specialEnergy < 18) {
      this.showToast('Energi Special belum cukup!', '#fbbf24', 1.6);
      return;
    }
    this.specialActive = true;
    this.audio.playSpecialTrigger();
    this.showToast(
      `${SPECIAL_ABILITY_CONFIGS[this.specialId].label.toUpperCase()} AKTIF`,
      SPECIAL_ABILITY_CONFIGS[this.specialId].color,
      1.8
    );
  }

  public setWeaponWheelSlowMo(active: boolean) {
    this.wheelSlowMo = active;
  }

  public getTimeScale(): number {
    if (this.wheelSlowMo) return 0.22;
    if (this.stuntSlowTimer > 0) return 0.45;
    if (this.specialActive) {
      if (this.specialId === 'bullet_time') return 0.35;
      if (this.specialId === 'driving_focus') return 0.45;
    }
    return 1.0;
  }

  public buyArmor(): boolean {
    const cost = 200;
    if (this.cash < cost) {
      this.showToast('Uang tidak cukup ($200 Armor)', '#f87171', 1.8);
      return false;
    }
    this.cash -= cost;
    this.shield = this.maxShield;
    this.saveProgress();
    this.audio.playPickup(false);
    this.showToast('ARMOR PENUH (-$200)', '#38bdf8', 2.0);
    return true;
  }

  public buyMedkit(): boolean {
    const cost = 150;
    if (this.cash < cost) {
      this.showToast('Uang tidak cukup ($150 Medkit)', '#f87171', 1.8);
      return false;
    }
    this.cash -= cost;
    this.hp = this.maxHp;
    this.saveProgress();
    this.audio.playPickup(true);
    this.showToast('HEALTH PENUH (-$150)', '#4ade80', 2.0);
    return true;
  }

  public bribePolice(): boolean {
    const cost = 800;
    if (this.wantedStars === 0) {
      this.showToast('Tidak sedang dicari polisi', '#94a3b8', 1.8);
      return false;
    }
    if (this.cash < cost) {
      this.showToast('Uang tidak cukup ($800 Suap)', '#f87171', 1.8);
      return false;
    }
    this.cash -= cost;
    this.saveProgress();
    this.audio.playCashChime();
    this.clearWanted(true);
    return true;
  }

  public upgradeWeapon(id: WeaponId): boolean {
    const curLv = this.weaponLevels[id];
    if (curLv >= 3) {
      this.showToast(`${WEAPONS[id].shortName} sudah level maksimal`, '#94a3b8', 1.6);
      return false;
    }
    const cost = WEAPON_UPGRADE_COSTS[curLv];
    if (this.cash < cost) {
      this.showToast(`Uang kurang ($${cost} Upgrade)`, '#f87171', 1.8);
      return false;
    }
    this.cash -= cost;
    this.weaponLevels[id] = curLv + 1;
    this.saveProgress();
    this.audio.playCashChime();
    this.showToast(`${WEAPONS[id].shortName} Lv.${curLv + 1} (-$${cost})`, WEAPONS[id].color, 2.2);
    return true;
  }

  public upgradeArmorTier(): boolean {
    if (this.armorTier >= 3) {
      this.showToast('Armor sudah maksimal', '#94a3b8', 1.6);
      return false;
    }
    const nextTier = this.armorTier + 1;
    const cost = ARMOR_TIER_COSTS[nextTier];
    if (this.cash < cost) {
      this.showToast(`Uang kurang ($${cost} Armor Lv.${nextTier})`, '#f87171', 1.8);
      return false;
    }
    this.cash -= cost;
    this.armorTier = nextTier;
    const baseMax = this.activeVehicle ? this.activeVehicle.spec.maxShield : 100;
    this.maxShield = baseMax + ARMOR_TIER_BONUSES[this.armorTier];
    this.shield = this.maxShield;
    this.saveProgress();
    this.audio.playCashChime();
    this.showToast(`ARMOR LV.${nextTier} AKTIF (-$${cost})`, '#38bdf8', 2.4);
    return true;
  }

  public buyVehicleColor(hex: number): boolean {
    if (this.garageColorHex === hex && this.activeVehicle?.primaryBodyMat) {
      this.activeVehicle.primaryBodyMat.color.setHex(hex);
      return true;
    }
    const cost = 150;
    if (this.cash < cost) {
      this.showToast('Uang kurang ($150 Cat)', '#f87171', 1.8);
      return false;
    }
    this.cash -= cost;
    this.garageColorHex = hex;
    if (this.activeVehicle?.primaryBodyMat) {
      this.activeVehicle.primaryBodyMat.color.setHex(hex);
    }
    this.saveProgress();
    this.audio.playCashChime();
    this.showToast('WARNA GARASI DITERAPKAN (-$150)', '#facc15', 2.0);
    return true;
  }

  public deliverVehicle(
    classId: VehicleClassId,
    playerWalkPos: THREE.Vector3,
    freeFromGarage = false,
    overrideColorHex?: number
  ): boolean {
    const cost = freeFromGarage ? 0 : VEHICLE_DELIVERY_COSTS[classId];
    if (cost > 0 && this.cash < cost) {
      this.showToast(`Uang kurang ($${cost})`, '#f87171', 1.8);
      return false;
    }
    const paintHex = overrideColorHex ?? this.garageColorHex;
    // Pick a free unoccupied vehicle of the requested class (prefer non-police distant unit)
    let chosen: PilotableVehicle | null = null;
    for (const v of this.vehicles) {
      if (v !== this.activeVehicle && v.id === classId && !v.isPolice) {
        chosen = v;
        break;
      }
    }
    if (!chosen) {
      const built = this.createVehicleMesh(classId, paintHex, false);
      const spec = VEHICLE_SPECS[classId];
      this.scene.add(built.group);
      chosen = {
        id: classId,
        spec,
        group: built.group,
        pos: new THREE.Vector3(),
        yaw: 0,
        bank: 0,
        pitch: 0,
        speed: 0,
        velX: 0,
        velY: 0,
        velZ: 0,
        primaryTimer: 0,
        secondaryTimer: 0,
        dashTimer: 0,
        cruiseSpeed: 0,
        flightMode: classId !== 'sedan' && classId !== 'buggy',
        trafficAxis: 'z',
        trafficDir: 1,
        turnCooldown: 0,
        policeFireTimer: 0,
        thrusterMat: built.thrusterMat,
        primaryBodyMat: built.primaryBodyMat,
        policeStrobeL: built.policeStrobeL,
        policeStrobeR: built.policeStrobeR,
        vtolFans: built.vtolFans,
        wheels: built.wheels,
        turretYawGroup: built.turretYawGroup,
        turretPitchGroup: built.turretPitchGroup,
        muzzleAnchors: built.muzzleAnchors,
        trailMesh: built.trailMesh,
      };
      this.vehicles.push(chosen);
    }

    if (cost > 0) {
      this.cash -= cost;
      this.saveProgress();
    }
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    camDir.y = 0;
    if (camDir.lengthSq() < 0.01) camDir.set(0, 0, -1);
    camDir.normalize();
    const targetX = playerWalkPos.x + camDir.x * 8.5;
    const targetZ = playerWalkPos.z + camDir.z * 8.5;
    const surfY = this.city.getSurfaceHeight(targetX, targetZ, playerWalkPos.y, 1.5);
    chosen.pos.set(targetX, surfY + chosen.spec.hoverY, targetZ);
    this.city.resolveCollision(chosen.pos, chosen.spec.radius, 1.9);
    chosen.yaw = Math.atan2(-camDir.x, -camDir.z) + Math.PI * 0.5;
    chosen.speed = 0;
    chosen.velX = 0;
    chosen.velY = 0;
    chosen.velZ = 0;
    chosen.cruiseSpeed = 0;
    chosen.empStunTimer = 0;
    chosen.flightMode = classId !== 'sedan' && classId !== 'buggy';
    if (chosen.primaryBodyMat) {
      chosen.primaryBodyMat.color.setHex(paintHex);
    }
    chosen.group.position.copy(chosen.pos);
    chosen.group.rotation.set(0, chosen.yaw, 0, 'YXZ');
    this.spawnRing(chosen.pos, 0x22d3ee, 6.5, 0.45);
    this.audio.playCashChime();
    this.showToast(
      freeFromGarage ? `${chosen.spec.name} GARASI DIKIRIM (GRATIS)` : `${chosen.spec.name} DIKIRIM (-$${cost})`,
      freeFromGarage ? '#4ade80' : '#22d3ee',
      2.4
    );
    return true;
  }

  public buyGrenade(kind: GrenadeType): boolean {
    const cost = GRENADE_COSTS[kind];
    const cur = kind === 'frag' ? this.fragCount : this.empCount;
    if (cur >= 12) {
      this.showToast('Kapasitas granat sudah penuh (12)', '#94a3b8', 1.8);
      return false;
    }
    if (this.cash < cost) {
      this.showToast(`Uang kurang ($${cost})`, '#f87171', 1.8);
      return false;
    }
    this.cash -= cost;
    if (kind === 'frag') this.fragCount = Math.min(12, this.fragCount + 2);
    else this.empCount = Math.min(12, this.empCount + 2);
    this.activeGrenade = kind;
    this.saveProgress();
    this.audio.playCashChime();
    this.showToast(
      kind === 'frag' ? `+2 Granat Frag (-$${cost})` : `+2 Granat EMP (-$${cost})`,
      kind === 'frag' ? '#f97316' : '#22d3ee',
      2.0
    );
    return true;
  }

  public cycleGrenadeType(): GrenadeType {
    this.activeGrenade = this.activeGrenade === 'frag' ? 'emp' : 'frag';
    this.showToast(
      this.activeGrenade === 'frag'
        ? `Granat Aktif: Fragmentasi (${this.fragCount})`
        : `Granat Aktif: EMP (${this.empCount})`,
      this.activeGrenade === 'frag' ? '#f97316' : '#22d3ee',
      1.6
    );
    return this.activeGrenade;
  }

  public throwGrenade(): boolean {
    if (this.isDead || this.grenadeThrowCooldown > 0) return false;
    const count = this.activeGrenade === 'frag' ? this.fragCount : this.empCount;
    if (count <= 0) {
      const other: GrenadeType = this.activeGrenade === 'frag' ? 'emp' : 'frag';
      const otherCount = other === 'frag' ? this.fragCount : this.empCount;
      if (otherCount > 0) {
        this.activeGrenade = other;
      } else {
        this.showToast('Granat habis! Beli di Toko (Tab)', '#f87171', 1.8);
        return false;
      }
    }

    let slot: ThrownGrenade | null = null;
    for (const g of this.grenades) {
      if (!g.active) {
        slot = g;
        break;
      }
    }
    if (!slot) return false;

    if (this.activeGrenade === 'frag') this.fragCount = Math.max(0, this.fragCount - 1);
    else this.empCount = Math.max(0, this.empCount - 1);
    this.grenadeThrowCooldown = 0.55;
    this.saveProgress();

    this.camera.getWorldDirection(_camFwd);
    const origin = this.activeVehicle
      ? this.activeVehicle.pos.clone().add(new THREE.Vector3(0, 1.35, 0))
      : this.lastWalkPos.clone().add(new THREE.Vector3(0, -0.25, 0));
    origin.addScaledVector(_camFwd, 1.15);

    slot.active = true;
    slot.kind = this.activeGrenade;
    slot.fuse = 1.45;
    slot.pos.copy(origin);
    slot.vel.copy(_camFwd).multiplyScalar(24);
    slot.vel.y += 7.5;
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(
      slot.kind === 'frag' ? 0xf97316 : 0x22d3ee
    );
    slot.mesh.position.copy(slot.pos);
    slot.mesh.visible = true;

    this.audio.playMeleePunch();
    if (!this.activeVehicle) {
      this.avatar.triggerMeleeSwing();
      this.fpsMeleeTimer = 0.22;
    }
    return true;
  }

  public triggerMelee(): boolean {
    if (this.isDead || this.activeVehicle || this.meleeCooldown > 0) return false;
    this.meleeCooldown = 0.48;
    this.fpsMeleeTimer = 0.28;
    this.avatar.triggerMeleeSwing();
    this.audio.playMeleePunch();

    this.camera.getWorldDirection(_camFwd);
    _camFwd.y = 0;
    if (_camFwd.lengthSq() < 0.01) _camFwd.set(0, 0, -1);
    _camFwd.normalize();
    const reachCenter = this.lastWalkPos.clone().addScaledVector(_camFwd, 1.45);
    const dmg = 55;
    let landed = false;

    for (let i = 0; i < this.robotCap; i++) {
      const r = this.robots[i];
      if (!r.active) continue;
      _tmpVec2.set(r.pos.x, r.pos.y + 1.25, r.pos.z);
      if (_tmpVec2.distanceTo(reachCenter) < 2.35) {
        r.stunTimer = Math.max(r.stunTimer, 0.55);
        r.pos.addScaledVector(_camFwd, 1.15);
        this.damageRobot(r, dmg, _tmpVec2, '#facc15');
        landed = true;
      }
    }
    for (let i = 0; i < this.droneCap; i++) {
      const d = this.drones[i];
      if (!d.active) continue;
      if (d.pos.distanceTo(reachCenter) < 2.45) {
        d.pos.addScaledVector(_camFwd, 1.2);
        this.damageDrone(d, 48, d.pos, '#facc15');
        landed = true;
      }
    }
    if (this.bossMech && this.bossMech.active) {
      _tmpVec2.set(this.bossMech.pos.x, this.bossMech.pos.y + 1.8, this.bossMech.pos.z);
      if (_tmpVec2.distanceTo(reachCenter) < 3.0) {
        this.damageRobot(this.bossMech, dmg, _tmpVec2, '#facc15');
        landed = true;
      }
    }
    if (this.rogueCourier.active && this.rogueCourier.pos.distanceTo(reachCenter) < 2.75) {
      this.damageRogueCourier(60, reachCenter);
      landed = true;
    }

    const propHits = this.streetProps.damageNear(reachCenter.x, reachCenter.y, reachCenter.z, 2.3, 95, _camFwd);
    if (propHits.length > 0) {
      this.handleStreetPropHits(propHits);
      landed = true;
    }
    const pedsHit = this.pedestrians.knockNear(reachCenter.x, reachCenter.z, 2.4);
    if (pedsHit > 0) {
      this.addHeat(25);
      this.hitmarkerTimer = 0.14;
      this.hitmarkerKill = false;
      this.audio.playHitmarker(false);
      this.spawnImpactBurst(reachCenter, 'dust');
      landed = true;
    }
    if (landed) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
    }
    return true;
  }

  public buyProperty(id: string): boolean {
    const def = CITY_PROPERTIES.find((p) => p.id === id);
    if (!def) return false;
    if (this.ownedProperties.has(id)) {
      this.showToast(`${def.name} sudah dimiliki`, '#4ade80', 1.8);
      return false;
    }
    if (this.cash < def.price) {
      this.showToast(`Uang kurang ($${def.price.toLocaleString()})`, '#f87171', 1.8);
      return false;
    }
    this.cash -= def.price;
    this.ownedProperties.add(id);
    this.refreshPropertyVisual(id);
    this.grantRankXp(120);
    this.saveProgress();
    this.audio.playCashChime();
    this.showToast(
      `MEMBELI ${def.name.toUpperCase()} (+$${def.incomePerCycle}/20d)`,
      '#4ade80',
      3.0
    );
    return true;
  }

  public saveCurrentVehicle(): boolean {
    const target = this.activeVehicle ?? this.nearbyVehicle;
    if (!target) {
      this.showToast('Masuk atau dekati kendaraan untuk disimpan', '#fbbf24', 2.0);
      return false;
    }
    const colorHex = target.primaryBodyMat
      ? target.primaryBodyMat.color.getHex()
      : this.garageColorHex;
    const slot: SavedVehicleSlot = {
      slot: this.savedVehicles.length < 3 ? this.savedVehicles.length : 0,
      classId: target.id,
      colorHex,
    };
    if (this.savedVehicles.length < 3) {
      this.savedVehicles.push(slot);
    } else {
      // Shift oldest and append newest at end, normalize slot indices 0..2
      this.savedVehicles.shift();
      this.savedVehicles.push(slot);
    }
    this.savedVehicles = this.savedVehicles.map((s, i) => ({ ...s, slot: i }));
    this.saveProgress();
    this.audio.playCashChime();
    this.showToast(`${target.spec.name} DISIMPAN KE GARASI`, '#4ade80', 2.2);
    return true;
  }

  public summonSavedVehicle(slotIndex: number, playerWalkPos: THREE.Vector3): boolean {
    const saved = this.savedVehicles.find((s) => s.slot === slotIndex);
    if (!saved) return false;
    return this.deliverVehicle(saved.classId, playerWalkPos, true, saved.colorHex);
  }

  public deleteSavedVehicle(slotIndex: number) {
    this.savedVehicles = this.savedVehicles
      .filter((s) => s.slot !== slotIndex)
      .map((s, i) => ({ ...s, slot: i }));
    this.saveProgress();
    this.showToast('Slot garasi dikosongkan', '#94a3b8', 1.5);
  }

  public toggleVehicleFlight(): boolean {
    if (!this.activeVehicle || this.isDead) return false;
    this.activeVehicle.flightMode = !this.activeVehicle.flightMode;
    if (this.activeVehicle.flightMode && this.activeVehicle.velY < 2) {
      this.activeVehicle.velY = 6.5;
    }
    this.audio.playPickup(false);
    this.showToast(
      this.activeVehicle.flightMode ? 'MODE TERBANG AKTIF' : 'MODE DARAT AKTIF',
      this.activeVehicle.flightMode ? '#22d3ee' : '#facc15',
      1.8
    );
    return this.activeVehicle.flightMode;
  }

  public toggleCameraPerspective(): boolean {
    this.thirdPersonMode = !this.thirdPersonMode;
    this.weaponMount.visible = !this.activeVehicle && !this.thirdPersonMode;
    this.showToast(
      this.thirdPersonMode ? 'Kamera Orang Ketiga (TPS)' : 'Kamera Orang Pertama (FPS)',
      '#38bdf8',
      1.6
    );
    return this.thirdPersonMode;
  }

  public isThirdPerson(): boolean {
    return this.thirdPersonMode;
  }

  public setOutfit(outfitId: string) {
    if (!PLAYER_OUTFITS.some((o) => o.id === outfitId)) return;
    this.outfitId = outfitId;
    this.avatar.setOutfit(this.outfitId, this.helmetOn);
    this.saveProgress();
    const def = PLAYER_OUTFITS.find((o) => o.id === outfitId);
    this.showToast(`Kostum: ${def?.name ?? outfitId}`, '#38bdf8', 1.8);
  }

  public toggleHelmet(): boolean {
    this.helmetOn = !this.helmetOn;
    this.avatar.setOutfit(this.outfitId, this.helmetOn);
    this.saveProgress();
    this.showToast(this.helmetOn ? 'Helm Taktis: Dipakai' : 'Helm Taktis: Dilepas', '#facc15', 1.6);
    return this.helmetOn;
  }

  public setCustomPin(x: number, z: number) {
    this.customPin = { x: Math.round(x), z: Math.round(z) };
    this.pinBeacon.position.set(this.customPin.x, 0, this.customPin.z);
    this.pinBeacon.visible = true;
    this.showToast(`Pin GPS dipasang (${this.customPin.x}, ${this.customPin.z})`, '#22d3ee', 2.0);
  }

  public clearCustomPin() {
    this.customPin = null;
    this.pinBeacon.visible = false;
    this.showToast('Pin GPS dihapus', '#94a3b8', 1.4);
  }

  public getAllLoadedBuildingRects(out: import('./cityChunks').RadarBuildingRect[]) {
    this.city.getAllLoadedBuildingRects(out);
  }

  private handleStreetPropHits(hits: DestructibleHitEvent[]) {
    for (const h of hits) {
      const p = new THREE.Vector3(h.x, h.y, h.z);
      if (h.kind === 'barrel') {
        this.applySplashDamage(p, 8.5, 95, 0xef4444, '#ef4444');
        this.addHeat(55);
      } else if (h.kind === 'crate') {
        this.addCash(180);
        this.shield = Math.min(this.maxShield, this.shield + 20);
        this.hp = Math.min(this.maxHp, this.hp + 10);
        this.saveProgress();
        this.audio.playCashChime();
        this.spawnBurst(p, 0x10b981, 10);
        this.showToast('PETI SUPLAI +$180', '#4ade80', 1.8);
      } else {
        this.spawnImpactBurst(p, 'spark');
        this.addHeat(15);
      }
    }
  }

  private getWeaponDamage(id: WeaponId): number {
    const lv = this.weaponLevels[id];
    const mult = lv === 3 ? 1.6 : lv === 2 ? 1.28 : 1.0;
    return Math.round(WEAPONS[id].damage * mult);
  }

  private getWeaponFireRate(id: WeaponId): number {
    const lv = this.weaponLevels[id];
    const mult = lv === 3 ? 0.78 : lv === 2 ? 0.88 : 1.0;
    return WEAPONS[id].fireRate * mult;
  }

  private cachedGeo(key: string, builder: () => THREE.BufferGeometry): THREE.BufferGeometry {
    const existing = this.geoCache.get(key);
    if (existing) return existing;
    const built = this.trackGeo(builder());
    this.geoCache.set(key, built);
    return built;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.sharedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.sharedMats.push(m);
    return m;
  }

  private buildViewmodelWeapons() {
    // Anti-box tactical military finishes: matte polymer, gunmetal steel, OD furniture, glass optics
    const matteBlack = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.62, metalness: 0.45 })
    );
    const gunmetal = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x38414b, roughness: 0.34, metalness: 0.88 })
    );
    const odPolymer = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3e4437, roughness: 0.74, metalness: 0.12 })
    );
    const lensGlass = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b2538,
        roughness: 0.05,
        metalness: 0.35,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.78,
      })
    );
    const opticDotMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

    // Extruded ergonomic receiver profile helper
    const makeReceiver = (len: number, h: number, w: number) => {
      const s = new THREE.Shape();
      const hl = len * 0.5;
      const hh = h * 0.5;
      s.moveTo(-hl + 0.02, -hh);
      s.lineTo(hl - 0.02, -hh);
      s.quadraticCurveTo(hl, -hh, hl, -hh + 0.02);
      s.lineTo(hl, hh - 0.02);
      s.quadraticCurveTo(hl, hh, hl - 0.02, hh);
      s.lineTo(-hl + 0.02, hh);
      s.quadraticCurveTo(-hl, hh, -hl, hh - 0.02);
      s.lineTo(-hl, -hh + 0.02);
      s.quadraticCurveTo(-hl, -hh, -hl + 0.02, -hh);
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: w,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
      });
      geo.center();
      geo.rotateY(Math.PI / 2);
      return this.trackGeo(normalizeGeo(geo));
    };

    // Ergonomic curved pistol grip
    const makeGrip = () => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.lineTo(0.044, 0);
      s.quadraticCurveTo(0.06, -0.06, 0.072, -0.115);
      s.lineTo(0.028, -0.12);
      s.quadraticCurveTo(0.015, -0.06, 0, 0);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.032,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.004,
        bevelSegments: 2,
      });
      g.center();
      g.rotateY(Math.PI / 2);
      return this.trackGeo(normalizeGeo(g));
    };

    // Contoured buttstock
    const makeStock = () => {
      const s = new THREE.Shape();
      s.moveTo(0, 0.035);
      s.lineTo(0.22, 0.03);
      s.quadraticCurveTo(0.25, -0.01, 0.24, -0.085);
      s.lineTo(0.18, -0.08);
      s.quadraticCurveTo(0.08, -0.02, 0, -0.02);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.005,
        bevelSegments: 2,
      });
      g.center();
      g.rotateY(-Math.PI / 2);
      return this.trackGeo(normalizeGeo(g));
    };

    const gripGeo = makeGrip();
    const stockGeo = makeStock();

    const addVentHandguard = (grp: THREE.Group, zCenter: number, len: number, r: number, mat: THREE.Material) => {
      const guard = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(r, r * 1.05, len, 8)), mat);
      guard.rotation.x = Math.PI / 2;
      guard.position.set(0, 0.004, zCenter);
      grp.add(guard);
      const ringGeo = this.trackGeo(new THREE.TorusGeometry(r * 1.06, 0.005, 5, 10));
      for (let i = -2; i <= 2; i++) {
        const ring = new THREE.Mesh(ringGeo, gunmetal);
        ring.position.set(0, 0.004, zCenter + i * (len * 0.18));
        grp.add(ring);
      }
    };

    const addGlassRedDot = (grp: THREE.Group, y: number, z: number) => {
      const riser = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.024, 8)), gunmetal);
      riser.position.set(0, y, z);
      const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.022, 0.0045, 6, 14)), matteBlack);
      ring.position.set(0, y + 0.03, z);
      const glass = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.019, 12)), lensGlass);
      glass.position.set(0, y + 0.03, z);
      const dot = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.0038, 6, 6)), opticDotMat);
      dot.position.set(0, y + 0.03, z - 0.002);
      grp.add(riser, ring, glass, dot);
    };

    // [0] Tactical Pulse Rifle (beveled receiver, fluted ventilated handguard, curved mag & glass RDS)
    const g0 = new THREE.Group();
    const r0Body = new THREE.Mesh(makeReceiver(0.42, 0.072, 0.056), matteBlack);
    addVentHandguard(g0, -0.32, 0.28, 0.029, odPolymer);
    const r0Barrel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.44, 10)), gunmetal);
    r0Barrel.rotation.x = Math.PI / 2;
    r0Barrel.position.set(0, 0.006, -0.44);
    const r0Brake = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.02, 0.016, 0.065, 10)), matteBlack);
    r0Brake.rotation.x = Math.PI / 2;
    r0Brake.position.set(0, 0.006, -0.66);
    const r0MagCurve = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.02, -0.11),
        new THREE.Vector3(0, -0.09, -0.125),
        new THREE.Vector3(0, -0.155, -0.155),
      ]),
      6,
      0.019,
      6,
      false
    );
    const r0Mag = new THREE.Mesh(this.trackGeo(normalizeGeo(r0MagCurve)), matteBlack);
    const r0Grip = new THREE.Mesh(gripGeo, odPolymer);
    r0Grip.position.set(0, -0.075, 0.11);
    const r0Stock = new THREE.Mesh(stockGeo, odPolymer);
    r0Stock.position.set(0, -0.01, 0.31);
    addGlassRedDot(g0, 0.044, 0.01);
    g0.add(r0Body, r0Barrel, r0Brake, r0Mag, r0Grip, r0Stock);

    // [1] Tactical Scatter Blaster (combat shotgun w/ beveled receiver, heat shroud & tubular mag)
    const g1 = new THREE.Group();
    const sBody = new THREE.Mesh(makeReceiver(0.38, 0.088, 0.07), matteBlack);
    const sBarrelTop = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.52, 10)), gunmetal);
    sBarrelTop.rotation.x = Math.PI / 2;
    sBarrelTop.position.set(0, 0.024, -0.34);
    const sTubeBot = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 10)), matteBlack);
    sTubeBot.rotation.x = Math.PI / 2;
    sTubeBot.position.set(0, -0.022, -0.28);
    addVentHandguard(g1, -0.28, 0.2, 0.033, odPolymer);
    const sGrip = new THREE.Mesh(gripGeo, matteBlack);
    sGrip.position.set(0, -0.078, 0.12);
    const sStock = new THREE.Mesh(stockGeo, matteBlack);
    sStock.position.set(0, -0.01, 0.3);
    addGlassRedDot(g1, 0.056, 0.04);
    g1.add(sBody, sBarrelTop, sTubeBot, sGrip, sStock);

    // [2] Railgun Marksman Sniper (contoured chassis, fluted suppressor barrel & glass 4x scope)
    const g2 = new THREE.Group();
    const snBody = new THREE.Mesh(makeReceiver(0.48, 0.08, 0.06), matteBlack);
    addVentHandguard(g2, -0.34, 0.3, 0.031, odPolymer);
    const snBarrel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.015, 0.019, 0.72, 12)), gunmetal);
    snBarrel.rotation.x = Math.PI / 2;
    snBarrel.position.set(0, 0.014, -0.52);
    const snSuppressor = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 12)), matteBlack);
    snSuppressor.rotation.x = Math.PI / 2;
    snSuppressor.position.set(0, 0.014, -0.84);
    const scopeTube = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.28, 12)), matteBlack);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.088, -0.04);
    const scopeBell = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.034, 0.024, 0.09, 12)), gunmetal);
    scopeBell.rotation.x = Math.PI / 2;
    scopeBell.position.set(0, 0.088, -0.2);
    const scopeGlass = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.02, 12)), lensGlass);
    scopeGlass.position.set(0, 0.088, 0.1);
    const snGrip = new THREE.Mesh(gripGeo, odPolymer);
    snGrip.position.set(0, -0.075, 0.12);
    const snStock = new THREE.Mesh(stockGeo, odPolymer);
    snStock.position.set(0, -0.01, 0.34);
    g2.add(snBody, snBarrel, snSuppressor, scopeTube, scopeBell, scopeGlass, snGrip, snStock);

    // [3] Tactical Plasma Launcher (cylindrical reinforced tube + ribbed muzzle rings + optic)
    const g3 = new THREE.Group();
    const pTube = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.056, 0.064, 0.64, 12)), odPolymer);
    pTube.rotation.x = Math.PI / 2;
    pTube.position.set(0, 0.02, -0.18);
    const pMuzzleRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.066, 0.012, 8, 14)), gunmetal);
    pMuzzleRing.position.set(0, 0.02, -0.49);
    const pRearRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.07, 0.012, 8, 14)), gunmetal);
    pRearRing.position.set(0, 0.02, 0.12);
    const pGrip = new THREE.Mesh(gripGeo, matteBlack);
    pGrip.position.set(0, -0.08, -0.06);
    addGlassRedDot(g3, 0.086, -0.02);
    g3.add(pTube, pMuzzleRing, pRearRing, pGrip);

    this.weaponModels = [g0, g1, g2, g3];
    this.weaponModels.forEach((g, idx) => {
      g.visible = idx === 0;
      this.weaponMount.add(g);
    });
    this.weaponMount.position.set(0.28, -0.24, -0.48);
  }

  private createVehicleMesh(
    id: VehicleClassId,
    paintHexOverride?: number,
    isPolice = false
  ): {
    group: THREE.Group;
    thrusterMat: THREE.MeshBasicMaterial;
    primaryBodyMat: THREE.MeshPhysicalMaterial;
    policeStrobeL?: THREE.MeshBasicMaterial;
    policeStrobeR?: THREE.MeshBasicMaterial;
    vtolFans: THREE.Object3D[];
    wheels: { steerPivot: THREE.Object3D; spinMesh: THREE.Object3D; isFront: boolean; radius: number }[];
    turretYawGroup: THREE.Group;
    turretPitchGroup: THREE.Group;
    muzzleAnchors: THREE.Object3D[];
    trailMesh?: THREE.Mesh;
  } {
    const group = new THREE.Group();
    const vtolFans: THREE.Object3D[] = [];
    const wheels: { steerPivot: THREE.Object3D; spinMesh: THREE.Object3D; isFront: boolean; radius: number }[] = [];
    const muzzleAnchors: THREE.Object3D[] = [];

    if (!this.commonVehMats) {
      this.commonVehMats = {
        darkSteel: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.42, metalness: 0.82 })),
        frameSteel: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2c333d, roughness: 0.5, metalness: 0.72 })),
        bedlinerMat: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.86, metalness: 0.14 })),
        tireRubberMat: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.94, metalness: 0.05 })),
        alloyMat: this.trackMat(new THREE.MeshStandardMaterial({ color: 0xaab3be, roughness: 0.22, metalness: 0.94 })),
        darkAlloyMat: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x454d58, roughness: 0.3, metalness: 0.88 })),
        chromeMat: this.trackMat(new THREE.MeshStandardMaterial({ color: 0xd7dee6, roughness: 0.14, metalness: 0.98 })),
        brakeDiscMat: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.38, metalness: 0.9 })),
        caliperRedMat: this.trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.45 })),
        interiorMat: this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.88, metalness: 0.06 })),
        canopyMat: this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color: 0x071320,
            roughness: 0.06,
            metalness: 0.78,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
          })
        ),
        amberMat: this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xf59e0b,
            emissive: 0xd97706,
            emissiveIntensity: 0.65,
            roughness: 0.25,
            metalness: 0.1,
          })
        ),
        ledMat: this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            emissive: 0xe2f0ff,
            emissiveIntensity: 0.82,
            roughness: 0.15,
            metalness: 0.05,
          })
        ),
        tailLedMat: this.trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x991b1b,
            emissive: 0xdc2626,
            emissiveIntensity: 0.95,
            roughness: 0.2,
            metalness: 0.1,
          })
        ),
        greenNavMat: this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.1, 0.4) })),
        redNavMat: this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.18, 0.18) })),
      };
    }
    const {
      darkSteel,
      frameSteel,
      bedlinerMat,
      tireRubberMat,
      alloyMat,
      darkAlloyMat,
      chromeMat,
      brakeDiscMat,
      caliperRedMat,
      interiorMat,
      canopyMat,
      amberMat,
      ledMat,
      tailLedMat,
      greenNavMat,
      redNavMat,
    } = this.commonVehMats;
    const fanGeo = this.cachedGeo('fan_056', () => createDuctedFanGeo(0.56, 0.42));

    const turretYawGroup = new THREE.Group();
    const turretPitchGroup = new THREE.Group();
    turretYawGroup.add(turretPitchGroup);

    if (id === 'interceptor') {
      // === 1. AERO-INTERCEPTOR VTOL (Stealth delta fighter jet w/ forward canards, air intakes, cockpit seat & 4 tilting ducted fans) ===
      const bodyMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x243040,
          roughness: 0.28,
          metalness: 0.78,
          clearcoat: 0.55,
          clearcoatRoughness: 0.16,
        })
      );
      const stripeMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.34, metalness: 0.45 })
      );
      const thrusterMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 2.1, 3.2) }));

      const hull = new THREE.Mesh(this.trackGeo(createDeltaJetHullGeo()), bodyMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      group.add(hull);

      // Swept forward stealth canards
      const canardGeo = this.trackGeo(createAeroCanardGeo(0.95, 0.62));
      const canR = new THREE.Mesh(canardGeo, bodyMat);
      canR.position.set(0.68, 0.04, -1.42);
      const canL = new THREE.Mesh(canardGeo, bodyMat);
      canL.rotation.z = Math.PI;
      canL.position.set(-0.68, 0.04, -1.42);
      group.add(canL, canR);

      // Twin side air intakes w/ dark compressor recesses & tactical wing stripes
      const intakeGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.28, 1.35));
      const intakeCavityGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.08));
      const stripeGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.03, 1.85));
      for (const s of [-1, 1]) {
        const intake = new THREE.Mesh(intakeGeo, darkSteel);
        intake.position.set(s * 0.96, 0.02, -0.35);
        const cavity = new THREE.Mesh(intakeCavityGeo, bedlinerMat);
        cavity.position.set(s * 0.96, 0.02, -1.02);
        const st = new THREE.Mesh(stripeGeo, stripeMat);
        st.position.set(s * 1.48, 0.23, 0.92);
        st.rotation.y = s * -0.58;
        group.add(intake, cavity, st);
      }

      // Clearcoat teardrop fighter canopy w/ dark bow frame & pilot headrest inside
      const canopyFrame = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.46, 0.035, 6, 16)), darkSteel);
      canopyFrame.scale.set(0.98, 0.72, 1);
      canopyFrame.position.set(0, 0.28, -0.52);
      const canopy = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.58, 16, 12)), canopyMat);
      canopy.scale.set(0.84, 0.5, 2.05);
      canopy.position.set(0, 0.32, -0.55);
      const noseCone = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.18, 0.75, 10)).rotateX(-Math.PI / 2), darkSteel);
      noseCone.position.set(0, 0.0, -3.35);
      group.add(canopyFrame, canopy, noseCone);

      // 4 side VTOL vector ducted fans that dynamically tilt with thrust!
      const fanPositions: [number, number, number][] = [
        [-1.45, 0.0, -0.55],
        [1.45, 0.0, -0.55],
        [-1.95, 0.0, 1.15],
        [1.95, 0.0, 1.15],
      ];
      const glowRingGeo = this.trackGeo(new THREE.TorusGeometry(0.38, 0.055, 6, 14));
      glowRingGeo.rotateX(Math.PI / 2);
      for (const [fx, fy, fz] of fanPositions) {
        const pivot = new THREE.Group();
        pivot.position.set(fx, fy, fz);
        const shroud = new THREE.Mesh(fanGeo, darkSteel);
        shroud.castShadow = true;
        const glow = new THREE.Mesh(glowRingGeo, thrusterMat);
        glow.position.y = -0.22;
        pivot.add(shroud, glow);
        group.add(pivot);
        vtolFans.push(pivot);
      }

      // Wingtip missile rails + proper aviation nav lights (red port, green starboard) + rear vector nozzles
      const railGeo = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8)).rotateX(Math.PI / 2);
      const railL = new THREE.Mesh(railGeo, darkAlloyMat); railL.position.set(-2.62, 0.02, 1.5);
      const railR = new THREE.Mesh(railGeo, darkAlloyMat); railR.position.set(2.62, 0.02, 1.5);
      const navL = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), redNavMat);
      navL.position.set(-2.68, 0.06, 1.9);
      const navR = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), greenNavMat);
      navR.position.set(2.68, 0.06, 1.9);

      const exHousingGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.56, 12)).rotateX(Math.PI / 2);
      const exGlowGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.28, 12)).rotateX(Math.PI / 2);
      const exHL = new THREE.Mesh(exHousingGeo, frameSteel); exHL.position.set(-0.46, 0.02, 2.55);
      const exHR = exHL.clone(); exHR.position.x = 0.46;
      const exL = new THREE.Mesh(exGlowGeo, thrusterMat); exL.position.set(-0.46, 0.02, 2.78);
      const exR = exL.clone(); exR.position.x = 0.46;
      const headLed = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.06, 0.14)), ledMat);
      headLed.position.set(0, -0.14, -2.55);
      group.add(railL, railR, navL, navR, exHL, exHR, exL, exR, headLed);

      // Subtle glowing flight trail ribbon
      const trailGeo = this.trackGeo(new THREE.PlaneGeometry(0.45, 9.5));
      trailGeo.rotateX(-Math.PI / 2);
      trailGeo.translate(0, 0.02, 7.6);
      const trailMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const trailMesh = new THREE.Mesh(trailGeo, trailMat);
      group.add(trailMesh);

      // Chin-mounted 360° Dual Rapid Pulse Cannon Turret
      turretYawGroup.position.set(0, -0.32, -0.4);
      turretPitchGroup.position.set(0, -0.1, 0);
      const tPod = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.24, 12, 10)), darkSteel);
      const shroudGeo = this.trackGeo(new THREE.BoxGeometry(0.62, 0.16, 0.48));
      const shroud = new THREE.Mesh(shroudGeo, frameSteel);
      const barGeo = this.trackGeo(new THREE.CylinderGeometry(0.04, 0.052, 1.38, 8)).rotateX(Math.PI / 2);
      const barL = new THREE.Mesh(barGeo, alloyMat); barL.position.set(-0.2, 0, -0.68);
      const barR = new THREE.Mesh(barGeo, alloyMat); barR.position.set(0.2, 0, -0.68);
      const mL = new THREE.Object3D(); mL.position.set(-0.2, 0, -1.42);
      const mR = new THREE.Object3D(); mR.position.set(0.2, 0, -1.42);
      muzzleAnchors.push(mL, mR);
      turretPitchGroup.add(tPod, shroud, barL, barR, mL, mR);
      group.add(turretYawGroup);

      return { group, thrusterMat, primaryBodyMat: bodyMat, vtolFans, wheels, turretYawGroup, turretPitchGroup, muzzleAnchors, trailMesh };
    } else if (id === 'tank') {
      // === 2. HEAVY GUNSHIP / DROPSHIP (Armored layered fuselage, framed cockpit, wing rocket pods, 4 massive jet nacelles) ===
      const bodyMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x3b4249,
          roughness: 0.46,
          metalness: 0.65,
          clearcoat: 0.25,
          clearcoatRoughness: 0.35,
        })
      );
      const accentMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0xc25e1e, roughness: 0.4, metalness: 0.52 })
      );
      const thrusterMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.25, 0.2) }));

      const hull = new THREE.Mesh(this.trackGeo(createGunshipHullGeo()), bodyMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      group.add(hull);

      // Sloped armored cockpit canopy w/ horizontal roll-frame strut & nose sensor turret
      const canopy = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.92, 16, 12)), canopyMat);
      canopy.scale.set(1.22, 0.56, 1.32);
      canopy.position.set(0, 0.62, -2.02);
      const frameBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.9, 0.08, 0.14)), darkSteel);
      frameBar.position.set(0, 0.85, -2.35);
      const sensorBall = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), darkAlloyMat);
      sensorBall.position.set(0, -0.42, -2.95);
      const sensorLens = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10)).rotateX(Math.PI / 2), ledMat);
      sensorLens.position.set(0, -0.42, -3.16);
      group.add(canopy, frameBar, sensorBall, sensorLens);

      // Armored high wing pylons + under-wing rocket pods + rear antenna masts
      const wingGeo = this.trackGeo(new THREE.BoxGeometry(6.6, 0.34, 1.45));
      const wing = new THREE.Mesh(wingGeo, darkAlloyMat);
      wing.position.set(0, 0.22, 0.45);
      const wingStripe = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.66, 0.12, 0.45)), accentMat);
      wingStripe.position.set(0, 0.26, -0.05);
      const rocketPodGeo = this.trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 1.45, 10)).rotateX(Math.PI / 2);
      const rpL = new THREE.Mesh(rocketPodGeo, frameSteel); rpL.position.set(-1.95, -0.22, -0.25);
      const rpR = rpL.clone(); rpR.position.x = 1.95;
      const rearRampSeam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 0.88, 0.1)), bedlinerMat);
      rearRampSeam.position.set(0, -0.08, 3.44);
      const antGeo = this.trackGeo(new THREE.CylinderGeometry(0.025, 0.04, 1.25, 6));
      const antL = new THREE.Mesh(antGeo, darkSteel); antL.position.set(-1.15, 1.65, 2.2); antL.rotation.x = -0.35;
      const antR = antL.clone(); antR.position.x = 1.15;
      group.add(wing, wingStripe, rpL, rpR, rearRampSeam, antL, antR);

      const bigFanGeo = this.trackGeo(createDuctedFanGeo(0.84, 0.85));
      const bigGlowGeo = this.trackGeo(new THREE.TorusGeometry(0.58, 0.08, 6, 14));
      bigGlowGeo.rotateX(Math.PI / 2);
      const podPositions: [number, number, number][] = [
        [-2.85, 0.14, -0.65],
        [2.85, 0.14, -0.65],
        [-2.85, 0.14, 1.75],
        [2.85, 0.14, 1.75],
      ];
      for (const [px, py, pz] of podPositions) {
        const pivot = new THREE.Group();
        pivot.position.set(px, py, pz);
        const pod = new THREE.Mesh(bigFanGeo, darkSteel);
        pod.castShadow = true;
        const glow = new THREE.Mesh(bigGlowGeo, thrusterMat);
        glow.position.y = -0.45;
        pivot.add(pod, glow);
        group.add(pivot);
        vtolFans.push(pivot);
      }

      const hlGeo = this.trackGeo(new THREE.BoxGeometry(0.38, 0.14, 0.1));
      const hlL = new THREE.Mesh(hlGeo, ledMat); hlL.position.set(-0.98, 0.12, -3.28);
      const hlR = hlL.clone(); hlR.position.x = 0.98;
      const tailBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.9, 0.1, 0.08)), tailLedMat);
      tailBar.position.set(0, 0.42, 3.46);
      group.add(hlL, hlR, tailBar);

      // Rotating 360° Heavy Plasma Turret mounted atop spine
      turretYawGroup.position.set(0, 1.44, 0.35);
      const tBase = new THREE.Mesh(
        this.trackGeo(
          new THREE.LatheGeometry(
            [
              new THREE.Vector2(0, 0),
              new THREE.Vector2(0.95, 0),
              new THREE.Vector2(0.86, 0.38),
              new THREE.Vector2(0.62, 0.56),
              new THREE.Vector2(0, 0.58),
            ],
            16
          )
        ),
        darkSteel
      );
      tBase.castShadow = true;
      const ammoDrum = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 0.38, 0.65)), accentMat);
      ammoDrum.position.set(0.75, 0.32, 0.1);
      turretYawGroup.add(tBase, ammoDrum);

      turretPitchGroup.position.set(0, 0.38, 0);
      const mantlet = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.38, 0.55)), frameSteel);
      const cannon = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 2.65, 12)).rotateX(Math.PI / 2), alloyMat);
      cannon.position.set(0, 0, -1.32);
      const recoilSleeve = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.19, 0.85, 12)).rotateX(Math.PI / 2), darkAlloyMat);
      recoilSleeve.position.set(0, 0, -0.58);
      const muzzleRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.145, 0.036, 8, 12)), accentMat);
      muzzleRing.position.set(0, 0, -2.52);
      const mTip = new THREE.Object3D();
      mTip.position.set(0, 0, -2.68);
      muzzleAnchors.push(mTip);
      turretPitchGroup.add(mantlet, cannon, recoilSleeve, muzzleRing, mTip);
      group.add(turretYawGroup);

      return { group, thrusterMat, primaryBodyMat: bodyMat, vtolFans, wheels, turretYawGroup, turretPitchGroup, muzzleAnchors };
    } else if (id === 'bike') {
      // === 3. HOVER-SPEEDER BIKE (Gloss clearcoat superbike fairing, stitched saddle, digital dash, exhaust cans & framed hover-rings) ===
      const bodyMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x3b2254,
          roughness: 0.2,
          metalness: 0.78,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
        })
      );
      const thrusterMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.45, 3.1) }));

      const hull = new THREE.Mesh(this.trackGeo(createHoverSpeederHullGeo()), bodyMat);
      hull.castShadow = true;
      group.add(hull);

      // Sculpted rider saddle, digital dash & swept windscreen visor
      const seat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.14, 0.82)), bedlinerMat);
      seat.position.set(0, 0.36, 0.32);
      const bolster = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.18, 0.2)), bedlinerMat);
      bolster.position.set(0, 0.42, 0.72);
      bolster.rotation.x = -0.35;
      const dash = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.16)), darkSteel);
      dash.position.set(0, 0.56, -0.45);
      dash.rotation.x = -0.5;
      const visor = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.32, 14, 10)), canopyMat);
      visor.scale.set(0.95, 0.72, 1.38);
      visor.position.set(0, 0.62, -0.62);
      const hBar = new THREE.Mesh(
        this.trackGeo(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(-0.52, 0.58, -0.22),
              new THREE.Vector3(0, 0.64, -0.36),
              new THREE.Vector3(0.52, 0.58, -0.22),
            ]),
            10,
            0.028,
            6,
            false
          )
        ),
        darkSteel
      );
      // Side fairing radiator gill vents
      const gillGeo = this.trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.55));
      const gillL = new THREE.Mesh(gillGeo, darkAlloyMat); gillL.position.set(-0.36, 0.1, -0.78);
      const gillR = gillL.clone(); gillR.position.x = 0.36;
      group.add(seat, bolster, dash, visor, hBar, gillL, gillR);

      // Framed anti-gravity thruster rings (shroud housing + glowing inner turbine)
      const gravHousingGeo = this.trackGeo(createDuctedFanGeo(0.44, 0.18));
      const gravRingGeo = this.trackGeo(new THREE.TorusGeometry(0.32, 0.048, 6, 16)).rotateX(Math.PI / 2);
      const gravF = new THREE.Group();
      gravF.position.set(0, -0.22, -1.25);
      gravF.add(new THREE.Mesh(gravHousingGeo, darkSteel), new THREE.Mesh(gravRingGeo, thrusterMat));
      const gravR = new THREE.Group();
      gravR.position.set(0, -0.22, 1.12);
      gravR.add(new THREE.Mesh(gravHousingGeo, darkSteel), new THREE.Mesh(gravRingGeo, thrusterMat));
      group.add(gravF, gravR);
      vtolFans.push(gravF, gravR);

      // Twin titanium exhaust canisters & crisp headlight/taillight
      const exBodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.62, 10)).rotateX(Math.PI / 2);
      const exGlowGeo = this.trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 10)).rotateX(Math.PI / 2);
      const exBL = new THREE.Mesh(exBodyGeo, chromeMat); exBL.position.set(-0.28, 0.22, 1.56);
      const exBR = exBL.clone(); exBR.position.x = 0.28;
      const exL = new THREE.Mesh(exGlowGeo, thrusterMat); exL.position.set(-0.28, 0.22, 1.88);
      const exR = exL.clone(); exR.position.x = 0.28;
      const headLed = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.08, 0.12)), ledMat);
      headLed.position.set(0, 0.16, -2.02);
      const tailLed = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.06, 0.06)), tailLedMat);
      tailLed.position.set(0, 0.44, 1.65);
      group.add(exBL, exBR, exL, exR, headLed, tailLed);

      const trailGeo = this.trackGeo(new THREE.PlaneGeometry(0.42, 11.5));
      trailGeo.rotateX(-Math.PI / 2);
      trailGeo.translate(0, 0.06, 7.6);
      const trailMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xe879f9,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      const trailMesh = new THREE.Mesh(trailGeo, trailMat);
      group.add(trailMesh);

      // Fairing-integrated Twin Laser Repeaters (360° gimbal)
      turretYawGroup.position.set(0, 0.4, -0.95);
      turretPitchGroup.position.set(0, 0.05, 0);
      const gHub = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.68, 8)).rotateZ(Math.PI / 2), darkSteel);
      const gBarGeo = this.trackGeo(new THREE.CylinderGeometry(0.028, 0.036, 0.78, 8)).rotateX(Math.PI / 2);
      const gL = new THREE.Mesh(gBarGeo, alloyMat); gL.position.set(-0.34, 0, -0.34);
      const gR = new THREE.Mesh(gBarGeo, alloyMat); gR.position.set(0.34, 0, -0.34);
      const mL = new THREE.Object3D(); mL.position.set(-0.34, 0, -0.76);
      const mR = new THREE.Object3D(); mR.position.set(0.34, 0, -0.76);
      muzzleAnchors.push(mL, mR);
      turretPitchGroup.add(gHub, gL, gR, mL, mR);
      group.add(turretYawGroup);

      return { group, thrusterMat, primaryBodyMat: bodyMat, vtolFans, wheels, turretYawGroup, turretPitchGroup, muzzleAnchors, trailMesh };
    } else if (id === 'sedan') {
      // === 4. NEO-CAB SEDAN / PATROL CRUISER (Lofted 3D fastback w/ exposed 360° cabin glass, wheel wells, street tires & cached geos) ===
      const bodyColor = isPolice ? 0x162238 : (paintHexOverride ?? 0xe6a600);
      const bodyMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: bodyColor,
          roughness: 0.2,
          metalness: 0.35,
          clearcoat: 0.95,
          clearcoatRoughness: 0.06,
        })
      );
      const roofMat = isPolice
        ? this.trackMat(new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.2, clearcoat: 0.9 }))
        : bodyMat;
      const thrusterMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.65, 0.25) }));

      // 1. Sculpted 3D lower body + exposed 360° greenhouse glass + body roof + black A/C pillars (cached!)
      if (!this.geoCache.has('sedan_body')) {
        const sg = createSportsSedanGeos();
        this.geoCache.set('sedan_body', this.trackGeo(sg.body));
        this.geoCache.set('sedan_glass', this.trackGeo(sg.glass));
        this.geoCache.set('sedan_roof', this.trackGeo(sg.roof));
        this.geoCache.set('sedan_pillars', this.trackGeo(sg.pillars));
      }
      const chassis = new THREE.Mesh(this.geoCache.get('sedan_body')!, bodyMat);
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      const glass = new THREE.Mesh(this.geoCache.get('sedan_glass')!, canopyMat);
      const roof = new THREE.Mesh(this.geoCache.get('sedan_roof')!, roofMat);
      roof.castShadow = true;
      const pillars = new THREE.Mesh(this.geoCache.get('sedan_pillars')!, bedlinerMat);
      const bPillarGeo = this.cachedGeo('sedan_bpillar', () => new THREE.BoxGeometry(0.05, 0.5, 0.11));
      for (const s of [-1, 1]) {
        const bp = new THREE.Mesh(bPillarGeo, bedlinerMat);
        bp.position.set(s * 0.67, 0.59, 0.16);
        bp.rotation.z = s * 0.25;
        group.add(bp);
      }
      const sharkFin = new THREE.Mesh(
        this.cachedGeo('sedan_fin', () => new THREE.ConeGeometry(0.045, 0.15, 4).rotateX(-0.45)),
        bedlinerMat
      );
      sharkFin.position.set(0, 0.96, 0.52);
      group.add(chassis, glass, roof, pillars, sharkFin);

      // 2. Dark inner wheel-well liners + matte black lower aero kit
      const wellLinerGeo = this.cachedGeo('sedan_well', () =>
        new THREE.CylinderGeometry(0.49, 0.49, 0.34, 14).rotateZ(Math.PI / 2)
      );
      for (const [wx, wz] of [[-0.68, -1.34], [0.68, -1.34], [-0.68, 1.34], [0.68, 1.34]] as [number, number][]) {
        const liner = new THREE.Mesh(wellLinerGeo, bedlinerMat);
        liner.position.set(wx, -0.22, wz);
        group.add(liner);
      }
      const underTray = new THREE.Mesh(this.cachedGeo('sedan_tray', () => new THREE.BoxGeometry(1.38, 0.08, 4.2)), bedlinerMat);
      underTray.position.set(0, -0.34, 0);
      const splitter = new THREE.Mesh(this.cachedGeo('sedan_split', () => new THREE.BoxGeometry(1.52, 0.06, 0.34)), bedlinerMat);
      splitter.position.set(0, -0.32, -2.32);
      const skirtGeo = this.cachedGeo('sedan_skirt', () => new THREE.BoxGeometry(0.12, 0.09, 1.56));
      const skL = new THREE.Mesh(skirtGeo, bedlinerMat); skL.position.set(-0.84, -0.33, 0);
      const skR = skL.clone(); skR.position.x = 0.84;
      const diffuser = new THREE.Mesh(this.cachedGeo('sedan_diff', () => new THREE.BoxGeometry(1.32, 0.16, 0.18)), bedlinerMat);
      diffuser.position.set(0, -0.25, 2.38);
      group.add(underTray, splitter, skL, skR, diffuser);

      // 3. Front radiator grille, chrome emblem bar, fog lamps & LED headlights
      const grille = new THREE.Mesh(this.cachedGeo('sedan_grille', () => new THREE.BoxGeometry(0.94, 0.17, 0.08)), bedlinerMat);
      grille.position.set(0, -0.14, -2.41);
      const grilleBar = new THREE.Mesh(this.cachedGeo('sedan_gbar', () => new THREE.BoxGeometry(0.86, 0.032, 0.04)), chromeMat);
      grilleBar.position.set(0, -0.14, -2.44);
      const fogGeo = this.cachedGeo('sedan_fog', () => new THREE.BoxGeometry(0.2, 0.055, 0.07));
      const fogL = new THREE.Mesh(fogGeo, ledMat); fogL.position.set(-0.56, -0.22, -2.39);
      const fogR = fogL.clone(); fogR.position.x = 0.56;
      group.add(grille, grilleBar, fogL, fogR);

      const hlHouseGeo = this.cachedGeo('sedan_hlh', () => new THREE.BoxGeometry(0.38, 0.095, 0.1));
      const hlLensGeo = this.cachedGeo('sedan_hll', () => new THREE.BoxGeometry(0.31, 0.055, 0.05));
      const ambGeo = this.cachedGeo('sedan_amb', () => new THREE.BoxGeometry(0.08, 0.045, 0.05));
      for (const s of [-1, 1]) {
        const hh = new THREE.Mesh(hlHouseGeo, bedlinerMat); hh.position.set(s * 0.56, -0.02, -2.4);
        const hl = new THREE.Mesh(hlLensGeo, ledMat); hl.position.set(s * 0.56, -0.02, -2.44);
        const amb = new THREE.Mesh(ambGeo, amberMat);
        amb.position.set(s * 0.74, -0.01, -2.34);
        group.add(hh, hl, amb);
      }

      // 4. Rear lip spoiler, crimson taillight bar & dual chrome exhaust tips
      const spoiler = new THREE.Mesh(this.cachedGeo('sedan_spoil', () => new THREE.BoxGeometry(1.42, 0.05, 0.22)), bedlinerMat);
      spoiler.position.set(0, 0.37, 2.24);
      spoiler.rotation.x = 0.14;
      const stanchionGeo = this.cachedGeo('sedan_stan', () => new THREE.BoxGeometry(0.065, 0.09, 0.14));
      const stL = new THREE.Mesh(stanchionGeo, bedlinerMat); stL.position.set(-0.46, 0.32, 2.24);
      const stR = stL.clone(); stR.position.x = 0.46;
      const tailHousing = new THREE.Mesh(this.cachedGeo('sedan_th', () => new THREE.BoxGeometry(1.38, 0.12, 0.07)), bedlinerMat);
      tailHousing.position.set(0, 0.16, 2.41);
      const tailBar = new THREE.Mesh(this.cachedGeo('sedan_tb', () => new THREE.BoxGeometry(1.28, 0.065, 0.045)), tailLedMat);
      tailBar.position.set(0, 0.16, 2.44);
      const tipGeo = this.cachedGeo('sedan_tip', () => new THREE.CylinderGeometry(0.052, 0.052, 0.2, 10).rotateX(Math.PI / 2));
      const tipL = new THREE.Mesh(tipGeo, chromeMat); tipL.position.set(-0.44, -0.24, 2.44);
      const tipR = tipL.clone(); tipR.position.x = 0.44;
      group.add(spoiler, stL, stR, tailHousing, tailBar, tipL, tipR);

      // 5. Wing mirrors & flush door handles
      const mirShellGeo = this.cachedGeo('sedan_mir', () => new THREE.BoxGeometry(0.2, 0.09, 0.12));
      const handleGeo = this.cachedGeo('sedan_hdl', () => new THREE.BoxGeometry(0.04, 0.035, 0.16));
      const stalkGeo = this.cachedGeo('sedan_stalk', () => new THREE.BoxGeometry(0.11, 0.045, 0.05));
      for (const s of [-1, 1]) {
        const stalk = new THREE.Mesh(stalkGeo, bedlinerMat);
        stalk.position.set(s * 0.78, 0.36, -0.82);
        const mir = new THREE.Mesh(mirShellGeo, bodyMat);
        mir.position.set(s * 0.88, 0.39, -0.8);
        const hd = new THREE.Mesh(handleGeo, bedlinerMat);
        hd.position.set(s * 0.91, 0.22, 0.12);
        group.add(stalk, mir, hd);
      }

      // 6. Roof pod: Red/Blue Police Strobe Lightbar when Police, or sleek TAXI roof pod for yellow cab
      let policeStrobeL: THREE.MeshBasicMaterial | undefined;
      let policeStrobeR: THREE.MeshBasicMaterial | undefined;
      if (isPolice) {
        const barBase = new THREE.Mesh(this.cachedGeo('pol_base', () => new THREE.BoxGeometry(0.96, 0.05, 0.24)), bedlinerMat);
        barBase.position.set(0, 0.93, 0.08);
        policeStrobeL = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.25, 0.25) }));
        policeStrobeR = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.1, 3.2) }));
        const lLens = new THREE.Mesh(this.cachedGeo('pol_lens', () => new THREE.BoxGeometry(0.42, 0.085, 0.19)), policeStrobeL);
        lLens.position.set(-0.24, 0.985, 0.08);
        const rLens = new THREE.Mesh(this.cachedGeo('pol_lens', () => new THREE.BoxGeometry(0.42, 0.085, 0.19)), policeStrobeR);
        rLens.position.set(0.24, 0.985, 0.08);
        group.add(barBase, lLens, rLens);
      } else if (bodyColor === 0xe6a600) {
        const taxiBase = new THREE.Mesh(this.cachedGeo('taxi_base', () => new THREE.BoxGeometry(0.68, 0.05, 0.24)), bedlinerMat);
        taxiBase.position.set(0, 0.93, 0.08);
        const taxiLens = new THREE.Mesh(this.cachedGeo('taxi_lens', () => new THREE.BoxGeometry(0.58, 0.09, 0.18)), amberMat);
        taxiLens.position.set(0, 0.99, 0.08);
        group.add(taxiBase, taxiLens);
      }

      // Underbody anti-grav hover discs (glow only when flight mode is active)
      const hoverRingGeo = this.cachedGeo('sedan_hring', () => new THREE.TorusGeometry(0.26, 0.032, 6, 12).rotateX(Math.PI / 2));
      for (const [hx, hz] of [[-0.5, -1.2], [0.5, -1.2], [-0.5, 1.2], [0.5, 1.2]] as [number, number][]) {
        const hr = new THREE.Mesh(hoverRingGeo, thrusterMat);
        hr.position.set(hx, -0.39, hz);
        group.add(hr);
      }

      // 7. 4 street tires + deep-dish 5-twin-spoke alloys + brake rotors & red calipers
      const wheelRadius = 0.43;
      if (!this.geoCache.has('sedan_tire')) {
        const wp = createWheelGeometry(wheelRadius, 0.3, 20, false);
        this.geoCache.set('sedan_tire', this.trackGeo(wp.tire));
        this.geoCache.set('sedan_rim', this.trackGeo(wp.rim));
        this.geoCache.set('sedan_brake', this.trackGeo(wp.brake));
      }
      const tireGeo = this.geoCache.get('sedan_tire')!;
      const rimGeo = this.geoCache.get('sedan_rim')!;
      const brakeGeo = this.geoCache.get('sedan_brake')!;
      const calGeo = this.cachedGeo('sedan_cal', () => new THREE.BoxGeometry(0.09, 0.14, 0.12));
      for (const [wx, wz, isFront] of [
        [-0.88, -1.34, true],
        [0.88, -1.34, true],
        [-0.88, 1.34, false],
        [0.88, 1.34, false],
      ] as [number, number, boolean][]) {
        const steerPivot = new THREE.Group();
        steerPivot.position.set(wx, -0.32, wz);
        const spinMesh = new THREE.Group();
        const tire = new THREE.Mesh(tireGeo, tireRubberMat);
        tire.castShadow = true;
        const rim = new THREE.Mesh(rimGeo, alloyMat);
        const rotor = new THREE.Mesh(brakeGeo, brakeDiscMat);
        if (wx < 0) {
          rim.rotation.y = Math.PI;
          rotor.rotation.y = Math.PI;
        }
        spinMesh.add(tire, rim, rotor);
        const caliper = new THREE.Mesh(calGeo, caliperRedMat);
        caliper.position.set(wx > 0 ? 0.04 : -0.04, 0.06, -0.15);
        steerPivot.add(spinMesh, caliper);
        group.add(steerPivot);
        wheels.push({ steerPivot, spinMesh, isFront, radius: wheelRadius });
      }

      // Concealed twin cowl hood blasters (360° aim)
      turretYawGroup.position.set(0, 0.38, -0.96);
      turretPitchGroup.position.set(0, 0.04, 0);
      const barGeo = this.cachedGeo('sedan_gun', () => new THREE.CylinderGeometry(0.028, 0.034, 0.84, 8).rotateX(Math.PI / 2));
      const bL = new THREE.Mesh(barGeo, darkSteel); bL.position.set(-0.52, 0, -0.38);
      const bR = new THREE.Mesh(barGeo, darkSteel); bR.position.set(0.52, 0, -0.38);
      const mL = new THREE.Object3D(); mL.position.set(-0.52, 0, -0.82);
      const mR = new THREE.Object3D(); mR.position.set(0.52, 0, -0.82);
      muzzleAnchors.push(mL, mR);
      turretPitchGroup.add(bL, bR, mL, mR);
      group.add(turretYawGroup);

      return {
        group,
        thrusterMat,
        primaryBodyMat: bodyMat,
        policeStrobeL,
        policeStrobeR,
        vtolFans,
        wheels,
        turretYawGroup,
        turretPitchGroup,
        muzzleAnchors,
      };
    } else if (id === 'buggy') {
      // === 5. STRIKE BUGGY (Armored tactical off-roader w/ lofted hood, open cabin interior, framed windshield, welded straight-strut rollcage, fender flares, A-arms + coilover shocks & treaded tires) ===
      const bodyMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: paintHexOverride ?? 0x4b5940,
          roughness: 0.44,
          metalness: 0.26,
          clearcoat: 0.28,
          clearcoatRoughness: 0.34,
        })
      );
      const desertTrimMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0x7a6a4c, roughness: 0.72, metalness: 0.14 })
      );
      const coilMat = this.trackMat(
        new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.38, metalness: 0.45 })
      );
      const thrusterMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.2, 0.9) }));

      // 1. Open-cabin armored lower chassis tub (cached across buggy spawns!)
      const hullGeo = this.cachedGeo('buggy_hull', () => createTacticalBuggyHullGeo());
      const hull = new THREE.Mesh(hullGeo, bodyMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      group.add(hull);

      // 2. Heavy dark-steel ladder-frame rails, skid plates, differentials & rear axles underneath
      const railGeo = this.trackGeo(new THREE.BoxGeometry(0.16, 0.16, 3.92));
      const railL = new THREE.Mesh(railGeo, frameSteel); railL.position.set(-0.44, -0.22, -0.02);
      const railR = railL.clone(); railR.position.x = 0.44;
      const frontSkid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.04, 0.1, 0.68)), darkAlloyMat);
      frontSkid.position.set(0, -0.24, -1.94);
      frontSkid.rotation.x = 0.42;
      const rearSkid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.14, 0.1, 0.56)), darkAlloyMat);
      rearSkid.position.set(0, -0.24, 1.96);
      rearSkid.rotation.x = -0.32;
      const diffGeo = this.trackGeo(new THREE.SphereGeometry(0.2, 10, 8));
      const diffF = new THREE.Mesh(diffGeo, darkSteel); diffF.position.set(0, -0.3, -1.28);
      const diffR = new THREE.Mesh(diffGeo, darkSteel); diffR.position.set(0, -0.3, 1.28);
      group.add(railL, railR, frontSkid, rearSkid, diffF, diffR);

      // 3. Open Cabin Interior (dashboard, gauge strip, steering wheel, 2 bucket seats + headrests + center console)
      const floorMatMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.36, 0.06, 1.38)), bedlinerMat);
      floorMatMesh.position.set(0, 0.02, 0.08);
      const dashMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.32, 0.28, 0.34)), bedlinerMat);
      dashMesh.position.set(0, 0.42, -0.44);
      const gaugeStrip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.07, 0.04)), thrusterMat);
      gaugeStrip.position.set(-0.34, 0.48, -0.26);
      const steerWheel = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.14, 0.025, 6, 12)), bedlinerMat);
      steerWheel.position.set(-0.34, 0.44, -0.18);
      steerWheel.rotation.x = -0.38;
      const consoleMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.26, 0.88)), bedlinerMat);
      consoleMesh.position.set(0, 0.16, 0.1);
      group.add(floorMatMesh, dashMesh, gaugeStrip, steerWheel, consoleMesh);

      const seatCushGeo = this.trackGeo(new THREE.BoxGeometry(0.44, 0.12, 0.44));
      const seatBackGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.5, 0.11));
      const headrestGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.09));
      for (const sx of [-0.36, 0.36]) {
        const cush = new THREE.Mesh(seatCushGeo, interiorMat); cush.position.set(sx, 0.1, 0.18);
        const back = new THREE.Mesh(seatBackGeo, interiorMat); back.position.set(sx, 0.36, 0.38); back.rotation.x = -0.18;
        const head = new THREE.Mesh(headrestGeo, desertTrimMat); head.position.set(sx, 0.66, 0.44);
        group.add(cush, back, head);
      }

      // 4. Hood louvers, slatted armored grille & recessed round projector headlights
      const louverGeo = this.trackGeo(new THREE.BoxGeometry(0.64, 0.03, 0.08));
      for (let i = 0; i < 3; i++) {
        const lv = new THREE.Mesh(louverGeo, bedlinerMat);
        lv.position.set(0, 0.54 - i * 0.032, -0.96 - i * 0.22);
        lv.rotation.x = 0.14;
        group.add(lv);
      }
      const grilleFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.22, 0.3, 0.1)), bedlinerMat);
      grilleFrame.position.set(0, 0.19, -2.07);
      group.add(grilleFrame);
      const slatGeo = this.trackGeo(new THREE.BoxGeometry(0.055, 0.22, 0.06));
      for (let i = -3; i <= 3; i++) {
        const slat = new THREE.Mesh(slatGeo, frameSteel);
        slat.position.set(i * 0.105, 0.19, -2.11);
        group.add(slat);
      }
      const hlBezelGeo = this.trackGeo(new THREE.CylinderGeometry(0.105, 0.11, 0.09, 12)).rotateX(Math.PI / 2);
      const hlLensGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12)).rotateX(Math.PI / 2);
      for (const s of [-1, 1]) {
        const bz = new THREE.Mesh(hlBezelGeo, bedlinerMat); bz.position.set(s * 0.49, 0.21, -2.08);
        const ln = new THREE.Mesh(hlLensGeo, ledMat); ln.position.set(s * 0.49, 0.21, -2.12);
        const amb = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.1, 0.055, 0.06)), amberMat);
        amb.position.set(s * 0.58, 0.35, -2.05);
        group.add(bz, ln, amb);
      }

      // 5. Heavy steel front bumper + winch drum + twin red tow shackles + crisp welded bullbar
      const fBumper = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.66, 0.2, 0.24)), frameSteel);
      fBumper.position.set(0, -0.02, -2.18);
      const winchBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.44, 0.16, 0.2)), darkSteel);
      winchBox.position.set(0, 0.07, -2.26);
      const winchDrum = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 10)).rotateZ(Math.PI / 2), alloyMat);
      winchDrum.position.set(0, 0.08, -2.34);
      const shackleGeo = this.trackGeo(new THREE.TorusGeometry(0.05, 0.016, 6, 10));
      const shL = new THREE.Mesh(shackleGeo, caliperRedMat); shL.position.set(-0.38, -0.02, -2.31);
      const shR = shL.clone(); shR.position.x = 0.38;
      const addStraightStrut = (a: THREE.Vector3, b: THREE.Vector3, r = 0.044) => {
        const len = a.distanceTo(b);
        const cyl = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(r, r, len, 8)), frameSteel);
        cyl.position.copy(a).add(b).multiplyScalar(0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        group.add(cyl);
      };
      addStraightStrut(new THREE.Vector3(-0.68, 0.06, -2.2), new THREE.Vector3(-0.5, 0.34, -2.28), 0.04);
      addStraightStrut(new THREE.Vector3(-0.5, 0.34, -2.28), new THREE.Vector3(0.5, 0.34, -2.28), 0.04);
      addStraightStrut(new THREE.Vector3(0.5, 0.34, -2.28), new THREE.Vector3(0.68, 0.06, -2.2), 0.04);
      group.add(fBumper, winchBox, winchDrum, shL, shR);

      // 6. Framed armored windshield (gunmetal perimeter frame + tinted glass + wipers)
      const wsGroup = new THREE.Group();
      wsGroup.position.set(0, 0.8, -0.46);
      wsGroup.rotation.x = 0.48;
      const wsGlass = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.32, 0.54, 0.05)), canopyMat);
      const wsTop = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.44, 0.085, 0.085)), frameSteel); wsTop.position.y = 0.27;
      const wsBot = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.44, 0.085, 0.085)), frameSteel); wsBot.position.y = -0.27;
      const wsL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.085, 0.6, 0.085)), frameSteel); wsL.position.x = -0.69;
      const wsR = wsL.clone(); wsR.position.x = 0.69;
      const wsMid = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.54, 0.075)), frameSteel);
      const wiperGeo = this.trackGeo(new THREE.BoxGeometry(0.3, 0.022, 0.028));
      const wpL = new THREE.Mesh(wiperGeo, bedlinerMat); wpL.position.set(-0.33, -0.17, -0.04); wpL.rotation.z = 0.2;
      const wpR = new THREE.Mesh(wiperGeo, bedlinerMat); wpR.position.set(0.31, -0.17, -0.04); wpR.rotation.z = 0.2;
      wsGroup.add(wsGlass, wsTop, wsBot, wsL, wsR, wsMid, wpL, wpR);
      group.add(wsGroup);

      // 7. Compact slim LED off-road lightbar (recessed dark aluminum housing + 6 small optic lenses)
      const lbHousing = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.12, 0.075, 0.1)), bedlinerMat);
      lbHousing.position.set(0, 1.13, -0.32);
      group.add(lbHousing);
      const lbPodGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.038, 0.035));
      for (let i = 0; i < 6; i++) {
        const pod = new THREE.Mesh(lbPodGeo, ledMat);
        pod.position.set(-0.42 + i * 0.168, 1.13, -0.375);
        group.add(pod);
      }

      // 8. Crisp triangulated tubular steel rollcage (straight welded struts + forged corner joints + side rock-sliders)
      const jointGeo = this.trackGeo(new THREE.SphereGeometry(0.052, 8, 6));
      for (const s of [-1, 1]) {
        const pA = new THREE.Vector3(s * 0.72, 0.54, -0.6);
        const pRoofF = new THREE.Vector3(s * 0.72, 1.07, -0.28);
        const pRoofR = new THREE.Vector3(s * 0.72, 1.07, 0.72);
        const pBed = new THREE.Vector3(s * 0.72, 0.54, 1.88);
        const pBBase = new THREE.Vector3(s * 0.72, 0.52, 0.68);
        const pDiag = new THREE.Vector3(s * 0.54, 0.22, 1.56);

        addStraightStrut(pA, pRoofF, 0.044);
        addStraightStrut(pRoofF, pRoofR, 0.044);
        addStraightStrut(pRoofR, pBed, 0.044);
        addStraightStrut(pBBase, pRoofR, 0.042);
        addStraightStrut(pRoofR, pDiag, 0.038);

        for (const jp of [pRoofF, pRoofR]) {
          const j = new THREE.Mesh(jointGeo, frameSteel);
          j.position.copy(jp);
          group.add(j);
        }

        // Side rock-slider running boards
        const stepBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.16, 0.075, 1.44)), frameSteel);
        stepBar.position.set(s * 0.86, -0.1, 0.04);
        group.add(stepBar);
        // Side mirrors attached to A-pillar
        const mir = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.13, 0.17, 0.08)), bedlinerMat);
        mir.position.set(s * 0.86, 0.73, -0.49);
        group.add(mir);
      }
      // Roof rack deck + crossbars supporting the turret cleanly
      const roofDeck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.44, 0.08, 1.0)), darkSteel);
      roofDeck.position.set(0, 1.07, 0.22);
      group.add(roofDeck);
      const rearCross = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 1.44, 8)).rotateZ(Math.PI / 2), frameSteel);
      rearCross.position.set(0, 0.9, 1.06);
      group.add(rearCross);

      // 9. Sculpted matte-black wheel-arch fender flares (4 corners aligned over tires at z = ±1.28)
      const flareGeo = this.trackGeo(createBuggyFenderFlareGeo(0.62, 0.34, 0.12));
      for (const [fx, fz] of [
        [-0.98, -1.28],
        [0.98, -1.28],
        [-0.98, 1.28],
        [0.98, 1.28],
      ] as [number, number][]) {
        const fl = new THREE.Mesh(flareGeo, bedlinerMat);
        fl.position.set(fx, -0.02, fz);
        fl.castShadow = true;
        group.add(fl);
      }

      // 10. Rear cargo bed gear (ammo crate + fuel jerry can), twin exhaust pipes, rear steel bumper & flanking deep-red taillights
      const crate = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.54, 0.28, 0.46)), desertTrimMat);
      crate.position.set(-0.28, 0.32, 1.26);
      const jerryCan = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.34)), caliperRedMat);
      jerryCan.position.set(0.36, 0.35, 1.2);
      const rBumper = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.74, 0.2, 0.22)), frameSteel);
      rBumper.position.set(0, -0.02, 2.08);
      const exPipeGeo = this.trackGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.42, 8)).rotateX(Math.PI / 2);
      const exL = new THREE.Mesh(exPipeGeo, chromeMat); exL.position.set(-0.56, -0.14, 2.16);
      const exR = exL.clone(); exR.position.x = 0.56;
      const tailHouseGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.25, 0.08));
      const tailLensGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.19, 0.05));
      for (const s of [-1, 1]) {
        const th = new THREE.Mesh(tailHouseGeo, bedlinerMat); th.position.set(s * 0.72, 0.22, 2.06);
        const tl = new THREE.Mesh(tailLensGeo, tailLedMat); tl.position.set(s * 0.72, 0.22, 2.09);
        group.add(th, tl);
      }
      group.add(crate, jerryCan, rBumper, exL, exR);

      // 11. Subtle underbody recessed hover-lift ring thrusters
      const liftRingGeo = this.trackGeo(new THREE.TorusGeometry(0.26, 0.036, 6, 12)).rotateX(Math.PI / 2);
      for (const [lx, lz] of [[-0.5, -0.78], [0.5, -0.78], [-0.5, 0.78], [0.5, 0.78]] as [number, number][]) {
        const lr = new THREE.Mesh(liftRingGeo, thrusterMat);
        lr.position.set(lx, -0.25, lz);
        group.add(lr);
      }

      // 12. 4 chunky mud-terrain treaded tires + deep-dish beadlock alloys + brake rotors + A-arm suspension + coilover shocks
      const wheelRadius = 0.54;
      const wheelParts = createWheelGeometry(wheelRadius, 0.44, 20, true);
      const tireGeo = this.trackGeo(wheelParts.tire);
      const rimGeo = this.trackGeo(wheelParts.rim);
      const brakeGeo = this.trackGeo(wheelParts.brake);
      const armGeo = this.trackGeo(new THREE.BoxGeometry(0.62, 0.065, 0.1));
      const shockGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.54, 8));
      const coilGeo = this.trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 8));

      for (const [wx, wz, isFront] of [
        [-1.02, -1.28, true],
        [1.02, -1.28, true],
        [-1.02, 1.28, false],
        [1.02, 1.28, false],
      ] as [number, number, boolean][]) {
        const s = wx > 0 ? 1 : -1;
        const armUp = new THREE.Mesh(armGeo, frameSteel);
        armUp.position.set(s * 0.7, -0.18, wz);
        armUp.rotation.z = s * -0.16;
        const armLow = new THREE.Mesh(armGeo, frameSteel);
        armLow.position.set(s * 0.7, -0.34, wz);
        armLow.rotation.z = s * -0.06;
        const shock = new THREE.Mesh(shockGeo, alloyMat);
        shock.position.set(s * 0.75, -0.04, wz);
        shock.rotation.z = s * 0.24;
        const coil = new THREE.Mesh(coilGeo, coilMat);
        coil.position.set(s * 0.75, -0.04, wz);
        coil.rotation.z = s * 0.24;
        group.add(armUp, armLow, shock, coil);

        const steerPivot = new THREE.Group();
        steerPivot.position.set(wx, -0.34, wz);
        const spinMesh = new THREE.Group();
        const tire = new THREE.Mesh(tireGeo, tireRubberMat);
        tire.castShadow = true;
        const rim = new THREE.Mesh(rimGeo, darkAlloyMat);
        const rotor = new THREE.Mesh(brakeGeo, brakeDiscMat);
        if (wx < 0) {
          rim.rotation.y = Math.PI;
          rotor.rotation.y = Math.PI;
        }
        spinMesh.add(tire, rim, rotor);
        steerPivot.add(spinMesh);
        group.add(steerPivot);
        wheels.push({ steerPivot, spinMesh, isFront, radius: wheelRadius });
      }

      // 13. Tailgate-mounted Spare Tire Carrier
      const carrierFrame = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.14, 0.34, 0.22)), frameSteel);
      carrierFrame.position.set(0, 0.24, 2.08);
      const spare = new THREE.Group();
      spare.position.set(0, 0.34, 2.3);
      spare.rotation.y = Math.PI / 2;
      spare.rotation.z = -0.12;
      const spareTire = new THREE.Mesh(tireGeo, tireRubberMat);
      const spareRim = new THREE.Mesh(rimGeo, darkAlloyMat);
      spare.add(spareTire, spareRim);
      spare.scale.setScalar(0.82);
      group.add(carrierFrame, spare);

      // 14. Welded Armored Roof Turret Ring + chamfered gun shield + ammo box + heavy barrel w/ muzzle brake
      turretYawGroup.position.set(0, 1.14, 0.24);
      const ringPlate = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.46, 0.5, 0.14, 14)), frameSteel);
      turretYawGroup.add(ringPlate);

      turretPitchGroup.position.set(0, 0.24, 0);
      const receiver = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.24, 0.62)), darkSteel);
      const ammoBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.22, 0.22, 0.34)), bodyMat);
      ammoBox.position.set(-0.26, -0.02, 0.02);
      const shieldC = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.34, 0.06)), bodyMat);
      shieldC.position.set(0, 0.06, -0.32);
      shieldC.rotation.x = -0.18;
      const shieldL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.22, 0.32, 0.06)), bodyMat);
      shieldL.position.set(-0.32, 0.06, -0.24);
      shieldL.rotation.y = 0.55;
      const shieldR = shieldL.clone();
      shieldR.position.x = 0.32;
      shieldR.rotation.y = -0.55;
      const barrel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.052, 0.072, 1.88, 10)).rotateX(Math.PI / 2), darkAlloyMat);
      barrel.position.set(0, 0, -0.96);
      const muzzleBrake = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.088, 0.082, 0.22, 10)).rotateX(Math.PI / 2), frameSteel);
      muzzleBrake.position.set(0, 0, -1.86);
      const mTip = new THREE.Object3D(); mTip.position.set(0, 0, -2.0);
      muzzleAnchors.push(mTip);
      turretPitchGroup.add(receiver, ammoBox, shieldC, shieldL, shieldR, barrel, muzzleBrake, mTip);
      group.add(turretYawGroup);

      return { group, thrusterMat, primaryBodyMat: bodyMat, vtolFans, wheels, turretYawGroup, turretPitchGroup, muzzleAnchors };
    } else {
      // === 6. VALKYRIE SHUTTLE (Gloss pearl-white & metallic cobalt twin-boom spacecraft w/ intake cowlings, canards, landing skids & framed glass) ===
      const bodyMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xe6ebf2,
          roughness: 0.18,
          metalness: 0.35,
          clearcoat: 0.92,
          clearcoatRoughness: 0.06,
        })
      );
      const cobaltMat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x1d4ed8,
          roughness: 0.24,
          metalness: 0.68,
          clearcoat: 0.85,
          clearcoatRoughness: 0.08,
        })
      );
      const thrusterMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.0, 3.3) }));

      const hull = new THREE.Mesh(this.trackGeo(createTwinBoomShuttleHullGeo()), bodyMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      group.add(hull);

      // Charcoal belly heat-shield + sleek swept forward canards
      const belly = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.65, 0.12, 3.9)), bedlinerMat);
      belly.position.set(0, -0.46, 0.08);
      const canardGeo = this.trackGeo(createAeroCanardGeo(0.76, 0.48));
      const canR = new THREE.Mesh(canardGeo, cobaltMat); canR.position.set(0.74, -0.02, -1.68);
      const canL = new THREE.Mesh(canardGeo, cobaltMat); canL.rotation.z = Math.PI; canL.position.set(-0.74, -0.02, -1.68);
      group.add(belly, canL, canR);

      // Recessed sculpted cockpit glass sitting flush inside pearl nose fuselage + bow arch frame
      const canopyGeo = this.trackGeo(createCurvedCabinGlassGeo(2.65, 0.72, 1.46, false));
      canopyGeo.translate(0, 0.56, -0.78);
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      const arch = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.36, 0.07, 0.09)), darkSteel);
      arch.position.set(0, 0.74, -1.0);
      group.add(canopy, arch);

      // Twin tapered aerodynamic side booms + turbine intake cowlings + canted tail stabilizers + aviation nav lights
      const boomGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.38, 5.2, 14)).rotateX(Math.PI / 2);
      const cowlGeo = this.trackGeo(new THREE.TorusGeometry(0.29, 0.06, 8, 14));
      const boomL = new THREE.Mesh(boomGeo, cobaltMat); boomL.position.set(-2.05, -0.05, 0.22);
      const boomR = new THREE.Mesh(boomGeo, cobaltMat); boomR.position.set(2.05, -0.05, 0.22);
      const cowlL = new THREE.Mesh(cowlGeo, chromeMat); cowlL.position.set(-2.05, -0.05, -2.35);
      const cowlR = cowlL.clone(); cowlR.position.x = 2.05;
      const boreGeo = this.trackGeo(new THREE.CircleGeometry(0.25, 12));
      const boreL = new THREE.Mesh(boreGeo, bedlinerMat); boreL.rotation.y = Math.PI; boreL.position.set(-2.05, -0.05, -2.38);
      const boreR = boreL.clone(); boreR.position.x = 2.05;
      boomL.castShadow = true;
      boomR.castShadow = true;

      const finShape = new THREE.Shape();
      finShape.moveTo(0, 0);
      finShape.lineTo(1.25, 0);
      finShape.lineTo(0.95, 0.92);
      finShape.lineTo(0.2, 0.85);
      finShape.closePath();
      const finGeo = this.trackGeo(
        normalizeGeo(
          new THREE.ExtrudeGeometry(finShape, {
            depth: 0.09,
            bevelEnabled: true,
            bevelThickness: 0.025,
            bevelSize: 0.02,
            bevelSegments: 1,
          }).center().rotateY(Math.PI / 2)
        )
      );
      const finL = new THREE.Mesh(finGeo, cobaltMat);
      finL.position.set(-2.12, 0.58, 2.05);
      finL.rotation.z = 0.24;
      const finR = new THREE.Mesh(finGeo, cobaltMat);
      finR.position.set(2.12, 0.58, 2.05);
      finR.rotation.z = -0.24;
      const navL = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), redNavMat);
      navL.position.set(-2.28, 0.96, 2.38);
      const navR = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.065, 8, 6)), greenNavMat);
      navR.position.set(2.28, 0.96, 2.38);
      group.add(boomL, boomR, cowlL, cowlR, boreL, boreR, finL, finR, navL, navR);

      // 4 sculpted ducted VTOL fan shrouds on twin booms
      for (const [fx, fz] of [[-2.05, -1.55], [2.05, -1.55], [-2.05, 1.85], [2.05, 1.85]] as [number, number][]) {
        const pivot = new THREE.Group();
        pivot.position.set(fx, -0.35, fz);
        pivot.add(new THREE.Mesh(fanGeo, darkSteel));
        const glow = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.38, 0.055, 6, 12)).rotateX(Math.PI / 2), thrusterMat);
        glow.position.y = -0.22;
        pivot.add(glow);
        group.add(pivot);
        vtolFans.push(pivot);
      }

      // Twin rear exhaust cones & crisp LED navigation bars
      const exHGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.29, 0.48, 12)).rotateX(Math.PI / 2);
      const exGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.36, 12)).rotateX(Math.PI / 2);
      const exHL = new THREE.Mesh(exHGeo, frameSteel); exHL.position.set(-0.46, 0.02, 2.55);
      const exHR = exHL.clone(); exHR.position.x = 0.46;
      const exL = new THREE.Mesh(exGeo, thrusterMat); exL.position.set(-0.46, 0.02, 2.78);
      const exR = exL.clone(); exR.position.x = 0.46;
      const hlL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.075, 0.12)), ledMat);
      hlL.position.set(-0.62, 0.05, -2.55);
      const hlR = hlL.clone(); hlR.position.x = 0.62;
      const tail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.48, 0.075, 0.08)), tailLedMat);
      tail.position.set(0, 0.16, 2.66);
      group.add(exHL, exHR, exL, exR, hlL, hlR, tail);

      // Twin dorsal plasma lances on recessed turret ring
      turretYawGroup.position.set(0, 0.68, 0.62);
      turretPitchGroup.position.set(0, 0.14, 0);
      const hub = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.44, 0.24, 14)), darkSteel);
      const cowling = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.22, 0.56)), cobaltMat);
      const lanceGeo = this.trackGeo(new THREE.CylinderGeometry(0.048, 0.068, 1.75, 10)).rotateX(Math.PI / 2);
      const lL = new THREE.Mesh(lanceGeo, alloyMat); lL.position.set(-0.42, 0, -0.82);
      const lR = new THREE.Mesh(lanceGeo, alloyMat); lR.position.set(0.42, 0, -0.82);
      const mL = new THREE.Object3D(); mL.position.set(-0.42, 0, -1.72);
      const mR = new THREE.Object3D(); mR.position.set(0.42, 0, -1.72);
      muzzleAnchors.push(mL, mR);
      turretPitchGroup.add(hub, cowling, lL, lR, mL, mR);
      group.add(turretYawGroup);

      return { group, thrusterMat, primaryBodyMat: bodyMat, vtolFans, wheels, turretYawGroup, turretPitchGroup, muzzleAnchors };
    }
  }

  private buildVehicles() {
    // Showcase vehicles around spawn + active lane-following civilian street traffic + 2 Police Patrol Cruisers
    const spawns: {
      id: VehicleClassId;
      x: number;
      z: number;
      yaw: number;
      cruiseSpeed: number;
      paint?: number;
      axis?: 'x' | 'z';
      dir?: 1 | -1;
      isPolice?: boolean;
    }[] = [
      { id: 'interceptor', x: -3.8, z: 4.5, yaw: 0, cruiseSpeed: 0 },
      { id: 'tank', x: 4.5, z: -4.5, yaw: 0, cruiseSpeed: 0 },
      { id: 'bike', x: -4.2, z: 22.0, yaw: Math.PI, cruiseSpeed: 0 },
      { id: 'sedan', x: 4.4, z: 12.5, yaw: 0, cruiseSpeed: 0, paint: 0xe6a600 },
      { id: 'buggy', x: -12.5, z: 1.5, yaw: Math.PI / 2, cruiseSpeed: 0 },
      { id: 'striker', x: 14.5, z: -2.0, yaw: -Math.PI / 2, cruiseSpeed: 0 },
      // Active lane-following street traffic on 64m avenues
      { id: 'sedan', x: -4.2, z: -38, yaw: Math.PI, cruiseSpeed: 9.2, paint: 0xc92a2a, axis: 'z', dir: 1 },
      { id: 'sedan', x: 4.2, z: 42, yaw: 0, cruiseSpeed: 10.2, paint: 0x2563eb, axis: 'z', dir: -1 },
      { id: 'sedan', x: 64 - 4.2, z: -28, yaw: Math.PI, cruiseSpeed: 9.5, paint: 0xcbd5e1, axis: 'z', dir: 1 },
      { id: 'sedan', x: -64 + 4.2, z: 24, yaw: 0, cruiseSpeed: 8.8, paint: 0x16a34a, axis: 'z', dir: -1 },
      { id: 'sedan', x: -24, z: -64 + 4.2, yaw: -Math.PI / 2, cruiseSpeed: 9.4, paint: 0x1f2937, axis: 'x', dir: 1 },
      { id: 'sedan', x: 28, z: 64 - 4.2, yaw: Math.PI / 2, cruiseSpeed: 9.8, paint: 0xe6a600, axis: 'x', dir: -1 },
      { id: 'buggy', x: 64 + 4.2, z: 14, yaw: 0, cruiseSpeed: 8.5, paint: 0x4b5940, axis: 'z', dir: -1 },
      { id: 'buggy', x: -20, z: 64 + 4.2, yaw: -Math.PI / 2, cruiseSpeed: 8.2, paint: 0x7c2d12, axis: 'x', dir: 1 },
      { id: 'bike', x: -64 - 4.2, z: -18, yaw: Math.PI, cruiseSpeed: 11.5, axis: 'z', dir: 1 },
      { id: 'bike', x: 34, z: -4.2, yaw: Math.PI / 2, cruiseSpeed: 11.0, axis: 'x', dir: -1 },
      { id: 'striker', x: 26, z: 64 - 4.2, yaw: Math.PI / 2, cruiseSpeed: 8.0, axis: 'x', dir: -1 },
      { id: 'interceptor', x: 64, z: -48, yaw: 0, cruiseSpeed: 0 },
      { id: 'tank', x: -64, z: 48, yaw: Math.PI / 2, cruiseSpeed: 0 },
      // 2 Police Patrol Cruisers patrolling streets (pursue player actively at 1★+)
      { id: 'sedan', x: 64 + 4.2, z: -56, yaw: 0, cruiseSpeed: 9.8, isPolice: true, axis: 'z', dir: -1 },
      { id: 'sedan', x: -46, z: -64 - 4.2, yaw: Math.PI / 2, cruiseSpeed: 9.8, isPolice: true, axis: 'x', dir: -1 },
    ];

    for (const sp of spawns) {
      const spec = VEHICLE_SPECS[sp.id];
      const built = this.createVehicleMesh(sp.id, sp.paint, !!sp.isPolice);
      built.group.position.set(sp.x, spec.hoverY, sp.z);
      built.group.rotation.y = sp.yaw;
      this.scene.add(built.group);
      this.vehicles.push({
        id: sp.id,
        spec,
        group: built.group,
        pos: new THREE.Vector3(sp.x, spec.hoverY, sp.z),
        yaw: sp.yaw,
        bank: 0,
        pitch: 0,
        speed: 0,
        velX: 0,
        velY: 0,
        velZ: 0,
        primaryTimer: 0,
        secondaryTimer: 0,
        dashTimer: 0,
        cruiseSpeed: sp.cruiseSpeed,
        flightMode: sp.id !== 'sedan' && sp.id !== 'buggy',
        isTraffic: sp.cruiseSpeed > 0 && !sp.isPolice,
        isPolice: !!sp.isPolice,
        trafficAxis: sp.axis ?? 'z',
        trafficDir: sp.dir ?? 1,
        turnCooldown: 0,
        policeFireTimer: 1.5,
        thrusterMat: built.thrusterMat,
        primaryBodyMat: built.primaryBodyMat,
        policeStrobeL: built.policeStrobeL,
        policeStrobeR: built.policeStrobeR,
        vtolFans: built.vtolFans,
        wheels: built.wheels,
        turretYawGroup: built.turretYawGroup,
        turretPitchGroup: built.turretPitchGroup,
        muzzleAnchors: built.muzzleAnchors,
        trailMesh: built.trailMesh,
      });
    }
  }

  private relocateVehicleAhead(v: PilotableVehicle, center: THREE.Vector3) {
    const useNS = Math.random() < 0.5;
    const roadSnap = Math.round(((useNS ? center.x : center.z) + (Math.random() - 0.5) * 140) / 64) * 64;
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const laneOffset = dir > 0 ? -4.2 : 4.2;
    const aheadDist = 52 + Math.random() * 78;
    const nx = useNS ? roadSnap + laneOffset : center.x + dir * aheadDist;
    const nz = useNS ? center.z + dir * aheadDist : roadSnap + laneOffset;
    v.trafficAxis = useNS ? 'z' : 'x';
    v.trafficDir = dir;
    v.pos.set(nx, v.spec.hoverY, nz);
    v.yaw = useNS ? (dir > 0 ? Math.PI : 0) : dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    v.speed = 0;
    v.velX = 0;
    v.velY = 0;
    v.velZ = 0;
    v.turnCooldown = 2.0;
    v.flightMode = v.id !== 'sedan' && v.id !== 'buggy';
    v.group.position.copy(v.pos);
    v.group.rotation.set(0, v.yaw, 0, 'YXZ');
  }

  private buildDronePool() {
    // Aerodynamic LatheGeometry capsule disc + 4 curved TubeGeometry rotor arms + ducts
    const bodyGeo = this.trackGeo(createSecurityDroneBodyGeo());
    const bladeGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 10));
    const eyeGeo = this.trackGeo(new THREE.SphereGeometry(0.22, 10, 8));

    const bodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.34, metalness: 0.86 })
    );
    const gunshipMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x172033, roughness: 0.28, metalness: 0.9 })
    );
    const rotorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 0.5, metalness: 0.65, transparent: true, opacity: 0.72 })
    );

    for (let i = 0; i < MAX_DRONES; i++) {
      const isGunship = i >= MAX_DRONES - 4;
      const group = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, isGunship ? gunshipMat : bodyMat);
      body.castShadow = true;
      const rotorGroup = new THREE.Group();
      for (let r = 0; r < 4; r++) {
        const ang = (r * Math.PI) / 2 + Math.PI / 4;
        const blade = new THREE.Mesh(bladeGeo, rotorMat);
        blade.position.set(Math.cos(ang) * 1.18, 0.09, Math.sin(ang) * 1.18);
        rotorGroup.add(blade);
      }
      const eyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 2.2, 3.6) }));
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0, -0.05, 0.62);
      group.add(body, rotorGroup, eye);
      if (isGunship) group.scale.setScalar(1.42);
      group.visible = false;
      this.scene.add(group);

      this.drones.push({
        active: false,
        isGunship,
        group,
        rotorGroup,
        eyeMat,
        pos: new THREE.Vector3(),
        homeX: 0,
        homeZ: 0,
        patrolAngle: (i / MAX_DRONES) * Math.PI * 2,
        hp: isGunship ? 175 : 85,
        maxHp: isGunship ? 175 : 85,
        phase: 'patrol',
        fireCooldown: 1.5,
        stunTimer: 0,
        bobPhase: i * 1.1,
      });
    }
  }

  private buildRobotPool() {
    // Sculpted articulated humanoid tactical combat mech (V-taper chest armor, neck collar, angled helmet, full segmented arms & legs, wide grounded boots)
    const armorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3a4654, roughness: 0.38, metalness: 0.78 })
    );
    const accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.44, metalness: 0.48 })
    );
    const jointMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.56, metalness: 0.65 })
    );

    const chestGeo = this.trackGeo(createHumanoidChestGeo());
    const helmetGeo = this.trackGeo(createHumanoidHelmetGeo());
    const pelvisGeo = this.trackGeo(new THREE.CylinderGeometry(0.28, 0.24, 0.26, 8));
    pelvisGeo.scale(1.22, 1.0, 0.92);
    const neckGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 8));
    const packGeo = this.trackGeo(new THREE.BoxGeometry(0.48, 0.56, 0.24));
    const ventGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 8));
    const visorGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.075, 0.1));
    const hipBallGeo = this.trackGeo(new THREE.SphereGeometry(0.13, 8, 6));
    const thighGeo = this.trackGeo(new THREE.CylinderGeometry(0.13, 0.1, 0.5, 8));
    const kneeGeo = this.trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
    const shinGeo = this.trackGeo(new THREE.CylinderGeometry(0.13, 0.095, 0.54, 8));
    const shinPlateGeo = this.trackGeo(new THREE.BoxGeometry(0.16, 0.42, 0.1));
    const footGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.12, 0.44));
    const pauldronGeo = this.trackGeo(new THREE.SphereGeometry(0.21, 10, 8));
    pauldronGeo.scale(1.1, 0.85, 1.05);
    const upperArmGeo = this.trackGeo(new THREE.CylinderGeometry(0.085, 0.075, 0.36, 8));
    const elbowGeo = this.trackGeo(new THREE.SphereGeometry(0.085, 8, 6));
    const forearmGeo = this.trackGeo(new THREE.CylinderGeometry(0.095, 0.08, 0.34, 8));
    const gunGeo = this.trackGeo(new THREE.CylinderGeometry(0.045, 0.06, 0.72, 8));
    gunGeo.rotateX(Math.PI / 2);

    for (let i = 0; i <= MAX_ROBOTS; i++) {
      const group = new THREE.Group();
      const visorMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.2, 3.4) }));

      const isBossSlot = i === MAX_ROBOTS;
      const slotArmorMat = isBossSlot
        ? this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.3, metalness: 0.88 }))
        : this.trackMat(new THREE.MeshStandardMaterial({ color: 0x3a4654, roughness: 0.38, metalness: 0.78 }));
      const slotAccent = isBossSlot
        ? this.trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.55 }))
        : accentMat;

      // Grounded humanoid torso & reactor pack (pivot at ground y = 0)
      const pelvis = new THREE.Mesh(pelvisGeo, jointMat);
      pelvis.position.set(0, 1.15, 0);
      const abdomen = new THREE.Mesh(this.cachedGeo('rob_abd', () => new THREE.CylinderGeometry(0.24, 0.2, 0.26, 8)), jointMat);
      abdomen.position.set(0, 1.36, 0);
      const chest = new THREE.Mesh(chestGeo, slotArmorMat);
      chest.position.set(0, 1.78, 0);
      chest.castShadow = true;
      const chestTrim = new THREE.Mesh(this.cachedGeo('rob_trim', () => new THREE.BoxGeometry(0.54, 0.12, 0.12)), slotAccent);
      chestTrim.position.set(0, 1.96, 0.32);

      // Angled reactor backpack with dual exhaust vents
      const pack = new THREE.Mesh(packGeo, jointMat);
      pack.position.set(0, 1.78, -0.34);
      const core = new THREE.Mesh(this.cachedGeo('rob_core', () => new THREE.SphereGeometry(0.1, 8, 6)), visorMat);
      core.position.set(0, 1.8, -0.47);
      const ventL = new THREE.Mesh(ventGeo, slotArmorMat); ventL.position.set(-0.15, 2.08, -0.34);
      const ventR = new THREE.Mesh(ventGeo, slotArmorMat); ventR.position.set(0.15, 2.08, -0.34);

      // Neck collar & angular tactical helmet with recessed visor
      const neck = new THREE.Mesh(neckGeo, jointMat);
      neck.position.set(0, 2.24, 0);
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 2.4, 0);
      const head = new THREE.Mesh(helmetGeo, slotArmorMat);
      head.castShadow = true;
      const visor = new THREE.Mesh(visorGeo, visorMat);
      visor.position.set(0, 0.01, 0.19);
      const antenna = new THREE.Mesh(this.cachedGeo('rob_ant', () => new THREE.CylinderGeometry(0.012, 0.018, 0.26, 6)), slotAccent);
      antenna.position.set(0.15, 0.2, -0.06);
      headGroup.add(head, visor, antenna);

      // Full segmented articulated legs
      const makeLeg = (side: number) => {
        const hip = new THREE.Group();
        hip.position.set(side * 0.24, 1.12, 0);
        const hipBall = new THREE.Mesh(hipBallGeo, jointMat);
        const thigh = new THREE.Mesh(thighGeo, jointMat);
        thigh.position.set(0, -0.26, 0);
        const thighArmor = new THREE.Mesh(this.cachedGeo('rob_thigha', () => new THREE.BoxGeometry(0.17, 0.34, 0.22)), slotArmorMat);
        thighArmor.position.set(0, -0.26, 0.03);
        const knee = new THREE.Mesh(kneeGeo, slotAccent);
        knee.position.set(0, -0.52, 0.08);
        const shin = new THREE.Mesh(shinGeo, slotArmorMat);
        shin.position.set(0, -0.79, 0);
        shin.castShadow = true;
        const shinPlate = new THREE.Mesh(shinPlateGeo, slotAccent);
        shinPlate.position.set(0, -0.76, 0.12);
        const foot = new THREE.Mesh(footGeo, jointMat);
        foot.position.set(0, -1.06, 0.09);
        const toe = new THREE.Mesh(this.cachedGeo('rob_toe', () => new THREE.BoxGeometry(0.22, 0.08, 0.18)), slotAccent);
        toe.position.set(0, -1.07, 0.26);
        hip.add(hipBall, thigh, thighArmor, knee, shin, shinPlate, foot, toe);
        return hip;
      };
      const hipL = makeLeg(-1);
      const hipR = makeLeg(1);

      // Full segmented arms
      const makeArm = (side: number) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.58, 2.02, 0);
        const sh = new THREE.Mesh(pauldronGeo, slotAccent);
        sh.castShadow = true;
        const uArm = new THREE.Mesh(upperArmGeo, jointMat);
        uArm.position.set(0, -0.22, 0.04);
        uArm.rotation.x = 0.28;
        const elbow = new THREE.Mesh(elbowGeo, slotArmorMat);
        elbow.position.set(0, -0.38, 0.1);
        const fArm = new THREE.Mesh(forearmGeo, slotArmorMat);
        fArm.position.set(0, -0.44, 0.28);
        fArm.rotation.x = Math.PI / 2 - 0.12;
        const gun = new THREE.Mesh(gunGeo, jointMat);
        gun.position.set(0, -0.44, 0.56);
        const muzzleGlow = new THREE.Mesh(this.cachedGeo('rob_muz', () => new THREE.SphereGeometry(0.036, 6, 6)), visorMat);
        muzzleGlow.position.set(0, -0.44, 0.93);
        arm.add(sh, uArm, elbow, fArm, gun, muzzleGlow);
        return arm;
      };
      const armL = makeArm(-1);
      const armR = makeArm(1);

      group.add(pelvis, abdomen, chest, chestTrim, pack, core, ventL, ventR, neck, headGroup, hipL, hipR, armL, armR);
      if (isBossSlot) {
        group.scale.setScalar(1.75);
      }
      group.visible = false;
      this.scene.add(group);

      const entry: EnemyRobot = {
        active: false,
        tier: isBossSlot ? 'boss' : 'standard',
        group,
        hipL,
        hipR,
        armL,
        armR,
        headGroup,
        visorMat,
        armorMat: slotArmorMat,
        pos: new THREE.Vector3(),
        homeX: 0,
        homeZ: 0,
        patrolAngle: ((i % MAX_ROBOTS) / MAX_ROBOTS) * Math.PI * 2,
        stridePhase: i * 0.85,
        yaw: 0,
        hp: isBossSlot ? 900 : 135,
        maxHp: isBossSlot ? 900 : 135,
        phase: 'patrol',
        fireCooldown: 1.4,
        stunTimer: 0,
        stompCooldown: 0,
      };
      if (isBossSlot) {
        this.bossMech = entry;
      } else {
        this.robots.push(entry);
      }
    }
  }

  private buildProjectileAndFxPools() {
    const projGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 6, 6));
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const mat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
      const mesh = new THREE.Mesh(projGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.projectiles.push({
        active: false,
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        fromPlayer: true,
        damage: 20,
        splashRadius: 0,
        life: 0,
        homingTargetIdx: -1,
        colorHex: 0x22d3ee,
      });
    }

    const ringGeo = this.trackGeo(new THREE.TorusGeometry(1.0, 0.08, 6, 24));
    ringGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < MAX_RINGS; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.rings.push({ active: false, mesh, age: 0, duration: 0.45, maxScale: 10 });
    }

    const beamGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6));
    beamGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < MAX_BEAMS; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(2.4, 0.9, 3.6),
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.beams.push({ active: false, mesh, age: 0, duration: 0.2 });
    }

    const partGeo = this.trackGeo(new THREE.BoxGeometry(0.28, 0.28, 0.28));
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 1,
        })
      );
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        active: false,
        mesh,
        vel: new THREE.Vector3(),
        age: 0,
        duration: 0.5,
      });
    }

    const grenGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 10, 8));
    for (let i = 0; i < MAX_GRENADES; i++) {
      const mat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      const mesh = new THREE.Mesh(grenGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.grenades.push({
        active: false,
        kind: 'frag',
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        fuse: 0,
      });
    }
  }

  private buildPickupPool() {
    const orbGeo = this.trackGeo(new THREE.OctahedronGeometry(0.55, 0));
    const hpMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 3.2, 1.1) }));
    const shMat = this.trackMat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 2.2, 3.6) }));

    for (let i = 0; i < MAX_PICKUPS; i++) {
      const kind: 'hp' | 'shield' = i % 2 === 0 ? 'hp' : 'shield';
      const mesh = new THREE.Mesh(orbGeo, kind === 'hp' ? hpMat : shMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pickups.push({
        active: false,
        kind,
        mesh,
        pos: new THREE.Vector3(),
        bobPhase: i * 0.9,
        respawnTimer: 0,
      });
    }
  }

  private spawnInitialAroundPlayer(center: THREE.Vector3) {
    // Spawn initial drones on nearby street corridors
    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const activeDrones = Math.max(1, Math.round(this.droneCap * diff.enemyCountMult));
    for (let i = 0; i < this.droneCap; i++) {
      if (i < activeDrones) this.respawnDrone(this.drones[i], center, i);
    }

    // Spawn initial ground combat robots on nearby streets/plazas
    const activeRobots = Math.max(2, Math.round(this.robotCap * diff.enemyCountMult));
    for (let i = 0; i < this.robotCap; i++) {
      if (i < activeRobots) this.respawnRobot(this.robots[i], center, i);
    }

    // Scatter permanent road pickups (indices 0..7)
    const offsets: [number, number][] = [
      [0, -18], [0, 34], [-18, 0], [18, 0],
      [64, -14], [-64, 14], [0, -64], [0, 64],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const orb = this.pickups[i];
      orb.active = true;
      orb.pos.set(center.x + offsets[i][0], 1.15, center.z + offsets[i][1]);
      orb.mesh.position.copy(orb.pos);
      orb.mesh.visible = true;
    }
  }

  private respawnDrone(d: EnemyDrone, center: THREE.Vector3, seedIdx: number) {
    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const laneAngle = (seedIdx / Math.max(1, this.droneCap)) * Math.PI * 2 + Math.random() * 0.5;
    const dist = 34 + Math.random() * 58;
    const rx = Math.round((center.x + Math.cos(laneAngle) * dist) / 64) * 64 + (Math.random() - 0.5) * 9;
    const rz = Math.round((center.z + Math.sin(laneAngle) * dist) / 64) * 64 + (Math.random() - 0.5) * 9;
    d.active = true;
    d.homeX = rx;
    d.homeZ = rz;
    d.pos.set(rx, 4.2 + Math.random() * 4.5, rz);
    const gunshipBoost = d.isGunship && this.wantedStars >= 4;
    d.maxHp = Math.round((gunshipBoost ? 175 : 85) * diff.enemyHpMult);
    d.hp = d.maxHp;
    d.phase = this.wantedStars >= 1 ? 'aggro' : 'patrol';
    d.stunTimer = 0;
    d.fireCooldown = (1.2 + Math.random() * 1.4) * diff.fireIntervalMult;
    d.eyeMat.color.setRGB(this.wantedStars >= 1 ? 3.6 : 0.25, this.wantedStars >= 1 ? 0.24 : 2.2, this.wantedStars >= 1 ? 0.28 : 3.6);
    d.group.position.copy(d.pos);
    d.group.visible = true;
  }

  private respawnRobot(r: EnemyRobot, center: THREE.Vector3, seedIdx: number) {
    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const laneAngle = (seedIdx / Math.max(1, this.robotCap)) * Math.PI * 2 + 0.35 + Math.random() * 0.4;
    const dist = 24 + Math.random() * 52;
    const useNS = seedIdx % 2 === 0;
    const roadSnap = Math.round(((useNS ? center.x : center.z) + Math.cos(laneAngle) * dist) / 64) * 64;
    const rx = useNS ? roadSnap + (Math.random() < 0.5 ? -6.2 : 6.2) : center.x + Math.cos(laneAngle) * dist;
    const rz = useNS ? center.z + Math.sin(laneAngle) * dist : roadSnap + (Math.random() < 0.5 ? -6.2 : 6.2);
    const groundY = this.city.getSurfaceHeight(rx, rz, 0, 1.0);
    const isEnforcer = this.wantedStars >= 3 && seedIdx % 2 === 1;
    r.tier = isEnforcer ? 'enforcer' : 'standard';
    r.armorMat.color.setHex(isEnforcer ? 0x6b1d2f : 0x3a4654);
    r.group.scale.setScalar(isEnforcer ? 1.22 : 1.0);
    r.active = true;
    r.homeX = rx;
    r.homeZ = rz;
    r.pos.set(rx, groundY, rz);
    r.maxHp = Math.round((isEnforcer ? 235 : 135) * diff.enemyHpMult);
    r.hp = r.maxHp;
    r.phase = this.wantedStars >= 1 ? 'aggro' : 'patrol';
    r.stunTimer = 0;
    r.fireCooldown = (1.35 + Math.random() * 1.0) * diff.fireIntervalMult;
    r.visorMat.color.setRGB(this.wantedStars >= 1 ? 3.6 : 0.35, this.wantedStars >= 1 ? 0.35 : 2.2, this.wantedStars >= 1 ? 0.15 : 3.4);
    r.group.position.copy(r.pos);
    r.group.visible = true;
  }

  private spawnBossMech(center: THREE.Vector3) {
    const boss = this.bossMech;
    if (!boss || boss.active) return;
    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const ang = Math.random() * Math.PI * 2;
    const rx = this.snapRoadCoord(center.x + Math.cos(ang) * 44);
    const rz = this.snapRoadCoord(center.z + Math.sin(ang) * 44);
    const groundY = this.city.getSurfaceHeight(rx, rz, 0, 1.2);
    boss.active = true;
    boss.tier = 'boss';
    boss.pos.set(rx, groundY, rz);
    boss.maxHp = Math.round(900 * diff.enemyHpMult);
    boss.hp = boss.maxHp;
    boss.phase = 'aggro';
    boss.stunTimer = 0;
    boss.stompCooldown = 2.5;
    boss.fireCooldown = 1.6;
    boss.visorMat.color.setRGB(3.8, 0.25, 0.25);
    boss.group.position.copy(boss.pos);
    boss.group.visible = true;
    this.spawnRing(boss.pos, 0xef4444, 10, 0.55);
    this.showToast('PERINGATAN: TITAN BOSS MECH TIBA!', '#ef4444', 3.4);
  }

  public setDifficulty(id: DifficultyId) {
    if (this.difficulty === id) return;
    this.difficulty = id;
    const diff = DIFFICULTY_CONFIGS[id];
    const targetDrones = Math.max(1, Math.round(this.droneCap * diff.enemyCountMult));
    for (let i = 0; i < MAX_DRONES; i++) {
      const d = this.drones[i];
      if (i >= targetDrones) {
        d.active = false;
        d.group.visible = false;
      } else {
        const gunshipBoost = d.isGunship && this.wantedStars >= 4;
        d.maxHp = Math.round((gunshipBoost ? 175 : 85) * diff.enemyHpMult);
        d.hp = Math.min(d.hp, d.maxHp);
        if (!d.active) {
          this.respawnDrone(d, this.camera.position, i);
        }
      }
    }
    const targetRobots = Math.max(2, Math.round(this.robotCap * diff.enemyCountMult));
    for (let i = 0; i < MAX_ROBOTS; i++) {
      const r = this.robots[i];
      if (i >= targetRobots) {
        r.active = false;
        r.group.visible = false;
      } else {
        r.maxHp = Math.round((r.tier === 'enforcer' ? 235 : 135) * diff.enemyHpMult);
        r.hp = Math.min(r.hp, r.maxHp);
        if (!r.active) {
          this.respawnRobot(r, this.camera.position, i);
        }
      }
    }
  }

  public getDifficulty(): DifficultyId {
    return this.difficulty;
  }

  public setDroneCap(cap: number, playerPos: THREE.Vector3) {
    this.droneCap = THREE.MathUtils.clamp(cap, 0, MAX_DRONES);
    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    const targetDrones = Math.max(1, Math.round(this.droneCap * diff.enemyCountMult));
    for (let i = 0; i < MAX_DRONES; i++) {
      if (i >= targetDrones) {
        this.drones[i].active = false;
        this.drones[i].group.visible = false;
      } else if (!this.drones[i].active) {
        this.respawnDrone(this.drones[i], playerPos, i);
      }
    }
  }

  public setWeapon(id: WeaponId) {
    if (this.activeWeapon === id) return;
    this.activeWeapon = id;
    this.weaponModels.forEach((m, i) => {
      m.visible = i === id;
    });
    this.avatar.setWeapon(id);
    this.recoilKick = 0.08;
  }

  public cycleWeapon(dir: number) {
    const next = ((this.activeWeapon + dir) % 4 + 4) % 4;
    this.setWeapon(next as WeaponId);
  }

  public getWeaponId(): WeaponId {
    return this.activeWeapon;
  }

  public setAds(active: boolean) {
    if (this.activeVehicle || this.isDead) {
      this.isAds = false;
      return;
    }
    this.isAds = active;
  }

  public toggleAds(): boolean {
    this.setAds(!this.isAds);
    return this.isAds;
  }

  public getIsAds(): boolean {
    return this.isAds && !this.activeVehicle && !this.isDead;
  }

  public getAdsZoom(): 1 | 2 | 4 {
    if (!this.getIsAds()) return 1;
    return this.activeWeapon === 2 ? 4 : 2;
  }

  public getAdsFov(baseFov: number): number {
    if (!this.getIsAds()) return baseFov;
    return this.activeWeapon === 2 ? 17 : 34;
  }

  public getLookSensitivityMult(): number {
    const zoom = this.getAdsZoom();
    if (zoom === 4) return 0.24;
    if (zoom === 2) return 0.44;
    return 1.0;
  }

  public isInVehicle(): boolean {
    return this.activeVehicle !== null;
  }

  public getActiveVehicleSpec(): VehicleSpec | null {
    return this.activeVehicle ? this.activeVehicle.spec : null;
  }

  public toggleVehicle(playerPos: THREE.Vector3): boolean {
    if (this.isDead) return false;
    this.isAds = false;
    this.adsBlend = 0;
    if (this.activeVehicle) {
      // Exit vehicle cleanly onto nearby surface (works on rooftop helipads, skyways & ground!)
      const v = this.activeVehicle;
      const sideX = Math.cos(v.yaw) * 2.8;
      const sideZ = -Math.sin(v.yaw) * 2.8;
      const exitX = v.pos.x + sideX;
      const exitZ = v.pos.z + sideZ;
      const surfY = this.city.getSurfaceHeight(exitX, exitZ, v.pos.y, 1.5);
      playerPos.set(exitX, Math.max(surfY + 1.7, v.pos.y), exitZ);
      this.city.resolveCollision(playerPos, 0.55);
      v.speed = 0;
      v.velX = 0;
      v.velY = 0;
      v.velZ = 0;
      v.bank = 0;
      this.activeVehicle = null;
      this.maxShield = 100 + ARMOR_TIER_BONUSES[this.armorTier];
      this.shield = Math.min(this.shield, this.maxShield);
      this.weaponMount.visible = !this.thirdPersonMode;
      this.audio.updateVehicleEngine(null, 0, false);
      return false;
    }

    if (this.nearbyVehicle) {
      this.activeVehicle = this.nearbyVehicle;
      if (!this.activeVehicle.isPolice) {
        this.activeVehicle.cruiseSpeed = 0;
      }
      this.maxShield = this.activeVehicle.spec.maxShield + ARMOR_TIER_BONUSES[this.armorTier];
      this.shield = Math.max(this.shield, this.maxShield * 0.85);
      this.weaponMount.visible = false;
      this.audio.playPickup(false);
      this.stats.vehiclesStolen++;
      // Stealing a vehicle raises Wanted Level heat!
      this.addHeat(this.activeVehicle.isPolice ? 145 : 105);
      if (this.missionKind === 'deliver') {
        this.showToast(`Antar ${this.activeVehicle.spec.name} ke titik GPS!`, '#f0abfc', 2.8);
      }
      return true;
    }
    return false;
  }

  public respawnPlayer(walkPos: THREE.Vector3) {
    this.isDead = false;
    this.isAds = false;
    this.adsBlend = 0;
    this.hp = this.maxHp;
    this.maxShield = 100 + ARMOR_TIER_BONUSES[this.armorTier];
    this.shield = this.maxShield;
    this.damageFlash = 0;
    this.timeSinceHit = 10;
    this.fragCount = Math.max(this.fragCount, 2);
    this.empCount = Math.max(this.empCount, 1);
    if (this.activeVehicle) {
      this.activeVehicle = null;
      this.weaponMount.visible = !this.thirdPersonMode;
      this.audio.updateVehicleEngine(null, 0, false);
    }
    if (this.bossMech) {
      this.bossMech.active = false;
      this.bossMech.group.visible = false;
      this.bossMech.stunTimer = 0;
    }
    // Clear wanted level on respawn after WASTED
    this.wantedHeat = 0;
    this.wantedStars = 0;
    this.wantedEvading = false;
    this.wantedEvadeTimer = 0;
    this.specialActive = false;
    // Snap safely to nearest clean road center
    const sx = Math.round(walkPos.x / 64) * 64;
    const sz = Math.round(walkPos.z / 64) * 64 + 16;
    walkPos.set(sx, 1.7, sz);
  }

  public setPhotoModeVisible(inPhotoMode: boolean) {
    if (inPhotoMode) {
      this.isAds = false;
      this.adsBlend = 0;
    }
    this.weaponMount.visible = !inPhotoMode && this.activeVehicle === null && !this.thirdPersonMode;
  }

  private spawnProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    colorHex: number,
    damage: number,
    fromPlayer: boolean,
    splashRadius = 0,
    scale = 1.0,
    homingTargetIdx = -1
  ) {
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = this.projectiles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.copy(origin);
      p.vel.copy(dir).normalize().multiplyScalar(speed);
      p.fromPlayer = fromPlayer;
      p.damage = damage;
      p.splashRadius = splashRadius;
      p.life = fromPlayer ? 2.6 : 3.2;
      p.homingTargetIdx = homingTargetIdx;
      p.colorHex = colorHex;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex).multiplyScalar(2.6);
      p.mesh.scale.setScalar(scale);
      p.mesh.position.copy(origin);
      p.mesh.visible = true;
      return;
    }
  }

  private spawnRing(pos: THREE.Vector3, colorHex: number, maxScale: number, duration = 0.45) {
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i];
      if (r.active) continue;
      r.active = true;
      r.age = 0;
      r.duration = duration;
      r.maxScale = maxScale;
      (r.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex).multiplyScalar(2.2);
      r.mesh.position.copy(pos);
      r.mesh.scale.setScalar(0.5);
      r.mesh.visible = true;
      return;
    }
  }

  private spawnBeam(start: THREE.Vector3, end: THREE.Vector3, colorHex: number) {
    for (let i = 0; i < MAX_BEAMS; i++) {
      const b = this.beams[i];
      if (b.active) continue;
      b.active = true;
      b.age = 0;
      b.duration = 0.22;
      const dist = Math.max(0.5, start.distanceTo(end));
      b.mesh.position.copy(start).lerp(end, 0.5);
      b.mesh.scale.set(1.2, 1.2, dist);
      b.mesh.lookAt(end);
      (b.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex).multiplyScalar(2.8);
      b.mesh.visible = true;
      return;
    }
  }

  private spawnBurst(pos: THREE.Vector3, colorHex: number, count = 8, brightness = 2.4) {
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const pt = this.particles[i];
      if (pt.active) continue;
      pt.active = true;
      pt.age = 0;
      pt.duration = 0.32 + Math.random() * 0.28;
      pt.mesh.position.copy(pos);
      (pt.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex).multiplyScalar(brightness);
      pt.vel.set(
        (Math.random() - 0.5) * 14,
        2 + Math.random() * 8,
        (Math.random() - 0.5) * 14
      );
      pt.mesh.scale.setScalar(0.55 + Math.random() * 0.75);
      pt.mesh.visible = true;
      spawned++;
    }
  }

  /**
   * Tactical bullet impact FX:
   * - Dust puff on asphalt / concrete ground (tan/grey, low glow)
   * - Hot orange sparks on metal walls, containers, wrecks, and drones
   */
  private spawnImpactBurst(pos: THREE.Vector3, kind: 'dust' | 'spark') {
    const count = kind === 'dust' ? 6 : 7;
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const pt = this.particles[i];
      if (pt.active) continue;
      pt.active = true;
      pt.age = 0;
      pt.duration = kind === 'dust' ? 0.38 + Math.random() * 0.25 : 0.2 + Math.random() * 0.16;
      pt.mesh.position.copy(pos);
      const mat = pt.mesh.material as THREE.MeshBasicMaterial;
      if (kind === 'dust') {
        mat.color.setHex(0xbab09d);
        pt.vel.set(
          (Math.random() - 0.5) * 4.5,
          1.4 + Math.random() * 3.8,
          (Math.random() - 0.5) * 4.5
        );
        pt.mesh.scale.setScalar(0.75 + Math.random() * 0.9);
      } else {
        mat.color.setHex(spawned % 2 === 0 ? 0xf97316 : 0xfde047).multiplyScalar(2.6);
        pt.vel.set(
          (Math.random() - 0.5) * 12,
          1.8 + Math.random() * 7.0,
          (Math.random() - 0.5) * 12
        );
        pt.mesh.scale.setScalar(0.28 + Math.random() * 0.35);
      }
      pt.mesh.visible = true;
      spawned++;
    }
  }

  private spawnPickupAt(pos: THREE.Vector3, kind: 'hp' | 'shield') {
    for (let i = 8; i < MAX_PICKUPS; i++) {
      const orb = this.pickups[i];
      if (orb.active) continue;
      orb.active = true;
      orb.kind = kind;
      orb.pos.set(pos.x, 1.15, pos.z);
      orb.mesh.position.copy(orb.pos);
      orb.mesh.visible = true;
      return;
    }
  }

  private damageDrone(drone: EnemyDrone, amount: number, hitPos: THREE.Vector3, color: string) {
    if (!drone.active) return;
    const finalAmt = this.specialActive && this.specialId === 'rage_mode' ? amount * 2.0 : amount;
    drone.hp -= finalAmt;
    drone.phase = 'aggro';
    drone.eyeMat.color.setRGB(3.6, 0.25, 0.3);
    this.pedestrians.alertDangerNear(hitPos.x, hitPos.z, 24);

    const killed = drone.hp <= 0;
    this.hitmarkerTimer = 0.16;
    this.hitmarkerKill = killed;
    this.audio.playHitmarker(killed);

    this.damagePops.push({
      id: this.nextPopId++,
      amount: Math.round(finalAmt),
      worldPos: hitPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.6, 0)),
      color: killed ? '#fde047' : color,
      isKill: killed,
      age: 0,
      duration: killed ? 0.95 : 0.72,
    });
    if (this.damagePops.length > 10) this.damagePops.shift();

    if (killed) {
      const bounty = drone.isGunship && this.wantedStars >= 4 ? 280 : 150;
      this.streak++;
      this.stats.kills++;
      this.addCash(bounty);
      this.grantRankXp(drone.isGunship ? 30 : 18);
      this.saveProgress();
      this.addHeat(62);
      this.specialEnergy = Math.min(100, this.specialEnergy + 12);
      this.audio.playCashChime();
      if (this.missionKind === 'hunt' || this.missionKind === 'gang_raid') {
        this.missionProgress++;
        if (this.missionProgress >= this.missionTarget) this.completeMission();
      }
      this.spawnBurst(drone.pos, 0xf97316, 12);
      this.spawnRing(drone.pos, 0xf59e0b, 6.5, 0.42);
      this.audio.playExplosion(0.95);
      this.spawnPickupAt(drone.pos, Math.random() < 0.5 ? 'hp' : 'shield');
      drone.active = false;
      drone.group.visible = false;
      drone.stunTimer = -4.5;
    } else {
      this.spawnBurst(hitPos, 0x22d3ee, 4);
    }
  }

  private damageRobot(robot: EnemyRobot, amount: number, hitPos: THREE.Vector3, color: string) {
    if (!robot.active) return;
    const finalAmt = this.specialActive && this.specialId === 'rage_mode' ? amount * 2.0 : amount;
    robot.hp -= finalAmt;
    robot.phase = 'aggro';
    robot.visorMat.color.setRGB(3.6, 0.35, 0.15);
    this.pedestrians.alertDangerNear(hitPos.x, hitPos.z, 24);

    const killed = robot.hp <= 0;
    this.hitmarkerTimer = 0.16;
    this.hitmarkerKill = killed;
    this.audio.playHitmarker(killed);

    this.damagePops.push({
      id: this.nextPopId++,
      amount: Math.round(finalAmt),
      worldPos: hitPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.8, 0)),
      color: killed ? '#fde047' : color,
      isKill: killed,
      age: 0,
      duration: killed ? 0.95 : 0.72,
    });
    if (this.damagePops.length > 10) this.damagePops.shift();

    if (killed) {
      const isBoss = robot.tier === 'boss';
      const bounty = isBoss ? 1500 : robot.tier === 'enforcer' ? 450 : 280;
      this.streak++;
      this.stats.kills++;
      this.addCash(bounty);
      this.grantRankXp(isBoss ? 150 : robot.tier === 'enforcer' ? 36 : 24);
      this.saveProgress();
      this.addHeat(isBoss ? 120 : 90);
      this.specialEnergy = Math.min(100, this.specialEnergy + (isBoss ? 40 : 18));
      this.audio.playCashChime();
      if (this.missionKind === 'hunt' || this.missionKind === 'gang_raid') {
        this.missionProgress++;
        if (this.missionProgress >= this.missionTarget) this.completeMission();
      }
      _tmpVec2.set(robot.pos.x, robot.pos.y + (isBoss ? 2.4 : 1.4), robot.pos.z);
      this.spawnBurst(_tmpVec2, 0xf97316, isBoss ? 24 : 14);
      this.spawnRing(_tmpVec2, 0xf59e0b, isBoss ? 14 : 7.2, isBoss ? 0.68 : 0.46);
      this.audio.playExplosion(isBoss ? 1.45 : 1.05);
      if (isBoss) {
        this.spawnPickupAt(robot.pos, 'hp');
        this.spawnPickupAt(robot.pos.clone().add(new THREE.Vector3(1.8, 0, 0)), 'shield');
        this.showToast('TITAN BOSS MECH KALAH +$1.500!', '#facc15', 3.6);
      } else {
        this.spawnPickupAt(robot.pos, Math.random() < 0.5 ? 'hp' : 'shield');
      }
      robot.active = false;
      robot.group.visible = false;
      robot.stunTimer = isBoss ? -22.0 : -6.0;
    } else {
      this.spawnBurst(hitPos, 0xfbbf24, 5);
    }
  }

  private applySplashDamage(center: THREE.Vector3, radius: number, maxDmg: number, colorHex: number, colorStr: string) {
    this.spawnRing(center, colorHex, radius, 0.42);
    this.spawnBurst(center, colorHex, 10);
    this.audio.playExplosion(1.1);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
    this.pedestrians.alertDangerNear(center.x, center.z, radius + 24);
    this.pedestrians.knockNear(center.x, center.z, radius * 0.65);
    const propHits = this.streetProps.damageNear(center.x, center.y, center.z, radius * 0.75, maxDmg);
    if (propHits.length > 0) this.handleStreetPropHits(propHits);
    if (this.rogueCourier.active) {
      const cd = this.rogueCourier.pos.distanceTo(center);
      if (cd <= radius + 1.5) {
        this.damageRogueCourier(maxDmg * (1 - (cd / (radius + 1.5)) * 0.5), center);
      }
    }

    for (let i = 0; i < this.droneCap; i++) {
      const d = this.drones[i];
      if (!d.active) continue;
      const dist = d.pos.distanceTo(center);
      if (dist <= radius) {
        const dmg = maxDmg * (1.0 - (dist / radius) * 0.55);
        this.damageDrone(d, dmg, d.pos, colorStr);
      }
    }
    for (let i = 0; i < this.robotCap; i++) {
      const r = this.robots[i];
      if (!r.active) continue;
      _tmpVec2.set(r.pos.x, r.pos.y + 1.35, r.pos.z);
      const dist = _tmpVec2.distanceTo(center);
      if (dist <= radius) {
        const dmg = maxDmg * (1.0 - (dist / radius) * 0.55);
        this.damageRobot(r, dmg, _tmpVec2, colorStr);
      }
    }
    if (this.bossMech && this.bossMech.active) {
      _tmpVec2.set(this.bossMech.pos.x, this.bossMech.pos.y + 2.4, this.bossMech.pos.z);
      const dist = _tmpVec2.distanceTo(center);
      if (dist <= radius + 1.5) {
        const dmg = maxDmg * (1.0 - (dist / (radius + 1.5)) * 0.5);
        this.damageRobot(this.bossMech, dmg, _tmpVec2, colorStr);
      }
    }
  }

  private applyPlayerDamage(amount: number) {
    if (this.isDead) return;
    this.timeSinceHit = 0;
    this.damageFlash = Math.min(1, this.damageFlash + 0.65);
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.2);
    this.audio.playPlayerHit();

    // Rage Mode halves incoming damage!
    let rem = this.specialActive && this.specialId === 'rage_mode' ? amount * 0.5 : amount;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, rem);
      this.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      this.hp = Math.max(0, this.hp - rem);
      if (this.hp <= 0) {
        this.isDead = true;
        this.streak = 0;
        this.specialActive = false;
        this.lastHospitalFee = Math.min(this.cash, 150);
        this.cash -= this.lastHospitalFee;
        this.saveProgress();
        this.audio.updateVehicleEngine(null, 0, false);
      }
    }
  }

  public firePrimary() {
    if (this.isDead) return;
    if (this.activeVehicle) {
      this.fireVehiclePrimary(this.activeVehicle);
      return;
    }
    if (this.weaponCooldown > 0) return;

    const w = WEAPONS[this.activeWeapon];
    const wDmg = this.getWeaponDamage(this.activeWeapon);
    this.weaponCooldown = this.getWeaponFireRate(this.activeWeapon);
    this.recoilKick = this.activeWeapon === 2 ? 0.16 : this.activeWeapon === 1 ? 0.14 : 0.065;
    this.muzzleTimer = 0.06;
    this.muzzleLight.visible = true;
    this.muzzleLight.position.set(0, 0.03, -0.62);
    (this.muzzleLight.material as THREE.MeshBasicMaterial).color.setHex(w.colorHex).multiplyScalar(3.2);
    this.audio.playWeaponFire(this.activeWeapon);

    this.camera.getWorldDirection(_camFwd);
    let origin: THREE.Vector3;
    if (this.thirdPersonMode) {
      _aimPoint.copy(this.camera.position).addScaledVector(_camFwd, 95);
      origin = new THREE.Vector3(this.lastWalkPos.x, this.lastWalkPos.y - 0.35, this.lastWalkPos.z);
      _tmpDir.copy(_aimPoint).sub(origin).normalize();
      origin.addScaledVector(_tmpDir, 0.65);
    } else {
      _tmpDir.copy(_camFwd);
      origin = this.camera.position.clone().addScaledVector(_tmpDir, 0.85);
    }
    this.pedestrians.alertDangerNear(origin.x, origin.z, 28);

    if (this.activeWeapon === 0) {
      this.spawnProjectile(origin, _tmpDir, 108, w.colorHex, wDmg, true, 0, 0.72);
    } else if (this.activeWeapon === 1) {
      for (let i = 0; i < 6; i++) {
        _tmpVec.copy(_tmpDir);
        _tmpVec.x += (Math.random() - 0.5) * 0.12;
        _tmpVec.y += (Math.random() - 0.5) * 0.1;
        _tmpVec.z += (Math.random() - 0.5) * 0.12;
        this.spawnProjectile(origin, _tmpVec, 82, w.colorHex, wDmg, true, 0, 0.6);
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.09);
    } else if (this.activeWeapon === 2) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.12);
      const maxRange = 160;
      let hitEnd = origin.clone().addScaledVector(_tmpDir, maxRange);
      let closestDrone: EnemyDrone | null = null;
      let closestRobot: EnemyRobot | null = null;
      let bestDist = maxRange;
      let hitWallKind: 'dust' | 'spark' | null = null;

      for (let dist = 2.0; dist < maxRange; dist += 2.0) {
        _tmpVec.copy(origin).addScaledVector(_tmpDir, dist);
        if (_tmpVec.y <= 0.15) {
          bestDist = dist;
          hitEnd.copy(_tmpVec);
          hitWallKind = 'dust';
          break;
        }
        if (_tmpVec.y < 2.6 && this.city.resolveCollision(_tmpVec2.copy(_tmpVec), 0.18)) {
          bestDist = dist;
          hitEnd.copy(_tmpVec);
          hitWallKind = 'spark';
          break;
        }
      }

      for (let i = 0; i < this.droneCap; i++) {
        const d = this.drones[i];
        if (!d.active) continue;
        _tmpVec.copy(d.pos).sub(this.camera.position);
        const along = _tmpVec.dot(_tmpDir);
        if (along > 0 && along < bestDist) {
          const perpSq = _tmpVec.lengthSq() - along * along;
          if (perpSq < 2.2 * 2.2) {
            bestDist = along;
            closestDrone = d;
            closestRobot = null;
            hitEnd = this.camera.position.clone().addScaledVector(_tmpDir, along);
            hitWallKind = null;
          }
        }
      }
      for (let i = 0; i < this.robotCap; i++) {
        const r = this.robots[i];
        if (!r.active) continue;
        _tmpVec.set(r.pos.x, r.pos.y + 1.45, r.pos.z).sub(this.camera.position);
        const along = _tmpVec.dot(_tmpDir);
        if (along > 0 && along < bestDist) {
          const perpSq = _tmpVec.lengthSq() - along * along;
          if (perpSq < 1.9 * 1.9) {
            bestDist = along;
            closestRobot = r;
            closestDrone = null;
            hitEnd = this.camera.position.clone().addScaledVector(_tmpDir, along);
            hitWallKind = null;
          }
        }
      }
      if (this.bossMech && this.bossMech.active) {
        const bm = this.bossMech;
        _tmpVec.set(bm.pos.x, bm.pos.y + 2.4, bm.pos.z).sub(this.camera.position);
        const along = _tmpVec.dot(_tmpDir);
        if (along > 0 && along < bestDist) {
          const perpSq = _tmpVec.lengthSq() - along * along;
          if (perpSq < 3.0 * 3.0) {
            bestDist = along;
            closestRobot = bm;
            closestDrone = null;
            hitEnd = this.camera.position.clone().addScaledVector(_tmpDir, along);
            hitWallKind = null;
          }
        }
      }
      this.spawnBeam(origin, hitEnd, w.colorHex);
      const propHits = this.streetProps.damageNear(hitEnd.x, hitEnd.y, hitEnd.z, 2.2, wDmg, _tmpDir);
      if (propHits.length > 0) this.handleStreetPropHits(propHits);
      if (closestDrone) {
        this.damageDrone(closestDrone, wDmg, hitEnd, w.color);
      } else if (closestRobot) {
        this.damageRobot(closestRobot, wDmg, hitEnd, w.color);
      } else if (this.rogueCourier.active && this.rogueCourier.pos.distanceTo(hitEnd) < 3.4) {
        this.damageRogueCourier(wDmg, hitEnd);
      } else if (hitWallKind) {
        this.spawnImpactBurst(hitEnd, hitWallKind);
      }
    } else {
      this.spawnProjectile(origin, _tmpDir, 44, w.colorHex, wDmg, true, 9.5, 1.35);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.11);
    }
  }

  private damageRogueCourier(amount: number, hitPos: THREE.Vector3) {
    const rc = this.rogueCourier;
    if (!rc.active) return;
    rc.hp -= amount;
    this.hitmarkerTimer = 0.14;
    this.hitmarkerKill = rc.hp <= 0;
    this.audio.playHitmarker(rc.hp <= 0);
    this.spawnBurst(hitPos, 0xf97316, 6);
    if (rc.hp <= 0) {
      this.spawnRing(rc.pos, 0xf97316, 9, 0.45);
      this.audio.playExplosion(1.1);
      rc.active = false;
      rc.group.visible = false;
      this.missionProgress = 1;
      this.completeMission();
    }
  }

  public fireSecondary() {
    if (this.isDead || !this.activeVehicle) return;
    const v = this.activeVehicle;
    if (v.secondaryTimer > 0) return;
    v.secondaryTimer = v.spec.secondaryCooldown;

    if (v.id === 'interceptor' || v.id === 'striker' || v.id === 'buggy') {
      this.audio.playEmpBurst();
      const ringCol = v.id === 'buggy' ? 0x4ade80 : v.id === 'striker' ? 0x93c5fd : 0x22d3ee;
      const ringHex = '#' + ringCol.toString(16).padStart(6, '0');
      this.spawnRing(v.pos, ringCol, 24, 0.55);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
      for (let i = 0; i < this.droneCap; i++) {
        const d = this.drones[i];
        if (!d.active) continue;
        if (d.pos.distanceTo(v.pos) < 26) {
          d.stunTimer = 3.2;
          this.damageDrone(d, 58, d.pos, ringHex);
        }
      }
      for (let i = 0; i < this.robotCap; i++) {
        const r = this.robots[i];
        if (!r.active) continue;
        if (r.pos.distanceTo(v.pos) < 26) {
          r.stunTimer = 3.2;
          _tmpVec2.set(r.pos.x, r.pos.y + 1.4, r.pos.z);
          this.damageRobot(r, 64, _tmpVec2, ringHex);
        }
      }
      if (this.bossMech && this.bossMech.active && this.bossMech.pos.distanceTo(v.pos) < 28) {
        this.bossMech.stunTimer = 2.0;
        _tmpVec2.set(this.bossMech.pos.x, this.bossMech.pos.y + 2.4, this.bossMech.pos.z);
        this.damageRobot(this.bossMech, 75, _tmpVec2, ringHex);
      }
    } else if (v.id === 'tank') {
      this.audio.playWeaponFire(3);
      const activeIndices: { idx: number; distSq: number }[] = [];
      for (let i = 0; i < this.droneCap; i++) {
        if (this.drones[i].active) {
          activeIndices.push({ idx: i, distSq: this.drones[i].pos.distanceToSquared(v.pos) });
        }
      }
      for (let i = 0; i < this.robotCap; i++) {
        if (this.robots[i].active) {
          activeIndices.push({ idx: MAX_DRONES + i, distSq: this.robots[i].pos.distanceToSquared(v.pos) });
        }
      }
      if (this.bossMech && this.bossMech.active) {
        activeIndices.push({ idx: MAX_DRONES + MAX_ROBOTS, distSq: this.bossMech.pos.distanceToSquared(v.pos) });
      }
      activeIndices.sort((a, b) => a.distSq - b.distSq);
      this.camera.getWorldDirection(_camFwd);
      const turretAnchor = v.muzzleAnchors[0];
      turretAnchor.getWorldPosition(_muzzleWorld);
      for (let m = 0; m < 3; m++) {
        const targetIdx = activeIndices.length > 0 ? activeIndices[m % activeIndices.length].idx : -1;
        const spawnP = _muzzleWorld.clone().add(new THREE.Vector3((m - 1) * 0.45, 0.35, 0));
        this.spawnProjectile(spawnP, _camFwd, 44, 0xf59e0b, 68, true, 6.5, 1.0, targetIdx);
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.18);
    } else {
      v.dashTimer = 0.55;
      v.speed = v.spec.boostSpeed * 1.32;
      this.audio.playEmpBurst();
      this.spawnRing(v.pos, v.id === 'sedan' ? 0xfacc15 : 0xe879f9, 7.5, 0.35);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.18);
    }
  }

  private fireVehiclePrimary(v: PilotableVehicle) {
    if (v.primaryTimer > 0) return;
    v.primaryTimer = v.spec.primaryCooldown;
    this.pedestrians.alertDangerNear(v.pos.x, v.pos.z, 28);

    this.camera.getWorldDirection(_camFwd);
    _aimPoint.copy(this.camera.position).addScaledVector(_camFwd, 120);
    let bestAlong = 140;
    for (let i = 0; i < this.droneCap; i++) {
      const d = this.drones[i];
      if (!d.active) continue;
      _tmpVec.copy(d.pos).sub(this.camera.position);
      const along = _tmpVec.dot(_camFwd);
      if (along > 2 && along < bestAlong) {
        const perpSq = _tmpVec.lengthSq() - along * along;
        if (perpSq < 2.6 * 2.6) {
          bestAlong = along;
          _aimPoint.copy(d.pos);
        }
      }
    }
    for (let i = 0; i < this.robotCap; i++) {
      const r = this.robots[i];
      if (!r.active) continue;
      _tmpVec.set(r.pos.x, r.pos.y + 1.45, r.pos.z).sub(this.camera.position);
      const along = _tmpVec.dot(_camFwd);
      if (along > 2 && along < bestAlong) {
        const perpSq = _tmpVec.lengthSq() - along * along;
        if (perpSq < 2.5 * 2.5) {
          bestAlong = along;
          _aimPoint.set(r.pos.x, r.pos.y + 1.45, r.pos.z);
        }
      }
    }
    if (this.bossMech && this.bossMech.active) {
      const bm = this.bossMech;
      _tmpVec.set(bm.pos.x, bm.pos.y + 2.4, bm.pos.z).sub(this.camera.position);
      const along = _tmpVec.dot(_camFwd);
      if (along > 2 && along < bestAlong) {
        const perpSq = _tmpVec.lengthSq() - along * along;
        if (perpSq < 3.5 * 3.5) {
          bestAlong = along;
          _aimPoint.set(bm.pos.x, bm.pos.y + 2.4, bm.pos.z);
        }
      }
    }

    if (v.id === 'tank') {
      this.audio.playWeaponFire(3);
      v.muzzleAnchors[0].getWorldPosition(_muzzleWorld);
      _tmpDir.copy(_aimPoint).sub(_muzzleWorld).normalize();
      this.spawnProjectile(_muzzleWorld.clone(), _tmpDir, 64, 0xf97316, 105, true, 12, 1.55);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.2);
    } else if (v.id === 'buggy') {
      this.audio.playWeaponFire(1);
      v.muzzleAnchors[0].getWorldPosition(_muzzleWorld);
      _tmpDir.copy(_aimPoint).sub(_muzzleWorld).normalize();
      this.spawnProjectile(_muzzleWorld.clone(), _tmpDir, 118, 0x4ade80, 34, true, 0, 0.8);
    } else {
      const hex =
        v.id === 'bike'
          ? 0xe879f9
          : v.id === 'sedan'
            ? 0xfacc15
            : v.id === 'striker'
              ? 0x93c5fd
              : 0x22d3ee;
      const dmg = v.id === 'striker' ? 38 : v.id === 'interceptor' ? 28 : 24;
      this.audio.playWeaponFire(0);
      for (const anchor of v.muzzleAnchors) {
        anchor.getWorldPosition(_muzzleWorld);
        _tmpDir.copy(_aimPoint).sub(_muzzleWorld).normalize();
        this.spawnProjectile(_muzzleWorld.clone(), _tmpDir, 126, hex, dmg, true, 0, 0.72);
      }
    }
  }

  public update(
    delta: number,
    elapsed: number,
    playerWalkPos: THREE.Vector3,
    moveForward: number,
    moveStrafe: number,
    isBoosting: boolean,
    isBraking: boolean,
    isFiringPrimary: boolean,
    isPhotoMode: boolean,
    vehicleAimYaw = 0,
    vehicleAimPitch = 0.08,
    moveVertical = 0,
    combatLocked = false,
    spawnProtectionLeft = 0
  ) {
    this.lastSpawnProtectionLeft = Math.max(0, spawnProtectionLeft);
    this.weaponCooldown = Math.max(0, this.weaponCooldown - delta);
    this.meleeCooldown = Math.max(0, this.meleeCooldown - delta);
    this.fpsMeleeTimer = Math.max(0, this.fpsMeleeTimer - delta);
    this.grenadeThrowCooldown = Math.max(0, this.grenadeThrowCooldown - delta);
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - delta);
    this.damageFlash = combatLocked ? 0 : Math.max(0, this.damageFlash - delta * 2.4);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - delta * 1.4);
    this.timeSinceHit += delta;

    const diff = DIFFICULTY_CONFIGS[this.difficulty];
    // Toast timer & Stunt slow-mo timer (real-time)
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - delta);
      if (this.toastTimer <= 0) this.toastText = null;
    }
    if (this.stuntSlowTimer > 0) {
      this.stuntSlowTimer = Math.max(0, this.stuntSlowTimer - delta);
    }

    // Special Ability drain & recharge
    const specCfg = SPECIAL_ABILITY_CONFIGS[this.specialId];
    if (this.specialActive && !combatLocked && !this.isDead) {
      this.specialEnergy = Math.max(0, this.specialEnergy - specCfg.drainRate * delta);
      if (this.specialEnergy <= 0) {
        this.specialActive = false;
      }
    } else if (!this.isDead) {
      this.specialEnergy = Math.min(100, this.specialEnergy + specCfg.regenRate * delta);
    }

    // Auto-regenerate shield after 4s without damage (rate scaled by Easy/Normal/Hard)
    if (!this.isDead && this.timeSinceHit > 4.0 && this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + diff.shieldRegenRate * delta);
    }

    // Continuous firing while holding left-click / touch Fire button (disabled when game locked/paused)
    if (isFiringPrimary && !isPhotoMode && !combatLocked && !this.isDead) {
      this.firePrimary();
    }

    // Update Weapon Viewmodel (FPS) vs Articulated Player Avatar (TPS)
    this.lastWalkPos.copy(playerWalkPos);
    const moveAmt = Math.hypot(moveForward, moveStrafe);
    if (!isPhotoMode && !this.activeVehicle) {
      if (!this.thirdPersonMode) {
        const targetAds = this.isAds && !this.isDead ? 1 : 0;
        this.adsBlend = THREE.MathUtils.damp(this.adsBlend, targetAds, 14, delta);

        const swayScale = 1 - this.adsBlend * 0.88;
        this.swayTime += delta * (moveAmt > 0.05 ? 7.5 : 1.8);
        this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, delta);

        const baseX = THREE.MathUtils.lerp(0.28, 0.0, this.adsBlend);
        const baseY = THREE.MathUtils.lerp(-0.24, -0.145, this.adsBlend);
        const baseZ = THREE.MathUtils.lerp(-0.48, -0.35, this.adsBlend);
        const meleeThrust = this.fpsMeleeTimer > 0 ? Math.sin((1 - this.fpsMeleeTimer / 0.28) * Math.PI) : 0;

        this.weaponMount.position.set(
          baseX - meleeThrust * 0.14 + Math.sin(this.swayTime * 0.5) * (moveAmt > 0.05 ? 0.015 : 0.003) * swayScale,
          baseY + meleeThrust * 0.05 + Math.abs(Math.cos(this.swayTime)) * (moveAmt > 0.05 ? -0.014 : -0.003) * swayScale,
          baseZ - meleeThrust * 0.26 + this.recoilKick * THREE.MathUtils.lerp(1.0, 0.45, this.adsBlend)
        );
        this.weaponMount.rotation.x = this.recoilKick * THREE.MathUtils.lerp(0.65, 0.25, this.adsBlend) - meleeThrust * 0.35;
        this.weaponMount.visible = !(this.adsBlend > 0.65 && this.activeWeapon === 2);
      } else {
        this.weaponMount.visible = false;
      }

      if (this.muzzleTimer > 0) {
        this.muzzleTimer -= delta;
        if (this.muzzleTimer <= 0) this.muzzleLight.visible = false;
      }
    } else {
      this.weaponMount.visible = false;
    }

    // Update 3D Player Avatar for Third-Person Mode
    this.camera.getWorldDirection(_camFwd);
    const camYaw = Math.atan2(-_camFwd.x, -_camFwd.z);
    const camPitch = Math.asin(THREE.MathUtils.clamp(_camFwd.y, -0.95, 0.95));
    if (this.isAds || isFiringPrimary || moveAmt < 0.08) {
      this.lastWalkYaw = camYaw;
    } else {
      const moveAngle = Math.atan2(-moveStrafe, moveForward);
      this.lastWalkYaw = camYaw + moveAngle;
    }
    const surfHere = this.city.getSurfaceHeight(playerWalkPos.x, playerWalkPos.z, playerWalkPos.y - 1.7, 0.9);
    const avatarGrounded = playerWalkPos.y - 1.7 <= surfHere + 0.16;
    this.avatar.update(
      !isPhotoMode && !this.activeVehicle && this.thirdPersonMode && !this.isDead,
      delta,
      playerWalkPos.x,
      playerWalkPos.y - 1.7,
      playerWalkPos.z,
      this.lastWalkYaw,
      camPitch,
      moveAmt * (isBoosting ? 1.35 : 0.75),
      avatarGrounded,
      this.isAds || isFiringPrimary
    );

    // Update Pilotable Vehicles & Driving Physics (dynamic city-wide recycling & cruising traffic!)
    let focusPos = playerWalkPos;
    this.nearbyVehicle = null;
    let nearestDist = 5.6;

    for (const v of this.vehicles) {
      v.primaryTimer = Math.max(0, v.primaryTimer - delta);
      v.secondaryTimer = Math.max(0, v.secondaryTimer - delta);

      if (v === this.activeVehicle && !isPhotoMode && !this.isDead) {
        // Auto-engage Flight Mode if climbing from Ground Mode on Sedan/Buggy
        if (!v.flightMode && moveVertical > 0.35) {
          v.flightMode = true;
          this.showToast('MODE TERBANG AKTIF', '#22d3ee', 1.6);
        }

        const speedScale = v.flightMode ? 1.0 : 0.94;
        const turnInput = -moveStrafe;
        const steerScale = v.flightMode
          ? 1.0
          : THREE.MathUtils.clamp(Math.abs(v.speed) / 6.0, 0.38, 1.0);
        const focusTurnBoost = this.specialActive && this.specialId === 'driving_focus' ? 1.55 : 1.0;
        v.yaw += turnInput * v.spec.turnRate * steerScale * focusTurnBoost * delta;
        const targetSpeed =
          v.dashTimer > 0
            ? v.spec.boostSpeed * 1.32
            : moveForward * (isBoosting ? v.spec.boostSpeed : v.spec.maxSpeed) * speedScale;

        v.speed = THREE.MathUtils.damp(
          v.speed,
          targetSpeed,
          moveForward !== 0 ? v.spec.accel * (v.flightMode ? 0.14 : 0.17) : v.flightMode ? 2.8 : 4.2,
          delta
        );

        // Ground Mode gravity vs Aerial Flight physics
        if (v.flightMode) {
          const targetVelY = moveVertical * v.spec.ascendSpeed * (isBoosting ? 1.25 : 1.0);
          v.velY = THREE.MathUtils.damp(v.velY, targetVelY, 5.5, delta);
          if (v.id === 'sedan') v.thrusterMat.color.setRGB(0.4, 2.2, 3.2);
          else if (v.id === 'buggy') v.thrusterMat.color.setRGB(0.35, 2.2, 0.9);
        } else {
          v.velY -= 28.0 * delta;
          if (v.id === 'sedan' || v.id === 'buggy') {
            v.thrusterMat.color.setRGB(0.22, 0.24, 0.28);
          }
        }

        v.velX = -Math.sin(v.yaw) * v.speed;
        v.velZ = -Math.cos(v.yaw) * v.speed;
        v.pos.x += v.velX * delta;
        v.pos.z += v.velZ * delta;
        v.pos.y += v.velY * delta;

        const floorY = this.city.getSurfaceHeight(v.pos.x, v.pos.z, v.pos.y, 1.35);
        const minFlightY = floorY + v.spec.hoverY;
        if (v.pos.y < minFlightY) {
          if (this.vehicleAirTime > 1.35 && this.stuntLaunchSpeed > 28) {
            this.stuntsCompleted++;
            this.cash += 750;
            this.saveProgress();
            this.stuntSlowTimer = 1.25;
            this.audio.playCashChime();
            this.showToast('STUNT JUMP COMPLETED +$750', '#4ade80', 3.4);
          }
          this.vehicleAirTime = 0;
          v.pos.y = minFlightY;
          if (v.velY < 0) v.velY = 0;
        } else {
          if (v.pos.y > minFlightY + 2.8) {
            if (this.vehicleAirTime === 0) this.stuntLaunchSpeed = Math.abs(v.speed);
            this.vehicleAirTime += delta;
          }
          if (v.pos.y > 145) {
            v.pos.y = 145;
            if (v.velY > 0) v.velY = 0;
          }
        }

        // True 3D AABB collision against skyscrapers, skyway decks & arch tunnels
        const collided = this.city.resolveCollision(v.pos, v.spec.radius, 1.9);
        if (collided) {
          v.speed *= 0.35;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
        }

        // Dynamic banking roll, pitch & VTOL ducted fan vector tilting
        const bankScale = v.flightMode ? (v.id === 'bike' ? 0.56 : 0.24) : 0.065;
        const targetBank = turnInput * Math.min(1, Math.abs(v.speed) / 28) * bankScale;
        v.bank = THREE.MathUtils.damp(v.bank, targetBank, 8, delta);
        const targetPitch = v.flightMode
          ? -THREE.MathUtils.clamp(moveForward, -1, 1) * 0.08 +
            THREE.MathUtils.clamp(v.velY / v.spec.ascendSpeed, -1, 1) * 0.14
          : -THREE.MathUtils.clamp(moveForward, -1, 1) * 0.032;
        v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 7, delta);

        const targetFanTilt = THREE.MathUtils.clamp(-v.speed / v.spec.maxSpeed, -1, 1) * 0.68;
        for (const fanPivot of v.vtolFans) {
          fanPivot.rotation.x = THREE.MathUtils.damp(fanPivot.rotation.x, targetFanTilt, 8, delta);
        }
        // Realistic rolling wheel spin & front steering angle on wheeled vehicles (Sedan & Buggy)
        if (v.wheels.length > 0) {
          const steerTarget = turnInput * 0.42;
          for (const wh of v.wheels) {
            wh.spinMesh.rotation.x -= (v.speed / wh.radius) * delta;
            if (wh.isFront) {
              wh.steerPivot.rotation.y = THREE.MathUtils.damp(wh.steerPivot.rotation.y, steerTarget, 10, delta);
            }
          }
        }

        // Sync player walk position & FREE-LOOK 360° ORBIT CHASE CAMERA (-85°..+85° pitch!)
        playerWalkPos.set(v.pos.x, v.pos.y + 0.9, v.pos.z);
        focusPos = v.pos;

        const cosP = Math.cos(vehicleAimPitch);
        _camFwd.set(
          -Math.sin(vehicleAimYaw) * cosP,
          Math.sin(vehicleAimPitch),
          -Math.cos(vehicleAimYaw) * cosP
        ).normalize();

        _camPivot.set(v.pos.x, v.pos.y + v.spec.camHeight, v.pos.z);
        _tmpVec.copy(_camPivot).addScaledVector(_camFwd, -v.spec.camDist);
        _tmpVec.y = Math.max(0.75, _tmpVec.y);
        this.camera.position.lerp(_tmpVec, 1 - Math.exp(-delta * 16));
        _tmpVec2.copy(_camPivot).addScaledVector(_camFwd, 36);
        this.camera.lookAt(_tmpVec2);

        // Rotate vehicle turret independently in Yaw & Pitch (-85°..+85°) to track 3D crosshair aim!
        _aimPoint.copy(this.camera.position).addScaledVector(_camFwd, 120);
        v.turretYawGroup.getWorldPosition(_turretWorldPos);
        const adx = _aimPoint.x - _turretWorldPos.x;
        const ady = _aimPoint.y - _turretWorldPos.y;
        const adz = _aimPoint.z - _turretWorldPos.z;
        const desiredWorldYaw = Math.atan2(-adx, -adz);
        let relYaw = desiredWorldYaw - v.yaw;
        while (relYaw > Math.PI) relYaw -= Math.PI * 2;
        while (relYaw < -Math.PI) relYaw += Math.PI * 2;
        const desiredPitch = THREE.MathUtils.clamp(
          Math.atan2(ady, Math.max(0.01, Math.hypot(adx, adz))),
          THREE.MathUtils.degToRad(-85),
          THREE.MathUtils.degToRad(85)
        );
        v.turretYawGroup.rotation.y = THREE.MathUtils.damp(v.turretYawGroup.rotation.y, relYaw, 18, delta);
        v.turretPitchGroup.rotation.x = THREE.MathUtils.damp(v.turretPitchGroup.rotation.x, desiredPitch, 18, delta);

        if (v.trailMesh) {
          (v.trailMesh.material as THREE.MeshBasicMaterial).opacity =
            isBoosting || v.dashTimer > 0 ? 0.65 : Math.abs(v.speed) > 4 ? 0.28 : 0.1;
        }

        const speedNorm = Math.min(1.3, Math.hypot(v.speed, v.velY) / v.spec.maxSpeed);
        const audioCls: VehicleAudioClass =
          v.id === 'sedan'
            ? 'interceptor'
            : v.id === 'buggy'
              ? 'tank'
              : v.id === 'striker'
                ? 'bike'
                : v.id;
        this.audio.updateVehicleEngine(
          audioCls,
          isBraking ? speedNorm * 0.6 : speedNorm,
          isBoosting || v.dashTimer > 0
        );
      } else {
        const d = v.pos.distanceTo(playerWalkPos);
        if (d < nearestDist && !this.activeVehicle) {
          nearestDist = d;
          this.nearbyVehicle = v;
        }

        // Dim grounded hover thrusters when unoccupied
        if (!v.flightMode && (v.id === 'sedan' || v.id === 'buggy')) {
          v.thrusterMat.color.setRGB(0.2, 0.22, 0.26);
        }

        // Flashing Police Patrol Strobe Lightbar
        if (v.isPolice && v.policeStrobeL && v.policeStrobeR) {
          const flash = Math.floor(elapsed * 8) % 2 === 0;
          const activeChase = this.wantedStars >= 1 && !combatLocked;
          v.policeStrobeL.color.setRGB(flash ? (activeChase ? 3.8 : 1.4) : 0.15, 0.12, 0.12);
          v.policeStrobeR.color.setRGB(0.12, flash ? 0.2 : 1.3, flash ? 0.2 : (activeChase ? 3.8 : 1.6));
        }

        v.turnCooldown = Math.max(0, v.turnCooldown - delta);
        if ((v.empStunTimer ?? 0) > 0) {
          v.empStunTimer = Math.max(0, (v.empStunTimer ?? 0) - delta);
        }
        let rolledSpeed = 0;

        if ((v.empStunTimer ?? 0) > 0) {
          v.speed = 0;
          if (v.isPolice && v.policeStrobeL && v.policeStrobeR) {
            v.policeStrobeL.color.setRGB(0.2, 2.4, 3.6);
            v.policeStrobeR.color.setRGB(0.2, 2.4, 3.6);
          }
        } else if (d > 195 && !this.activeVehicle) {
          this.relocateVehicleAhead(v, focusPos);
        } else if (v.isPolice && this.wantedStars >= 1 && !combatLocked && !this.isDead && spawnProtectionLeft <= 0) {
          // Police Pursuit Cruiser actively intercepts & fires on high-heat player
          const pdx = focusPos.x - v.pos.x;
          const pdz = focusPos.z - v.pos.z;
          const hDist = Math.hypot(pdx, pdz);
          const desiredYaw = Math.atan2(-pdx, -pdz);
          let dy = desiredYaw - v.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          v.yaw += THREE.MathUtils.clamp(dy, -2.2 * delta, 2.2 * delta);
          const chaseSpd = hDist > 16 ? Math.min(22, 13 + this.wantedStars * 2) : 0;
          rolledSpeed = chaseSpd;
          if (chaseSpd > 0) {
            v.pos.x += -Math.sin(v.yaw) * chaseSpd * delta;
            v.pos.z += -Math.cos(v.yaw) * chaseSpd * delta;
          }
          if (this.city.resolveCollision(v.pos, v.spec.radius, 1.9)) {
            v.yaw += 0.9;
          }
          const surfY = this.city.getSurfaceHeight(v.pos.x, v.pos.z, v.pos.y, 1.0);
          v.pos.y = surfY + v.spec.hoverY;
          v.policeFireTimer -= delta;
          if (v.policeFireTimer <= 0 && hDist < 48) {
            v.policeFireTimer = (1.55 + Math.random() * 0.6) * diff.fireIntervalMult;
            _tmpVec2.set(v.pos.x, v.pos.y + 1.0, v.pos.z);
            _tmpDir.copy(focusPos).sub(_tmpVec2).normalize();
            this.spawnProjectile(_tmpVec2.clone(), _tmpDir, 44, 0x3b82f6, Math.round(11 * diff.enemyDmgMult), false, 0, 0.85);
          }
        } else if (v.cruiseSpeed > 0 && d > 7.5 && !combatLocked) {
          // Lane-following civilian street traffic along 64m avenues + traffic lights + intersection turns
          const axisPos = v.trafficAxis === 'z' ? v.pos.z : v.pos.x;
          const nearestInt = Math.round(axisPos / 64) * 64;
          if (v.turnCooldown <= 0 && Math.abs(axisPos - nearestInt) < 1.2 && Math.random() < 0.38) {
            v.trafficAxis = v.trafficAxis === 'z' ? 'x' : 'z';
            v.trafficDir = Math.random() < 0.5 ? 1 : -1;
            const laneOffset = v.trafficDir > 0 ? -4.2 : 4.2;
            if (v.trafficAxis === 'z') v.pos.x = Math.round(v.pos.x / 64) * 64 + laneOffset;
            else v.pos.z = Math.round(v.pos.z / 64) * 64 + laneOffset;
            v.turnCooldown = 3.2;
          }
          const targetYaw =
            v.trafficAxis === 'z'
              ? (v.trafficDir > 0 ? Math.PI : 0)
              : v.trafficDir > 0
                ? -Math.PI / 2
                : Math.PI / 2;
          let dy = targetYaw - v.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          v.yaw += THREE.MathUtils.clamp(dy, -4.5 * delta, 4.5 * delta);

          const waitRedLight =
            !v.flightMode &&
            this.streetProps.shouldVehicleStop(v.pos.x, v.pos.z, v.trafficAxis, v.trafficDir);
          if (!waitRedLight) {
            v.pos.x += -Math.sin(v.yaw) * v.cruiseSpeed * delta;
            v.pos.z += -Math.cos(v.yaw) * v.cruiseSpeed * delta;
            rolledSpeed = v.cruiseSpeed;
          }
          const hitWall = this.city.resolveCollision(v.pos, v.spec.radius, 1.9);
          if (hitWall) {
            v.trafficDir = v.trafficDir > 0 ? -1 : 1;
            v.yaw += Math.PI;
          }
          const surfY = this.city.getSurfaceHeight(v.pos.x, v.pos.z, v.pos.y, 1.0);
          v.pos.y = Math.max(v.pos.y, surfY + v.spec.hoverY);
        }
        v.bank = THREE.MathUtils.damp(v.bank, 0, 5, delta);
        v.pitch = THREE.MathUtils.damp(v.pitch, 0, 5, delta);
        for (const fanPivot of v.vtolFans) {
          fanPivot.rotation.x = THREE.MathUtils.damp(fanPivot.rotation.x, 0, 5, delta);
        }
        if (v.wheels.length > 0) {
          for (const wh of v.wheels) {
            if (rolledSpeed > 0) wh.spinMesh.rotation.x -= (rolledSpeed / wh.radius) * delta;
            if (wh.isFront) wh.steerPivot.rotation.y = THREE.MathUtils.damp(wh.steerPivot.rotation.y, 0, 6, delta);
          }
        }
      }

      // Gentle hover breathing bob only on flying/hovercraft vehicles
      const hoverBob = v === this.activeVehicle || v.id === 'buggy' || v.id === 'sedan' ? 0 : Math.sin(elapsed * 2.2 + v.yaw) * 0.12;
      v.group.position.set(v.pos.x, v.pos.y + hoverBob, v.pos.z);
      v.group.rotation.set(v.pitch, v.yaw, v.bank, 'YXZ');
    }

    // Track travel distance & destructible prop ramming for active vehicle
    if (!combatLocked && !this.isDead) {
      if (this.activeVehicle) {
        this.stats.distanceM += Math.abs(this.activeVehicle.speed) * delta;
        const propRamHits = this.streetProps.checkVehicleImpact(
          this.activeVehicle.pos,
          this.activeVehicle.speed,
          -Math.sin(this.activeVehicle.yaw),
          -Math.cos(this.activeVehicle.yaw)
        );
        if (propRamHits.length > 0) this.handleStreetPropHits(propRamHits);
      } else {
        this.stats.distanceM += moveAmt * 5.4 * delta;
      }
    }

    // Update functional Traffic Lights & Destructible Street Props
    this.streetProps.update(combatLocked ? 0 : delta, focusPos, this.city);

    // Apply subtle screen shake offset
    if (this.shakeIntensity > 0.005 && !isPhotoMode) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
    }

    // Update GPU-instanced sidewalk Pedestrians
    const pedBumped = this.pedestrians.update(
      combatLocked ? 0 : delta,
      focusPos,
      this.city,
      this.activeVehicle ? this.activeVehicle.pos : null,
      this.activeVehicle ? this.activeVehicle.speed : 0,
      this.wantedStars
    );
    if (pedBumped && !combatLocked && !this.isDead) {
      this.addHeat(45);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.09);
    }

    // Update AI Security Drones (Patrol -> Aggro/Chase -> Shoot)
    for (let i = 0; i < this.droneCap; i++) {
      const d = this.drones[i];
      if (!d.active) {
        if (d.stunTimer < 0) {
          d.stunTimer += delta;
          if (d.stunTimer >= 0) this.respawnDrone(d, focusPos, i);
        }
        continue;
      }

      const distToPlayer = d.pos.distanceTo(focusPos);
      // Recycle extremely distant drones seamlessly
      if (distToPlayer > 175) {
        this.respawnDrone(d, focusPos, i);
        continue;
      }

      if (d.stunTimer > 0) {
        d.stunTimer -= delta;
        d.group.rotation.z = Math.sin(elapsed * 32) * 0.25;
        continue;
      }
      d.group.rotation.z = 0;

      const droneAggroRange = diff.aggroRange + (this.wantedStars > 0 ? this.wantedStars * 8 : 0);
      if (combatLocked || spawnProtectionLeft > 0) {
        d.phase = 'patrol';
        d.eyeMat.color.setRGB(0.25, 2.2, 3.6);
      } else if ((distToPlayer < droneAggroRange || this.wantedStars >= 2) && !this.isDead) {
        d.phase = 'aggro';
        d.eyeMat.color.setRGB(3.6, 0.24, 0.28);
      } else if (distToPlayer > droneAggroRange + 22) {
        d.phase = 'patrol';
        d.eyeMat.color.setRGB(0.25, 2.2, 3.6);
      }

      if (d.phase === 'patrol') {
        d.patrolAngle += delta * 0.55;
        d.pos.x = THREE.MathUtils.damp(d.pos.x, d.homeX + Math.cos(d.patrolAngle) * 11, 2.2, delta);
        d.pos.z = THREE.MathUtils.damp(d.pos.z, d.homeZ + Math.sin(d.patrolAngle) * 11, 2.2, delta);
        d.group.rotation.y = -d.patrolAngle;
      } else {
        const chaseSpeed = d.isGunship && this.wantedStars >= 4 ? 14.5 : 11.5;
        _tmpVec.copy(focusPos).sub(d.pos);
        _tmpVec.y = 0;
        const hDist = _tmpVec.length();
        if (hDist > 18) {
          _tmpVec.normalize();
          d.pos.x += _tmpVec.x * chaseSpeed * delta;
          d.pos.z += _tmpVec.z * chaseSpeed * delta;
        }
        d.group.lookAt(focusPos.x, focusPos.y, focusPos.z);

        d.fireCooldown -= delta;
        if (
          d.fireCooldown <= 0 &&
          !combatLocked &&
          spawnProtectionLeft <= 0 &&
          !this.isDead &&
          distToPlayer < droneAggroRange + 14
        ) {
          const isGunshipFire = d.isGunship && this.wantedStars >= 4;
          d.fireCooldown = ((isGunshipFire ? 1.25 : 1.65) + Math.random() * 0.7) * diff.fireIntervalMult;
          _tmpDir.copy(focusPos).sub(d.pos).normalize();
          this.spawnProjectile(
            d.pos.clone(),
            _tmpDir,
            isGunshipFire ? 44 : 38,
            isGunshipFire ? 0x3b82f6 : 0xef4444,
            Math.round((isGunshipFire ? 18 : 12) * diff.enemyDmgMult),
            false,
            0,
            isGunshipFire ? 1.15 : 0.9
          );
        }
      }

      d.rotorGroup.rotation.y += delta * 26.0;
      d.group.position.set(d.pos.x, d.pos.y + Math.sin(elapsed * 2.8 + d.bobPhase) * 0.35, d.pos.z);
    }

    // Update Articulated Patrolling Bipedal Ground Robots
    for (let i = 0; i < this.robotCap; i++) {
      const r = this.robots[i];
      if (!r.active) {
        if (r.stunTimer < 0) {
          r.stunTimer += delta;
          if (r.stunTimer >= 0) this.respawnRobot(r, focusPos, i);
        }
        continue;
      }

      const distToPlayer = r.pos.distanceTo(focusPos);
      if (distToPlayer > 175) {
        this.respawnRobot(r, focusPos, i);
        continue;
      }

      if (r.stunTimer > 0) {
        r.stunTimer -= delta;
        r.group.rotation.z = Math.sin(elapsed * 26) * 0.14;
        continue;
      }
      r.group.rotation.z = 0;

      const rAggro = diff.aggroRange + (this.wantedStars > 0 ? this.wantedStars * 8 : 0);
      if (combatLocked || spawnProtectionLeft > 0) {
        r.phase = 'patrol';
        r.visorMat.color.setRGB(0.35, 2.2, 3.4);
      } else if ((distToPlayer < rAggro || this.wantedStars >= 2) && !this.isDead) {
        r.phase = 'aggro';
        r.visorMat.color.setRGB(3.6, 0.35, 0.15);
      } else if (distToPlayer > rAggro + 22) {
        r.phase = 'patrol';
        r.visorMat.color.setRGB(0.35, 2.2, 3.4);
      }

      let isMoving = false;
      if (r.phase === 'patrol') {
        r.patrolAngle += delta * 0.42;
        const tx = r.homeX + Math.cos(r.patrolAngle) * 10;
        const tz = r.homeZ + Math.sin(r.patrolAngle) * 10;
        const dx = tx - r.pos.x;
        const dz = tz - r.pos.z;
        const dLen = Math.hypot(dx, dz);
        if (dLen > 0.4) {
          isMoving = true;
          r.pos.x += (dx / dLen) * 3.4 * delta;
          r.pos.z += (dz / dLen) * 3.4 * delta;
          r.yaw = Math.atan2(dx, dz);
        }
        r.armL.rotation.x = THREE.MathUtils.damp(r.armL.rotation.x, 0, 6, delta);
        r.armR.rotation.x = THREE.MathUtils.damp(r.armR.rotation.x, 0, 6, delta);
      } else {
        _tmpVec.copy(focusPos).sub(r.pos);
        _tmpVec.y = 0;
        const hDist = _tmpVec.length();
        r.yaw = Math.atan2(_tmpVec.x, _tmpVec.z);
        if (hDist > 16) {
          isMoving = true;
          _tmpVec.normalize();
          r.pos.x += _tmpVec.x * (r.tier === 'enforcer' ? 6.0 : 5.2) * delta;
          r.pos.z += _tmpVec.z * (r.tier === 'enforcer' ? 6.0 : 5.2) * delta;
        }
        const aimPitch = THREE.MathUtils.clamp(
          -Math.atan2(focusPos.y - (r.pos.y + 1.8), Math.max(0.5, hDist)),
          -0.9,
          0.5
        );
        r.armL.rotation.x = THREE.MathUtils.damp(r.armL.rotation.x, aimPitch, 10, delta);
        r.armR.rotation.x = THREE.MathUtils.damp(r.armR.rotation.x, aimPitch, 10, delta);

        r.fireCooldown -= delta;
        if (
          r.fireCooldown <= 0 &&
          !combatLocked &&
          spawnProtectionLeft <= 0 &&
          !this.isDead &&
          distToPlayer < rAggro + 12
        ) {
          r.fireCooldown = ((r.tier === 'enforcer' ? 1.4 : 1.85) + Math.random() * 0.7) * diff.fireIntervalMult;
          _tmpVec2.set(r.pos.x, r.pos.y + 1.82, r.pos.z);
          _tmpDir.copy(focusPos).sub(_tmpVec2).normalize();
          this.spawnProjectile(
            _tmpVec2.clone(),
            _tmpDir,
            40,
            r.tier === 'enforcer' ? 0xef4444 : 0xf97316,
            Math.round((r.tier === 'enforcer' ? 22 : 16) * diff.enemyDmgMult),
            false,
            0,
            r.tier === 'enforcer' ? 1.1 : 0.96
          );
        }
      }

      this.city.resolveCollision(r.pos, 0.78, 2.3);
      r.pos.y = this.city.getSurfaceHeight(r.pos.x, r.pos.z, r.pos.y, 1.0);

      if (isMoving) {
        r.stridePhase += delta * (r.phase === 'aggro' ? 7.8 : 5.2);
        const swing = Math.sin(r.stridePhase) * 0.52;
        r.hipL.rotation.x = swing;
        r.hipR.rotation.x = -swing;
      } else {
        r.hipL.rotation.x = THREE.MathUtils.damp(r.hipL.rotation.x, 0, 8, delta);
        r.hipR.rotation.x = THREE.MathUtils.damp(r.hipR.rotation.x, 0, 8, delta);
      }

      r.group.position.copy(r.pos);
      r.group.rotation.y = r.yaw;
    }

    // Update Heavy Boss Titan Mech (Wanted ★4 - ★5)
    if (this.bossMech) {
      const bm = this.bossMech;
      if (!bm.active) {
        if (this.wantedStars >= 4 && !combatLocked && !this.isDead) {
          if (bm.stunTimer < 0) {
            bm.stunTimer += delta;
          } else {
            this.spawnBossMech(focusPos);
          }
        }
      } else {
        const bDist = bm.pos.distanceTo(focusPos);
        if (bDist > 185) {
          bm.active = false;
          bm.group.visible = false;
          if (this.wantedStars >= 4) this.spawnBossMech(focusPos);
        } else if (bm.stunTimer > 0) {
          bm.stunTimer -= delta;
          bm.group.rotation.z = Math.sin(elapsed * 22) * 0.1;
        } else if (!combatLocked && !this.isDead) {
          bm.group.rotation.z = 0;
          _tmpVec.copy(focusPos).sub(bm.pos);
          _tmpVec.y = 0;
          const hDist = _tmpVec.length();
          bm.yaw = Math.atan2(_tmpVec.x, _tmpVec.z);
          let bMove = false;
          if (hDist > 14) {
            bMove = true;
            _tmpVec.normalize();
            bm.pos.x += _tmpVec.x * 6.2 * delta;
            bm.pos.z += _tmpVec.z * 6.2 * delta;
          }
          const aimPitch = THREE.MathUtils.clamp(-Math.atan2(focusPos.y - (bm.pos.y + 3.0), Math.max(0.5, hDist)), -0.8, 0.5);
          bm.armL.rotation.x = THREE.MathUtils.damp(bm.armL.rotation.x, aimPitch, 8, delta);
          bm.armR.rotation.x = THREE.MathUtils.damp(bm.armR.rotation.x, aimPitch, 8, delta);

          bm.fireCooldown -= delta;
          if (bm.fireCooldown <= 0 && spawnProtectionLeft <= 0 && bDist < 85) {
            bm.fireCooldown = 1.9 * diff.fireIntervalMult;
            _tmpVec2.set(bm.pos.x, bm.pos.y + 3.0, bm.pos.z);
            const baseDir = _tmpDir.copy(focusPos).sub(_tmpVec2).normalize();
            for (const spread of [-0.08, 0, 0.08]) {
              const shot = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
              this.spawnProjectile(_tmpVec2.clone(), shot, 42, 0xdc2626, Math.round(19 * diff.enemyDmgMult), false, 0, 1.3);
            }
          }
          bm.stompCooldown -= delta;
          if (bm.stompCooldown <= 0 && hDist < 11.5 && spawnProtectionLeft <= 0) {
            bm.stompCooldown = 4.6;
            this.spawnRing(bm.pos, 0xef4444, 12.0, 0.5);
            this.audio.playExplosion(1.1);
            this.applyPlayerDamage(Math.round(24 * diff.enemyDmgMult));
          }
          this.city.resolveCollision(bm.pos, 1.35, 3.8);
          bm.pos.y = this.city.getSurfaceHeight(bm.pos.x, bm.pos.z, bm.pos.y, 1.2);
          if (bMove) {
            bm.stridePhase += delta * 6.4;
            const sw = Math.sin(bm.stridePhase) * 0.48;
            bm.hipL.rotation.x = sw;
            bm.hipR.rotation.x = -sw;
          } else {
            bm.hipL.rotation.x = THREE.MathUtils.damp(bm.hipL.rotation.x, 0, 8, delta);
            bm.hipR.rotation.x = THREE.MathUtils.damp(bm.hipR.rotation.x, 0, 8, delta);
          }
          bm.group.position.copy(bm.pos);
          bm.group.rotation.y = bm.yaw;
        }
      }
    }

    // Update Projectiles & Hits
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      p.life -= delta;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      // Homing missile steering (supports drones, ground robots & boss mech)
      if (p.homingTargetIdx >= 0) {
        if (p.homingTargetIdx < this.droneCap) {
          const tgt = this.drones[p.homingTargetIdx];
          if (tgt.active) {
            _tmpDir.copy(tgt.pos).sub(p.pos).normalize();
            const curSpeed = p.vel.length();
            p.vel.normalize().lerp(_tmpDir, Math.min(1, delta * 7.5)).normalize().multiplyScalar(curSpeed);
          }
        } else if (p.homingTargetIdx >= MAX_DRONES && p.homingTargetIdx < MAX_DRONES + this.robotCap) {
          const rTgt = this.robots[p.homingTargetIdx - MAX_DRONES];
          if (rTgt.active) {
            _tmpDir.set(rTgt.pos.x, rTgt.pos.y + 1.45, rTgt.pos.z).sub(p.pos).normalize();
            const curSpeed = p.vel.length();
            p.vel.normalize().lerp(_tmpDir, Math.min(1, delta * 7.5)).normalize().multiplyScalar(curSpeed);
          }
        } else if (p.homingTargetIdx === MAX_DRONES + MAX_ROBOTS && this.bossMech && this.bossMech.active) {
          _tmpDir.set(this.bossMech.pos.x, this.bossMech.pos.y + 2.4, this.bossMech.pos.z).sub(p.pos).normalize();
          const curSpeed = p.vel.length();
          p.vel.normalize().lerp(_tmpDir, Math.min(1, delta * 7.5)).normalize().multiplyScalar(curSpeed);
        }
      }

      p.pos.addScaledVector(p.vel, delta);
      p.mesh.position.copy(p.pos);

      if (p.fromPlayer) {
        let hit = false;
        for (let dI = 0; dI < this.droneCap; dI++) {
          const d = this.drones[dI];
          if (!d.active) continue;
          if (d.pos.distanceToSquared(p.pos) < (p.splashRadius > 0 ? 2.4 : 1.75) ** 2) {
            if (p.splashRadius > 0) {
              this.applySplashDamage(p.pos, p.splashRadius, p.damage, p.colorHex, '#4ade80');
            } else {
              this.damageDrone(d, p.damage, p.pos, '#' + p.colorHex.toString(16).padStart(6, '0'));
            }
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (let rI = 0; rI < this.robotCap; rI++) {
            const r = this.robots[rI];
            if (!r.active) continue;
            _tmpVec2.set(r.pos.x, r.pos.y + 1.4, r.pos.z);
            if (_tmpVec2.distanceToSquared(p.pos) < (p.splashRadius > 0 ? 2.6 : 1.65) ** 2) {
              if (p.splashRadius > 0) {
                this.applySplashDamage(p.pos, p.splashRadius, p.damage, p.colorHex, '#4ade80');
              } else {
                this.damageRobot(r, p.damage, p.pos, '#' + p.colorHex.toString(16).padStart(6, '0'));
              }
              hit = true;
              break;
            }
          }
        }
        if (!hit && this.bossMech && this.bossMech.active) {
          const bm = this.bossMech;
          _tmpVec2.set(bm.pos.x, bm.pos.y + 2.4, bm.pos.z);
          if (_tmpVec2.distanceToSquared(p.pos) < (p.splashRadius > 0 ? 3.5 : 2.8) ** 2) {
            if (p.splashRadius > 0) {
              this.applySplashDamage(p.pos, p.splashRadius, p.damage, p.colorHex, '#4ade80');
            } else {
              this.damageRobot(bm, p.damage, p.pos, '#' + p.colorHex.toString(16).padStart(6, '0'));
            }
            hit = true;
          }
        }
        if (!hit && this.rogueCourier.active) {
          const rc = this.rogueCourier;
          _tmpVec2.set(rc.pos.x, rc.pos.y + 0.9, rc.pos.z);
          if (_tmpVec2.distanceToSquared(p.pos) < (p.splashRadius > 0 ? 3.2 : 2.25) ** 2) {
            if (p.splashRadius > 0) {
              this.applySplashDamage(p.pos, p.splashRadius, p.damage, p.colorHex, '#4ade80');
            } else {
              this.damageRogueCourier(p.damage, p.pos);
            }
            hit = true;
          }
        }
        if (!hit) {
          const pHits = this.streetProps.damageNear(p.pos.x, p.pos.y, p.pos.z, 1.35, p.damage, p.vel);
          if (pHits.length > 0) {
            this.handleStreetPropHits(pHits);
            hit = true;
          }
        }
        if (!hit && p.pos.y <= 0.15) {
          if (p.splashRadius > 0) {
            this.applySplashDamage(p.pos, p.splashRadius, p.damage, p.colorHex, '#4ade80');
          } else {
            this.spawnImpactBurst(p.pos, 'dust');
          }
          hit = true;
        }
        if (!hit && p.pos.y < 2.6 && this.city.resolveCollision(_tmpVec.copy(p.pos), 0.25)) {
          if (p.splashRadius > 0) {
            this.applySplashDamage(p.pos, p.splashRadius, p.damage, p.colorHex, '#4ade80');
          } else {
            this.spawnImpactBurst(p.pos, 'spark');
          }
          hit = true;
        }
        if (hit) {
          p.active = false;
          p.mesh.visible = false;
        }
      } else {
        // Remove all enemy projectiles immediately while game is locked/paused!
        if (combatLocked) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
        // Enemy red plasma orb hitting tactical cover or player / vehicle
        if (p.pos.y < 2.5 && this.city.resolveCollision(_tmpVec.copy(p.pos), 0.22)) {
          this.spawnImpactBurst(p.pos, 'spark');
          p.active = false;
          p.mesh.visible = false;
        } else if (p.pos.distanceToSquared(focusPos) < (this.activeVehicle ? 2.8 : 1.45) ** 2) {
          if (spawnProtectionLeft <= 0) {
            this.applyPlayerDamage(p.damage);
          } else {
            this.spawnRing(focusPos, 0x22d3ee, 2.8, 0.25);
          }
          p.active = false;
          p.mesh.visible = false;
        }
      }
    }

    // Update Floating Pickup Orbs (Green HP +35, Blue Shield +50)
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const orb = this.pickups[i];
      if (!orb.active) {
        if (i < 8 && orb.respawnTimer > 0) {
          orb.respawnTimer -= delta;
          if (orb.respawnTimer <= 0) {
            orb.active = true;
            orb.mesh.visible = true;
          }
        }
        continue;
      }

      orb.mesh.rotation.y = elapsed * 2.2 + orb.bobPhase;
      orb.mesh.position.set(orb.pos.x, orb.pos.y + Math.sin(elapsed * 3.0 + orb.bobPhase) * 0.22, orb.pos.z);

      const dSq = Math.hypot(orb.pos.x - focusPos.x, orb.pos.z - focusPos.z);
      if (dSq < (this.activeVehicle ? 3.8 : 2.3) && !this.isDead) {
        if (orb.kind === 'hp') {
          this.hp = Math.min(this.maxHp, this.hp + 35);
          this.audio.playPickup(true);
        } else {
          this.shield = Math.min(this.maxShield, this.shield + 50);
          this.audio.playPickup(false);
        }
        this.spawnRing(orb.pos, orb.kind === 'hp' ? 0x4ade80 : 0x22d3ee, 3.0, 0.3);
        orb.active = false;
        orb.mesh.visible = false;
        if (i < 8) orb.respawnTimer = 14.0;
      }
    }

    // Update Shockwave Rings, Beams, and Burst Particles
    for (const r of this.rings) {
      if (!r.active) continue;
      r.age += delta;
      const t = r.age / r.duration;
      if (t >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      r.mesh.scale.setScalar(0.5 + t * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }

    for (const b of this.beams) {
      if (!b.active) continue;
      b.age += delta;
      if (b.age >= b.duration) {
        b.active = false;
        b.mesh.visible = false;
        continue;
      }
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - b.age / b.duration;
    }

    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.age += delta;
      if (pt.age >= pt.duration) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.vel.y -= 18 * delta;
      pt.mesh.position.addScaledVector(pt.vel, delta);
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - pt.age / pt.duration;
    }

    // Update Damage Numbers lifetime
    for (let i = this.damagePops.length - 1; i >= 0; i--) {
      this.damagePops[i].age += delta;
      this.damagePops[i].worldPos.y += delta * 1.8;
      if (this.damagePops[i].age >= this.damagePops[i].duration) {
        this.damagePops.splice(i, 1);
      }
    }

    // === Mission Beacon, Stunt Rings, Race Checkpoints, Rogue Courier, Gang Raid & Custom Pin ===
    if (this.missionBeacon.visible) {
      this.missionBeacon.rotation.y = elapsed * 0.85;
    }
    if (this.pinBeacon.visible) {
      this.pinBeacon.rotation.y = -elapsed * 1.1;
      if (this.customPin && Math.hypot(focusPos.x - this.customPin.x, focusPos.z - this.customPin.z) < 8) {
        this.clearCustomPin();
      }
    }
    if (this.gangOutpost.active) {
      this.gangOutpost.mesh.rotation.y = elapsed * 1.2;
    }

    // Update Thrown Frag & EMP Grenades (gravity, bounce, direct contact, detonation)
    for (const g of this.grenades) {
      if (!g.active) continue;
      g.fuse -= delta;
      g.vel.y -= 24 * delta;
      g.pos.addScaledVector(g.vel, delta);

      const floorY = this.city.getSurfaceHeight(g.pos.x, g.pos.z, g.pos.y, 0.3);
      if (g.pos.y < floorY + 0.24) {
        g.pos.y = floorY + 0.24;
        g.vel.y = Math.abs(g.vel.y) * 0.42;
        g.vel.x *= 0.68;
        g.vel.z *= 0.68;
      }
      if (g.pos.y < 3.0 && this.city.resolveCollision(_tmpVec.copy(g.pos), 0.26)) {
        g.vel.x *= -0.55;
        g.vel.z *= -0.55;
      }
      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += delta * 9;
      g.mesh.rotation.y += delta * 6;
      const blink = Math.floor(elapsed * 14) % 2 === 0;
      (g.mesh.material as THREE.MeshBasicMaterial).color.setHex(
        g.kind === 'frag' ? (blink ? 0xfef08a : 0xf97316) : blink ? 0xffffff : 0x22d3ee
      );

      let directHit = false;
      for (let i = 0; i < this.droneCap && !directHit; i++) {
        if (this.drones[i].active && this.drones[i].pos.distanceTo(g.pos) < 1.65) directHit = true;
      }
      for (let i = 0; i < this.robotCap && !directHit; i++) {
        const r = this.robots[i];
        if (r.active) {
          _tmpVec2.set(r.pos.x, r.pos.y + 1.25, r.pos.z);
          if (_tmpVec2.distanceTo(g.pos) < 1.65) directHit = true;
        }
      }
      if (!directHit && this.rogueCourier.active && this.rogueCourier.pos.distanceTo(g.pos) < 2.3) {
        directHit = true;
      }

      if (g.fuse <= 0 || directHit) {
        g.active = false;
        g.mesh.visible = false;
        if (g.kind === 'frag') {
          this.applySplashDamage(g.pos, 11.5, 135, 0xf97316, '#fb923c');
          this.addHeat(55);
        } else {
          // EMP Grenade: wide cyan burst, stalls drones/robots/vehicles & deals shield damage
          this.audio.playEmpBurst();
          this.spawnRing(g.pos, 0x22d3ee, 14.5, 0.55);
          this.spawnBurst(g.pos, 0x38bdf8, 16);
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.2);
          for (let i = 0; i < this.droneCap; i++) {
            const d = this.drones[i];
            if (!d.active) continue;
            if (d.pos.distanceTo(g.pos) <= 14.5) {
              d.stunTimer = Math.max(d.stunTimer, 5.5);
              this.damageDrone(d, 110, d.pos, '#22d3ee');
            }
          }
          for (let i = 0; i < this.robotCap; i++) {
            const r = this.robots[i];
            if (!r.active) continue;
            _tmpVec2.set(r.pos.x, r.pos.y + 1.35, r.pos.z);
            if (_tmpVec2.distanceTo(g.pos) <= 14.5) {
              r.stunTimer = Math.max(r.stunTimer, 5.5);
              this.damageRobot(r, 85, _tmpVec2, '#22d3ee');
            }
          }
          if (this.bossMech && this.bossMech.active && this.bossMech.pos.distanceTo(g.pos) <= 15.5) {
            this.bossMech.stunTimer = Math.max(this.bossMech.stunTimer, 3.0);
            _tmpVec2.set(this.bossMech.pos.x, this.bossMech.pos.y + 2.4, this.bossMech.pos.z);
            this.damageRobot(this.bossMech, 120, _tmpVec2, '#22d3ee');
          }
          if (this.rogueCourier.active && this.rogueCourier.pos.distanceTo(g.pos) <= 14.5) {
            this.damageRogueCourier(90, g.pos);
          }
          for (const v of this.vehicles) {
            if (v !== this.activeVehicle && v.pos.distanceTo(g.pos) <= 15) {
              v.empStunTimer = 5.0;
              v.speed = 0;
            }
          }
          this.addHeat(35);
        }
      }
    }

    // Update City Properties (rotating crystal beacon, free repair at owned, 20s passive income)
    for (const pm of this.propertyMarkers) {
      pm.crystal.rotation.y = elapsed * 1.4;
      pm.crystal.position.y = 2.4 + Math.sin(elapsed * 2.5) * 0.22;
      if (pm.healCooldown > 0) pm.healCooldown = Math.max(0, pm.healCooldown - delta);
      if (
        !combatLocked &&
        !this.isDead &&
        this.ownedProperties.has(pm.def.id) &&
        pm.healCooldown <= 0 &&
        Math.hypot(pm.def.x - focusPos.x, pm.def.z - focusPos.z) < 4.5 &&
        (this.hp < this.maxHp || this.shield < this.maxShield)
      ) {
        this.hp = this.maxHp;
        this.shield = this.maxShield;
        pm.healCooldown = 12.0;
        this.audio.playPickup(true);
        this.showToast(`${pm.def.name}: HP & Armor Pulih Gratis!`, '#4ade80', 2.2);
      }
    }
    if (!combatLocked && !this.isDead && this.ownedProperties.size > 0) {
      this.passiveIncomeTimer += delta;
      if (this.passiveIncomeTimer >= PASSIVE_INCOME_CYCLE) {
        this.passiveIncomeTimer -= PASSIVE_INCOME_CYCLE;
        const payout = this.getPassiveIncomePerCycle();
        if (payout > 0) {
          this.addCash(payout);
          this.saveProgress();
          this.audio.playCashChime();
          this.showToast(`Pendapatan Properti +$${payout.toLocaleString()}`, '#4ade80', 2.4);
        }
      }
    }

    // Update floating Stunt Rings
    for (let i = 0; i < this.stuntRings.length; i++) {
      const sr = this.stuntRings[i];
      if (!sr.active) continue;
      if (sr.cooldown > 0) sr.cooldown -= delta;
      const distPlayer = Math.hypot(sr.pos.x - focusPos.x, sr.pos.z - focusPos.z);
      if (distPlayer > 170) {
        this.placeStuntRing(sr, focusPos, i + Math.floor(Math.random() * 6));
        continue;
      }
      if (!combatLocked && !this.isDead && sr.cooldown <= 0 && sr.pos.distanceTo(focusPos) < (this.activeVehicle ? 4.8 : 3.2)) {
        this.stuntsCompleted++;
        this.addCash(300);
        this.grantRankXp(40);
        this.saveProgress();
        this.audio.playCashChime();
        this.spawnRing(sr.pos, 0xfacc15, 7, 0.45);
        this.showToast('CINCIN STUNT +$300!', '#facc15', 2.4);
        this.placeStuntRing(sr, focusPos, i + 2 + Math.floor(Math.random() * 5));
      }
    }

    if (!combatLocked && !this.isDead) {
      if (this.missionTimerLeft > 0) {
        this.missionTimerLeft -= delta;
        if (this.missionTimerLeft <= 0) {
          this.showToast('WAKTU MISI HABIS · Misi Baru Dimulai', '#f87171', 2.6);
          const order: MissionKind[] = ['deliver', 'hunt', 'heist', 'race', 'chase', 'gang_raid'];
          const next = order[(order.indexOf(this.missionKind) + 1) % order.length];
          this.startMission(next, focusPos);
        }
      }

      if (this.missionKind === 'deliver' && this.activeVehicle) {
        const dWp = Math.hypot(focusPos.x - this.waypoint.x, focusPos.z - this.waypoint.z);
        if (dWp < 12) {
          this.missionProgress = 1;
          this.completeMission();
        }
      } else if (this.missionKind === 'heist') {
        let firstActive: THREE.Vector3 | null = null;
        for (const bc of this.briefcases) {
          if (!bc.active) continue;
          bc.mesh.rotation.y = elapsed * 2.1;
          bc.mesh.position.y = bc.pos.y + Math.sin(elapsed * 3.0) * 0.18;
          if (!firstActive) firstActive = bc.pos;
          if (Math.hypot(bc.pos.x - focusPos.x, bc.pos.z - focusPos.z) < (this.activeVehicle ? 4.8 : 2.8)) {
            bc.active = false;
            bc.mesh.visible = false;
            this.missionProgress++;
            this.addCash(250);
            this.audio.playCashChime();
            this.showToast(`Koper Diambil (${this.missionProgress}/${this.missionTarget}) +$250`, '#facc15', 2.0);
            if (this.missionProgress >= this.missionTarget) {
              this.completeMission();
              break;
            }
          }
        }
        if (this.missionKind === 'heist' && firstActive) {
          this.waypoint.copy(firstActive);
          this.missionBeacon.position.set(firstActive.x, 0, firstActive.z);
          this.missionBeacon.visible = true;
        }
      } else if (this.missionKind === 'race') {
        for (let i = 0; i < this.raceCheckpoints.length; i++) {
          const rc = this.raceCheckpoints[i];
          if (!rc.active) continue;
          if (rc.pos.distanceTo(focusPos) < (this.activeVehicle ? 6.5 : 4.2)) {
            rc.active = false;
            rc.mesh.visible = false;
            this.missionProgress++;
            this.audio.playCashChime();
            if (this.missionProgress >= this.missionTarget) {
              this.completeMission();
            } else {
              const nextCp = this.raceCheckpoints[this.missionProgress];
              nextCp.active = true;
              nextCp.mesh.visible = true;
              this.waypoint.copy(nextCp.pos);
              this.missionBeacon.position.set(nextCp.pos.x, 0, nextCp.pos.z);
              this.showToast(`Checkpoint ${this.missionProgress}/${this.missionTarget}!`, '#38bdf8', 1.6);
            }
            break;
          }
        }
      } else if (this.missionKind === 'chase' && this.rogueCourier.active) {
        const rc = this.rogueCourier;
        rc.turnCd = Math.max(0, rc.turnCd - delta);
        const axisPos = rc.axis === 'z' ? rc.pos.z : rc.pos.x;
        const nearestInt = Math.round(axisPos / 64) * 64;
        if (rc.turnCd <= 0 && Math.abs(axisPos - nearestInt) < 1.8 && Math.random() < 0.45) {
          rc.axis = rc.axis === 'z' ? 'x' : 'z';
          rc.dir = Math.random() < 0.5 ? 1 : -1;
          const lane = rc.dir > 0 ? -4.2 : 4.2;
          if (rc.axis === 'z') rc.pos.x = Math.round(rc.pos.x / 64) * 64 + lane;
          else rc.pos.z = Math.round(rc.pos.z / 64) * 64 + lane;
          rc.turnCd = 2.6;
        }
        rc.yaw = rc.axis === 'z' ? (rc.dir > 0 ? Math.PI : 0) : rc.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
        const speed = 22.5;
        rc.pos.x += -Math.sin(rc.yaw) * speed * delta;
        rc.pos.z += -Math.cos(rc.yaw) * speed * delta;
        if (this.city.resolveCollision(rc.pos, 1.8, 1.9)) {
          rc.dir = rc.dir > 0 ? -1 : 1;
        }
        rc.pos.y = this.city.getSurfaceHeight(rc.pos.x, rc.pos.z, rc.pos.y, 1.0) + 0.35;
        rc.group.position.copy(rc.pos);
        rc.group.rotation.set(0, rc.yaw, 0);
        this.waypoint.copy(rc.pos);
        // Player ramming rogue courier deals heavy damage!
        if (this.activeVehicle && Math.abs(this.activeVehicle.speed) > 10 && rc.pos.distanceTo(this.activeVehicle.pos) < 4.2) {
          this.damageRogueCourier(75, rc.pos);
          this.activeVehicle.speed *= 0.65;
        }
      }

      // Wanted level police evade countdown when no enemy sees you
      if (this.wantedStars > 0) {
        let policeSeeing = false;
        const sightRange = 46 + this.wantedStars * 6;
        for (let i = 0; i < this.droneCap; i++) {
          const d = this.drones[i];
          if (d.active && d.phase === 'aggro' && d.pos.distanceTo(focusPos) < sightRange) {
            policeSeeing = true;
            break;
          }
        }
        if (!policeSeeing) {
          for (let i = 0; i < this.robotCap; i++) {
            const r = this.robots[i];
            if (r.active && r.phase === 'aggro' && r.pos.distanceTo(focusPos) < sightRange) {
              policeSeeing = true;
              break;
            }
          }
        }
        if (!policeSeeing && this.bossMech?.active && this.bossMech.pos.distanceTo(focusPos) < sightRange + 15) {
          policeSeeing = true;
        }
        if (!policeSeeing) {
          for (const v of this.vehicles) {
            if (v.isPolice && v !== this.activeVehicle && v.pos.distanceTo(focusPos) < sightRange) {
              policeSeeing = true;
              break;
            }
          }
        }
        if (policeSeeing) {
          this.wantedEvading = false;
          this.wantedEvadeTimer = 0;
        } else {
          this.wantedEvading = true;
          this.wantedEvadeDuration = 9 + this.wantedStars * 2.5;
          this.wantedEvadeTimer += delta;
          if (this.wantedEvadeTimer >= this.wantedEvadeDuration) {
            this.clearWanted(false);
          }
        }
      }
    }

    // Update procedural police siren & vehicle radio
    this.audio.updateAtmosphereAudio(
      delta,
      combatLocked ? 0 : this.wantedStars,
      this.wantedEvading,
      this.activeVehicle !== null && !combatLocked
    );
  }

  public getRadarBlips(out: RadarBlip[]) {
    out.length = 0;
    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;
      if (v.isPolice) {
        out.push({
          x: v.pos.x,
          z: v.pos.z,
          kind: 'police',
          policeCone: this.wantedStars >= 1,
          yaw: v.yaw,
        });
      } else {
        out.push({ x: v.pos.x, z: v.pos.z, kind: 'vehicle' });
      }
    }
    for (let i = 0; i < this.droneCap; i++) {
      const d = this.drones[i];
      if (!d.active) continue;
      out.push({
        x: d.pos.x,
        z: d.pos.z,
        kind: d.phase === 'aggro' ? 'drone_aggro' : 'drone_patrol',
        policeCone: this.wantedStars > 0 && d.phase === 'aggro',
        yaw: d.group.rotation.y,
      });
    }
    for (let i = 0; i < this.robotCap; i++) {
      const r = this.robots[i];
      if (!r.active) continue;
      out.push({
        x: r.pos.x,
        z: r.pos.z,
        kind: r.phase === 'aggro' ? 'robot_aggro' : 'robot_patrol',
        policeCone: this.wantedStars > 0 && r.phase === 'aggro',
        yaw: r.yaw,
      });
    }
    if (this.bossMech && this.bossMech.active) {
      out.push({
        x: this.bossMech.pos.x,
        z: this.bossMech.pos.z,
        kind: 'boss',
      });
    }
    if (this.rogueCourier.active) {
      out.push({
        x: this.rogueCourier.pos.x,
        z: this.rogueCourier.pos.z,
        kind: 'courier',
      });
    }
    for (const sr of this.stuntRings) {
      if (!sr.active) continue;
      out.push({ x: sr.pos.x, z: sr.pos.z, kind: 'stunt' });
    }
    for (const orb of this.pickups) {
      if (!orb.active) continue;
      out.push({
        x: orb.pos.x,
        z: orb.pos.z,
        kind: orb.kind === 'hp' ? 'hp' : 'shield',
      });
    }
    for (const bc of this.briefcases) {
      if (!bc.active) continue;
      out.push({ x: bc.pos.x, z: bc.pos.z, kind: 'briefcase' });
    }
    if (this.missionKind !== 'hunt') {
      out.push({ x: this.waypoint.x, z: this.waypoint.z, kind: 'mission' });
    }
    for (const def of CITY_PROPERTIES) {
      out.push({ x: def.x, z: def.z, kind: 'property', owned: this.ownedProperties.has(def.id) });
    }
    if (this.customPin) {
      out.push({ x: this.customPin.x, z: this.customPin.z, kind: 'pin' });
    }
  }

  private getPassiveIncomePerCycle(): number {
    let total = 0;
    for (const def of CITY_PROPERTIES) {
      if (this.ownedProperties.has(def.id)) total += def.incomePerCycle;
    }
    return total;
  }

  public getSnapshot(): CombatSnapshot {
    const projected: FloatingDamage[] = [];
    for (let i = 0; i < this.damagePops.length; i++) {
      const pop = this.damagePops[i];
      _projVec.copy(pop.worldPos).project(this.camera);
      if (_projVec.z >= -1 && _projVec.z <= 1) {
        projected.push({
          id: pop.id,
          amount: pop.amount,
          sx: (_projVec.x * 0.5 + 0.5) * 100,
          sy: (-_projVec.y * 0.5 + 0.5) * 100,
          color: pop.color,
          isKill: pop.isKill,
          life: 1 - pop.age / pop.duration,
        });
      }
    }

    const v = this.activeVehicle;
    const focusX = v ? v.pos.x : this.lastWalkPos.x;
    const focusZ = v ? v.pos.z : this.lastWalkPos.z;
    const district = this.city.getDistrictAt(focusX, focusZ);
    const bossActive = !!(this.bossMech && this.bossMech.active);
    const rank = getRankForXp(this.rankXp);
    const passiveCycleCash = this.getPassiveIncomePerCycle();
    return {
      difficulty: this.difficulty,
      weaponId: this.activeWeapon,
      weaponLevels: [...this.weaponLevels] as [number, number, number, number],
      activeGrenade: this.activeGrenade,
      fragCount: this.fragCount,
      empCount: this.empCount,
      meleeReady: 1 - Math.min(1, this.meleeCooldown / 0.48),
      armorTier: this.armorTier,
      vehicleColorHex: this.garageColorHex,
      thirdPersonMode: this.thirdPersonMode,
      outfitId: this.outfitId,
      helmetOn: this.helmetOn,
      districtName: district.name,
      districtColor: district.color,
      customPin: this.customPin,
      missionTimerLeft: Math.max(0, Math.ceil(this.missionTimerLeft)),
      rankLevel: rank.level,
      rankTitle: rank.title,
      rankColor: rank.color,
      rankXp: this.rankXp,
      nextRankXp: rank.nextRankXp,
      ownedProperties: Array.from(this.ownedProperties),
      passiveIncomePerCycle: passiveCycleCash,
      passiveIncomeTimerPct:
        passiveCycleCash > 0 ? Math.min(1, this.passiveIncomeTimer / PASSIVE_INCOME_CYCLE) : 0,
      savedVehicles: [...this.savedVehicles],
      stats: {
        ...this.stats,
        distanceM: Math.round(this.stats.distanceM),
      },
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      shield: Math.round(this.shield),
      maxShield: this.maxShield,
      streak: this.streak,
      isDead: this.isDead,
      activeVehicle: v ? v.id : null,
      vehicleFlightMode: v ? v.flightMode : false,
      vehicleSpeedKmh: v ? Math.round(Math.hypot(v.speed, v.velY) * 4.2) : 0,
      vehicleAltitudeM: v ? Math.round(v.pos.y) : 0,
      secondaryReady: v ? 1 - Math.min(1, v.secondaryTimer / v.spec.secondaryCooldown) : 1,
      nearbyVehicleName: this.nearbyVehicle ? this.nearbyVehicle.spec.name : null,
      nearbyVehicleId: this.nearbyVehicle ? this.nearbyVehicle.id : null,
      hitmarkerActive: this.hitmarkerTimer > 0,
      hitmarkerKill: this.hitmarkerKill,
      damageFlash: this.damageFlash,
      damageNumbers: projected,
      isAds: this.getIsAds(),
      adsZoom: this.getAdsZoom(),
      spawnProtectionLeft: Number(this.lastSpawnProtectionLeft.toFixed(1)),
      cash: this.cash,
      wantedStars: this.wantedStars,
      wantedEvading: this.wantedEvading,
      wantedEvadePct: this.wantedEvading
        ? Math.min(1, this.wantedEvadeTimer / Math.max(1, this.wantedEvadeDuration))
        : 0,
      specialId: this.specialId,
      specialEnergy: Math.round(this.specialEnergy),
      specialActive: this.specialActive,
      bossName: bossActive ? 'TITAN BOSS MECH' : null,
      bossHp: bossActive ? Math.max(0, Math.round(this.bossMech!.hp)) : 0,
      bossMaxHp: bossActive ? this.bossMech!.maxHp : 0,
      mission: {
        kind: this.missionKind,
        title: this.missionTitle,
        detail: this.missionDetail,
        progress: this.missionProgress,
        target: this.missionTarget,
        reward: Math.round(this.missionReward * (1 + rank.missionBonusPct / 100)),
        waypointX: this.waypoint.x,
        waypointZ: this.waypoint.z,
        distanceM: Math.round(Math.hypot(this.waypoint.x - focusX, this.waypoint.z - focusZ)),
      },
      missionsCompleted: this.missionsCompleted,
      stuntsCompleted: this.stuntsCompleted,
      toastText: this.toastText,
      toastColor: this.toastColor,
      lastHospitalFee: this.lastHospitalFee,
      timeScale: this.getTimeScale(),
    };
  }

  public dispose() {
    this.audio.updateVehicleEngine(null, 0, false);
    this.camera.remove(this.weaponMount);
    this.pedestrians.dispose();
    this.avatar.dispose();
    this.streetProps.dispose();
    for (const v of this.vehicles) {
      v.group.parent?.remove(v.group);
    }
    for (const d of this.drones) {
      d.group.parent?.remove(d.group);
    }
    for (const r of this.robots) {
      r.group.parent?.remove(r.group);
    }
    if (this.bossMech) {
      this.bossMech.group.parent?.remove(this.bossMech.group);
    }
    for (const p of this.projectiles) p.mesh.parent?.remove(p.mesh);
    for (const g of this.grenades) g.mesh.parent?.remove(g.mesh);
    for (const orb of this.pickups) orb.mesh.parent?.remove(orb.mesh);
    for (const r of this.rings) r.mesh.parent?.remove(r.mesh);
    for (const b of this.beams) b.mesh.parent?.remove(b.mesh);
    for (const pt of this.particles) pt.mesh.parent?.remove(pt.mesh);
    for (const pm of this.propertyMarkers) pm.group.parent?.remove(pm.group);
    this.missionBeacon.parent?.remove(this.missionBeacon);
    this.pinBeacon.parent?.remove(this.pinBeacon);
    this.rogueCourier.group.parent?.remove(this.rogueCourier.group);
    this.gangOutpost.mesh.parent?.remove(this.gangOutpost.mesh);
    for (const sr of this.stuntRings) sr.mesh.parent?.remove(sr.mesh);
    for (const rc of this.raceCheckpoints) rc.mesh.parent?.remove(rc.mesh);
    for (const bc of this.briefcases) bc.mesh.parent?.remove(bc.mesh);
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
