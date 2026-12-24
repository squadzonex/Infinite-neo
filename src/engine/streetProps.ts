import * as THREE from 'three';
import { CHUNK_SIZE, type InfiniteCityManager } from './cityChunks';

export type SignalState = 'green' | 'yellow' | 'red';

export interface DestructibleHitEvent {
  kind: 'barrel' | 'crate' | 'pylon';
  x: number;
  y: number;
  z: number;
}

interface StreetPropItem {
  active: boolean;
  kind: 'barrel' | 'crate' | 'pylon';
  group: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  hp: number;
  respawnTimer: number;
  flying: boolean;
}

const MAX_PROPS = 14;
const CYCLE_HALF = 12.5; // seconds per direction (10.2s green + 2.3s yellow)

/**
 * Functional 4-way intersection traffic lights + destructible street props
 * (explosive barrels, bonus supply crates, knockable pylons/hydrants).
 */
export class StreetPropsManager {
  private scene: THREE.Scene;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  // Traffic Light state (4 closest intersections = 8 signal masts)
  private lightCycleTime = 0;
  private nsState: SignalState = 'green';
  private ewState: SignalState = 'red';
  private nsSignalMat: THREE.MeshBasicMaterial;
  private ewSignalMat: THREE.MeshBasicMaterial;
  private trafficPoles: THREE.Group[] = [];

  // Destructible street props
  private props: StreetPropItem[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    // Shared traffic signal materials
    const poleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 })
    );
    const housingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.5 })
    );
    this.nsSignalMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    this.ewSignalMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

    const mastGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.1, 8));
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.075, 0.09, 3.6, 8));
    armGeo.rotateZ(Math.PI / 2);
    const boxGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 1.05, 0.36));
    const lensGeo = this.trackGeo(new THREE.CircleGeometry(0.15, 10));

    // 4 pooled intersections x 2 corners each (N-S mast & E-W mast) = 8 masts
    for (let i = 0; i < 4; i++) {
      const interGroup = new THREE.Group();

      // Corner A: faces Z traffic (N-S)
      const nsMast = new THREE.Group();
      nsMast.position.set(8.6, 0.18, 8.6);
      const p1 = new THREE.Mesh(mastGeo, poleMat);
      p1.position.y = 2.55;
      const a1 = new THREE.Mesh(armGeo, poleMat);
      a1.position.set(-1.6, 4.9, 0);
      const b1 = new THREE.Mesh(boxGeo, housingMat);
      b1.position.set(-2.9, 4.9, 0);
      const l1f = new THREE.Mesh(lensGeo, this.nsSignalMat);
      l1f.position.set(-2.9, 4.9, 0.19);
      const l1b = new THREE.Mesh(lensGeo, this.nsSignalMat);
      l1b.rotation.y = Math.PI;
      l1b.position.set(-2.9, 4.9, -0.19);
      nsMast.add(p1, a1, b1, l1f, l1b);

      // Corner B: faces X traffic (E-W)
      const ewMast = new THREE.Group();
      ewMast.position.set(-8.6, 0.18, -8.6);
      ewMast.rotation.y = Math.PI / 2;
      const p2 = new THREE.Mesh(mastGeo, poleMat);
      p2.position.y = 2.55;
      const a2 = new THREE.Mesh(armGeo, poleMat);
      a2.position.set(-1.6, 4.9, 0);
      const b2 = new THREE.Mesh(boxGeo, housingMat);
      b2.position.set(-2.9, 4.9, 0);
      const l2f = new THREE.Mesh(lensGeo, this.ewSignalMat);
      l2f.position.set(-2.9, 4.9, 0.19);
      const l2b = new THREE.Mesh(lensGeo, this.ewSignalMat);
      l2b.rotation.y = Math.PI;
      l2b.position.set(-2.9, 4.9, -0.19);
      ewMast.add(p2, a2, b2, l2f, l2b);

      interGroup.add(nsMast, ewMast);
      scene.add(interGroup);
      this.trafficPoles.push(interGroup);
    }

    this.buildPropPool();
  }

  private buildPropPool() {
    const barrelBodyGeo = this.trackGeo(new THREE.CylinderGeometry(0.42, 0.44, 1.18, 12));
    barrelBodyGeo.translate(0, 0.59, 0);
    const barrelRingGeo = this.trackGeo(new THREE.CylinderGeometry(0.445, 0.445, 0.14, 12));
    const barrelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.45 })
    );
    const barrelStripeMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );

    const crateGeo = this.trackGeo(new THREE.BoxGeometry(1.05, 0.92, 1.05));
    crateGeo.translate(0, 0.46, 0);
    const crateFrameMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 })
    );
    const crateGlowGeo = this.trackGeo(new THREE.BoxGeometry(1.09, 0.18, 1.09));
    crateGlowGeo.translate(0, 0.54, 0);
    const crateGlowMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x10b981 }));

    const pylonGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 1.05, 10));
    pylonGeo.translate(0, 0.525, 0);
    const pylonCapGeo = this.trackGeo(new THREE.SphereGeometry(0.18, 8, 8));
    pylonCapGeo.translate(0, 1.04, 0);
    const pylonMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.38, metalness: 0.25 })
    );
    const pylonBandMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

    for (let i = 0; i < MAX_PROPS; i++) {
      const kind: StreetPropItem['kind'] = i % 3 === 0 ? 'barrel' : i % 3 === 1 ? 'crate' : 'pylon';
      const group = new THREE.Group();

      if (kind === 'barrel') {
        const body = new THREE.Mesh(barrelBodyGeo, barrelMat);
        body.castShadow = true;
        const stripe = new THREE.Mesh(barrelRingGeo, barrelStripeMat);
        stripe.position.y = 0.72;
        group.add(body, stripe);
      } else if (kind === 'crate') {
        const body = new THREE.Mesh(crateGeo, crateFrameMat);
        body.castShadow = true;
        const glow = new THREE.Mesh(crateGlowGeo, crateGlowMat);
        group.add(body, glow);
      } else {
        const body = new THREE.Mesh(pylonGeo, pylonMat);
        body.castShadow = true;
        const cap = new THREE.Mesh(pylonCapGeo, pylonBandMat);
        group.add(body, cap);
      }

      const prop: StreetPropItem = {
        active: true,
        kind,
        group,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        hp: kind === 'barrel' ? 30 : kind === 'crate' ? 45 : 20,
        respawnTimer: 0,
        flying: false,
      };
      this.placePropNear(prop, 0, 16, i);
      this.scene.add(group);
      this.props.push(prop);
    }
  }

  private placePropNear(p: StreetPropItem, cx: number, cz: number, seed: number) {
    const baseRoadX = Math.round(cx / CHUNK_SIZE) * CHUNK_SIZE;
    const baseRoadZ = Math.round(cz / CHUNK_SIZE) * CHUNK_SIZE;
    const ox = ((seed % 3) - 1) * CHUNK_SIZE;
    const oz = (Math.floor(seed / 3) % 3 - 1) * CHUNK_SIZE;
    const alongZ = seed % 2 === 0;
    const curbSide = seed % 4 < 2 ? -8.6 : 8.6;
    const slide = 15 + ((seed * 13) % 24);
    const dir = seed % 5 < 2 ? 1 : -1;

    p.pos.set(
      alongZ ? baseRoadX + ox + curbSide : baseRoadX + ox + dir * slide,
      0.18,
      alongZ ? baseRoadZ + oz + dir * slide : baseRoadZ + oz + curbSide
    );
    p.vel.set(0, 0, 0);
    p.rotVel.set(0, 0, 0);
    p.flying = false;
    p.hp = p.kind === 'barrel' ? 30 : p.kind === 'crate' ? 45 : 20;
    p.active = true;
    p.respawnTimer = 0;
    p.group.position.copy(p.pos);
    p.group.rotation.set(0, (seed * 0.7) % (Math.PI * 2), 0);
    p.group.visible = true;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public getSignalState(axis: 'x' | 'z'): SignalState {
    return axis === 'z' ? this.nsState : this.ewState;
  }

  /**
   * Returns true if a ground vehicle travelling along `axis` in `dir` should stop for red/yellow light.
   */
  public shouldVehicleStop(x: number, z: number, axis: 'x' | 'z', dir: 1 | -1): boolean {
    const state = this.getSignalState(axis);
    if (state === 'green') return false;
    const coord = axis === 'z' ? z : x;
    const nearestInter = Math.round(coord / CHUNK_SIZE) * CHUNK_SIZE;
    // Stop zone is right before the intersection crosswalk (between 8.5m and 16.5m behind intersection center)
    const distToInter = (nearestInter - coord) * dir;
    return distToInter >= 8.2 && distToInter <= 16.5;
  }

  public update(delta: number, focusPos: THREE.Vector3, city: InfiniteCityManager): DestructibleHitEvent[] {
    const events: DestructibleHitEvent[] = [];

    // 1. Update traffic signal phase (total 25s loop)
    this.lightCycleTime = (this.lightCycleTime + delta) % (CYCLE_HALF * 2);
    if (this.lightCycleTime < CYCLE_HALF - 2.3) {
      this.nsState = 'green';
      this.ewState = 'red';
    } else if (this.lightCycleTime < CYCLE_HALF) {
      this.nsState = 'yellow';
      this.ewState = 'red';
    } else if (this.lightCycleTime < CYCLE_HALF * 2 - 2.3) {
      this.nsState = 'red';
      this.ewState = 'green';
    } else {
      this.nsState = 'red';
      this.ewState = 'yellow';
    }

    this.nsSignalMat.color.setHex(
      this.nsState === 'green' ? 0x22c55e : this.nsState === 'yellow' ? 0xfacc15 : 0xef4444
    );
    this.ewSignalMat.color.setHex(
      this.ewState === 'green' ? 0x22c55e : this.ewState === 'yellow' ? 0xfacc15 : 0xef4444
    );

    // Position the 4 closest intersection light clusters around player
    const baseIx = Math.round(focusPos.x / CHUNK_SIZE) * CHUNK_SIZE;
    const baseIz = Math.round(focusPos.z / CHUNK_SIZE) * CHUNK_SIZE;
    const offsets: [number, number][] = [
      [0, 0],
      [focusPos.x >= baseIx ? CHUNK_SIZE : -CHUNK_SIZE, 0],
      [0, focusPos.z >= baseIz ? CHUNK_SIZE : -CHUNK_SIZE],
      [focusPos.x >= baseIx ? CHUNK_SIZE : -CHUNK_SIZE, focusPos.z >= baseIz ? CHUNK_SIZE : -CHUNK_SIZE],
    ];
    for (let i = 0; i < 4; i++) {
      this.trafficPoles[i].position.set(baseIx + offsets[i][0], 0, baseIz + offsets[i][1]);
    }

    // 2. Update destructible street props & recycle distant ones
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (!p.active) {
        p.respawnTimer -= delta;
        if (p.respawnTimer <= 0) {
          this.placePropNear(p, focusPos.x, focusPos.z, i + Math.floor(Math.random() * 12));
        }
        continue;
      }

      if (p.flying) {
        p.vel.y -= 22 * delta;
        p.pos.addScaledVector(p.vel, delta);
        p.group.position.copy(p.pos);
        p.group.rotation.x += p.rotVel.x * delta;
        p.group.rotation.y += p.rotVel.y * delta;
        p.group.rotation.z += p.rotVel.z * delta;
        p.respawnTimer -= delta;
        if (p.respawnTimer <= 0 || p.pos.y < -4) {
          p.active = false;
          p.group.visible = false;
          p.respawnTimer = 8;
        }
        continue;
      }

      const dist = Math.hypot(p.pos.x - focusPos.x, p.pos.z - focusPos.z);
      if (dist > 115) {
        this.placePropNear(p, focusPos.x, focusPos.z, i + Math.floor(Math.random() * 7));
      } else {
        p.pos.y = city.getSurfaceHeight(p.pos.x, p.pos.z, p.pos.y, 0.5);
        p.group.position.y = p.pos.y;
      }
    }

    return events;
  }

  public damageNear(
    x: number,
    y: number,
    z: number,
    radius: number,
    dmg: number,
    impulseDir?: THREE.Vector3
  ): DestructibleHitEvent[] {
    const hits: DestructibleHitEvent[] = [];
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (!p.active || p.flying) continue;
      const dist = Math.hypot(p.pos.x - x, p.pos.z - z);
      if (dist <= radius && Math.abs(p.pos.y + 0.5 - y) <= 2.4) {
        p.hp -= dmg;
        if (p.hp <= 0) {
          if (p.kind === 'pylon') {
            p.flying = true;
            p.respawnTimer = 1.6;
            const dirX = impulseDir ? impulseDir.x : p.pos.x - x;
            const dirZ = impulseDir ? impulseDir.z : p.pos.z - z;
            const len = Math.max(0.1, Math.hypot(dirX, dirZ));
            p.vel.set((dirX / len) * 14, 9 + Math.random() * 4, (dirZ / len) * 14);
            p.rotVel.set(9, 6, 11);
          } else {
            p.active = false;
            p.group.visible = false;
            p.respawnTimer = 14;
          }
          hits.push({ kind: p.kind, x: p.pos.x, y: p.pos.y + 0.6, z: p.pos.z });
        }
      }
    }
    return hits;
  }

  public checkVehicleImpact(vPos: THREE.Vector3, vSpeed: number, forwardX: number, forwardZ: number): DestructibleHitEvent[] {
    if (Math.abs(vSpeed) < 5) return [];
    const hits: DestructibleHitEvent[] = [];
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (!p.active || p.flying) continue;
      const dist = Math.hypot(p.pos.x - vPos.x, p.pos.z - vPos.z);
      if (dist < 2.25 && Math.abs(p.pos.y - vPos.y) < 2.2) {
        if (p.kind === 'pylon') {
          p.flying = true;
          p.respawnTimer = 1.5;
          p.vel.set(forwardX * Math.abs(vSpeed) * 0.8 + (Math.random() - 0.5) * 5, 8.5, forwardZ * Math.abs(vSpeed) * 0.8 + (Math.random() - 0.5) * 5);
          p.rotVel.set(10, 7, -9);
        } else {
          p.active = false;
          p.group.visible = false;
          p.respawnTimer = 14;
        }
        hits.push({ kind: p.kind, x: p.pos.x, y: p.pos.y + 0.6, z: p.pos.z });
      }
    }
    return hits;
  }

  public dispose() {
    for (const g of this.trafficPoles) {
      g.parent?.remove(g);
    }
    for (const p of this.props) {
      p.group.parent?.remove(p.group);
    }
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
