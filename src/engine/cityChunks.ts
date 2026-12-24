import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash2D, mulberry32 } from './noise';
import {
  createArchTunnelVaultGeo,
  createCorrugatedContainerGeo,
  createCurvedCarBodyGeo,
  createOctagonUnitGeo,
  createOrganicBlob,
  createOrganicTreeCanopyGeo,
  createOrganicTreeTrunkGeo,
  createReceptionDeskGeo,
  createRibbedDrumGeo,
  createSkywayDeckGeo,
  createWheelGeometry,
  mergePartsSafe,
  normalizeGeo,
} from './proceduralGeometry';
import type { ProceduralMaterialLibrary } from './proceduralTextures';

export const CHUNK_SIZE = 64;
const MAX_CHUNKS = 49; // 7x7 Desktop max
const MAX_LOCAL_LIGHTS = 6;

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface WalkableSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  /** Optional linear ramp along X or Z for lobby mezzanine stairs/ramps */
  rampAxis?: 'x' | 'z';
  rampYStart?: number;
  rampYEnd?: number;
}

export type DistrictId = 'downtown' | 'park' | 'harbor';

export const DISTRICT_INFO: Record<DistrictId, { name: string; color: string; mapTint: string }> = {
  downtown: { name: 'Pusat Kota Neo', color: '#38bdf8', mapTint: 'rgba(148, 163, 184, 0.25)' },
  park: { name: 'Taman Kota Hijau', color: '#4ade80', mapTint: 'rgba(34, 197, 94, 0.26)' },
  harbor: { name: 'Dermaga & Industri', color: '#fb923c', mapTint: 'rgba(249, 115, 22, 0.24)' },
};

export interface RadarBuildingRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  archetype: number;
  district?: DistrictId;
}

interface PropTransform {
  x: number;
  y: number;
  z: number;
  ry: number;
  sx: number;
  sy: number;
  sz: number;
  tint?: number;
}

interface LightAnchor {
  x: number;
  y: number;
  z: number;
  colorHex: number;
  intensity: number;
}

interface CityChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  colliders: AABB[];
  surfaces: WalkableSurface[];
  radarRects: RadarBuildingRect[];
  shadowCasters: THREE.Mesh[];
  lamps: PropTransform[];
  bollards: PropTransform[];
  gratings: PropTransform[];
  shelters: PropTransform[];
  acUnits: PropTransform[];
  antennas: PropTransform[];
  canopies: PropTransform[];
  holoSigns: PropTransform[];
  trees: PropTransform[];
  bushes: PropTransform[];
  barriers: PropTransform[];
  containers: PropTransform[];
  wrecks: PropTransform[];
  drums: PropTransform[];
  sandbags: PropTransform[];
  lightAnchors: LightAnchor[];
}

interface SharedGeometryPool {
  unitBox: THREE.BufferGeometry;
  unitPlane: THREE.BufferGeometry;
  unitCylinder12: THREE.BufferGeometry;
  unitPier: THREE.BufferGeometry;
  unitTaper4: THREE.BufferGeometry;
  unitDome: THREE.BufferGeometry;
  unitRing: THREE.BufferGeometry;
  chamferUnitBox: THREE.BufferGeometry;
  skywayDeckGeo: THREE.BufferGeometry;
  archTunnelGeo: THREE.BufferGeometry;
  receptionDeskGeo: THREE.BufferGeometry;
  dispose: () => void;
}

function applyBoxUVs(geo: THREE.BufferGeometry, w: number, h: number, d: number, tileW = 18, tileH = 32) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.5) {
      uv.setXY(i, (px * w) / tileW + 0.5, (pz * d) / tileW + 0.5);
    } else if (nx > 0.5) {
      uv.setXY(i, (pz * d) / tileW + 0.5, (py * h) / tileH + 0.5);
    } else {
      uv.setXY(i, (px * w) / tileW + 0.5, (py * h) / tileH + 0.5);
    }
  }
  uv.needsUpdate = true;
}

function createSharedGeometryPool(): SharedGeometryPool {
  const unitBox = normalizeGeo(new THREE.BoxGeometry(1, 1, 1));
  const rawPlane = new THREE.PlaneGeometry(1, 1);
  rawPlane.rotateX(-Math.PI / 2);
  const unitPlane = normalizeGeo(rawPlane);
  // 16-sided smooth cylinder for Cylindrical Spire archetype
  const unitCylinder12 = normalizeGeo(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 16));
  // Round cylindrical structural corner pier (eliminates square corner columns)
  const unitPier = normalizeGeo(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 8));
  // Tapered beveled octagonal frustum for Neo-Brutalist Arcology
  const rawTaper = new THREE.CylinderGeometry(0.38, 0.68, 1.0, 8);
  rawTaper.rotateY(Math.PI / 8);
  const unitTaper4 = normalizeGeo(rawTaper);
  // Smooth radar dome
  const unitDome = normalizeGeo(new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2));
  // Torus ring collar & tubular balcony rail
  const rawRing = new THREE.TorusGeometry(0.52, 0.032, 7, 22);
  rawRing.rotateX(Math.PI / 2);
  const unitRing = normalizeGeo(rawRing);
  // Rounded beveled octagonal building body (replaces boxy cubes!)
  const chamferUnitBox = createOctagonUnitGeo(0.14);
  // Multi-level infrastructure geometries (reused across all chunks)
  const skywayDeckGeo = createSkywayDeckGeo(CHUNK_SIZE, 7.6, 1.25);
  const archTunnelGeo = createArchTunnelVaultGeo(8.2, 10.6, 22.0);
  const receptionDeskGeo = createReceptionDeskGeo();

  return {
    unitBox,
    unitPlane,
    unitCylinder12,
    unitPier,
    unitTaper4,
    unitDome,
    unitRing,
    chamferUnitBox,
    skywayDeckGeo,
    archTunnelGeo,
    receptionDeskGeo,
    dispose: () => {
      unitBox.dispose();
      unitPlane.dispose();
      unitCylinder12.dispose();
      unitPier.dispose();
      unitTaper4.dispose();
      unitDome.dispose();
      unitRing.dispose();
      chamferUnitBox.dispose();
      skywayDeckGeo.dispose();
      archTunnelGeo.dispose();
      receptionDeskGeo.dispose();
    },
  };
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergePartsSafe(parts);
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class InfiniteCityManager {
  private scene: THREE.Scene;
  private materials: ProceduralMaterialLibrary;
  private sharedPool: SharedGeometryPool;
  private chunks = new Map<string, CityChunk>();
  private colliderPool: AABB[] = [];
  private lastCenterCx = Number.NaN;
  private lastCenterCz = Number.NaN;

  private chunkRadius: number;
  private castBuildingShadow: boolean;
  private showFullExoskeleton: boolean;
  private instancesDirty = false;

  // Global GPU InstancedMesh Pools for street furniture & architectural details
  private instancedMeshes: THREE.InstancedMesh[] = [];
  private instancedGeos: THREE.BufferGeometry[] = [];

  private lampPoleInst!: THREE.InstancedMesh;
  private lampLensInst!: THREE.InstancedMesh;
  private lampShaftInst!: THREE.InstancedMesh;
  private lampPoolInst!: THREE.InstancedMesh;
  private bollardBodyInst!: THREE.InstancedMesh;
  private bollardGlowInst!: THREE.InstancedMesh;
  private gratingInst!: THREE.InstancedMesh;
  private shelterFrameInst!: THREE.InstancedMesh;
  private shelterGlassInst!: THREE.InstancedMesh;
  private shelterScreenInst!: THREE.InstancedMesh;
  private acUnitInst!: THREE.InstancedMesh;
  private antennaFrameInst!: THREE.InstancedMesh;
  private antennaBeaconInst!: THREE.InstancedMesh;
  private canopyFrameInst!: THREE.InstancedMesh;
  private canopyGlassInst!: THREE.InstancedMesh;
  private canopyGlowInst!: THREE.InstancedMesh;
  private canopyPoolInst!: THREE.InstancedMesh;
  private holoBracketInst!: THREE.InstancedMesh;
  private holoBladeInsts: THREE.InstancedMesh[] = [];

  // Tactical Cover & Natural Vegetation InstancedMesh Pools
  private treeTrunkInst!: THREE.InstancedMesh;
  private treeCanopyInst!: THREE.InstancedMesh;
  private bushInst!: THREE.InstancedMesh;
  private barrierInst!: THREE.InstancedMesh;
  private containerInst!: THREE.InstancedMesh;
  private wreckInst!: THREE.InstancedMesh;
  private drumInst!: THREE.InstancedMesh;
  private sandbagInst!: THREE.InstancedMesh;

  private localLights: THREE.PointLight[] = [];
  private activeLocalLightCount = MAX_LOCAL_LIGHTS;
  private allAnchors: LightAnchor[] = [];
  private lastLightUpdateX = Number.NaN;
  private lastLightUpdateZ = Number.NaN;
  private lastLightNightScale = Number.NaN;

  constructor(
    scene: THREE.Scene,
    materials: ProceduralMaterialLibrary,
    initialRadius = 3,
    initialCastBuildingShadow = true,
    initialShowFullExoskeleton = true,
    initialLocalLightCount = 6
  ) {
    this.scene = scene;
    this.materials = materials;
    this.sharedPool = createSharedGeometryPool();
    this.chunkRadius = initialRadius;
    this.castBuildingShadow = initialCastBuildingShadow;
    this.showFullExoskeleton = initialShowFullExoskeleton;
    this.activeLocalLightCount = THREE.MathUtils.clamp(initialLocalLightCount, 0, MAX_LOCAL_LIGHTS);

    this.initInstancedPools();
    this.initLocalLightRig();
  }

  private createPoolMesh(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    maxCount: number,
    castShadow = false,
    receiveShadow = false
  ): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    this.scene.add(mesh);
    this.instancedMeshes.push(mesh);
    this.instancedGeos.push(geo);
    return mesh;
  }

  private initInstancedPools() {
    // 1. Curved Gooseneck Modern Street Lamps (TubeGeometry + lathe base + sculpted luminaire hood)
    const lampCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 3.8, 0),
      new THREE.Vector3(0.14, 4.95, 0),
      new THREE.Vector3(0.75, 5.55, 0),
      new THREE.Vector3(1.58, 5.46, 0),
    ]);
    const armGeo = new THREE.TubeGeometry(lampCurve, 14, 0.09, 8, false);
    const basePlinth = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.28, 0),
        new THREE.Vector2(0.24, 0.18),
        new THREE.Vector2(0.18, 0.65),
        new THREE.Vector2(0.11, 0.92),
      ],
      10
    );
    const hoodGeo = new THREE.CylinderGeometry(0.26, 0.42, 0.18, 12);
    hoodGeo.scale(1.65, 1.0, 0.85);
    hoodGeo.translate(1.58, 5.5, 0);
    const lampCollar = new THREE.CylinderGeometry(0.12, 0.14, 0.55, 10);
    lampCollar.translate(0, 1.65, 0);
    this.lampPoleInst = this.createPoolMesh(
      mergeParts([armGeo, basePlinth, hoodGeo, lampCollar]),
      this.materials.lampPoleMaterial,
      MAX_CHUNKS * 4,
      true,
      true
    );

    const lensGeo = new THREE.SphereGeometry(0.26, 10, 6);
    lensGeo.scale(1.4, 0.25, 0.72);
    lensGeo.translate(1.58, 5.4, 0);
    this.lampLensInst = this.createPoolMesh(lensGeo, this.materials.emissiveMaterials.warmWhite, MAX_CHUNKS * 4);

    const shaftGeo = new THREE.CylinderGeometry(0.28, 2.35, 5.2, 10, 1, true);
    shaftGeo.translate(1.58, 2.75, 0);
    this.lampShaftInst = this.createPoolMesh(shaftGeo, this.materials.lightShaftMaterial, MAX_CHUNKS * 4);

    const poolGeo = new THREE.CircleGeometry(2.8, 16);
    poolGeo.rotateX(-Math.PI / 2);
    poolGeo.translate(1.58, 0.045, 0);
    this.lampPoolInst = this.createPoolMesh(poolGeo, this.materials.glowPoolMaterial, MAX_CHUNKS * 4);

    // 2. Sculpted Lathe Corner Bollards (rounded dome cap)
    const bollardGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.17, 0),
        new THREE.Vector2(0.14, 0.1),
        new THREE.Vector2(0.125, 0.72),
        new THREE.Vector2(0.135, 0.88),
        new THREE.Vector2(0.1, 0.96),
        new THREE.Vector2(0, 1.0),
      ],
      12
    );
    this.bollardBodyInst = this.createPoolMesh(normalizeGeo(bollardGeo), this.materials.darkTrimMaterial, MAX_CHUNKS * 8, true, true);

    const bGlow = new THREE.TorusGeometry(0.125, 0.025, 6, 12);
    bGlow.rotateX(Math.PI / 2);
    bGlow.translate(0, 0.78, 0);
    this.bollardGlowInst = this.createPoolMesh(normalizeGeo(bGlow), this.materials.emissiveMaterials.cyan, MAX_CHUNKS * 8);

    // 3. Storm-Drain Gratings (beveled flat frame)
    const grateGeo = createOctagonUnitGeo(0.08);
    grateGeo.scale(0.75, 0.03, 1.8);
    grateGeo.translate(0, 0.015, 0);
    this.gratingInst = this.createPoolMesh(grateGeo, this.materials.gratingMaterial, MAX_CHUNKS * 8, false, true);

    // 4. Curved-Roof Transit Shelters (TubeGeometry arches + rounded bench)
    const sArch1 = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.92, 0, -2.0),
        new THREE.Vector3(-0.92, 2.45, -2.0),
        new THREE.Vector3(-0.35, 2.86, -2.0),
        new THREE.Vector3(0.88, 2.74, -2.0),
      ]),
      12,
      0.08,
      7,
      false
    );
    const sArch2 = sArch1.clone();
    sArch2.translate(0, 0, 4.0);
    const sBeam = new THREE.CylinderGeometry(0.06, 0.06, 4.1, 8);
    sBeam.rotateX(Math.PI / 2);
    sBeam.translate(0.84, 2.73, 0);
    const benchSeat = new THREE.CylinderGeometry(0.24, 0.24, 3.1, 8);
    benchSeat.rotateX(Math.PI / 2);
    benchSeat.scale(1.25, 0.35, 1.0);
    benchSeat.translate(-0.35, 0.52, 0);
    const leg1 = new THREE.CylinderGeometry(0.055, 0.07, 0.52, 6);
    leg1.translate(-0.35, 0.26, -1.2);
    const leg2 = leg1.clone();
    leg2.translate(0, 0, 2.4);
    this.shelterFrameInst = this.createPoolMesh(
      mergeParts([sArch1, sArch2, sBeam, benchSeat, leg1, leg2]),
      this.materials.darkTrimMaterial,
      MAX_CHUNKS,
      true,
      true
    );

    const gRoofShape = new THREE.Shape();
    gRoofShape.moveTo(-0.92, 2.42);
    gRoofShape.quadraticCurveTo(-0.25, 2.96, 0.92, 2.74);
    gRoofShape.lineTo(0.92, 2.68);
    gRoofShape.quadraticCurveTo(-0.25, 2.9, -0.86, 2.42);
    gRoofShape.closePath();
    const gRoof = new THREE.ExtrudeGeometry(gRoofShape, { depth: 4.1, bevelEnabled: false, curveSegments: 8 });
    gRoof.translate(0, 0, -2.05);
    this.shelterGlassInst = this.createPoolMesh(normalizeGeo(gRoof), this.materials.glassCanopyMaterial, MAX_CHUNKS);

    const shScreen = new THREE.CylinderGeometry(0.04, 0.04, 3.6, 6);
    shScreen.rotateX(Math.PI / 2);
    shScreen.translate(0.15, 2.68, 0);
    this.shelterScreenInst = this.createPoolMesh(normalizeGeo(shScreen), this.materials.emissiveMaterials.cyan, MAX_CHUNKS);

    // 5. Cylindrical Rooftop AC / Chiller Units
    const acBase = createOctagonUnitGeo(0.18);
    acBase.scale(1.85, 0.95, 1.25);
    acBase.translate(0, 0.475, 0);
    const acFan = new THREE.TorusGeometry(0.36, 0.075, 6, 12);
    acFan.rotateX(Math.PI / 2);
    acFan.translate(-0.4, 1.0, 0);
    const acFan2 = acFan.clone();
    acFan2.translate(0.8, 0, 0);
    this.acUnitInst = this.createPoolMesh(mergeParts([acBase, acFan, acFan2]), this.materials.darkTrimMaterial, MAX_CHUNKS * 10);

    // 6. Tubular Tapered Lattice Communication Masts
    const antParts: THREE.BufferGeometry[] = [];
    for (let c = 0; c < 4; c++) {
      const ang = (c * Math.PI) / 2 + Math.PI / 4;
      const leg = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(ang) * 0.52, 0, Math.sin(ang) * 0.52),
          new THREE.Vector3(Math.cos(ang) * 0.22, 1.05, Math.sin(ang) * 0.22),
        ]),
        4,
        0.045,
        6,
        false
      );
      antParts.push(leg);
    }
    for (let lvl = 0; lvl < 4; lvl++) {
      const ly = 0.2 + lvl * 0.22;
      const ring = new THREE.TorusGeometry(0.45 - lvl * 0.075, 0.025, 5, 12);
      ring.rotateX(Math.PI / 2);
      ring.translate(0, ly, 0);
      antParts.push(ring);
    }
    const needle = new THREE.CylinderGeometry(0.022, 0.048, 0.42, 8);
    needle.translate(0, 1.2, 0);
    antParts.push(needle);
    this.antennaFrameInst = this.createPoolMesh(mergeParts(antParts), this.materials.lampPoleMaterial, MAX_CHUNKS * 4);

    const bTip = new THREE.SphereGeometry(0.24, 10, 8);
    this.antennaBeaconInst = this.createPoolMesh(bTip, this.materials.emissiveMaterials.beaconRed, MAX_CHUNKS * 4);

    // 7. Curved Arched Ground-Level Entrance Canopies (TubeGeometry arch + cylindrical columns)
    const archCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.7, 0, 2.35),
      new THREE.Vector3(-2.7, 3.45, 2.35),
      new THREE.Vector3(-2.7, 4.18, 1.4),
      new THREE.Vector3(-2.7, 4.35, 0.0),
    ]);
    const archCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.7, 0, 2.35),
      new THREE.Vector3(2.7, 3.45, 2.35),
      new THREE.Vector3(2.7, 4.18, 1.4),
      new THREE.Vector3(2.7, 4.35, 0.0),
    ]);
    const archFront = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.75, 3.48, 2.38),
      new THREE.Vector3(0, 4.08, 2.52),
      new THREE.Vector3(2.75, 3.48, 2.38),
    ]);
    this.canopyFrameInst = this.createPoolMesh(
      mergeParts([
        new THREE.TubeGeometry(archCurveL, 10, 0.1, 7, false),
        new THREE.TubeGeometry(archCurveR, 10, 0.1, 7, false),
        new THREE.TubeGeometry(archFront, 12, 0.11, 7, false),
      ]),
      this.materials.darkTrimMaterial,
      MAX_CHUNKS * 4,
      true,
      true
    );

    const cVaultShape = new THREE.Shape();
    cVaultShape.moveTo(-2.7, 3.46);
    cVaultShape.quadraticCurveTo(0, 4.1, 2.7, 3.46);
    cVaultShape.lineTo(2.7, 3.38);
    cVaultShape.quadraticCurveTo(0, 4.02, -2.7, 3.38);
    cVaultShape.closePath();
    const cGlass = new THREE.ExtrudeGeometry(cVaultShape, { depth: 2.5, bevelEnabled: false, curveSegments: 10 });
    this.canopyGlassInst = this.createPoolMesh(normalizeGeo(cGlass), this.materials.glassCanopyMaterial, MAX_CHUNKS * 4);

    const cStrip = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.5, 3.42, 2.42),
        new THREE.Vector3(0, 3.98, 2.55),
        new THREE.Vector3(2.5, 3.42, 2.42),
      ]),
      10,
      0.045,
      6,
      false
    );
    this.canopyGlowInst = this.createPoolMesh(normalizeGeo(cStrip), this.materials.emissiveMaterials.warmWhite, MAX_CHUNKS * 4);

    const cPool = new THREE.CircleGeometry(3.4, 16);
    cPool.rotateX(-Math.PI / 2);
    cPool.translate(0, 0.21, 1.9);
    this.canopyPoolInst = this.createPoolMesh(cPool, this.materials.glowPoolMaterial, MAX_CHUNKS * 4);

    // 8. Projecting 3D Rounded Tubular Hologram Sign Brackets
    const signFrame = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.1, 2.66, 0),
        new THREE.Vector3(1.74, 2.66, 0),
        new THREE.Vector3(1.74, -2.66, 0),
        new THREE.Vector3(0.1, -2.66, 0),
        new THREE.Vector3(0.1, 2.66, 0),
      ]),
      24,
      0.075,
      6,
      true
    );
    const strutT = new THREE.CylinderGeometry(0.055, 0.055, 0.68, 6);
    strutT.rotateZ(Math.PI / 2);
    strutT.translate(-0.22, 2.2, 0);
    const strutB = strutT.clone();
    strutB.translate(0, -4.4, 0);
    this.holoBracketInst = this.createPoolMesh(
      mergeParts([signFrame, strutT, strutB]),
      this.materials.darkTrimMaterial,
      MAX_CHUNKS * 5
    );

    for (let v = 0; v < 3; v++) {
      const bladeGeo = new THREE.PlaneGeometry(1.48, 5.1);
      bladeGeo.translate(0.93, 0, 0);
      this.holoBladeInsts.push(this.createPoolMesh(bladeGeo, this.materials.holoSignMaterials[v], MAX_CHUNKS * 5));
    }

    // 9. Organic Curved Olive Trees (CatmullRomCurve3 TubeGeometry trunk/branches + vertex-displaced IcosahedronGeometry canopy)
    this.treeTrunkInst = this.createPoolMesh(
      createOrganicTreeTrunkGeo(),
      this.materials.barkMaterial,
      MAX_CHUNKS * 4,
      true,
      true
    );
    this.treeCanopyInst = this.createPoolMesh(
      createOrganicTreeCanopyGeo(),
      this.materials.foliageMaterial,
      MAX_CHUNKS * 4,
      true,
      true
    );

    // 10. Organic Displaced Olive/Dry Scrubby Bushes
    const b1 = createOrganicBlob(0.72, 1, 0.22, 2.1, 1.25, 0.72, 1.08);
    b1.translate(0, 0.36, 0);
    const b2 = createOrganicBlob(0.54, 1, 0.24, 5.4, 1.08, 0.78, 1.05);
    b2.translate(0.58, 0.28, 0.2);
    const b3 = createOrganicBlob(0.45, 1, 0.2, 8.2, 1.1, 0.68, 1.1);
    b3.translate(-0.46, 0.24, -0.22);
    this.bushInst = this.createPoolMesh(
      mergeParts([b1, b2, b3]),
      this.materials.bushMaterial,
      MAX_CHUNKS * 4,
      true,
      true
    );

    // 11. Beveled Concrete Jersey Road Barriers
    const jShape = new THREE.Shape();
    jShape.moveTo(-0.34, 0);
    jShape.lineTo(0.34, 0);
    jShape.lineTo(0.28, 0.22);
    jShape.lineTo(0.14, 0.92);
    jShape.quadraticCurveTo(0, 0.96, -0.14, 0.92);
    jShape.lineTo(-0.28, 0.22);
    jShape.closePath();
    const jGeo = new THREE.ExtrudeGeometry(jShape, {
      depth: 2.52,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.025,
      bevelSegments: 2,
      curveSegments: 4,
    });
    jGeo.center();
    jGeo.translate(0, 0.48, 0);
    this.barrierInst = this.createPoolMesh(
      normalizeGeo(jGeo),
      this.materials.curbMaterial,
      MAX_CHUNKS * 4,
      true,
      true
    );

    // 12. Rusted Corrugated Shipping Containers (rounded chamfered hull + cylinder corrugation ribs)
    this.containerInst = this.createPoolMesh(
      createCorrugatedContainerGeo(2.45, 2.55, 6.0),
      this.materials.containerMaterial,
      MAX_CHUNKS,
      true,
      true
    );

    // 13. Wrecked Rusted Curved Civilian Cars (bezier fastback body + lathe wheels!)
    const wHull = createCurvedCarBodyGeo(4.2, 1.38, 1.72, false);
    wHull.translate(0, 0.24, 0);
    const { tire: wTire } = createWheelGeometry(0.34, 0.24, 10);
    const ww1 = wTire.clone(); ww1.translate(-0.88, 0.34, 1.15);
    const ww2 = wTire.clone(); ww2.translate(0.88, 0.34, 1.15);
    const ww3 = wTire.clone(); ww3.translate(-0.88, 0.34, -1.15);
    const ww4 = wTire.clone(); ww4.translate(0.88, 0.34, -1.15);
    wTire.dispose();
    this.wreckInst = this.createPoolMesh(
      mergeParts([wHull, ww1, ww2, ww3, ww4]),
      this.materials.wreckMaterial,
      MAX_CHUNKS,
      true,
      true
    );

    // 14. Industrial Ribbed Metal Oil Drums (LatheGeometry with protruding rings)
    this.drumInst = this.createPoolMesh(
      createRibbedDrumGeo(0.31, 0.96),
      this.materials.drumMaterial,
      MAX_CHUNKS * 3,
      true,
      true
    );

    // 15. Organic Rounded Sandbag Barricades (displaced pillowy blobs)
    const sbParts: THREE.BufferGeometry[] = [];
    for (let row = 0; row < 3; row++) {
      const count = row === 2 ? 2 : 3;
      for (let col = 0; col < count; col++) {
        const bag = createOrganicBlob(0.36, 1, 0.14, row * 5.2 + col * 2.1, 1.15, 0.42, 0.72);
        bag.translate((col - (count - 1) * 0.5) * 0.76, 0.14 + row * 0.23, (row % 2) * 0.04);
        sbParts.push(bag);
      }
    }
    this.sandbagInst = this.createPoolMesh(
      mergeParts(sbParts),
      this.materials.sandbagMaterial,
      MAX_CHUNKS * 2,
      true,
      true
    );
  }

  private initLocalLightRig() {
    for (let i = 0; i < MAX_LOCAL_LIGHTS; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 26, 2.0);
      light.castShadow = false;
      this.scene.add(light);
      this.localLights.push(light);
    }
  }

  public setLocalLightCount(count: number) {
    this.activeLocalLightCount = THREE.MathUtils.clamp(count, 0, MAX_LOCAL_LIGHTS);
    for (let i = this.activeLocalLightCount; i < this.localLights.length; i++) {
      this.localLights[i].intensity = 0;
    }
    this.lastLightUpdateX = Number.NaN;
    this.lastLightUpdateZ = Number.NaN;
  }

  public updateLocalLights(playerPos: THREE.Vector3, nightFactor = 1.0) {
    if (this.activeLocalLightCount <= 0 || this.allAnchors.length === 0) return;

    const nightScale = 0.22 + 0.78 * THREE.MathUtils.clamp(nightFactor, 0, 1);
    if (
      Math.abs(playerPos.x - this.lastLightUpdateX) < 3 &&
      Math.abs(playerPos.z - this.lastLightUpdateZ) < 3 &&
      Math.abs(nightScale - this.lastLightNightScale) < 0.04
    ) {
      return;
    }
    this.lastLightUpdateX = playerPos.x;
    this.lastLightUpdateZ = playerPos.z;
    this.lastLightNightScale = nightScale;

    const chosen: { anchor: LightAnchor; distSq: number }[] = [];
    for (let i = 0; i < this.allAnchors.length; i++) {
      const a = this.allAnchors[i];
      const dx = a.x - playerPos.x;
      const dz = a.z - playerPos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 72 * 72) continue;

      if (chosen.length < this.activeLocalLightCount) {
        chosen.push({ anchor: a, distSq });
        chosen.sort((u, v) => u.distSq - v.distSq);
      } else if (distSq < chosen[chosen.length - 1].distSq) {
        chosen[chosen.length - 1] = { anchor: a, distSq };
        chosen.sort((u, v) => u.distSq - v.distSq);
      }
    }

    for (let i = 0; i < this.localLights.length; i++) {
      const light = this.localLights[i];
      if (i < chosen.length) {
        const { anchor, distSq } = chosen[i];
        const fade = THREE.MathUtils.clamp(1.0 - Math.sqrt(distSq) / 72, 0.2, 1.0);
        light.position.set(anchor.x, anchor.y, anchor.z);
        light.color.setHex(anchor.colorHex);
        light.intensity = anchor.intensity * fade * nightScale;
      } else {
        light.intensity = 0;
      }
    }
  }

  private getKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private acquireCollider(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    maxY: number,
    minY = 0
  ): AABB {
    const box = this.colliderPool.pop() ?? { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };
    box.minX = minX;
    box.maxX = maxX;
    box.minY = minY;
    box.maxY = maxY;
    box.minZ = minZ;
    box.maxZ = maxZ;
    return box;
  }

  private releaseChunk(chunk: CityChunk) {
    this.scene.remove(chunk.group);
    while (chunk.group.children.length > 0) {
      const child = chunk.group.children[chunk.group.children.length - 1];
      chunk.group.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
      }
    }
    for (let i = 0; i < chunk.colliders.length; i++) {
      this.colliderPool.push(chunk.colliders[i]);
    }
    chunk.colliders.length = 0;
    chunk.surfaces.length = 0;
    chunk.radarRects.length = 0;
    chunk.shadowCasters.length = 0;
  }

  public setConfig(
    chunkRadius: number,
    castBuildingShadow: boolean,
    showFullExoskeleton: boolean,
    localLightCount: number,
    playerX: number,
    playerZ: number
  ) {
    const radiusChanged = this.chunkRadius !== chunkRadius;
    const shadowChanged = this.castBuildingShadow !== castBuildingShadow;
    const exoChanged = this.showFullExoskeleton !== showFullExoskeleton;

    this.chunkRadius = chunkRadius;
    this.castBuildingShadow = castBuildingShadow;
    this.showFullExoskeleton = showFullExoskeleton;
    this.setLocalLightCount(localLightCount);

    if (shadowChanged) {
      for (const chunk of this.chunks.values()) {
        for (let i = 0; i < chunk.shadowCasters.length; i++) {
          chunk.shadowCasters[i].castShadow = castBuildingShadow;
        }
      }
    }

    if (exoChanged) {
      for (const chunk of this.chunks.values()) {
        this.releaseChunk(chunk);
      }
      this.chunks.clear();
      this.lastCenterCx = Number.NaN;
      this.lastCenterCz = Number.NaN;
      this.update(playerX, playerZ);
    } else if (radiusChanged) {
      this.lastCenterCx = Number.NaN;
      this.lastCenterCz = Number.NaN;
      this.update(playerX, playerZ);
    }
  }

  public getActiveChunkCount(): number {
    return this.chunks.size;
  }

  /**
   * Returns nearby building footprints for the 2D Mini-Map Radar.
   */
  public getNearbyBuildingRects(px: number, pz: number, out: RadarBuildingRect[]) {
    out.length = 0;
    const cx = Math.floor((px + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const cz = Math.floor((pz + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const chunk = this.chunks.get(this.getKey(cx + dx, cz + dz));
        if (!chunk) continue;
        for (let i = 0; i < chunk.radarRects.length; i++) {
          out.push(chunk.radarRects[i]);
        }
      }
    }
  }

  public getAllLoadedBuildingRects(out: RadarBuildingRect[]) {
    out.length = 0;
    for (const chunk of this.chunks.values()) {
      for (let i = 0; i < chunk.radarRects.length; i++) {
        out.push(chunk.radarRects[i]);
      }
    }
  }

  public static getDistrictAtChunk(cx: number, cz: number): DistrictId {
    if ((cx === 0 && cz === 0) || (cx === 0 && cz === -1)) return 'downtown';
    const zx = Math.floor((cx + 1) / 2);
    const zz = Math.floor((cz + 1) / 2);
    const h = hash2D(zx, zz, 4242);
    if (h < 0.30) return 'park';
    if (h < 0.58) return 'harbor';
    return 'downtown';
  }

  public getDistrictAt(x: number, z: number): { id: DistrictId; name: string; color: string } {
    const { cx, cz } = this.getChunkCoords(x, z);
    const id = InfiniteCityManager.getDistrictAtChunk(cx, cz);
    const info = DISTRICT_INFO[id];
    return { id, name: info.name, color: info.color };
  }

  public update(playerX: number, playerZ: number) {
    const cx = Math.floor((playerX + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const cz = Math.floor((playerZ + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    if (cx === this.lastCenterCx && cz === this.lastCenterCz) return;
    this.lastCenterCx = cx;
    this.lastCenterCz = cz;

    const r = this.chunkRadius;
    for (const [key, chunk] of this.chunks.entries()) {
      if (Math.abs(chunk.cx - cx) > r || Math.abs(chunk.cz - cz) > r) {
        this.releaseChunk(chunk);
        this.chunks.delete(key);
        this.instancesDirty = true;
      }
    }

    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const ncx = cx + dx;
        const ncz = cz + dz;
        const key = this.getKey(ncx, ncz);
        if (!this.chunks.has(key)) {
          const chunk = this.buildChunk(ncx, ncz);
          this.chunks.set(key, chunk);
          this.scene.add(chunk.group);
          this.instancesDirty = true;
        }
      }
    }

    if (this.instancesDirty) {
      this.rebuildGlobalInstances();
      this.instancesDirty = false;
      this.lastLightUpdateX = Number.NaN;
      this.lastLightUpdateZ = Number.NaN;
    }
  }

  private setInstTransform(mesh: THREE.InstancedMesh, idx: number, p: PropTransform) {
    _dummy.position.set(p.x, p.y, p.z);
    _dummy.rotation.set(0, p.ry, 0);
    _dummy.scale.set(p.sx, p.sy, p.sz);
    _dummy.updateMatrix();
    mesh.setMatrixAt(idx, _dummy.matrix);
  }

  private rebuildGlobalInstances() {
    let lampI = 0;
    let bollardI = 0;
    let grateI = 0;
    let shelterI = 0;
    let acI = 0;
    let antI = 0;
    let canI = 0;
    let holoBrI = 0;
    const holoBladeCounts = [0, 0, 0];
    let treeI = 0, bushI = 0, barI = 0, contI = 0, wreckI = 0, drumI = 0, sbI = 0;
    this.allAnchors.length = 0;
    const paletteHex = [0x22d3ee, 0xf59e0b, 0xe879f9, 0xfff1d6];

    for (const chunk of this.chunks.values()) {
      for (const p of chunk.lamps) {
        if (lampI >= this.lampPoleInst.instanceMatrix.count) break;
        this.setInstTransform(this.lampPoleInst, lampI, p);
        this.setInstTransform(this.lampLensInst, lampI, p);
        this.setInstTransform(this.lampShaftInst, lampI, p);
        this.setInstTransform(this.lampPoolInst, lampI, p);
        _color.setHex(p.tint === 1 ? 0xffc88a : 0xdff5ff);
        this.lampShaftInst.setColorAt(lampI, _color);
        this.lampPoolInst.setColorAt(lampI, _color);
        lampI++;
      }
      for (const p of chunk.bollards) {
        if (bollardI >= this.bollardBodyInst.instanceMatrix.count) break;
        this.setInstTransform(this.bollardBodyInst, bollardI, p);
        this.setInstTransform(this.bollardGlowInst, bollardI, p);
        bollardI++;
      }
      for (const p of chunk.gratings) {
        if (grateI >= this.gratingInst.instanceMatrix.count) break;
        this.setInstTransform(this.gratingInst, grateI, p);
        grateI++;
      }
      for (const p of chunk.shelters) {
        if (shelterI >= this.shelterFrameInst.instanceMatrix.count) break;
        this.setInstTransform(this.shelterFrameInst, shelterI, p);
        this.setInstTransform(this.shelterGlassInst, shelterI, p);
        this.setInstTransform(this.shelterScreenInst, shelterI, p);
        shelterI++;
      }
      for (const p of chunk.acUnits) {
        if (acI >= this.acUnitInst.instanceMatrix.count) break;
        this.setInstTransform(this.acUnitInst, acI, p);
        acI++;
      }
      for (const p of chunk.antennas) {
        if (antI >= this.antennaFrameInst.instanceMatrix.count) break;
        this.setInstTransform(this.antennaFrameInst, antI, p);
        _dummy.position.set(p.x, p.y + 1.38 * p.sy, p.z);
        _dummy.rotation.set(0, p.ry, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.antennaBeaconInst.setMatrixAt(antI, _dummy.matrix);
        antI++;
      }
      for (const p of chunk.canopies) {
        if (canI >= this.canopyFrameInst.instanceMatrix.count) break;
        this.setInstTransform(this.canopyFrameInst, canI, p);
        this.setInstTransform(this.canopyGlassInst, canI, p);
        this.setInstTransform(this.canopyGlowInst, canI, p);
        this.setInstTransform(this.canopyPoolInst, canI, p);
        _color.setHex(paletteHex[p.tint ?? 3]);
        this.canopyPoolInst.setColorAt(canI, _color);
        canI++;
      }
      for (const p of chunk.holoSigns) {
        if (holoBrI >= this.holoBracketInst.instanceMatrix.count) break;
        this.setInstTransform(this.holoBracketInst, holoBrI, p);
        holoBrI++;

        const v = (p.tint ?? 0) % 3;
        const bMesh = this.holoBladeInsts[v];
        const bIdx = holoBladeCounts[v];
        if (bIdx < bMesh.instanceMatrix.count) {
          this.setInstTransform(bMesh, bIdx, p);
          holoBladeCounts[v] = bIdx + 1;
        }
      }
      for (const p of chunk.trees) {
        if (treeI >= this.treeTrunkInst.instanceMatrix.count) break;
        this.setInstTransform(this.treeTrunkInst, treeI, p);
        this.setInstTransform(this.treeCanopyInst, treeI, p);
        treeI++;
      }
      for (const p of chunk.bushes) {
        if (bushI >= this.bushInst.instanceMatrix.count) break;
        this.setInstTransform(this.bushInst, bushI, p);
        bushI++;
      }
      for (const p of chunk.barriers) {
        if (barI >= this.barrierInst.instanceMatrix.count) break;
        this.setInstTransform(this.barrierInst, barI, p);
        barI++;
      }
      for (const p of chunk.containers) {
        if (contI >= this.containerInst.instanceMatrix.count) break;
        this.setInstTransform(this.containerInst, contI, p);
        contI++;
      }
      for (const p of chunk.wrecks) {
        if (wreckI >= this.wreckInst.instanceMatrix.count) break;
        this.setInstTransform(this.wreckInst, wreckI, p);
        wreckI++;
      }
      for (const p of chunk.drums) {
        if (drumI >= this.drumInst.instanceMatrix.count) break;
        this.setInstTransform(this.drumInst, drumI, p);
        drumI++;
      }
      for (const p of chunk.sandbags) {
        if (sbI >= this.sandbagInst.instanceMatrix.count) break;
        this.setInstTransform(this.sandbagInst, sbI, p);
        sbI++;
      }
      for (let i = 0; i < chunk.lightAnchors.length; i++) {
        this.allAnchors.push(chunk.lightAnchors[i]);
      }
    }

    this.treeTrunkInst.count = treeI;
    this.treeCanopyInst.count = treeI;
    this.bushInst.count = bushI;
    this.barrierInst.count = barI;
    this.containerInst.count = contI;
    this.wreckInst.count = wreckI;
    this.drumInst.count = drumI;
    this.sandbagInst.count = sbI;

    this.lampPoleInst.count = lampI;
    this.lampLensInst.count = lampI;
    this.lampShaftInst.count = lampI;
    this.lampPoolInst.count = lampI;
    if (this.lampShaftInst.instanceColor) this.lampShaftInst.instanceColor.needsUpdate = true;
    if (this.lampPoolInst.instanceColor) this.lampPoolInst.instanceColor.needsUpdate = true;

    this.bollardBodyInst.count = bollardI;
    this.bollardGlowInst.count = bollardI;
    this.gratingInst.count = grateI;

    this.shelterFrameInst.count = shelterI;
    this.shelterGlassInst.count = shelterI;
    this.shelterScreenInst.count = shelterI;

    this.acUnitInst.count = acI;
    this.antennaFrameInst.count = antI;
    this.antennaBeaconInst.count = antI;

    this.canopyFrameInst.count = canI;
    this.canopyGlassInst.count = canI;
    this.canopyGlowInst.count = canI;
    this.canopyPoolInst.count = canI;
    if (this.canopyPoolInst.instanceColor) this.canopyPoolInst.instanceColor.needsUpdate = true;

    this.holoBracketInst.count = holoBrI;
    for (let v = 0; v < 3; v++) {
      this.holoBladeInsts[v].count = holoBladeCounts[v];
      this.holoBladeInsts[v].instanceMatrix.needsUpdate = true;
    }

    for (const m of this.instancedMeshes) {
      m.instanceMatrix.needsUpdate = true;
    }
  }

  private pushBox(
    bucket: THREE.BufferGeometry[],
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    scaleFacadeUV = false
  ) {
    const geo = this.sharedPool.unitBox.clone();
    if (scaleFacadeUV) applyBoxUVs(geo, w, h, d);
    geo.scale(w, h, d);
    geo.translate(x, y, z);
    bucket.push(geo);
  }

  private pushChamferBox(
    bucket: THREE.BufferGeometry[],
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    scaleFacadeUV = false
  ) {
    const geo = this.sharedPool.chamferUnitBox.clone();
    if (scaleFacadeUV) applyBoxUVs(geo, w, h, d);
    geo.scale(w, h, d);
    geo.translate(x, y, z);
    bucket.push(geo);
  }

  private pushCylinder12(
    bucket: THREE.BufferGeometry[],
    radius: number,
    h: number,
    x: number,
    y: number,
    z: number,
    scaleFacadeUV = false
  ) {
    const geo = this.sharedPool.unitCylinder12.clone();
    if (scaleFacadeUV) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * (radius / 5.5), uv.getY(i) * (h / 32));
      }
      uv.needsUpdate = true;
    }
    geo.scale(radius * 2, h, radius * 2);
    geo.translate(x, y, z);
    bucket.push(geo);
  }

  private pushTaper4(
    bucket: THREE.BufferGeometry[],
    baseSize: number,
    h: number,
    x: number,
    y: number,
    z: number,
    scaleFacadeUV = false
  ) {
    const geo = this.sharedPool.unitTaper4.clone();
    if (scaleFacadeUV) applyBoxUVs(geo, baseSize, h, baseSize, 16, 26);
    geo.scale(baseSize, h, baseSize);
    geo.translate(x, y, z);
    bucket.push(geo);
  }

  private pushRing(
    bucket: THREE.BufferGeometry[],
    radius: number,
    x: number,
    y: number,
    z: number
  ) {
    const geo = this.sharedPool.unitRing.clone();
    geo.scale(radius * 2, radius * 0.8 + 0.5, radius * 2);
    geo.translate(x, y, z);
    bucket.push(geo);
  }

  private pushDome(
    bucket: THREE.BufferGeometry[],
    radius: number,
    h: number,
    x: number,
    y: number,
    z: number
  ) {
    const geo = this.sharedPool.unitDome.clone();
    geo.scale(radius * 2, h * 2, radius * 2);
    geo.translate(x, y, z);
    bucket.push(geo);
  }

  private pushPlane(
    bucket: THREE.BufferGeometry[],
    w: number,
    d: number,
    x: number,
    y: number,
    z: number,
    uvRepeatX = 1,
    uvRepeatY = 1
  ) {
    const geo = this.sharedPool.unitPlane.clone();
    geo.scale(w, 1, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uvRepeatX, uv.getY(i) * uvRepeatY);
    }
    uv.needsUpdate = true;
    geo.translate(x, y, z);
    bucket.push(geo);
  }

  private buildParapetRim(
    bucket: THREE.BufferGeometry[],
    w: number,
    d: number,
    yBase: number,
    h: number,
    thickness: number,
    cx: number,
    cz: number
  ) {
    // Tubular balcony/parapet railings + beveled corner caps
    const py = yBase + h * 0.5;
    const rad = Math.min(w, d) * 0.5;
    this.pushRing(bucket, rad * 0.96, cx, yBase + h * 0.85, cz);
    const hw = w * 0.44;
    const hd = d * 0.44;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = this.sharedPool.unitPier.clone();
        post.scale(thickness, h, thickness);
        post.translate(cx + sx * hw, py, cz + sz * hd);
        bucket.push(post);
      }
    }
  }

  private buildExoskeleton(
    trimBucket: THREE.BufferGeometry[],
    bw: number,
    bd: number,
    yStart: number,
    shaftH: number,
    qx: number,
    qz: number,
    fullDetail: boolean
  ) {
    const midY = yStart + shaftH * 0.5;
    const hw = bw * 0.46;
    const hd = bd * 0.46;

    // Cylindrical steel corner structural piers
    const pierD = 0.68;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pier = this.sharedPool.unitPier.clone();
        pier.scale(pierD, shaftH, pierD);
        pier.translate(qx + sx * hw, midY, qz + sz * hd);
        trimBucket.push(pier);
      }
    }

    const beltStep = fullDetail ? 7.2 : 12.5;
    const numBelts = Math.max(1, Math.floor(shaftH / beltStep));
    for (let i = 1; i <= numBelts; i++) {
      const by = yStart + (shaftH * i) / (numBelts + 1);
      // Projecting horizontal floor spandrel fins
      this.pushChamferBox(trimBucket, bw + 0.62, 0.36, bd + 0.62, qx, by, qz);
    }

    if (fullDetail) {
      const ribD = 0.42;
      for (const frac of [-0.3, 0, 0.3]) {
        for (const sign of [-1, 1]) {
          const rZ = this.sharedPool.unitPier.clone();
          rZ.scale(ribD, shaftH, ribD);
          rZ.translate(qx + bw * frac, midY, qz + sign * (bd * 0.5 + 0.16));
          trimBucket.push(rZ);
          const rX = this.sharedPool.unitPier.clone();
          rX.scale(ribD, shaftH, ribD);
          rX.translate(qx + sign * (bw * 0.5 + 0.16), midY, qz + bd * frac);
          trimBucket.push(rX);
        }
      }
    }
  }

  private buildChunk(cx: number, cz: number): CityChunk {
    const key = this.getKey(cx, cz);
    const group = new THREE.Group();
    const worldOffsetX = cx * CHUNK_SIZE;
    const worldOffsetZ = cz * CHUNK_SIZE;
    group.position.set(worldOffsetX, 0, worldOffsetZ);

    const colliders: AABB[] = [];
    const surfaces: WalkableSurface[] = [];
    const radarRects: RadarBuildingRect[] = [];
    const shadowCasters: THREE.Mesh[] = [];
    const lamps: PropTransform[] = [];
    const bollards: PropTransform[] = [];
    const gratings: PropTransform[] = [];
    const shelters: PropTransform[] = [];
    const acUnits: PropTransform[] = [];
    const antennas: PropTransform[] = [];
    const canopies: PropTransform[] = [];
    const holoSigns: PropTransform[] = [];
    const trees: PropTransform[] = [];
    const bushes: PropTransform[] = [];
    const barriers: PropTransform[] = [];
    const containers: PropTransform[] = [];
    const wrecks: PropTransform[] = [];
    const drums: PropTransform[] = [];
    const sandbags: PropTransform[] = [];
    const lightAnchors: LightAnchor[] = [];

    const seedVal = Math.floor(hash2D(cx, cz, 9001) * 0x7fffffff);
    const rng = mulberry32(seedVal);
    const district = InfiniteCityManager.getDistrictAtChunk(cx, cz);

    const roadZBucket: THREE.BufferGeometry[] = [];
    const roadXBucket: THREE.BufferGeometry[] = [];
    const sidewalkBucket: THREE.BufferGeometry[] = [];
    const curbBucket: THREE.BufferGeometry[] = [];
    const facadeBuckets: THREE.BufferGeometry[][] = [[], [], [], []];
    const trimBucket: THREE.BufferGeometry[] = [];
    const marbleBucket: THREE.BufferGeometry[] = [];
    const glassBucket: THREE.BufferGeometry[] = [];
    const helipadBucket: THREE.BufferGeometry[] = [];
    const cyanBucket: THREE.BufferGeometry[] = [];
    const amberBucket: THREE.BufferGeometry[] = [];
    const magentaBucket: THREE.BufferGeometry[] = [];
    const warmWhiteBucket: THREE.BufferGeometry[] = [];

    // 1. Roads
    this.pushPlane(roadZBucket, 16, 64, 0, 0.0, 0, 1, 4);
    this.pushPlane(roadXBucket, 24, 16, -20, 0.01, 0, 1.5, 1);
    this.pushPlane(roadXBucket, 24, 16, 20, 0.01, 0, 1.5, 1);

    // Crosswalk bars & center avenue lane dashes
    for (let s = -5.5; s <= 5.5; s += 2.2) {
      this.pushBox(warmWhiteBucket, 1.1, 0.02, 2.2, s, 0.02, -9.2);
      this.pushBox(warmWhiteBucket, 1.1, 0.02, 2.2, s, 0.02, 9.2);
      this.pushBox(warmWhiteBucket, 2.2, 0.02, 1.1, -9.2, 0.02, s);
      this.pushBox(warmWhiteBucket, 2.2, 0.02, 1.1, 9.2, 0.02, s);
    }
    for (const dPos of [-28, -22, -16, 16, 22, 28]) {
      this.pushBox(amberBucket, 0.18, 0.02, 2.6, 0, 0.02, dPos);
      this.pushBox(amberBucket, 2.6, 0.02, 0.18, dPos, 0.02, 0);
    }

    const quadrants: [number, number][] = [
      [-20, -20],
      [20, -20],
      [-20, 20],
      [20, 20],
    ];
    const neonBuckets = [cyanBucket, amberBucket, magentaBucket];
    const neonHex = [0x22d3ee, 0xf59e0b, 0xe879f9];
    const baseY = 0.18;

    for (let q = 0; q < 4; q++) {
      const [qx, qz] = quadrants[q];
      const sxSign = qx < 0 ? 1 : -1;
      const szSign = qz < 0 ? 1 : -1;

      // Sidewalk & cracked concrete curbs
      this.pushBox(sidewalkBucket, 23.4, baseY, 23.4, qx - sxSign * 0.3, baseY * 0.5, qz - szSign * 0.3);
      this.pushBox(curbBucket, 0.62, 0.22, 24.0, qx + sxSign * 11.72, 0.11, qz);
      this.pushBox(curbBucket, 23.4, 0.22, 0.62, qx - sxSign * 0.3, 0.11, qz + szSign * 11.72);

      const curbTintIdx = Math.floor(rng() * neonBuckets.length);
      this.pushBox(neonBuckets[curbTintIdx], 0.08, 0.05, 5.2, qx + sxSign * 11.98, 0.22, qz + szSign * 8.4);
      this.pushBox(neonBuckets[curbTintIdx], 5.2, 0.05, 0.08, qx + sxSign * 8.4, 0.22, qz + szSign * 11.98);

      // Storm-drain metallic gratings
      gratings.push({
        x: worldOffsetX + qx + sxSign * 12.42,
        y: 0.005,
        z: worldOffsetZ + qz + szSign * 4.6,
        ry: 0,
        sx: 1,
        sy: 1,
        sz: 1,
      });
      gratings.push({
        x: worldOffsetX + qx + sxSign * 4.6,
        y: 0.005,
        z: worldOffsetZ + qz + szSign * 12.42,
        ry: Math.PI / 2,
        sx: 1,
        sy: 1,
        sz: 1,
      });

      // Glowing bollards
      bollards.push({
        x: worldOffsetX + qx + sxSign * 11.15,
        y: baseY,
        z: worldOffsetZ + qz + szSign * 11.15,
        ry: 0,
        sx: 1,
        sy: 1,
        sz: 1,
      });
      bollards.push({
        x: worldOffsetX + qx + sxSign * 11.15,
        y: baseY,
        z: worldOffsetZ + qz + szSign * 9.0,
        ry: 0,
        sx: 1,
        sy: 1,
        sz: 1,
      });

      // Curved street lamp
      const lampLocalX = qx + sxSign * 11.2;
      const lampLocalZ = qz + szSign * 3.8;
      lamps.push({
        x: worldOffsetX + lampLocalX,
        y: baseY,
        z: worldOffsetZ + lampLocalZ,
        ry: sxSign > 0 ? 0 : Math.PI,
        sx: 1,
        sy: 1,
        sz: 1,
        tint: q % 3 === 0 ? 1 : 0,
      });

      if (q === 0 || q === 3) {
        lightAnchors.push({
          x: worldOffsetX + lampLocalX + sxSign * 1.4,
          y: 4.8,
          z: worldOffsetZ + lampLocalZ,
          colorHex: q === 0 ? 0xffd29a : 0x67e8f9,
          intensity: 11,
        });
      }

      if (q === 1) {
        shelters.push({
          x: worldOffsetX + qx + sxSign * 9.9,
          y: baseY,
          z: worldOffsetZ + qz + szSign * 1.2,
          ry: sxSign > 0 ? 0 : Math.PI,
          sx: 1,
          sy: 1,
          sz: 1,
        });
      }

      // Layered Olive Tree & Dry Shrub along sidewalk corners (natural PUBG streetscape)
      const treeX = worldOffsetX + qx + sxSign * 10.6;
      const treeZ = worldOffsetZ + qz - szSign * 6.8;
      trees.push({
        x: treeX,
        y: baseY,
        z: treeZ,
        ry: rng() * Math.PI * 2,
        sx: 0.85 + rng() * 0.35,
        sy: 0.85 + rng() * 0.42,
        sz: 0.85 + rng() * 0.35,
      });
      bushes.push({
        x: treeX - sxSign * 0.9,
        y: baseY,
        z: treeZ + szSign * 1.6,
        ry: rng() * Math.PI * 2,
        sx: 0.8 + rng() * 0.45,
        sy: 0.8 + rng() * 0.35,
        sz: 0.8 + rng() * 0.45,
      });

      // Jersey concrete barriers guarding intersection approaches (with real cover collider!)
      const bX = qx + sxSign * 13.4;
      const bZ = qz + szSign * 8.2;
      barriers.push({
        x: worldOffsetX + bX,
        y: 0.01,
        z: worldOffsetZ + bZ,
        ry: (rng() - 0.5) * 0.14,
        sx: 1,
        sy: 1,
        sz: 1,
      });
      colliders.push(
        this.acquireCollider(
          worldOffsetX + bX - 0.42,
          worldOffsetX + bX + 0.42,
          worldOffsetZ + bZ - 1.35,
          worldOffsetZ + bZ + 1.35,
          1.2
        )
      );

      // Rusted corrugated shipping container & drums along wide roadside bay (1 per chunk)
      if (q === 2) {
        const cX = qx + sxSign * 14.4;
        const cZ = qz - szSign * 3.0;
        containers.push({
          x: worldOffsetX + cX,
          y: 0.01,
          z: worldOffsetZ + cZ,
          ry: 0.06,
          sx: 1,
          sy: 1,
          sz: 1,
        });
        colliders.push(
          this.acquireCollider(
            worldOffsetX + cX - 1.35,
            worldOffsetX + cX + 1.35,
            worldOffsetZ + cZ - 3.1,
            worldOffsetZ + cZ + 3.1,
            2.8
          )
        );
        for (let k = 0; k < 3; k++) {
          drums.push({
            x: worldOffsetX + cX - sxSign * 1.4,
            y: 0.01,
            z: worldOffsetZ + cZ + (k - 1) * 0.78 + 3.8,
            ry: 0,
            sx: 1,
            sy: 1,
            sz: 1,
          });
        }
      }

      // Wrecked rusted civilian car shell as tactical road cover (1 per chunk, offset safely from spawn center)
      if (q === 3 && (cx !== 0 || cz !== 0)) {
        const wX = qx + sxSign * 14.2;
        const wZ = qz - szSign * 2.5;
        wrecks.push({
          x: worldOffsetX + wX,
          y: 0.01,
          z: worldOffsetZ + wZ,
          ry: 0.25 + (rng() - 0.5) * 0.2,
          sx: 1,
          sy: 1,
          sz: 1,
        });
        colliders.push(
          this.acquireCollider(
            worldOffsetX + wX - 1.1,
            worldOffsetX + wX + 1.1,
            worldOffsetZ + wZ - 2.1,
            worldOffsetZ + wZ + 2.1,
            1.6
          )
        );
      }

      // Stacked sandbag barricades at two intersection corners per chunk
      if (q === 0 || q === 2) {
        const sbX = qx + sxSign * 10.6;
        const sbZ = qz + szSign * 10.4;
        sandbags.push({
          x: worldOffsetX + sbX,
          y: baseY,
          z: worldOffsetZ + sbZ,
          ry: q === 0 ? Math.PI / 4 : -Math.PI / 4,
          sx: 1,
          sy: 1,
          sz: 1,
        });
      }

      // District-specific props & archetype weighting
      if (district === 'park' && (q === 1 || q === 3)) {
        // Open landscaped Central Park Plaza with extra trees, bushes & marble gazebo!
        this.pushBox(marbleBucket, 15.5, 0.12, 15.5, qx, baseY + 0.06, qz);
        this.pushChamferBox(trimBucket, 6.4, 0.35, 6.4, qx, baseY + 4.1, qz);
        this.pushChamferBox(cyanBucket, 6.6, 0.12, 6.6, qx, baseY + 4.28, qz);
        for (const sx of [-2.4, 2.4]) {
          for (const sz of [-2.4, 2.4]) {
            const pCol = this.sharedPool.unitCylinder12.clone();
            pCol.scale(0.42, 4.0, 0.42);
            pCol.translate(qx + sx, baseY + 2.0, qz + sz);
            marbleBucket.push(pCol);
            colliders.push(
              this.acquireCollider(
                worldOffsetX + qx + sx - 0.3,
                worldOffsetX + qx + sx + 0.3,
                worldOffsetZ + qz + sz - 0.3,
                worldOffsetZ + qz + sz + 0.3,
                baseY + 4.2,
                baseY
              )
            );
          }
        }
        for (const [tx, tz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) {
          trees.push({
            x: worldOffsetX + qx + tx,
            y: baseY + 0.12,
            z: worldOffsetZ + qz + tz,
            ry: rng() * Math.PI * 2,
            sx: 1.05 + rng() * 0.35,
            sy: 1.05 + rng() * 0.35,
            sz: 1.05 + rng() * 0.35,
          });
          bushes.push({
            x: worldOffsetX + qx + tx * 0.72,
            y: baseY + 0.12,
            z: worldOffsetZ + qz + tz * 0.72,
            ry: rng() * Math.PI * 2,
            sx: 1.0,
            sy: 0.95,
            sz: 1.0,
          });
        }
        radarRects.push({
          minX: worldOffsetX + qx - 8.0,
          maxX: worldOffsetX + qx + 8.0,
          minZ: worldOffsetZ + qz - 8.0,
          maxZ: worldOffsetZ + qz + 8.0,
          archetype: -1,
          district,
        });
        continue;
      }

      if (district === 'harbor' && q === 3) {
        // Cargo Yard: double stacked shipping containers & industrial drums!
        for (const side of [-4.2, 4.2]) {
          containers.push({
            x: worldOffsetX + qx + side,
            y: baseY,
            z: worldOffsetZ + qz,
            ry: Math.PI / 2,
            sx: 1.15,
            sy: 1.15,
            sz: 1.15,
          });
          colliders.push(
            this.acquireCollider(
              worldOffsetX + qx + side - 3.4,
              worldOffsetX + qx + side + 3.4,
              worldOffsetZ + qz - 1.5,
              worldOffsetZ + qz + 1.5,
              baseY + 3.2,
              baseY
            )
          );
        }
        drums.push({
          x: worldOffsetX + qx,
          y: baseY,
          z: worldOffsetZ + qz + 4.8,
          ry: 0,
          sx: 1.1,
          sy: 1.1,
          sz: 1.1,
        });
      }

      // Deterministic 5-Archetype Selection (ensure rich city variety right around spawn)
      let archetype: number;
      if (cx === 0 && cz === 0) {
        archetype = q; // A, B, C, D immediately visible at spawn intersection!
      } else if (cx === 0 && cz === -1 && q === 2) {
        archetype = 4; // E Commercial Mall right down the avenue from spawn!
      } else if (district === 'harbor') {
        archetype = rng() < 0.65 ? 4 : 3;
      } else {
        archetype = Math.floor(rng() * 5);
      }

      const accentIdx = Math.floor(rng() * 3);
      const neonBucket = neonBuckets[accentIdx];
      const canopyFaceSign = sxSign;
      let colHalfW = 7.4;
      let colHalfD = 7.4;
      let colHeight = 40;

      if (archetype === 0) {
        // === TIPE A: Corporate Megatower (Walkable 6m Open Glass Lobby + Ramp + Chandelier + Reception + Exoskeleton + Landable Helipad!) ===
        const bw = 14.0 + rng() * 2.0;
        const bd = 14.0 + rng() * 2.0;
        const facadeIdx = rng() < 0.6 ? 0 : 2;
        const totalH = 66 + rng() * 34;
        colHalfW = (bw + 1.6) * 0.5;
        colHalfD = (bd + 1.6) * 0.5;
        colHeight = totalH + 6;

        const podH = 6.2;
        const pw = bw + 1.4;
        const pd = bd + 1.4;
        // Polished marble walkable lobby floor slab (sits slightly above sidewalk)
        this.pushBox(marbleBucket, pw + 0.2, 0.08, pd + 0.2, qx, baseY + 0.04, qz);
        surfaces.push({
          minX: worldOffsetX + qx - pw * 0.5,
          maxX: worldOffsetX + qx + pw * 0.5,
          minZ: worldOffsetZ + qz - pd * 0.5,
          maxZ: worldOffsetZ + qz + pd * 0.5,
          y: baseY + 0.08,
        });

        // Lobby ceiling slab & glowing crown fascia (hollow open ground floor!)
        this.pushChamferBox(trimBucket, pw, 0.55, pd, qx, baseY + podH - 0.28, qz);
        this.pushChamferBox(neonBucket, pw + 0.28, 0.22, pd + 0.28, qx, baseY + podH - 0.14, qz);

        // 4 Cylindrical marble structural corner piers (thin pier colliders only!)
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const pX = qx + sx * (pw * 0.44);
            const pZ = qz + sz * (pd * 0.44);
            const pier = this.sharedPool.unitCylinder12.clone();
            pier.scale(0.92, podH - 0.55, 0.92);
            pier.translate(pX, baseY + (podH - 0.55) * 0.5, pZ);
            marbleBucket.push(pier);
            colliders.push(
              this.acquireCollider(
                worldOffsetX + pX - 0.52,
                worldOffsetX + pX + 0.52,
                worldOffsetZ + pZ - 0.52,
                worldOffsetZ + pZ + 0.52,
                baseY + podH,
                baseY
              )
            );
          }
        }

        // Solid back structural wall opposite entrance + glass side walls leaving entrance WIDE OPEN
        const backX = qx - canopyFaceSign * (pw * 0.46);
        this.pushBox(curbBucket, 0.65, podH - 0.55, pd * 0.88, backX, baseY + (podH - 0.55) * 0.5, qz);
        colliders.push(
          this.acquireCollider(
            worldOffsetX + backX - 0.35,
            worldOffsetX + backX + 0.35,
            worldOffsetZ + qz - pd * 0.45,
            worldOffsetZ + qz + pd * 0.45,
            baseY + podH,
            baseY
          )
        );
        // Side glass walls
        for (const sz of [-1, 1]) {
          this.pushBox(glassBucket, pw * 0.78, podH - 0.7, 0.16, qx, baseY + (podH - 0.55) * 0.5, qz + sz * (pd * 0.45));
        }

        // Curved futuristic reception desk inside lobby + glowing trim arc
        const desk = this.sharedPool.receptionDeskGeo.clone();
        desk.rotateY(canopyFaceSign > 0 ? Math.PI / 2 : -Math.PI / 2);
        desk.translate(qx - canopyFaceSign * 0.6, baseY + 0.08, qz);
        marbleBucket.push(desk);
        const deskRing = this.sharedPool.unitRing.clone();
        deskRing.scale(4.6, 0.5, 4.6);
        deskRing.translate(qx - canopyFaceSign * 0.6, baseY + 1.15, qz);
        cyanBucket.push(deskRing);

        // Modern sculptural pendant chandelier hanging from lobby ceiling
        const chY = baseY + podH - 1.35;
        this.pushRing(warmWhiteBucket, 2.1, qx + canopyFaceSign * 1.4, chY, qz);
        this.pushRing(cyanBucket, 1.35, qx + canopyFaceSign * 1.4, chY - 0.42, qz);
        const chDrop = this.sharedPool.unitPier.clone();
        chDrop.scale(0.08, 1.2, 0.08);
        chDrop.translate(qx + canopyFaceSign * 1.4, chY + 0.58, qz);
        trimBucket.push(chDrop);

        // Mezzanine balcony deck & walkable ramp along back of lobby (y = 3.1m)
        const mezY = baseY + 3.1;
        const mezX = qx - canopyFaceSign * (pw * 0.28);
        this.pushBox(marbleBucket, pw * 0.34, 0.28, pd * 0.82, mezX, mezY - 0.14, qz);
        surfaces.push({
          minX: worldOffsetX + mezX - pw * 0.17,
          maxX: worldOffsetX + mezX + pw * 0.17,
          minZ: worldOffsetZ + qz - pd * 0.41,
          maxZ: worldOffsetZ + qz + pd * 0.41,
          y: mezY,
        });
        // Sloped walkable ramp connecting lobby floor to mezzanine balcony
        const rampGeo = this.sharedPool.unitBox.clone();
        const rampLen = 6.2;
        const rampRise = 3.1;
        const rampSlope = Math.atan2(rampRise, rampLen);
        rampGeo.scale(2.1, 0.2, Math.hypot(rampLen, rampRise));
        rampGeo.rotateX(rampSlope);
        rampGeo.translate(mezX + canopyFaceSign * 1.6, baseY + rampRise * 0.5, qz + 1.2);
        marbleBucket.push(rampGeo);
        surfaces.push({
          minX: worldOffsetX + mezX + canopyFaceSign * 1.6 - 1.15,
          maxX: worldOffsetX + mezX + canopyFaceSign * 1.6 + 1.15,
          minZ: worldOffsetZ + qz + 1.2 - rampLen * 0.5,
          maxZ: worldOffsetZ + qz + 1.2 + rampLen * 0.5,
          y: baseY,
          rampAxis: 'z',
          rampYStart: mezY,
          rampYEnd: baseY + 0.08,
        });

        // Lobby warm interior anchor light
        lightAnchors.push({
          x: worldOffsetX + qx + canopyFaceSign * 1.2,
          y: chY - 0.3,
          z: worldOffsetZ + qz,
          colorHex: 0xffe4b5,
          intensity: 28,
        });

        // Solid tower shaft colliders start ABOVE the open walkable lobby (minY = baseY + podH)
        colliders.push(
          this.acquireCollider(
            worldOffsetX + qx - colHalfW,
            worldOffsetX + qx + colHalfW,
            worldOffsetZ + qz - colHalfD,
            worldOffsetZ + qz + colHalfD,
            colHeight,
            baseY + podH
          )
        );

        const t1H = (totalH - podH) * 0.44;
        const t2H = (totalH - podH) * 0.32;
        const t3H = (totalH - podH) * 0.24;

        let curY = baseY + podH;
        // Tier 1
        this.pushChamferBox(facadeBuckets[facadeIdx], bw, t1H, bd, qx, curY + t1H * 0.5, qz, true);
        this.buildExoskeleton(trimBucket, bw, bd, curY, t1H, qx, qz, this.showFullExoskeleton);
        curY += t1H;
        this.buildParapetRim(trimBucket, bw * 0.96, bd * 0.96, curY, 0.75, 0.35, qx, qz);

        // Tier 2
        const w2 = bw * 0.78;
        const d2 = bd * 0.78;
        this.pushChamferBox(facadeBuckets[facadeIdx], w2, t2H, d2, qx, curY + t2H * 0.5, qz, true);
        this.buildExoskeleton(trimBucket, w2, d2, curY, t2H, qx, qz, this.showFullExoskeleton);
        this.pushChamferBox(neonBucket, w2 + 0.24, 0.22, d2 + 0.24, qx, curY + t2H - 0.2, qz);
        curY += t2H;
        this.buildParapetRim(trimBucket, w2 * 0.96, d2 * 0.96, curY, 0.8, 0.35, qx, qz);

        // Tier 3
        const w3 = bw * 0.56;
        const d3 = bd * 0.56;
        this.pushChamferBox(facadeBuckets[facadeIdx], w3, t3H, d3, qx, curY + t3H * 0.5, qz, true);
        this.pushChamferBox(trimBucket, w3 + 0.4, 0.45, d3 + 0.4, qx, curY + t3H + 0.2, qz);
        curY += t3H + 0.42;

        // Glowing Landable Helipad Crown Decal + Perimeter Neon Ring + HVAC units
        this.pushPlane(helipadBucket, w3 * 0.9, d3 * 0.9, qx, curY + 0.04, qz);
        this.pushRing(cyanBucket, w3 * 0.44, qx, curY + 0.16, qz);
        this.buildParapetRim(trimBucket, w3 * 0.98, d3 * 0.98, curY, 0.82, 0.3, qx, qz);
        surfaces.push({
          minX: worldOffsetX + qx - w3 * 0.48,
          maxX: worldOffsetX + qx + w3 * 0.48,
          minZ: worldOffsetZ + qz - d3 * 0.48,
          maxZ: worldOffsetZ + qz + d3 * 0.48,
          y: curY + 0.04,
        });
        acUnits.push({
          x: worldOffsetX + qx + w3 * 0.28,
          y: curY,
          z: worldOffsetZ + qz + d3 * 0.28,
          ry: 0,
          sx: 0.72,
          sy: 0.82,
          sz: 0.72,
        });

        // Corner antenna mast beside helipad
        antennas.push({
          x: worldOffsetX + qx - w3 * 0.34,
          y: curY,
          z: worldOffsetZ + qz - d3 * 0.34,
          ry: 0.4,
          sx: 0.9,
          sy: 11.5 + rng() * 5.0,
          sz: 0.9,
        });

        canopies.push({
          x: worldOffsetX + qx + canopyFaceSign * (pw * 0.5 - 0.1),
          y: baseY,
          z: worldOffsetZ + qz,
          ry: canopyFaceSign > 0 ? Math.PI / 2 : -Math.PI / 2,
          sx: 1.15,
          sy: 1.05,
          sz: 1.25,
          tint: accentIdx,
        });
      } else if (archetype === 1) {
        // === TIPE B: Twin Skybridge Towers (two parallel slender towers + 2 illuminated glass skybridges) ===
        const totalH = 54 + rng() * 28;
        const facadeIdx = rng() < 0.5 ? 2 : 0;
        const tw = 6.2;
        const td = 12.6 + rng() * 2.0;
        const gap = 3.8;
        const offsetX = tw * 0.5 + gap * 0.5;
        colHalfW = (tw * 2 + gap + 1.0) * 0.5;
        colHalfD = (td + 1.4) * 0.5;
        colHeight = totalH + 4;

        // Shared sleek podium linking both towers at street level
        const podH = 5.0;
        this.pushBox(curbBucket, tw * 2 + gap + 1.2, 0.9, td + 1.4, qx, baseY + 0.45, qz);
        this.pushChamferBox(trimBucket, tw * 2 + gap + 0.8, podH - 0.9, td + 1.0, qx, baseY + 0.9 + (podH - 0.9) * 0.5, qz);
        this.pushChamferBox(neonBucket, tw * 2 + gap + 1.0, 0.2, td + 1.2, qx, baseY + podH - 0.12, qz);

        const shaftH = totalH - podH;
        const startY = baseY + podH;

        for (const side of [-1, 1]) {
          const tx = qx + side * offsetX;
          this.pushChamferBox(facadeBuckets[facadeIdx], tw, shaftH, td, tx, startY + shaftH * 0.5, qz, true);
          this.buildExoskeleton(trimBucket, tw, td, startY, shaftH, tx, qz, this.showFullExoskeleton);
          this.buildParapetRim(trimBucket, tw * 0.95, td * 0.95, startY + shaftH, 0.9, 0.34, tx, qz);
          this.pushBox(neonBucket, 0.18, shaftH * 0.92, 0.18, tx + side * (tw * 0.5), startY + shaftH * 0.5, qz + td * 0.5 - 0.2);

          acUnits.push({
            x: worldOffsetX + tx,
            y: startY + shaftH,
            z: worldOffsetZ + qz - td * 0.18,
            ry: 0,
            sx: 0.9,
            sy: 0.9,
            sz: 0.9,
          });
        }

        // Two Illuminated Glass Skybridges connecting the twin towers (mid-level & upper-level)
        for (const frac of [0.44, 0.78]) {
          const by = startY + shaftH * frac;
          this.pushBox(trimBucket, gap + 0.4, 0.45, 4.4, qx, by - 1.3, qz);
          this.pushBox(trimBucket, gap + 0.4, 0.45, 4.4, qx, by + 1.45, qz);
          this.pushBox(glassBucket, gap + 0.1, 2.35, 4.1, qx, by + 0.07, qz);
          this.pushBox(cyanBucket, gap + 0.15, 0.16, 4.5, qx, by - 1.05, qz);
          this.pushBox(cyanBucket, gap + 0.15, 0.16, 4.5, qx, by + 1.25, qz);
        }

        antennas.push({
          x: worldOffsetX + qx + offsetX,
          y: startY + shaftH,
          z: worldOffsetZ + qz,
          ry: 0,
          sx: 0.8,
          sy: 9.5 + rng() * 4.5,
          sz: 0.8,
        });

        holoSigns.push({
          x: worldOffsetX + qx + canopyFaceSign * colHalfW,
          y: baseY + podH + 10.0,
          z: worldOffsetZ + qz + szSign * 3.2,
          ry: canopyFaceSign > 0 ? 0 : Math.PI,
          sx: 1,
          sy: 1.15,
          sz: 1,
          tint: accentIdx,
        });
      } else if (archetype === 2) {
        // === TIPE C: Neo-Brutalist Arcology (massive tapered trapezoid/pyramid concrete with horizontal glass slits) ===
        const baseSize = 15.8 + rng() * 1.8;
        const totalH = 38 + rng() * 26;
        colHalfW = (baseSize + 1.2) * 0.5;
        colHalfD = (baseSize + 1.2) * 0.5;
        colHeight = totalH + 3;

        // Heavy bunker plinth base
        const plinthH = 4.2;
        this.pushBox(curbBucket, baseSize + 1.0, plinthH, baseSize + 1.0, qx, baseY + plinthH * 0.5, qz);
        this.pushBox(neonBuckets[1], baseSize + 1.12, 0.18, baseSize + 1.12, qx, baseY + plinthH - 0.16, qz);

        // Tapered brutalist concrete pyramid body (facade index 3 = horizontal concrete slits!)
        const bodyH = totalH - plinthH;
        const startY = baseY + plinthH;
        this.pushTaper4(facadeBuckets[3], baseSize, bodyH, qx, startY + bodyH * 0.5, qz, true);

        // Sloping structural buttress ribs on 4 corners & dark horizontal blast bands
        for (const bx of [-1, 1]) {
          for (const bz of [-1, 1]) {
            this.pushBox(trimBucket, 1.15, bodyH * 0.42, 1.15, qx + bx * (baseSize * 0.42), startY + bodyH * 0.21, qz + bz * (baseSize * 0.42));
          }
        }
        this.pushChamferBox(trimBucket, baseSize * 0.72, 1.0, baseSize * 0.72, qx, startY + bodyH * 0.55, qz);
        this.pushChamferBox(amberBucket, baseSize * 0.74, 0.18, baseSize * 0.74, qx, startY + bodyH * 0.55 - 0.52, qz);

        // Crown bunker cap
        const topSize = baseSize * 0.52;
        this.pushChamferBox(trimBucket, topSize, 2.2, topSize, qx, startY + bodyH + 0.9, qz);
        this.pushChamferBox(amberBucket, topSize + 0.24, 0.2, topSize + 0.24, qx, startY + bodyH + 1.9, qz);

        antennas.push({
          x: worldOffsetX + qx,
          y: startY + bodyH + 2.0,
          z: worldOffsetZ + qz,
          ry: 0.78,
          sx: 0.95,
          sy: 8.5 + rng() * 4.5,
          sz: 0.95,
        });

        this.pushBox(warmWhiteBucket, 0.2, 2.8, 4.8, qx + canopyFaceSign * (baseSize * 0.5 + 0.52), baseY + 1.4, qz);
      } else if (archetype === 3) {
        // === TIPE D: Cylindrical Spire (12-sided cylinder, circular neon collars, translucent glass radar dome) ===
        const radius = 6.6 + rng() * 1.4;
        const totalH = 48 + rng() * 34;
        colHalfW = radius + 0.8;
        colHalfD = radius + 0.8;
        colHeight = totalH + 6;

        // Circular stepped podium base
        const podH = 4.6;
        this.pushCylinder12(curbBucket, radius + 1.0, 1.1, qx, baseY + 0.55, qz);
        this.pushCylinder12(trimBucket, radius + 0.65, podH - 1.1, qx, baseY + 1.1 + (podH - 1.1) * 0.5, qz);
        this.pushRing(neonBucket, radius + 0.72, qx, baseY + podH - 0.1, qz);

        const shaftH = totalH - podH;
        const startY = baseY + podH;
        const facadeIdx = rng() < 0.55 ? 1 : 0; // Brushed dark copper or corporate blue glass!
        this.pushCylinder12(facadeBuckets[facadeIdx], radius, shaftH, qx, startY + shaftH * 0.5, qz, true);

        // Glowing circular neon collars wrapping cylinder at regular heights
        const ringCount = 4;
        for (let rIdx = 1; rIdx <= ringCount; rIdx++) {
          const ry = startY + (shaftH * rIdx) / (ringCount + 0.5);
          this.pushRing(neonBucket, radius + 0.22, qx, ry, qz);
        }

        // Upper tapered steel crown & translucent cyan radar dome
        const crownY = startY + shaftH;
        this.pushCylinder12(trimBucket, radius * 0.94, 1.4, qx, crownY + 0.7, qz);
        this.pushRing(cyanBucket, radius * 0.96, qx, crownY + 1.4, qz);
        this.pushDome(glassBucket, radius * 0.78, radius * 0.62, qx, crownY + 1.35, qz);

        // Radar dish mast piercing the center of dome
        antennas.push({
          x: worldOffsetX + qx,
          y: crownY + radius * 0.55,
          z: worldOffsetZ + qz,
          ry: 0,
          sx: 0.75,
          sy: 9.0 + rng() * 5.0,
          sz: 0.75,
        });

        holoSigns.push({
          x: worldOffsetX + qx + canopyFaceSign * (radius + 0.15),
          y: baseY + podH + 8.0,
          z: worldOffsetZ + qz,
          ry: canopyFaceSign > 0 ? 0 : Math.PI,
          sx: 1,
          sy: 1.0,
          sz: 1,
          tint: (q + 2) % 3,
        });
      } else {
        // === TIPE E: Commercial Plaza & Neon Mall (3-5 low wide stories, canopy overhangs, large billboard hologram) ===
        const bw = 17.6 + rng() * 1.6;
        const bd = 17.2 + rng() * 1.8;
        const mallH = 13.5 + rng() * 7.5; // 3-5 stories
        colHalfW = (bw + 0.6) * 0.5;
        colHalfD = (bd + 0.6) * 0.5;
        colHeight = mallH + 3;

        const facadeIdx = rng() < 0.5 ? 1 : 2;
        this.pushBox(curbBucket, bw + 0.4, 0.85, bd + 0.4, qx, baseY + 0.425, qz);
        this.pushChamferBox(facadeBuckets[facadeIdx], bw, mallH - 0.85, bd, qx, baseY + 0.85 + (mallH - 0.85) * 0.5, qz, true);

        // Bright horizontal storefront glow ribbon all around plaza
        this.pushChamferBox(neonBucket, bw + 0.3, 0.35, bd + 0.3, qx, baseY + 4.4, qz);
        this.pushChamferBox(magentaBucket, bw + 0.25, 0.26, bd + 0.25, qx, baseY + mallH - 0.35, qz);
        this.buildParapetRim(trimBucket, bw * 0.98, bd * 0.98, baseY + mallH, 1.0, 0.45, qx, qz);

        // Oversized roof AC bank
        for (let k = -1; k <= 1; k++) {
          acUnits.push({
            x: worldOffsetX + qx + k * 4.2,
            y: baseY + mallH,
            z: worldOffsetZ + qz - 2.4,
            ry: 0,
            sx: 1.25,
            sy: 1.15,
            sz: 1.25,
          });
        }

        // Large panoramic rooftop/facade hologram billboard (scaled holo sign!)
        holoSigns.push({
          x: worldOffsetX + qx + canopyFaceSign * (bw * 0.5 + 0.1),
          y: baseY + mallH - 1.2,
          z: worldOffsetZ + qz,
          ry: canopyFaceSign > 0 ? Math.PI / 2 : -Math.PI / 2,
          sx: 2.8,
          sy: 1.35,
          sz: 1.0,
          tint: (q + 1) % 3,
        });

        // Wide double glass entrance canopy
        canopies.push({
          x: worldOffsetX + qx + canopyFaceSign * (bw * 0.5 - 0.1),
          y: baseY,
          z: worldOffsetZ + qz - 3.2,
          ry: canopyFaceSign > 0 ? Math.PI / 2 : -Math.PI / 2,
          sx: 1.15,
          sy: 1,
          sz: 1.1,
          tint: accentIdx,
        });
        canopies.push({
          x: worldOffsetX + qx + canopyFaceSign * (bw * 0.5 - 0.1),
          y: baseY,
          z: worldOffsetZ + qz + 3.2,
          ry: canopyFaceSign > 0 ? Math.PI / 2 : -Math.PI / 2,
          sx: 1.15,
          sy: 1,
          sz: 1.1,
          tint: (accentIdx + 1) % 3,
        });
        this.pushBox(warmWhiteBucket, 0.2, 3.2, 10.6, qx + canopyFaceSign * (bw * 0.5 + 0.02), baseY + 1.6, qz);
      }

      if (q === 1 || q === 2) {
        lightAnchors.push({
          x: worldOffsetX + qx + canopyFaceSign * (colHalfW + 1.6),
          y: 3.2,
          z: worldOffsetZ + qz,
          colorHex: neonHex[accentIdx],
          intensity: 10,
        });
      }

      // World-space collider (Archetype A handles lobby-carved colliders above!) & mini-map footprint
      const minX = worldOffsetX + qx - colHalfW;
      const maxX = worldOffsetX + qx + colHalfW;
      const minZ = worldOffsetZ + qz - colHalfD;
      const maxZ = worldOffsetZ + qz + colHalfD;
      if (archetype !== 0) {
        colliders.push(this.acquireCollider(minX, maxX, minZ, maxZ, colHeight, 0));
      }
      radarRects.push({ minX, maxX, minZ, maxZ, archetype, district });
    }

    // === MULTI-LEVEL INFRASTRUCTURE: ELEVATED SKYWAYS (12m & 28m) ===
    // 1. E-W Elevated Skyway at y = 12m (runs cleanly down the East-West avenue corridor!)
    if (Math.abs(cz + 1) % 2 === 0) {
      const sy = 12.0;
      const deck = this.sharedPool.skywayDeckGeo.clone();
      deck.translate(0, sy, 0);
      curbBucket.push(deck);
      // Translucent glass side guardrails & glowing cyan lane guide strips
      for (const side of [-3.65, 3.65]) {
        this.pushBox(glassBucket, CHUNK_SIZE, 1.15, 0.16, 0, sy + 0.58, side);
        this.pushBox(cyanBucket, CHUNK_SIZE, 0.12, 0.14, 0, sy + 1.16, side);
        this.pushBox(amberBucket, CHUNK_SIZE, 0.14, 0.2, 0, sy - 1.05, side * 0.85);
      }
      // Cylindrical concrete support piers dropping down to sidewalk edges (leaving road completely open!)
      for (const px of [-24, 24]) {
        for (const pz of [-9.4, 9.4]) {
          const pier = this.sharedPool.unitCylinder12.clone();
          pier.scale(1.15, sy - 0.8, 1.15);
          pier.translate(px, (sy - 0.8) * 0.5, pz);
          curbBucket.push(pier);
          colliders.push(
            this.acquireCollider(
              worldOffsetX + px - 0.65,
              worldOffsetX + px + 0.65,
              worldOffsetZ + pz - 0.65,
              worldOffsetZ + pz + 0.65,
              sy,
              0
            )
          );
        }
      }
      colliders.push(
        this.acquireCollider(
          worldOffsetX - CHUNK_SIZE * 0.5,
          worldOffsetX + CHUNK_SIZE * 0.5,
          worldOffsetZ - 3.85,
          worldOffsetZ + 3.85,
          sy + 0.1,
          sy - 1.3
        )
      );
      surfaces.push({
        minX: worldOffsetX - CHUNK_SIZE * 0.5,
        maxX: worldOffsetX + CHUNK_SIZE * 0.5,
        minZ: worldOffsetZ - 3.7,
        maxZ: worldOffsetZ + 3.7,
        y: sy,
      });
    }

    // 2. N-S High Skyway Overpass at y = 28m (crossing dramatically above the avenue!)
    if (Math.abs(cx) % 2 === 0 && (cx !== 0 || cz !== 0)) {
      const sy = 28.0;
      const deck = this.sharedPool.skywayDeckGeo.clone();
      deck.rotateY(Math.PI / 2);
      deck.translate(0, sy, 0);
      trimBucket.push(deck);
      for (const side of [-3.65, 3.65]) {
        this.pushBox(glassBucket, 0.16, 1.25, CHUNK_SIZE, side, sy + 0.62, 0);
        this.pushBox(amberBucket, 0.16, 0.14, CHUNK_SIZE, side, sy + 1.25, 0);
        this.pushBox(cyanBucket, 0.2, 0.14, CHUNK_SIZE, side * 0.85, sy - 1.05, 0);
      }
      for (const px of [-9.4, 9.4]) {
        for (const pz of [-24, 24]) {
          const pier = this.sharedPool.unitCylinder12.clone();
          pier.scale(1.1, sy - 0.8, 1.1);
          pier.translate(px, (sy - 0.8) * 0.5, pz);
          curbBucket.push(pier);
          colliders.push(
            this.acquireCollider(
              worldOffsetX + px - 0.62,
              worldOffsetX + px + 0.62,
              worldOffsetZ + pz - 0.62,
              worldOffsetZ + pz + 0.62,
              sy,
              0
            )
          );
        }
      }
      colliders.push(
        this.acquireCollider(
          worldOffsetX - 3.85,
          worldOffsetX + 3.85,
          worldOffsetZ - CHUNK_SIZE * 0.5,
          worldOffsetZ + CHUNK_SIZE * 0.5,
          sy + 0.1,
          sy - 1.3
        )
      );
      surfaces.push({
        minX: worldOffsetX - 3.7,
        maxX: worldOffsetX + 3.7,
        minZ: worldOffsetZ - CHUNK_SIZE * 0.5,
        maxZ: worldOffsetZ + CHUNK_SIZE * 0.5,
        y: sy,
      });
    }

    // === URBAN ARCH TUNNEL / UNDERPASS ===
    // Placed along the North-South avenue right down sightline from spawn (cz === -1, cx % 2 === 0)
    if (cz % 2 !== 0 && Math.abs(cx) % 2 === 0) {
      const tz = -19.5;
      const arch = this.sharedPool.archTunnelGeo.clone();
      arch.translate(0, 0, tz);
      curbBucket.push(arch);
      // Glowing recessed tunnel ceiling light strips reflecting on wet asphalt
      for (const lxOff of [-3.2, 0, 3.2]) {
        this.pushBox(warmWhiteBucket, 0.35, 0.14, 19.5, lxOff, 10.65, tz);
      }
      // Subtle cyan portal rim markers
      this.pushBox(cyanBucket, 18.0, 0.22, 0.25, 0, 11.1, tz + 11.05);
      this.pushBox(cyanBucket, 18.0, 0.22, 0.25, 0, 11.1, tz - 11.05);

      // Hollow side-wall colliders + arched roof slab collider (leaves 16.4m wide × 10.6m tall bore wide open!)
      for (const sx of [-1, 1]) {
        colliders.push(
          this.acquireCollider(
            worldOffsetX + sx * 9.4 - 1.25,
            worldOffsetX + sx * 9.4 + 1.25,
            worldOffsetZ + tz - 11.0,
            worldOffsetZ + tz + 11.0,
            11.4,
            0
          )
        );
      }
      colliders.push(
        this.acquireCollider(
          worldOffsetX - 10.6,
          worldOffsetX + 10.6,
          worldOffsetZ + tz - 11.0,
          worldOffsetZ + tz + 11.0,
          11.4,
          9.4
        )
      );
      surfaces.push({
        minX: worldOffsetX - 10.4,
        maxX: worldOffsetX + 10.4,
        minZ: worldOffsetZ + tz - 10.8,
        maxZ: worldOffsetZ + tz + 10.8,
        y: 11.4,
      });
    }

    const flushBucket = (
      bucket: THREE.BufferGeometry[],
      mat: THREE.Material,
      isBuildingShadowCaster: boolean,
      receiveShadow: boolean
    ) => {
      if (bucket.length === 0) return;
      const merged = mergeGeometries(bucket, false);
      for (let i = 0; i < bucket.length; i++) bucket[i].dispose();
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = isBuildingShadowCaster && this.castBuildingShadow;
      mesh.receiveShadow = receiveShadow;
      if (isBuildingShadowCaster) shadowCasters.push(mesh);
      group.add(mesh);
    };

    flushBucket(roadZBucket, this.materials.roadMaterial, false, true);
    flushBucket(roadXBucket, this.materials.roadCrossMaterial, false, true);
    flushBucket(sidewalkBucket, this.materials.sidewalkMaterial, false, true);
    flushBucket(curbBucket, this.materials.curbMaterial, true, true);
    flushBucket(marbleBucket, this.materials.lobbyMarbleMaterial, true, true);

    for (let i = 0; i < 4; i++) {
      flushBucket(facadeBuckets[i], this.materials.buildingFacades[i], true, true);
    }

    flushBucket(trimBucket, this.materials.darkTrimMaterial, true, true);
    flushBucket(glassBucket, this.materials.radarDomeMaterial, false, false);
    flushBucket(helipadBucket, this.materials.helipadMaterial, false, false);
    flushBucket(cyanBucket, this.materials.emissiveMaterials.cyan, false, false);
    flushBucket(amberBucket, this.materials.emissiveMaterials.amber, false, false);
    flushBucket(magentaBucket, this.materials.emissiveMaterials.magenta, false, false);
    flushBucket(warmWhiteBucket, this.materials.emissiveMaterials.warmWhite, false, false);

    return {
      key,
      cx,
      cz,
      group,
      colliders,
      surfaces,
      radarRects,
      shadowCasters,
      lamps,
      bollards,
      gratings,
      shelters,
      acUnits,
      antennas,
      canopies,
      holoSigns,
      trees,
      bushes,
      barriers,
      containers,
      wrecks,
      drums,
      sandbags,
      lightAnchors,
    };
  }

  /**
   * Returns highest walkable / landable surface beneath (x, z) at or below (currentY + stepMargin).
   * Supports roads, sidewalks, open lobby floors, mezzanine ramps, skyway decks, tunnel roofs & rooftop helipads.
   */
  public getSurfaceHeight(x: number, z: number, currentY: number, stepMargin = 0.9): number {
    const lx = ((x + CHUNK_SIZE * 0.5) % CHUNK_SIZE + CHUNK_SIZE) % CHUNK_SIZE - CHUNK_SIZE * 0.5;
    const lz = ((z + CHUNK_SIZE * 0.5) % CHUNK_SIZE + CHUNK_SIZE) % CHUNK_SIZE - CHUNK_SIZE * 0.5;
    let bestY = Math.abs(lx) > 8.0 && Math.abs(lz) > 8.0 ? 0.18 : 0.0;

    const cx = Math.floor((x + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const cz = Math.floor((z + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.chunks.get(this.getKey(cx + dx, cz + dz));
        if (!chunk) continue;
        for (let i = 0; i < chunk.surfaces.length; i++) {
          const s = chunk.surfaces[i];
          if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
          let surfY = s.y;
          if (s.rampAxis === 'z' && s.rampYStart !== undefined && s.rampYEnd !== undefined) {
            const t = THREE.MathUtils.clamp((z - s.minZ) / Math.max(0.001, s.maxZ - s.minZ), 0, 1);
            surfY = THREE.MathUtils.lerp(s.rampYStart, s.rampYEnd, t);
          } else if (s.rampAxis === 'x' && s.rampYStart !== undefined && s.rampYEnd !== undefined) {
            const t = THREE.MathUtils.clamp((x - s.minX) / Math.max(0.001, s.maxX - s.minX), 0, 1);
            surfY = THREE.MathUtils.lerp(s.rampYStart, s.rampYEnd, t);
          }
          if (surfY <= currentY + stepMargin && surfY > bestY) {
            bestY = surfY;
          }
        }
      }
    }
    return bestY;
  }

  public resolveCollision(pos: THREE.Vector3, radius = 0.55, entityHeight = 0.9): boolean {
    let hit = false;
    const cx = Math.floor((pos.x + CHUNK_SIZE * 0.5) / CHUNK_SIZE);
    const cz = Math.floor((pos.z + CHUNK_SIZE * 0.5) / CHUNK_SIZE);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const chunk = this.chunks.get(this.getKey(cx + dx, cz + dz));
        if (!chunk) continue;

        const list = chunk.colliders;
        for (let i = 0; i < list.length; i++) {
          const box = list[i];
          // True 3D vertical overlap test (open ground lobbies, flying under/over skyways & through arch tunnels)
          if (pos.y - 0.1 > box.maxY || pos.y + entityHeight < box.minY) continue;

          const closestX = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
          const closestZ = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
          const distX = pos.x - closestX;
          const distZ = pos.z - closestZ;
          const distSq = distX * distX + distZ * distZ;

          if (distSq < radius * radius) {
            hit = true;
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              const overlap = radius - dist;
              pos.x += (distX / dist) * overlap;
              pos.z += (distZ / dist) * overlap;
            } else {
              const toMinX = Math.abs(pos.x - box.minX);
              const toMaxX = Math.abs(box.maxX - pos.x);
              const toMinZ = Math.abs(pos.z - box.minZ);
              const toMaxZ = Math.abs(box.maxZ - pos.z);
              const m = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
              if (m === toMinX) pos.x = box.minX - radius;
              else if (m === toMaxX) pos.x = box.maxX + radius;
              else if (m === toMinZ) pos.z = box.minZ - radius;
              else pos.z = box.maxZ + radius;
            }
          }
        }
      }
    }
    return hit;
  }

  public getChunkCoords(x: number, z: number): { cx: number; cz: number } {
    return {
      cx: Math.floor((x + CHUNK_SIZE * 0.5) / CHUNK_SIZE),
      cz: Math.floor((z + CHUNK_SIZE * 0.5) / CHUNK_SIZE),
    };
  }

  public dispose() {
    for (const chunk of this.chunks.values()) {
      this.releaseChunk(chunk);
    }
    this.chunks.clear();
    this.colliderPool.length = 0;

    for (const m of this.instancedMeshes) {
      m.parent?.remove(m);
      m.dispose();
    }
    for (const g of this.instancedGeos) {
      g.dispose();
    }
    for (const l of this.localLights) {
      l.parent?.remove(l);
      l.dispose();
    }
    this.sharedPool.dispose();
  }
}
