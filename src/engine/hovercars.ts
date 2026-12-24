import * as THREE from 'three';
import { CHUNK_SIZE } from './cityChunks';
import {
  createSecurityDroneBodyGeo,
  createSportsSedanGeos,
  mergePartsSafe,
  normalizeGeo,
} from './proceduralGeometry';

// 3 civilian ambient traffic classes (zero raw BoxGeometry!):
// 0 = Sedan Terbang (lofted 3D sedan w/ exposed 360° dark greenhouse glass)
// 1 = Truk Kargo Kontainer (curved cab + rounded corrugated cargo pod + thruster shrouds)
// 2 = Drone Kurir Kecil (LatheGeometry capsule disc + curved TubeGeometry rotor arms + ducts)
type TrafficClass = 0 | 1 | 2;

interface TrafficAgent {
  kind: TrafficClass;
  x: number;
  y: number;
  z: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  speed: number;
  bobPhase: number;
  scale: number;
}

const MAX_HOVERCAR_COUNT = 40;
const TRAFFIC_HALF_SPAN = CHUNK_SIZE * 3.5;
const ALTITUDE_LANES = [9.2, 16.5, 23.5, 34.0, 48.0, 66.0, 88.0];

const _dummy = new THREE.Object3D();
const _trailDummy = new THREE.Object3D();
const _color = new THREE.Color();

function createTrailGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.06)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class HovercarTraffic {
  private agents: TrafficAgent[] = [];

  private sedanBody: THREE.InstancedMesh;
  private sedanCanopy: THREE.InstancedMesh;
  private sedanLights: THREE.InstancedMesh;
  private sedanTrail: THREE.InstancedMesh;

  private truckBody: THREE.InstancedMesh;
  private truckMarker: THREE.InstancedMesh;

  private courierBody: THREE.InstancedMesh;
  private courierGlow: THREE.InstancedMesh;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private activeCount = MAX_HOVERCAR_COUNT;

  private maxSedans = 22;
  private maxTrucks = 10;
  private maxCouriers = 8;

  constructor(scene: THREE.Scene, initialCount = MAX_HOVERCAR_COUNT) {
    this.activeCount = THREE.MathUtils.clamp(Math.round(initialCount), 0, MAX_HOVERCAR_COUNT);

    // --- Class 0: Lofted 3D Sedan Terbang (exposed 360° dark greenhouse glass + painted roof & pillars) ---
    const sedanParts = createSportsSedanGeos();
    sedanParts.body.rotateY(Math.PI);
    sedanParts.roof.rotateY(Math.PI);
    sedanParts.pillars.rotateY(Math.PI);
    sedanParts.glass.rotateY(Math.PI);

    const finL = new THREE.CylinderGeometry(0.06, 0.22, 1.05, 6);
    finL.rotateX(-Math.PI / 2);
    finL.translate(-0.78, 0.08, -1.85);
    const finR = finL.clone();
    finR.translate(1.56, 0, 0);
    const sedanGeo = mergePartsSafe([sedanParts.body, sedanParts.roof, sedanParts.pillars, finL, finR]);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.88,
      envMapIntensity: 1.5,
    });
    const canopyMat = new THREE.MeshPhysicalMaterial({
      color: 0x060f1a,
      roughness: 0.06,
      metalness: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.85,
    });

    const cGeo = sedanParts.glass;

    const hlL = new THREE.SphereGeometry(0.11, 8, 6);
    hlL.scale(1.8, 0.6, 0.8);
    hlL.translate(-0.56, -0.02, 2.38);
    const hlR = hlL.clone();
    hlR.translate(1.12, 0, 0);
    const tlBar = new THREE.CylinderGeometry(0.045, 0.045, 1.25, 8);
    tlBar.rotateZ(Math.PI / 2);
    tlBar.translate(0, 0.16, -2.41);
    const sLightsGeo = mergePartsSafe([hlL, hlR, tlBar]);
    const sLightsMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.0, 1.1) });

    const trailTex = createTrailGradientTexture();
    this.textures.push(trailTex);
    const trL = new THREE.PlaneGeometry(0.32, 13.5);
    trL.rotateX(-Math.PI / 2);
    trL.translate(-0.56, -0.15, -9.1);
    const trR = trL.clone();
    trR.translate(1.12, 0, 0);
    const trailGeo = mergePartsSafe([trL, trR]);
    const trailMat = new THREE.MeshBasicMaterial({
      map: trailTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.sedanBody = new THREE.InstancedMesh(sedanGeo, bodyMat, this.maxSedans);
    this.sedanCanopy = new THREE.InstancedMesh(cGeo, canopyMat, this.maxSedans);
    this.sedanLights = new THREE.InstancedMesh(sLightsGeo, sLightsMat, this.maxSedans);
    this.sedanTrail = new THREE.InstancedMesh(trailGeo, trailMat, this.maxSedans);

    // --- Class 1: Aerodynamic Cargo Hauler (rounded cab + chamfered pod + lathe thruster nacelles) ---
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.1, -0.75);
    cabShape.lineTo(1.25, -0.75);
    cabShape.quadraticCurveTo(1.45, -0.55, 1.38, -0.15);
    cabShape.bezierCurveTo(1.25, 0.48, 0.85, 0.82, 0.35, 0.85);
    cabShape.lineTo(-1.1, 0.85);
    cabShape.closePath();
    const cab = new THREE.ExtrudeGeometry(cabShape, {
      depth: 2.35,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.08,
      bevelSegments: 2,
      curveSegments: 8,
    });
    cab.center();
    cab.rotateY(-Math.PI / 2);
    cab.translate(0, 0.12, 2.75);

    const cargoShape = new THREE.Shape();
    cargoShape.moveTo(-1.35, -0.95);
    cargoShape.lineTo(1.35, -0.95);
    cargoShape.quadraticCurveTo(1.5, -0.95, 1.5, -0.8);
    cargoShape.lineTo(1.5, 0.82);
    cargoShape.quadraticCurveTo(1.5, 1.05, 1.22, 1.05);
    cargoShape.lineTo(-1.22, 1.05);
    cargoShape.quadraticCurveTo(-1.5, 1.05, -1.5, 0.82);
    cargoShape.lineTo(-1.5, -0.8);
    cargoShape.quadraticCurveTo(-1.5, -0.95, -1.35, -0.95);
    const cargo = new THREE.ExtrudeGeometry(cargoShape, {
      depth: 5.2,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.06,
      bevelSegments: 2,
      curveSegments: 5,
    });
    cargo.center();
    cargo.translate(0, 0.4, -1.2);

    const nacelle = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.28, -0.45),
        new THREE.Vector2(0.46, -0.3),
        new THREE.Vector2(0.5, 0.18),
        new THREE.Vector2(0.38, 0.42),
        new THREE.Vector2(0.26, 0.42),
      ],
      12
    );
    const podFL = nacelle.clone(); podFL.translate(-1.62, -0.58, 2.1);
    const podFR = nacelle.clone(); podFR.translate(1.62, -0.58, 2.1);
    const podBL = nacelle.clone(); podBL.translate(-1.62, -0.58, -2.85);
    const podBR = nacelle.clone(); podBR.translate(1.62, -0.58, -2.85);
    nacelle.dispose();
    const truckGeo = mergePartsSafe([cab, cargo, podFL, podFR, podBL, podBR]);
    const truckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.65,
      envMapIntensity: 1.0,
    });

    const mk1 = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6);
    mk1.rotateZ(Math.PI / 2);
    mk1.translate(0, 1.5, 1.35);
    const mk2 = mk1.clone();
    mk2.translate(0, 0, -5.0);
    const mkHead = new THREE.CylinderGeometry(0.08, 0.08, 1.85, 6);
    mkHead.rotateZ(Math.PI / 2);
    mkHead.translate(0, -0.2, 4.08);
    const truckMarkerGeo = mergePartsSafe([mk1, mk2, mkHead]);
    const truckMarkerMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.92, 0.18) });

    this.truckBody = new THREE.InstancedMesh(truckGeo, truckMat, this.maxTrucks);
    this.truckMarker = new THREE.InstancedMesh(truckMarkerGeo, truckMarkerMat, this.maxTrucks);

    // --- Class 2: Drone Kurir Kecil (curved rotor arms & Lathe capsule) ---
    const courierBodyGeo = createSecurityDroneBodyGeo();
    courierBodyGeo.scale(0.85, 0.85, 0.85);
    const slungPod = new THREE.SphereGeometry(0.3, 10, 8);
    slungPod.scale(1.0, 0.72, 1.25);
    slungPod.translate(0, -0.45, 0);
    const courierGeo = mergePartsSafe([courierBodyGeo, slungPod]);
    const courierMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.85,
    });
    const courierGlowGeo = normalizeGeo(new THREE.SphereGeometry(0.14, 8, 6));
    courierGlowGeo.translate(0, -0.68, 0);
    const courierGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.5, 3.2) });

    this.courierBody = new THREE.InstancedMesh(courierGeo, courierMat, this.maxCouriers);
    this.courierGlow = new THREE.InstancedMesh(courierGlowGeo, courierGlowMat, this.maxCouriers);

    const allMeshes = [
      this.sedanBody,
      this.sedanCanopy,
      this.sedanLights,
      this.sedanTrail,
      this.truckBody,
      this.truckMarker,
      this.courierBody,
      this.courierGlow,
    ];
    for (const m of allMeshes) {
      m.frustumCulled = false;
      scene.add(m);
    }

    this.geometries.push(sedanGeo, cGeo, sLightsGeo, trailGeo, truckGeo, truckMarkerGeo, courierGeo, courierGlowGeo);
    this.materials.push(bodyMat, canopyMat, sLightsMat, trailMat, truckMat, truckMarkerMat, courierMat, courierGlowMat);

    const sedanPalette = [0x1c2536, 0x2f3542, 0x1e3342, 0x3d2e2b, 0x2e3b45];
    const truckPalette = [0x3b3f46, 0x4b4238, 0x2c363f, 0x42352c];

    let sIdx = 0;
    let tIdx = 0;

    for (let i = 0; i < MAX_HOVERCAR_COUNT; i++) {
      const kind: TrafficClass = i % 5 === 3 && tIdx < this.maxTrucks ? 1 : i % 5 === 4 ? 2 : 0;
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const laneIdx = Math.floor(Math.random() * 7) - 3;
      const corridorCoord = laneIdx * CHUNK_SIZE + (dir > 0 ? 4.0 : -4.0);
      const travelCoord = (Math.random() - 0.5) * TRAFFIC_HALF_SPAN * 2;
      const y =
        kind === 2
          ? 7.2 + (i % 4) * 3.8
          : kind === 1
            ? ALTITUDE_LANES[Math.min(2, i % 3)] + 2.5
            : ALTITUDE_LANES[i % ALTITUDE_LANES.length] + (Math.random() - 0.5) * 1.4;
      const speed = kind === 1 ? 14 + Math.random() * 8 : kind === 2 ? 22 + Math.random() * 14 : 28 + Math.random() * 24;

      this.agents.push({
        kind,
        x: axis === 'z' ? corridorCoord : travelCoord,
        y,
        z: axis === 'z' ? travelCoord : corridorCoord,
        axis,
        dir,
        speed,
        bobPhase: Math.random() * Math.PI * 2,
        scale: kind === 1 ? 0.98 + Math.random() * 0.14 : 0.94 + Math.random() * 0.24,
      });

      if (kind === 0 && sIdx < this.maxSedans) {
        _color.setHex(sedanPalette[sIdx % sedanPalette.length]);
        this.sedanBody.setColorAt(sIdx, _color);
        _color.setRGB(sIdx % 2 === 0 ? 0.22 : 1.0, sIdx % 2 === 0 ? 0.72 : 0.45, sIdx % 2 === 0 ? 0.95 : 0.14);
        this.sedanTrail.setColorAt(sIdx, _color);
        sIdx++;
      } else if (kind === 1 && tIdx < this.maxTrucks) {
        _color.setHex(truckPalette[tIdx % truckPalette.length]);
        this.truckBody.setColorAt(tIdx, _color);
        tIdx++;
      }
    }

    if (this.sedanBody.instanceColor) this.sedanBody.instanceColor.needsUpdate = true;
    if (this.sedanTrail.instanceColor) this.sedanTrail.instanceColor.needsUpdate = true;
    if (this.truckBody.instanceColor) this.truckBody.instanceColor.needsUpdate = true;
  }

  public setActiveCount(count: number) {
    this.activeCount = THREE.MathUtils.clamp(Math.round(count), 0, MAX_HOVERCAR_COUNT);
  }

  public update(delta: number, elapsed: number, playerPos: THREE.Vector3) {
    const minX = playerPos.x - TRAFFIC_HALF_SPAN;
    const maxX = playerPos.x + TRAFFIC_HALF_SPAN;
    const minZ = playerPos.z - TRAFFIC_HALF_SPAN;
    const maxZ = playerPos.z + TRAFFIC_HALF_SPAN;

    let sI = 0;
    let tI = 0;
    let cI = 0;

    for (let i = 0; i < this.activeCount; i++) {
      const a = this.agents[i];
      const step = a.speed * a.dir * delta;

      if (a.axis === 'z') {
        a.z += step;
        if (a.z > maxZ) a.z -= TRAFFIC_HALF_SPAN * 2;
        else if (a.z < minZ) a.z += TRAFFIC_HALF_SPAN * 2;
        while (a.x > maxX) a.x -= CHUNK_SIZE * 7;
        while (a.x < minX) a.x += CHUNK_SIZE * 7;
      } else {
        a.x += step;
        if (a.x > maxX) a.x -= TRAFFIC_HALF_SPAN * 2;
        else if (a.x < minX) a.x += TRAFFIC_HALF_SPAN * 2;
        while (a.z > maxZ) a.z -= CHUNK_SIZE * 7;
        while (a.z < minZ) a.z += CHUNK_SIZE * 7;
      }

      const hoverY = a.y + Math.sin(elapsed * (a.kind === 2 ? 3.8 : 2.2) + a.bobPhase) * (a.kind === 2 ? 0.35 : 0.2);
      const yaw =
        a.axis === 'z'
          ? a.dir > 0 ? 0 : Math.PI
          : a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;

      _dummy.position.set(a.x, hoverY, a.z);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.setScalar(a.scale);
      _dummy.updateMatrix();

      if (a.kind === 0 && sI < this.maxSedans) {
        this.sedanBody.setMatrixAt(sI, _dummy.matrix);
        this.sedanCanopy.setMatrixAt(sI, _dummy.matrix);
        this.sedanLights.setMatrixAt(sI, _dummy.matrix);

        _trailDummy.position.set(a.x, hoverY, a.z);
        _trailDummy.rotation.set(0, yaw, 0);
        _trailDummy.scale.set(a.scale, 1, a.scale * (a.speed / 34));
        _trailDummy.updateMatrix();
        this.sedanTrail.setMatrixAt(sI, _trailDummy.matrix);
        sI++;
      } else if (a.kind === 1 && tI < this.maxTrucks) {
        this.truckBody.setMatrixAt(tI, _dummy.matrix);
        this.truckMarker.setMatrixAt(tI, _dummy.matrix);
        tI++;
      } else if (a.kind === 2 && cI < this.maxCouriers) {
        this.courierBody.setMatrixAt(cI, _dummy.matrix);
        this.courierGlow.setMatrixAt(cI, _dummy.matrix);
        cI++;
      }
    }

    this.sedanBody.count = sI;
    this.sedanCanopy.count = sI;
    this.sedanLights.count = sI;
    this.sedanTrail.count = sI;
    this.sedanBody.instanceMatrix.needsUpdate = true;
    this.sedanCanopy.instanceMatrix.needsUpdate = true;
    this.sedanLights.instanceMatrix.needsUpdate = true;
    this.sedanTrail.instanceMatrix.needsUpdate = true;

    this.truckBody.count = tI;
    this.truckMarker.count = tI;
    this.truckBody.instanceMatrix.needsUpdate = true;
    this.truckMarker.instanceMatrix.needsUpdate = true;

    this.courierBody.count = cI;
    this.courierGlow.count = cI;
    this.courierBody.instanceMatrix.needsUpdate = true;
    this.courierGlow.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    const meshes = [
      this.sedanBody,
      this.sedanCanopy,
      this.sedanLights,
      this.sedanTrail,
      this.truckBody,
      this.truckMarker,
      this.courierBody,
      this.courierGlow,
    ];
    for (const m of meshes) {
      m.parent?.remove(m);
      m.dispose();
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
  }
}
