import * as THREE from 'three';

export interface PlayerOutfitDef {
  id: string;
  name: string;
  jacketHex: number;
  accentHex: number;
  pantsHex: number;
  visorHex: number;
  css: string;
}

export const PLAYER_OUTFITS: PlayerOutfitDef[] = [
  {
    id: 'neon_blue',
    name: 'Jaket Neon Biru',
    jacketHex: 0x1d4ed8,
    accentHex: 0x38bdf8,
    pantsHex: 0x111827,
    visorHex: 0x22d3ee,
    css: '#1d4ed8',
  },
  {
    id: 'crimson_ops',
    name: 'Jaket Merah Tempur',
    jacketHex: 0x991b1b,
    accentHex: 0xf87171,
    pantsHex: 0x18181b,
    visorHex: 0xfef08a,
    css: '#b91c1c',
  },
  {
    id: 'stealth_black',
    name: 'Armor Stealth Hitam',
    jacketHex: 0x18181b,
    accentHex: 0xa3e635,
    pantsHex: 0x09090b,
    visorHex: 0x4ade80,
    css: '#1f2937',
  },
  {
    id: 'gold_exec',
    name: 'Setelan Emas Elite',
    jacketHex: 0xb45309,
    accentHex: 0xfacc15,
    pantsHex: 0x1c1917,
    visorHex: 0xfde047,
    css: '#d97706',
  },
  {
    id: 'cyber_violet',
    name: 'Jaket Cyber Ungu',
    jacketHex: 0x6d28d9,
    accentHex: 0xe879f9,
    pantsHex: 0x0f172a,
    visorHex: 0xf0abfc,
    css: '#7c3aed',
  },
];

/**
 * Articulated pure-code 3D player character model for Third-Person (TPS) mode.
 */
export class PlayerAvatar {
  public readonly group = new THREE.Group();
  private torsoGroup = new THREE.Group();
  private headGroup = new THREE.Group();
  private helmetShell: THREE.Mesh;
  private hairMesh: THREE.Mesh;
  private visorMesh: THREE.Mesh;
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private weaponAttach = new THREE.Group();
  private weaponBarrels: THREE.Group[] = [];

  private jacketMat: THREE.MeshStandardMaterial;
  private accentMat: THREE.MeshStandardMaterial;
  private pantsMat: THREE.MeshStandardMaterial;
  private visorMat: THREE.MeshBasicMaterial;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  private stridePhase = 0;
  private meleeSwingTimer = 0;

  public triggerMeleeSwing() {
    this.meleeSwingTimer = 0.32;
  }

  constructor(scene: THREE.Scene) {
    this.jacketMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: PLAYER_OUTFITS[0].jacketHex, roughness: 0.55, metalness: 0.22 })
    );
    this.accentMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: PLAYER_OUTFITS[0].accentHex,
        emissive: PLAYER_OUTFITS[0].accentHex,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.45,
      })
    );
    this.pantsMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: PLAYER_OUTFITS[0].pantsHex, roughness: 0.78, metalness: 0.12 })
    );
    const skinMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd19f7e, roughness: 0.7, metalness: 0.05 })
    );
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a3441, roughness: 0.36, metalness: 0.78 })
    );
    const hairMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.85, metalness: 0.08 })
    );
    this.visorMat = this.trackMat(new THREE.MeshBasicMaterial({ color: PLAYER_OUTFITS[0].visorHex }));

    // Pelvis / Torso pivot at y = 0.86
    this.torsoGroup.position.set(0, 0.86, 0);
    const pelvis = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.24)), this.pantsMat);
    pelvis.position.y = 0.04;
    pelvis.castShadow = true;

    const chest = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.19, 0.5, 10)), this.jacketMat);
    chest.scale.set(1.22, 1.0, 0.76);
    chest.position.y = 0.34;
    chest.castShadow = true;

    const collar = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.15, 0.042, 8, 12)), this.accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.58;

    const backpack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, 0.36, 0.14)), steelMat);
    backpack.position.set(0, 0.36, 0.21);
    const spineStrip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.06, 0.26, 0.04)), this.visorMat);
    spineStrip.position.set(0, 0.36, 0.28);

    this.torsoGroup.add(pelvis, chest, collar, backpack, spineStrip);
    this.group.add(this.torsoGroup);

    // Head + optional Helmet/Visor
    this.headGroup.position.set(0, 0.65, 0);
    const skull = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.155, 12, 10)), skinMat);
    skull.scale.set(0.94, 1.08, 0.98);
    skull.position.y = 0.14;
    skull.castShadow = true;

    this.hairMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.162, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat
    );
    this.hairMesh.position.set(0, 0.15, 0.01);

    this.helmetShell = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.185, 12, 10)), steelMat);
    this.helmetShell.scale.set(1.0, 1.05, 1.08);
    this.helmetShell.position.set(0, 0.14, 0.01);
    this.helmetShell.castShadow = true;

    this.visorMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.22, 0.07, 0.14)), this.visorMat);
    this.visorMesh.position.set(0, 0.14, -0.145);

    this.headGroup.add(skull, this.hairMesh, this.helmetShell, this.visorMesh);
    this.torsoGroup.add(this.headGroup);

    // Arms (pivots at shoulder height inside torsoGroup)
    const armGeo = this.trackGeo(new THREE.CylinderGeometry(0.068, 0.052, 0.52, 8));
    armGeo.translate(0, -0.25, 0);
    const gloveGeo = this.trackGeo(new THREE.SphereGeometry(0.056, 8, 8));
    gloveGeo.translate(0, -0.52, 0);
    const shoulderPadGeo = this.trackGeo(new THREE.BoxGeometry(0.15, 0.11, 0.16));

    this.armL.position.set(-0.31, 0.54, 0);
    const armMeshL = new THREE.Mesh(armGeo, this.jacketMat);
    const gloveL = new THREE.Mesh(gloveGeo, steelMat);
    const padL = new THREE.Mesh(shoulderPadGeo, this.accentMat);
    this.armL.add(armMeshL, gloveL, padL);

    this.armR.position.set(0.31, 0.54, 0);
    const armMeshR = new THREE.Mesh(armGeo, this.jacketMat);
    const gloveR = new THREE.Mesh(gloveGeo, steelMat);
    const padR = new THREE.Mesh(shoulderPadGeo, this.accentMat);
    this.armR.add(armMeshR, gloveR, padR);

    // Held weapon attached to right forearm
    this.weaponAttach.position.set(0, -0.49, -0.12);
    this.buildWeaponModels(steelMat);
    this.armR.add(this.weaponAttach);

    this.torsoGroup.add(this.armL, this.armR);

    // Legs (pivots at hip y = 0.84)
    const thighGeo = this.trackGeo(new THREE.CylinderGeometry(0.095, 0.072, 0.78, 8));
    thighGeo.translate(0, -0.39, 0);
    const bootGeo = this.trackGeo(new THREE.BoxGeometry(0.13, 0.11, 0.24));
    bootGeo.translate(0, -0.8, -0.04);

    this.legL.position.set(-0.12, 0.84, 0);
    const legMeshL = new THREE.Mesh(thighGeo, this.pantsMat);
    const bootL = new THREE.Mesh(bootGeo, steelMat);
    legMeshL.castShadow = true;
    this.legL.add(legMeshL, bootL);

    this.legR.position.set(0.12, 0.84, 0);
    const legMeshR = new THREE.Mesh(thighGeo, this.pantsMat);
    const bootR = new THREE.Mesh(bootGeo, steelMat);
    legMeshR.castShadow = true;
    this.legR.add(legMeshR, bootR);

    this.group.add(this.legL, this.legR);
    this.group.visible = false;
    scene.add(this.group);
  }

  private buildWeaponModels(steelMat: THREE.Material) {
    const cyanGlow = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    const amberGlow = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    const railGlow = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf0abfc }));
    const rocketGlow = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

    // 0: Pulse Rifle
    const rifle = new THREE.Group();
    const rBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.56)), steelMat);
    rBody.position.set(0, 0, -0.2);
    const rGlow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.09, 0.03, 0.36)), cyanGlow);
    rGlow.position.set(0, 0.04, -0.24);
    rifle.add(rBody, rGlow);

    // 1: Shotgun
    const shotgun = new THREE.Group();
    const sBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.1, 0.13, 0.48)), steelMat);
    sBody.position.set(0, 0, -0.18);
    const sHeat = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.32, 8)).rotateX(Math.PI / 2), amberGlow);
    sHeat.position.set(0, 0.04, -0.22);
    shotgun.add(sBody, sHeat);

    // 2: Railgun
    const rail = new THREE.Group();
    const raBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.11, 0.72)), steelMat);
    raBody.position.set(0, 0, -0.28);
    const raCoil = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.1, 0.04, 0.52)), railGlow);
    raCoil.position.set(0, 0.03, -0.32);
    rail.add(raBody, raCoil);

    // 3: Rocket Launcher
    const rocket = new THREE.Group();
    const rkTube = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.76, 10)).rotateX(Math.PI / 2), steelMat);
    rkTube.position.set(0, 0.05, -0.22);
    const rkBand = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.092, 0.092, 0.12, 10)).rotateX(Math.PI / 2), rocketGlow);
    rkBand.position.set(0, 0.05, -0.52);
    rocket.add(rkTube, rkBand);

    this.weaponBarrels = [rifle, shotgun, rail, rocket];
    for (let i = 0; i < this.weaponBarrels.length; i++) {
      this.weaponBarrels[i].visible = i === 0;
      this.weaponAttach.add(this.weaponBarrels[i]);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  public setOutfit(outfitId: string, helmetOn: boolean) {
    const def = PLAYER_OUTFITS.find((o) => o.id === outfitId) ?? PLAYER_OUTFITS[0];
    this.jacketMat.color.setHex(def.jacketHex);
    this.accentMat.color.setHex(def.accentHex);
    this.accentMat.emissive.setHex(def.accentHex);
    this.pantsMat.color.setHex(def.pantsHex);
    this.visorMat.color.setHex(def.visorHex);
    this.helmetShell.visible = helmetOn;
    this.visorMesh.visible = true;
    this.hairMesh.visible = !helmetOn;
  }

  public setWeapon(weaponId: number) {
    for (let i = 0; i < this.weaponBarrels.length; i++) {
      this.weaponBarrels[i].visible = i === weaponId;
    }
  }

  public update(
    visible: boolean,
    delta: number,
    feetX: number,
    feetY: number,
    feetZ: number,
    bodyYaw: number,
    aimPitch: number,
    moveSpeedNorm: number,
    isGrounded: boolean,
    isAimingOrFiring: boolean
  ) {
    this.group.visible = visible;
    if (!visible) return;

    this.group.position.set(feetX, feetY, feetZ);
    // Shortest angular interpolation for smooth facing
    let diff = bodyYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, delta * 14);

    if (!isGrounded) {
      this.legL.rotation.x = THREE.MathUtils.damp(this.legL.rotation.x, 0.35, 10, delta);
      this.legR.rotation.x = THREE.MathUtils.damp(this.legR.rotation.x, -0.45, 10, delta);
      this.torsoGroup.position.y = THREE.MathUtils.damp(this.torsoGroup.position.y, 0.88, 10, delta);
    } else if (moveSpeedNorm > 0.06) {
      this.stridePhase += delta * (6.5 + moveSpeedNorm * 6.5);
      const swing = Math.sin(this.stridePhase) * (0.42 + moveSpeedNorm * 0.25);
      this.legL.rotation.x = swing;
      this.legR.rotation.x = -swing;
      this.torsoGroup.position.y = 0.86 + Math.abs(Math.sin(this.stridePhase)) * 0.045;
    } else {
      this.legL.rotation.x = THREE.MathUtils.damp(this.legL.rotation.x, 0, 12, delta);
      this.legR.rotation.x = THREE.MathUtils.damp(this.legR.rotation.x, 0, 12, delta);
      this.torsoGroup.position.y = THREE.MathUtils.damp(this.torsoGroup.position.y, 0.86, 12, delta);
    }

    // Left arm swings opposite leg, or supports weapon when aiming, or executes melee punch
    if (this.meleeSwingTimer > 0) {
      this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - delta);
      const t = 1 - this.meleeSwingTimer / 0.32;
      const thrust = Math.sin(t * Math.PI);
      this.torsoGroup.rotation.y = THREE.MathUtils.lerp(0, 0.52, thrust);
      this.armR.rotation.x = THREE.MathUtils.lerp(0.45, Math.PI * 0.58 + aimPitch * 0.4, thrust);
      this.armR.rotation.y = -0.25 * thrust;
      this.armL.rotation.x = -0.45 * thrust;
      this.armL.rotation.y = 0.2 * thrust;
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, aimPitch * 0.35, 10, delta);
    } else if (isAimingOrFiring) {
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(this.torsoGroup.rotation.y, 0, 14, delta);
      this.armR.rotation.x = THREE.MathUtils.clamp(Math.PI * 0.48 + aimPitch, 0.5, 2.5);
      this.armR.rotation.y = 0.14;
      this.armL.rotation.x = THREE.MathUtils.clamp(Math.PI * 0.44 + aimPitch, 0.45, 2.4);
      this.armL.rotation.y = -0.35;
      this.headGroup.rotation.x = THREE.MathUtils.clamp(aimPitch * 0.65, -0.5, 0.5);
    } else {
      this.torsoGroup.rotation.y = THREE.MathUtils.damp(this.torsoGroup.rotation.y, 0, 14, delta);
      const armSwing = isGrounded && moveSpeedNorm > 0.06 ? Math.sin(this.stridePhase) * 0.42 : 0;
      this.armL.rotation.x = THREE.MathUtils.damp(this.armL.rotation.x, -armSwing, 12, delta);
      this.armL.rotation.y = THREE.MathUtils.damp(this.armL.rotation.y, 0, 12, delta);
      this.armR.rotation.x = THREE.MathUtils.damp(this.armR.rotation.x, 0.32 + armSwing * 0.4, 12, delta);
      this.armR.rotation.y = THREE.MathUtils.damp(this.armR.rotation.y, 0, 12, delta);
      this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, aimPitch * 0.35, 10, delta);
    }
  }

  public dispose() {
    this.group.parent?.remove(this.group);
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
