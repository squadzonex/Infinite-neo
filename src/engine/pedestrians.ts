import * as THREE from 'three';
import type { InfiniteCityManager } from './cityChunks';
import { CHUNK_SIZE } from './cityChunks';
import { mergePartsSafe, normalizeGeo } from './proceduralGeometry';

interface PedestrianAgent {
  x: number;
  y: number;
  z: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  yaw: number;
  speed: number;
  stridePhase: number;
  fleeTimer: number;
  fleeDx: number;
  fleeDz: number;
  knockTimer: number;
}

const MAX_PEDS = 28;
const JACKET_PALETTE = [
  0x2563eb, // cobalt jacket
  0x991b1b, // crimson hoodie
  0x334155, // slate blazer
  0x0f766e, // teal windbreaker
  0x78350f, // tan coat
  0x4c1d95, // deep violet
  0x3f6212, // olive parka
  0x1e293b, // charcoal trench
];

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Pure-code GPU-instanced walking pedestrian crowd along city sidewalks.
 * 28 articulated walking civilians rendered in only 5 InstancedMesh draw calls.
 */
export class PedestrianCrowd {
  private agents: PedestrianAgent[] = [];
  private activeCount: number;

  private headInst: THREE.InstancedMesh;
  private torsoInst: THREE.InstancedMesh;
  private armLInst: THREE.InstancedMesh;
  private armRInst: THREE.InstancedMesh;
  private legLInst: THREE.InstancedMesh;
  private legRInst: THREE.InstancedMesh;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  constructor(scene: THREE.Scene, initialCount = 24) {
    this.activeCount = THREE.MathUtils.clamp(initialCount, 8, MAX_PEDS);

    // 1. Head + neck + hair cap (smooth organic silhouette)
    const skull = new THREE.SphereGeometry(0.145, 10, 8);
    skull.scale(0.92, 1.08, 0.96);
    const neck = new THREE.CylinderGeometry(0.06, 0.075, 0.1, 8);
    neck.translate(0, -0.14, 0);
    const headGeo = mergePartsSafe([skull, neck]);

    // 2. Sculpted jacket torso + shoulder width (pivot near waist y = 0)
    const upper = new THREE.CylinderGeometry(0.22, 0.18, 0.56, 10);
    upper.scale(1.18, 1.0, 0.72);
    upper.translate(0, 0.28, 0);
    const collar = new THREE.TorusGeometry(0.13, 0.035, 6, 10);
    collar.rotateX(Math.PI / 2);
    collar.translate(0, 0.56, 0);
    const torsoGeo = mergePartsSafe([upper, collar]);

    // 3. Articulated arm (pivot at shoulder y = 0)
    const sleeve = new THREE.CylinderGeometry(0.065, 0.052, 0.48, 8);
    sleeve.translate(0, -0.24, 0);
    const hand = new THREE.SphereGeometry(0.052, 6, 6);
    hand.translate(0, -0.49, 0);
    const armGeo = mergePartsSafe([sleeve, hand]);

    // 4. Articulated leg + shoe (pivot at hip y = 0)
    const legCol = new THREE.CylinderGeometry(0.082, 0.062, 0.74, 8);
    legCol.translate(0, -0.37, 0);
    const shoe = new THREE.BoxGeometry(0.12, 0.08, 0.22);
    shoe.translate(0, -0.76, 0.04);
    const legGeo = mergePartsSafe([legCol, shoe]);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc69676, roughness: 0.72, metalness: 0.05 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.12 });
    const trouserMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.8, metalness: 0.08 });

    this.headInst = new THREE.InstancedMesh(normalizeGeo(headGeo), skinMat, MAX_PEDS);
    this.torsoInst = new THREE.InstancedMesh(normalizeGeo(torsoGeo), jacketMat, MAX_PEDS);
    this.armLInst = new THREE.InstancedMesh(normalizeGeo(armGeo), jacketMat, MAX_PEDS);
    this.armRInst = new THREE.InstancedMesh(armGeo.clone(), jacketMat, MAX_PEDS);
    this.legLInst = new THREE.InstancedMesh(normalizeGeo(legGeo), trouserMat, MAX_PEDS);
    this.legRInst = new THREE.InstancedMesh(legGeo.clone(), trouserMat, MAX_PEDS);

    const meshes = [this.headInst, this.torsoInst, this.armLInst, this.armRInst, this.legLInst, this.legRInst];
    for (const m of meshes) {
      m.frustumCulled = false;
      m.castShadow = true;
      scene.add(m);
    }

    this.geometries.push(
      headGeo,
      torsoGeo,
      armGeo,
      this.armRInst.geometry,
      legGeo,
      this.legRInst.geometry
    );
    this.materials.push(skinMat, jacketMat, trouserMat);

    for (let i = 0; i < MAX_PEDS; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const agent: PedestrianAgent = {
        x: 0,
        y: 0.18,
        z: 0,
        axis,
        dir,
        yaw: axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2,
        speed: 1.45 + Math.random() * 0.65,
        stridePhase: Math.random() * Math.PI * 2,
        fleeTimer: 0,
        fleeDx: 0,
        fleeDz: 0,
        knockTimer: 0,
      };
      this.placeOnSidewalk(agent, 0, 16, true);
      this.agents.push(agent);

      _color.setHex(JACKET_PALETTE[i % JACKET_PALETTE.length]);
      this.torsoInst.setColorAt(i, _color);
      this.armLInst.setColorAt(i, _color);
      this.armRInst.setColorAt(i, _color);
    }
    if (this.torsoInst.instanceColor) this.torsoInst.instanceColor.needsUpdate = true;
    if (this.armLInst.instanceColor) this.armLInst.instanceColor.needsUpdate = true;
    if (this.armRInst.instanceColor) this.armRInst.instanceColor.needsUpdate = true;
  }

  public setActiveCount(count: number) {
    this.activeCount = THREE.MathUtils.clamp(Math.round(count), 6, MAX_PEDS);
  }

  private placeOnSidewalk(a: PedestrianAgent, centerX: number, centerZ: number, initial = false) {
    a.axis = Math.random() < 0.5 ? 'z' : 'x';
    a.dir = Math.random() < 0.5 ? 1 : -1;
    const roadSnap =
      Math.round(((a.axis === 'z' ? centerX : centerZ) + (Math.random() - 0.5) * 128) / CHUNK_SIZE) *
      CHUNK_SIZE;
    const sidewalkSide = (Math.random() < 0.5 ? -1 : 1) * (9.2 + Math.random() * 1.4);
    const dist = initial ? (Math.random() - 0.5) * 130 : (Math.random() < 0.5 ? 1 : -1) * (46 + Math.random() * 48);
    if (a.axis === 'z') {
      a.x = roadSnap + sidewalkSide;
      a.z = centerZ + dist;
      a.yaw = a.dir > 0 ? 0 : Math.PI;
    } else {
      a.x = centerX + dist;
      a.z = roadSnap + sidewalkSide;
      a.yaw = a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    a.y = 0.18;
    a.fleeTimer = 0;
    a.knockTimer = 0;
  }

  public alertDangerNear(originX: number, originZ: number, radius = 26) {
    const rSq = radius * radius;
    for (let i = 0; i < this.activeCount; i++) {
      const a = this.agents[i];
      const dx = a.x - originX;
      const dz = a.z - originZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < rSq && dSq > 0.01) {
        const len = Math.sqrt(dSq);
        a.fleeTimer = 4.5 + Math.random() * 2.5;
        a.fleeDx = dx / len;
        a.fleeDz = dz / len;
        a.yaw = Math.atan2(a.fleeDx, a.fleeDz);
      }
    }
  }

  public knockNear(originX: number, originZ: number, radius = 3.2): number {
    const rSq = radius * radius;
    let hitCount = 0;
    for (let i = 0; i < this.activeCount; i++) {
      const a = this.agents[i];
      if (a.knockTimer > 0.2) continue;
      const dx = a.x - originX;
      const dz = a.z - originZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < rSq) {
        const len = Math.max(0.1, Math.sqrt(dSq));
        a.knockTimer = 1.65;
        a.fleeTimer = 5.5;
        a.fleeDx = dx / len;
        a.fleeDz = dz / len;
        a.x += a.fleeDx * 0.9;
        a.z += a.fleeDz * 0.9;
        hitCount++;
      }
    }
    return hitCount;
  }

  public update(
    delta: number,
    playerPos: THREE.Vector3,
    city: InfiniteCityManager,
    vehiclePos: THREE.Vector3 | null,
    vehicleSpeed: number,
    wantedStars: number,
    onBumpPedestrian?: () => void
  ): boolean {
    let bumped = false;
    for (let i = 0; i < this.activeCount; i++) {
      const a = this.agents[i];
      const distPlayer = Math.hypot(a.x - playerPos.x, a.z - playerPos.z);

      if (distPlayer > 118) {
        this.placeOnSidewalk(a, playerPos.x, playerPos.z, false);
      }

      if (a.knockTimer > 0) {
        a.knockTimer = Math.max(0, a.knockTimer - delta);
      } else {
        // Panic flee if high Wanted stars and player runs/drives close
        if (wantedStars >= 3 && distPlayer < 22 && a.fleeTimer <= 0) {
          const dx = a.x - playerPos.x;
          const dz = a.z - playerPos.z;
          const len = Math.max(0.1, Math.hypot(dx, dz));
          a.fleeTimer = 3.5;
          a.fleeDx = dx / len;
          a.fleeDz = dz / len;
          a.yaw = Math.atan2(a.fleeDx, a.fleeDz);
        }

        // Vehicle honk / dodge / bump check
        if (vehiclePos && Math.abs(vehiclePos.y - a.y) < 2.2) {
          const vdx = a.x - vehiclePos.x;
          const vdz = a.z - vehiclePos.z;
          const vDist = Math.hypot(vdx, vdz);
          if (vDist < 2.25 && Math.abs(vehicleSpeed) > 10) {
            a.knockTimer = 1.4;
            a.fleeTimer = 5.0;
            const len = Math.max(0.1, vDist);
            a.fleeDx = vdx / len;
            a.fleeDz = vdz / len;
            a.x += a.fleeDx * 1.4;
            a.z += a.fleeDz * 1.4;
            bumped = true;
            onBumpPedestrian?.();
          } else if (vDist < 7.5 && Math.abs(vehicleSpeed) > 5 && a.fleeTimer <= 0) {
            const len = Math.max(0.1, vDist);
            a.fleeTimer = 2.8;
            a.fleeDx = vdx / len;
            a.fleeDz = vdz / len;
            a.yaw = Math.atan2(a.fleeDx, a.fleeDz);
          }
        }

        if (a.fleeTimer > 0) {
          a.fleeTimer = Math.max(0, a.fleeTimer - delta);
          const sprint = 4.8;
          a.x += a.fleeDx * sprint * delta;
          a.z += a.fleeDz * sprint * delta;
          a.stridePhase += delta * 13.5;
        } else {
          if (a.axis === 'z') {
            a.z += a.dir * a.speed * delta;
          } else {
            a.x += a.dir * a.speed * delta;
          }
          a.stridePhase += delta * a.speed * 4.4;
        }

        // Keep out of walls/trees cleanly
        _dummy.position.set(a.x, a.y, a.z);
        const hit = city.resolveCollision(_dummy.position, 0.42, 1.75);
        a.x = _dummy.position.x;
        a.z = _dummy.position.z;
        if (hit && a.fleeTimer <= 0) {
          a.dir = (a.dir * -1) as 1 | -1;
          a.yaw = a.axis === 'z' ? (a.dir > 0 ? 0 : Math.PI) : a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        a.y = city.getSurfaceHeight(a.x, a.z, a.y, 0.6);
      }

      const cosY = Math.cos(a.yaw);
      const sinY = Math.sin(a.yaw);
      const swing = a.knockTimer > 0 ? 0.8 : Math.sin(a.stridePhase) * (a.fleeTimer > 0 ? 0.72 : 0.46);
      const bob = a.knockTimer > 0 ? -0.45 : Math.abs(Math.sin(a.stridePhase)) * 0.04;
      const tiltPitch = a.knockTimer > 0 ? 1.25 : 0;

      // Hip pivot y = 0.78 above ground, shoulder y = 1.32, head y = 1.58
      const baseY = a.y + bob;

      // Torso
      _dummy.position.set(a.x, baseY + 0.8, a.z);
      _dummy.rotation.set(tiltPitch, a.yaw, 0, 'YXZ');
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      this.torsoInst.setMatrixAt(i, _dummy.matrix);

      // Head
      _dummy.position.set(a.x, baseY + 1.54, a.z);
      _dummy.rotation.set(tiltPitch, a.yaw, 0, 'YXZ');
      _dummy.updateMatrix();
      this.headInst.setMatrixAt(i, _dummy.matrix);

      // Arms (panic raises arms slightly while running!)
      const armFleeRaise = a.fleeTimer > 0 ? -0.75 : 0;
      _dummy.position.set(a.x - cosY * 0.27, baseY + 1.3, a.z + sinY * 0.27);
      _dummy.rotation.set(tiltPitch - swing + armFleeRaise, a.yaw, 0.06, 'YXZ');
      _dummy.updateMatrix();
      this.armLInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(a.x + cosY * 0.27, baseY + 1.3, a.z - sinY * 0.27);
      _dummy.rotation.set(tiltPitch + swing + armFleeRaise, a.yaw, -0.06, 'YXZ');
      _dummy.updateMatrix();
      this.armRInst.setMatrixAt(i, _dummy.matrix);

      // Legs
      _dummy.position.set(a.x - cosY * 0.1, baseY + 0.78, a.z + sinY * 0.1);
      _dummy.rotation.set(tiltPitch + swing, a.yaw, 0, 'YXZ');
      _dummy.updateMatrix();
      this.legLInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(a.x + cosY * 0.1, baseY + 0.78, a.z - sinY * 0.1);
      _dummy.rotation.set(tiltPitch - swing, a.yaw, 0, 'YXZ');
      _dummy.updateMatrix();
      this.legRInst.setMatrixAt(i, _dummy.matrix);
    }

    const meshes = [this.headInst, this.torsoInst, this.armLInst, this.armRInst, this.legLInst, this.legRInst];
    for (const m of meshes) {
      m.count = this.activeCount;
      m.instanceMatrix.needsUpdate = true;
    }
    return bumped;
  }

  public dispose() {
    for (const m of [this.headInst, this.torsoInst, this.armLInst, this.armRInst, this.legLInst, this.legRInst]) {
      m.parent?.remove(m);
      m.dispose();
    }
    for (const g of this.geometries) g.dispose();
    for (const mat of this.materials) mat.dispose();
  }
}
