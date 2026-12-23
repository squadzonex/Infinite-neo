import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Pure-code procedural anti-box geometry utilities.
 * All builders normalize attributes (non-indexed + vertex normals) so mergeGeometries never fails
 * and keep segment counts tuned for Mobile/Tablet 6GB and Desktop 8GB+.
 */

export function normalizeGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  // Ensure consistent uv attribute exists before merging mixed primitives
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

export function mergePartsSafe(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const norm = parts.map((p) => normalizeGeo(p));
  const merged = mergeGeometries(norm, false);
  for (const g of norm) g.dispose();
  if (!merged) {
    throw new Error('Failed to merge procedural geometries');
  }
  return merged;
}

export interface LoftStation {
  z: number;
  pts: [number, number][]; // closed CCW cross-section ring in XY when looking toward -Z
}

/**
 * Lofts a closed 3D mesh across Z-stations with front/rear endcaps and automotive creased normals.
 * Preserves smooth curves along fenders/hoods while keeping crisp body lines sharp.
 */
export function createLoftedMeshGeo(
  stations: LoftStation[],
  creaseAngle = Math.PI * 0.24
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const n = stations.length;
  const ringLen = stations[0].pts.length;

  const pushTri = (
    ax: number, ay: number, az: number, au: number, av: number,
    bx: number, by: number, bz: number, bu: number, bv: number,
    cx: number, cy: number, cz: number, cu: number, cv: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(au, av, bu, bv, cu, cv);
  };

  for (let i = 0; i < n - 1; i++) {
    const s0 = stations[i];
    const s1 = stations[i + 1];
    const v0 = i / (n - 1);
    const v1 = (i + 1) / (n - 1);
    for (let j = 0; j < ringLen; j++) {
      const jNext = (j + 1) % ringLen;
      const [ax, ay] = s0.pts[j];
      const [bx, by] = s0.pts[jNext];
      const [cx, cy] = s1.pts[jNext];
      const [dx, dy] = s1.pts[j];
      const u0 = j / ringLen;
      const u1 = (j + 1) / ringLen;
      pushTri(ax, ay, s0.z, u0, v0, bx, by, s0.z, u1, v0, cx, cy, s1.z, u1, v1);
      pushTri(ax, ay, s0.z, u0, v0, cx, cy, s1.z, u1, v1, dx, dy, s1.z, u0, v1);
    }
  }

  // Front cap (-Z normal)
  const first = stations[0];
  let fcx = 0;
  let fcy = 0;
  for (const [px, py] of first.pts) {
    fcx += px;
    fcy += py;
  }
  fcx /= ringLen;
  fcy /= ringLen;
  for (let j = 0; j < ringLen; j++) {
    const jNext = (j + 1) % ringLen;
    const [ax, ay] = first.pts[j];
    const [bx, by] = first.pts[jNext];
    pushTri(fcx, fcy, first.z, 0.5, 0, bx, by, first.z, 1, 0, ax, ay, first.z, 0, 0);
  }

  // Rear cap (+Z normal)
  const last = stations[n - 1];
  let rcx = 0;
  let rcy = 0;
  for (const [px, py] of last.pts) {
    rcx += px;
    rcy += py;
  }
  rcx /= ringLen;
  rcy /= ringLen;
  for (let j = 0; j < ringLen; j++) {
    const jNext = (j + 1) % ringLen;
    const [ax, ay] = last.pts[j];
    const [bx, by] = last.pts[jNext];
    pushTri(rcx, rcy, last.z, 0.5, 1, ax, ay, last.z, 0, 1, bx, by, last.z, 1, 1);
  }

  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  raw.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const creased = toCreasedNormals(raw, creaseAngle);
  raw.dispose();
  return normalizeGeo(creased);
}

function makeCarRing(
  wBot: number,
  wSill: number,
  wMid: number,
  wBelt: number,
  wTop: number,
  yBot: number,
  ySill: number,
  yMid: number,
  yBelt: number,
  yTop: number,
  yCrown: number
): [number, number][] {
  return [
    [-wBot, yBot],
    [wBot, yBot],
    [wSill, ySill],
    [wMid, yMid],
    [wBelt, yBelt],
    [wTop, yTop],
    [0, yCrown],
    [-wTop, yTop],
    [-wBelt, yBelt],
    [-wMid, yMid],
    [-wSill, ySill],
  ];
}

/**
 * Displaces vertices of an IcosahedronGeometry organically with deterministic trig harmonics
 * for natural leafy tree canopies, shrubs, and organic sandbags.
 */
export function createOrganicBlob(
  radius: number,
  detail: number,
  noiseAmp: number,
  seed: number,
  scaleX = 1,
  scaleY = 1,
  scaleZ = 1
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;
    const wave =
      Math.sin(nx * 3.7 + seed) *
      Math.cos(ny * 4.1 - seed * 0.6) *
      Math.sin(nz * 3.3 + seed * 1.3);
    const wave2 = Math.cos(nx * 7.2 - nz * 5.8 + seed * 2.1) * 0.35;
    const r = radius * (1.0 + (wave + wave2) * noiseAmp);
    pos.setXYZ(i, nx * r * scaleX, ny * r * scaleY, nz * r * scaleZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return normalizeGeo(geo);
}

/**
 * Creates a rounded octagonal/chamfered extruded profile with smooth bevels for buildings & slabs.
 */
export function createOctagonUnitGeo(chamfer = 0.14): THREE.BufferGeometry {
  const h = 0.5;
  const c = chamfer;
  const shape = new THREE.Shape();
  shape.moveTo(-h + c, -h);
  shape.lineTo(h - c, -h);
  shape.quadraticCurveTo(h, -h, h, -h + c);
  shape.lineTo(h, h - c);
  shape.quadraticCurveTo(h, h, h - c, h);
  shape.lineTo(-h + c, h);
  shape.quadraticCurveTo(-h, h, -h, h - c);
  shape.lineTo(-h, -h + c);
  shape.quadraticCurveTo(-h, -h, -h + c, -h);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 3,
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return normalizeGeo(geo);
}

/**
 * Creates a chamfered rubber tire + deep-dish alloy wheel rim + beadlock lip + lug bolts via LatheGeometry.
 * Set `offroad = true` for chunky radial tread lug blocks (Strike Buggy).
 * Oriented so the wheel rolls along local Z axis (axle along local X axis).
 */
export function createWheelGeometry(
  outerRadius: number,
  width: number,
  radialSegs = 20,
  offroad = false
): { tire: THREE.BufferGeometry; rim: THREE.BufferGeometry; brake: THREE.BufferGeometry } {
  const hw = width * 0.5;
  const rimR = outerRadius * (offroad ? 0.5 : 0.62);
  const shoulderR = outerRadius * (offroad ? 0.91 : 0.96);
  const treadBaseR = offroad ? outerRadius * 0.95 : outerRadius;

  // Rounded realistic tire profile hugging the rim lip with slightly bulging sidewalls
  const tirePts = [
    new THREE.Vector2(rimR * 0.98, -hw * 0.78),
    new THREE.Vector2(rimR * 1.04, -hw * 0.88),
    new THREE.Vector2(rimR * 1.24, -hw * 0.99),
    new THREE.Vector2(outerRadius * 0.8, -hw * 1.02),
    new THREE.Vector2(shoulderR, -hw * 0.86),
    new THREE.Vector2(treadBaseR, -hw * 0.72),
    new THREE.Vector2(treadBaseR, hw * 0.72),
    new THREE.Vector2(shoulderR, hw * 0.86),
    new THREE.Vector2(outerRadius * 0.8, hw * 1.02),
    new THREE.Vector2(rimR * 1.24, hw * 0.99),
    new THREE.Vector2(rimR * 1.04, hw * 0.88),
    new THREE.Vector2(rimR * 0.98, hw * 0.78),
    new THREE.Vector2(rimR * 0.98, -hw * 0.78),
  ];
  const tireCore = new THREE.LatheGeometry(tirePts, radialSegs);
  tireCore.rotateZ(Math.PI / 2);
  const tireParts: THREE.BufferGeometry[] = [tireCore];

  if (offroad) {
    // Chunky staggered mud-terrain tread blocks around circumference
    const lugCount = 16;
    const lugH = outerRadius * 0.065;
    const lugGeoBase = new THREE.BoxGeometry(width * 0.36, lugH, (outerRadius * Math.PI * 2) / (lugCount * 1.85));
    for (let i = 0; i < lugCount; i++) {
      const ang = (i / lugCount) * Math.PI * 2;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      for (const side of [-1, 1]) {
        const lug = lugGeoBase.clone();
        lug.rotateX(ang + (side > 0 ? 0.09 : 0));
        const r = treadBaseR + lugH * 0.38;
        const xOff = side * width * 0.24;
        // Slight chevron stagger
        const shiftAng = ang + (side > 0 ? 0.1 : 0);
        lug.translate(xOff, Math.cos(shiftAng) * r, -Math.sin(shiftAng) * r);
        // Reset rotation to match radial normal properly
        const placed = lugGeoBase.clone();
        placed.translate(xOff, r, 0);
        placed.rotateX(shiftAng);
        lug.dispose();
        tireParts.push(placed);
      }
      // Subtle sidewall shoulder bite lugs
      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          const bite = new THREE.BoxGeometry(width * 0.1, outerRadius * 0.09, outerRadius * 0.08);
          bite.translate(side * hw * 0.87, outerRadius * 0.86, 0);
          bite.rotateX(ang);
          tireParts.push(bite);
        }
      }
      void sinA;
      void cosA;
    }
    lugGeoBase.dispose();
  } else {
    // Subtle circumferential street rain grooves (slight stepped outer tread rings)
    for (const gx of [-width * 0.22, width * 0.22]) {
      const groove = new THREE.TorusGeometry(outerRadius * 0.996, 0.008, 4, radialSegs);
      groove.rotateY(Math.PI / 2);
      groove.translate(gx, 0, 0);
      tireParts.push(groove);
    }
  }

  // Deep-dish alloy barrel + beadlock outer lip ring + recessed central hub cap
  const barrel = new THREE.LatheGeometry(
    [
      new THREE.Vector2(rimR * 0.86, -hw * 0.82),
      new THREE.Vector2(rimR * 1.02, -hw * 0.82),
      new THREE.Vector2(rimR * 1.04, -hw * 0.7),
      new THREE.Vector2(rimR * 0.9, -hw * 0.62),
      new THREE.Vector2(rimR * 0.9, hw * 0.56),
      new THREE.Vector2(rimR * 1.04, hw * 0.72),
      new THREE.Vector2(rimR * 1.01, hw * 0.85),
      new THREE.Vector2(rimR * 0.86, hw * 0.82),
      new THREE.Vector2(rimR * 0.86, -hw * 0.82),
    ],
    radialSegs
  );
  barrel.rotateZ(Math.PI / 2);

  // Outer & inner hub face cap
  const hubCap = new THREE.CylinderGeometry(rimR * 0.34, rimR * 0.38, width * 0.24, 12);
  hubCap.rotateZ(Math.PI / 2);
  hubCap.translate(hw * 0.42, 0, 0);
  const hubCapIn = hubCap.clone();
  hubCapIn.translate(-hw * 0.84, 0, 0);

  const rimParts: THREE.BufferGeometry[] = [barrel, hubCap, hubCapIn];

  // 5 bold twin-spokes sitting cleanly INSIDE the rim barrel dish
  const spokeCount = offroad ? 6 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const ang = (i / spokeCount) * Math.PI * 2;
    const spokeLen = rimR * (offroad ? 0.64 : 0.68);
    const spokeR = rimR * (offroad ? 0.14 : 0.1);
    const spokeOut = new THREE.BoxGeometry(width * 0.11, spokeLen, spokeR);
    spokeOut.translate(hw * 0.52, rimR * 0.56, 0);
    spokeOut.rotateX(ang);
    const spokeIn = spokeOut.clone();
    spokeIn.translate(-hw * 1.04, 0, 0);
    rimParts.push(spokeOut, spokeIn);

    // Lug bolts around hub cap
    const lug = new THREE.CylinderGeometry(rimR * 0.055, rimR * 0.055, width * 0.1, 6);
    lug.rotateZ(Math.PI / 2);
    lug.translate(hw * 0.58, rimR * 0.24, 0);
    lug.rotateX(ang);
    rimParts.push(lug);
  }

  // Disc brake rotor sitting inside barrel
  const brake = new THREE.CylinderGeometry(rimR * 0.72, rimR * 0.72, width * 0.1, 16);
  brake.rotateZ(Math.PI / 2);
  brake.translate(hw * 0.08, 0, 0);

  return {
    tire: mergePartsSafe(tireParts),
    rim: mergePartsSafe(rimParts),
    brake: normalizeGeo(brake),
  };
}

/**
 * True 3D multi-section lofted Sports Sedan lower body (with hood, flared fenders, real wheel wells,
 * tumblehome doors, and rear trunk deck) + separate tapered greenhouse cabin glass, pillars & roof.
 * Local forward = -Z. Wheel centers align at z = ±1.34, y = -0.30, x = ±0.88.
 */
export function createSportsSedanGeos(): {
  body: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
  roof: THREE.BufferGeometry;
  pillars: THREE.BufferGeometry;
} {
  // 1. Sculpted 3D lower body (stops at beltline y = 0.34 so upper glass cabin is 100% visible!)
  const bodyStations: LoftStation[] = [
    // Front nose & bumper lip
    { z: -2.42, pts: makeCarRing(0.62, 0.72, 0.78, 0.74, 0.62, -0.32, -0.22, -0.02, 0.06, 0.08, 0.11) },
    { z: -2.26, pts: makeCarRing(0.72, 0.84, 0.90, 0.86, 0.72, -0.34, -0.24, 0.02, 0.14, 0.17, 0.20) },
    // Front wheel well cutout (narrow inner tub + high flared fender arch!)
    { z: -1.78, pts: makeCarRing(0.56, 0.82, 0.94, 0.91, 0.76, -0.34, -0.18, 0.08, 0.22, 0.25, 0.28) },
    { z: -1.34, pts: makeCarRing(0.46, 0.48, 0.96, 0.93, 0.78, -0.12, 0.14, 0.19, 0.27, 0.29, 0.32) },
    { z: -0.92, pts: makeCarRing(0.58, 0.84, 0.94, 0.90, 0.78, -0.34, -0.16, 0.10, 0.29, 0.32, 0.34) },
    // Side doors & rocker sill
    { z: -0.58, pts: makeCarRing(0.78, 0.89, 0.94, 0.89, 0.80, -0.36, -0.24, 0.06, 0.32, 0.34, 0.34) },
    { z: 0.22, pts: makeCarRing(0.78, 0.89, 0.94, 0.89, 0.80, -0.36, -0.24, 0.06, 0.34, 0.36, 0.36) },
    { z: 0.84, pts: makeCarRing(0.58, 0.86, 0.95, 0.91, 0.80, -0.34, -0.14, 0.10, 0.35, 0.37, 0.37) },
    // Rear wheel well cutout + muscular rear haunch
    { z: 1.34, pts: makeCarRing(0.46, 0.48, 0.97, 0.93, 0.80, -0.12, 0.14, 0.20, 0.36, 0.38, 0.38) },
    { z: 1.82, pts: makeCarRing(0.58, 0.84, 0.94, 0.90, 0.76, -0.34, -0.16, 0.12, 0.34, 0.36, 0.37) },
    // Rear trunk deck & bumper
    { z: 2.26, pts: makeCarRing(0.72, 0.84, 0.88, 0.84, 0.70, -0.32, -0.20, 0.08, 0.30, 0.32, 0.33) },
    { z: 2.42, pts: makeCarRing(0.62, 0.74, 0.78, 0.74, 0.60, -0.28, -0.16, 0.06, 0.26, 0.28, 0.29) },
  ];
  const body = createLoftedMeshGeo(bodyStations, Math.PI * 0.26);

  // 2. Glossy dark 360° cabin greenhouse glass (windshield + side windows + fastback rear glass!)
  const makeGlassRing = (wb: number, wt: number, yb: number, yt: number, yc: number): [number, number][] => [
    [-wb, yb],
    [wb, yb],
    [wb * 0.98, (yb + yt) * 0.5],
    [wt, yt],
    [0, yc],
    [-wt, yt],
    [-wb * 0.98, (yb + yt) * 0.5],
  ];
  const glass = createLoftedMeshGeo(
    [
      { z: -0.94, pts: makeGlassRing(0.73, 0.70, 0.31, 0.34, 0.35) },
      { z: -0.28, pts: makeGlassRing(0.74, 0.59, 0.31, 0.86, 0.89) },
      { z: 0.62, pts: makeGlassRing(0.75, 0.58, 0.33, 0.87, 0.90) },
      { z: 1.54, pts: makeGlassRing(0.74, 0.66, 0.34, 0.39, 0.40) },
    ],
    Math.PI * 0.2
  );

  // 3. Body-painted roof cap sitting cleanly atop the glass greenhouse
  const roof = createLoftedMeshGeo(
    [
      { z: -0.32, pts: makeGlassRing(0.62, 0.58, 0.84, 0.89, 0.92) },
      { z: 0.16, pts: makeGlassRing(0.62, 0.58, 0.85, 0.91, 0.94) },
      { z: 0.66, pts: makeGlassRing(0.61, 0.57, 0.84, 0.89, 0.92) },
    ],
    Math.PI * 0.25
  );

  // 4. Painted A-pillars, C-pillars & lower window trim rails framing the glass cleanly
  const pillarParts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    // Sloped A-pillar from cowl to front roof corner
    const aPillar = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.73, 0.33, -0.93),
        new THREE.Vector3(s * 0.61, 0.86, -0.29),
      ]),
      4,
      0.038,
      6,
      false
    );
    // Sloped fastback C-pillar from rear roof corner to rear quarter
    const cPillar = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.60, 0.86, 0.63),
        new THREE.Vector3(s * 0.71, 0.37, 1.53),
      ]),
      4,
      0.052,
      6,
      false
    );
    // Upper roof side rail linking A and C pillars
    const rail = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.61, 0.86, -0.29),
        new THREE.Vector3(s * 0.60, 0.86, 0.63),
      ]),
      4,
      0.038,
      6,
      false
    );
    pillarParts.push(aPillar, cPillar, rail);
  }
  const pillars = mergePartsSafe(pillarParts);

  return { body, glass, roof, pillars };
}

/**
 * Stepped 3D car body shell for traffic hovercars & wrecked cars (distinct hood, windshield, roof & trunk!).
 * Local forward = -Z, bottom flush at y = 0.
 */
export function createCurvedCarBodyGeo(
  length: number,
  height: number,
  width: number,
  suvStyle = false
): THREE.BufferGeometry {
  const sx = width / 1.88;
  const sy = height / 1.32;
  const sz = length / 4.84;
  const stations: LoftStation[] = suvStyle
    ? [
        { z: -2.35 * sz, pts: makeCarRing(0.68 * sx, 0.80 * sx, 0.84 * sx, 0.80 * sx, 0.68 * sx, 0, 0.1 * sy, 0.45 * sy, 0.62 * sy, 0.64 * sy, 0.66 * sy) },
        { z: -1.1 * sz, pts: makeCarRing(0.76 * sx, 0.90 * sx, 0.94 * sx, 0.88 * sx, 0.74 * sx, 0, 0.1 * sy, 0.48 * sy, 0.68 * sy, 0.70 * sy, 0.72 * sy) },
        { z: -0.45 * sz, pts: makeCarRing(0.78 * sx, 0.90 * sx, 0.94 * sx, 0.88 * sx, 0.68 * sx, 0, 0.1 * sy, 0.52 * sy, 0.72 * sy, 1.24 * sy, 1.28 * sy) },
        { z: 1.85 * sz, pts: makeCarRing(0.78 * sx, 0.90 * sx, 0.94 * sx, 0.88 * sx, 0.68 * sx, 0, 0.1 * sy, 0.52 * sy, 0.72 * sy, 1.24 * sy, 1.28 * sy) },
        { z: 2.38 * sz, pts: makeCarRing(0.70 * sx, 0.82 * sx, 0.86 * sx, 0.82 * sx, 0.66 * sx, 0, 0.12 * sy, 0.48 * sy, 0.68 * sy, 1.05 * sy, 1.08 * sy) },
      ]
    : [
        { z: -2.42 * sz, pts: makeCarRing(0.62 * sx, 0.72 * sx, 0.78 * sx, 0.74 * sx, 0.62 * sx, 0.04 * sy, 0.14 * sy, 0.34 * sy, 0.42 * sy, 0.44 * sy, 0.46 * sy) },
        { z: -1.1 * sz, pts: makeCarRing(0.66 * sx, 0.88 * sx, 0.94 * sx, 0.89 * sx, 0.76 * sx, 0, 0.14 * sy, 0.44 * sy, 0.64 * sy, 0.67 * sy, 0.69 * sy) },
        { z: -0.35 * sz, pts: makeCarRing(0.76 * sx, 0.88 * sx, 0.94 * sx, 0.88 * sx, 0.64 * sx, 0, 0.14 * sy, 0.44 * sy, 0.72 * sy, 1.24 * sy, 1.28 * sy) },
        { z: 0.72 * sz, pts: makeCarRing(0.76 * sx, 0.88 * sx, 0.94 * sx, 0.88 * sx, 0.63 * sx, 0, 0.14 * sy, 0.44 * sy, 0.72 * sy, 1.24 * sy, 1.28 * sy) },
        { z: 1.62 * sz, pts: makeCarRing(0.72 * sx, 0.86 * sx, 0.92 * sx, 0.86 * sx, 0.72 * sx, 0, 0.14 * sy, 0.44 * sy, 0.70 * sy, 0.72 * sy, 0.74 * sy) },
        { z: 2.4 * sz, pts: makeCarRing(0.62 * sx, 0.74 * sx, 0.78 * sx, 0.74 * sx, 0.60 * sx, 0.06 * sy, 0.18 * sy, 0.40 * sy, 0.60 * sy, 0.62 * sy, 0.64 * sy) },
      ];
  return createLoftedMeshGeo(stations, Math.PI * 0.25);
}

/**
 * Curved aerodynamic canopy glass shell matching car body profile.
 */
export function createCurvedCabinGlassGeo(
  length: number,
  height: number,
  width: number,
  suvStyle = false
): THREE.BufferGeometry {
  const sx = width / 1.56;
  const sy = height / 1.24;
  const sz = length / 4.35;
  const ring = (wb: number, wt: number, yb: number, yt: number): [number, number][] => [
    [-wb * sx, yb * sy],
    [wb * sx, yb * sy],
    [wt * sx, yt * sy],
    [0, (yt + 0.03) * sy],
    [-wt * sx, yt * sy],
  ];
  const stations: LoftStation[] = suvStyle
    ? [
        { z: -0.9 * sz, pts: ring(0.74, 0.68, 0.0, 0.04) },
        { z: -0.35 * sz, pts: ring(0.74, 0.6, 0.0, 0.56) },
        { z: 1.6 * sz, pts: ring(0.74, 0.6, 0.0, 0.56) },
        { z: 1.95 * sz, pts: ring(0.72, 0.64, 0.0, 0.06) },
      ]
    : [
        { z: -0.94 * sz, pts: ring(0.74, 0.7, 0.0, 0.03) },
        { z: -0.3 * sz, pts: ring(0.75, 0.6, 0.0, 0.55) },
        { z: 0.62 * sz, pts: ring(0.75, 0.59, 0.0, 0.55) },
        { z: 1.48 * sz, pts: ring(0.73, 0.65, 0.0, 0.05) },
      ];
  return createLoftedMeshGeo(stations, Math.PI * 0.22);
}

/**
 * Industrial ribbed metal oil drum sculpted with LatheGeometry (bottom flush at y = 0).
 */
export function createRibbedDrumGeo(radius = 0.31, height = 0.96): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.96, 0),
    new THREE.Vector2(radius * 1.03, 0.03),
    new THREE.Vector2(radius * 1.03, 0.07),
    new THREE.Vector2(radius * 0.96, 0.1),
    new THREE.Vector2(radius * 0.96, height * 0.31),
    new THREE.Vector2(radius * 1.06, height * 0.34),
    new THREE.Vector2(radius * 1.06, height * 0.39),
    new THREE.Vector2(radius * 0.96, height * 0.42),
    new THREE.Vector2(radius * 0.96, height * 0.61),
    new THREE.Vector2(radius * 1.06, height * 0.64),
    new THREE.Vector2(radius * 1.06, height * 0.69),
    new THREE.Vector2(radius * 0.96, height * 0.72),
    new THREE.Vector2(radius * 0.96, height - 0.07),
    new THREE.Vector2(radius * 1.03, height - 0.04),
    new THREE.Vector2(radius * 1.03, height),
    new THREE.Vector2(radius * 0.9, height),
    new THREE.Vector2(radius * 0.88, height - 0.035),
    new THREE.Vector2(0, height - 0.035),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return normalizeGeo(geo);
}

/**
 * Corrugated shipping container shell with beveled corner frame & ribbed side panels.
 */
export function createCorrugatedContainerGeo(w = 2.45, h = 2.55, l = 6.0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Chamfered main core hull
  const coreShape = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  coreShape.moveTo(-hw + 0.08, -hh);
  coreShape.lineTo(hw - 0.08, -hh);
  coreShape.quadraticCurveTo(hw, -hh, hw, -hh + 0.08);
  coreShape.lineTo(hw, hh - 0.08);
  coreShape.quadraticCurveTo(hw, hh, hw - 0.08, hh);
  coreShape.lineTo(-hw + 0.08, hh);
  coreShape.quadraticCurveTo(-hw, hh, -hw, hh - 0.08);
  coreShape.lineTo(-hw, -hh + 0.08);
  coreShape.quadraticCurveTo(-hw, -hh, -hw + 0.08, -hh);
  const core = new THREE.ExtrudeGeometry(coreShape, {
    depth: l - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 2,
  });
  core.center();
  core.translate(0, h * 0.5, 0);
  parts.push(core);

  // Corrugation ribs along both long sides & roof using slender cylinders
  const ribCount = 10;
  for (let i = 0; i < ribCount; i++) {
    const z = -l * 0.44 + (i / (ribCount - 1)) * l * 0.88;
    const ribL = new THREE.CylinderGeometry(0.055, 0.055, h * 0.86, 5);
    ribL.translate(-hw - 0.015, h * 0.5, z);
    const ribR = ribL.clone();
    ribR.translate(w + 0.03, 0, 0);
    const ribTop = new THREE.CylinderGeometry(0.05, 0.05, w * 0.9, 5);
    ribTop.rotateZ(Math.PI / 2);
    ribTop.translate(0, h + 0.015, z);
    parts.push(ribL, ribR, ribTop);
  }
  return mergePartsSafe(parts);
}

/**
 * Curved organic tree trunk & branching limbs built with CatmullRomCurve3 + TubeGeometry.
 */
export function createOrganicTreeTrunkGeo(): THREE.BufferGeometry {
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, 1.15, -0.06),
    new THREE.Vector3(-0.06, 2.4, 0.12),
    new THREE.Vector3(0.05, 3.65, 0.02),
  ]);
  const b1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.02, 2.25, 0.08),
    new THREE.Vector3(-0.55, 3.05, 0.35),
    new THREE.Vector3(-1.05, 3.75, 0.25),
  ]);
  const b2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.04, 2.6, 0.04),
    new THREE.Vector3(0.58, 3.28, -0.26),
    new THREE.Vector3(0.95, 3.92, -0.38),
  ]);
  const b3 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 2.9, 0.02),
    new THREE.Vector3(-0.22, 3.65, -0.58),
    new THREE.Vector3(-0.42, 4.18, -0.82),
  ]);
  const roots = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.46, 0),
      new THREE.Vector2(0.32, 0.32),
      new THREE.Vector2(0.24, 0.8),
      new THREE.Vector2(0.18, 1.0),
    ],
    8
  );
  return mergePartsSafe([
    roots,
    new THREE.TubeGeometry(mainCurve, 10, 0.21, 7, false),
    new THREE.TubeGeometry(b1, 7, 0.1, 6, false),
    new THREE.TubeGeometry(b2, 7, 0.095, 6, false),
    new THREE.TubeGeometry(b3, 6, 0.085, 6, false),
  ]);
}

/**
 * Curved multi-lobe organic tree canopy using vertex-displaced IcosahedronGeometry.
 */
export function createOrganicTreeCanopyGeo(): THREE.BufferGeometry {
  const cTop = createOrganicBlob(1.48, 1, 0.18, 1.3, 1.15, 0.84, 1.12);
  cTop.translate(0.08, 4.85, -0.05);
  const cL = createOrganicBlob(1.16, 1, 0.2, 3.7, 1.1, 0.86, 1.02);
  cL.translate(-1.05, 4.05, 0.32);
  const cR = createOrganicBlob(1.1, 1, 0.18, 6.2, 1.08, 0.82, 1.08);
  cR.translate(0.95, 4.18, -0.38);
  const cBack = createOrganicBlob(0.95, 1, 0.22, 8.9, 1.05, 0.85, 0.96);
  cBack.translate(-0.35, 4.35, -0.82);
  return mergePartsSafe([cTop, cL, cR, cBack]);
}

/**
 * Aerodynamic capsule/disc Security Drone chassis via LatheGeometry + 4 curved rotor arms via TubeGeometry.
 */
export function createSecurityDroneBodyGeo(): THREE.BufferGeometry {
  const discPts = [
    new THREE.Vector2(0, -0.34),
    new THREE.Vector2(0.28, -0.3),
    new THREE.Vector2(0.58, -0.14),
    new THREE.Vector2(0.68, 0.0),
    new THREE.Vector2(0.58, 0.16),
    new THREE.Vector2(0.32, 0.3),
    new THREE.Vector2(0, 0.34),
  ];
  const shell = new THREE.LatheGeometry(discPts, 16);
  const parts: THREE.BufferGeometry[] = [shell];

  // 4 curved tubular rotor arms + protective shrouded ducts
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dx * 0.48, 0.0, dz * 0.48),
      new THREE.Vector3(dx * 0.88, 0.12, dz * 0.88),
      new THREE.Vector3(dx * 1.18, 0.04, dz * 1.18),
    ]);
    parts.push(new THREE.TubeGeometry(armCurve, 8, 0.06, 6, false));

    const duct = new THREE.TorusGeometry(0.34, 0.045, 6, 14);
    duct.rotateX(Math.PI / 2);
    duct.translate(dx * 1.18, 0.05, dz * 1.18);
    parts.push(duct);
  }
  return mergePartsSafe(parts);
}

/**
 * Beveled elevated Skyway deck slab spanning along local X axis (width w, depth d, thickness t).
 * Slight curved bottom belly + beveled curbs for realistic urban viaduct silhouette.
 */
export function createSkywayDeckGeo(spanLength: number, deckWidth = 7.4, thickness = 1.25): THREE.BufferGeometry {
  const hw = deckWidth * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-hw, 0);
  s.lineTo(hw, 0);
  s.quadraticCurveTo(hw + 0.16, -thickness * 0.25, hw - 0.55, -thickness * 0.85);
  s.quadraticCurveTo(0, -thickness * 1.18, -hw + 0.55, -thickness * 0.85);
  s.quadraticCurveTo(-hw - 0.16, -thickness * 0.25, -hw, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: spanLength,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();
  // Shift top deck flush to y = 0, orient span along local X axis
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.max.y, 0);
  }
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return normalizeGeo(geo);
}

/**
 * Curved reinforced-concrete Arch Tunnel Vault spanning across a 16m road (hollow semicircular bore).
 * Oriented so traffic flies/drives through along local Z axis.
 */
export function createArchTunnelVaultGeo(
  innerRadius = 8.4,
  outerRadius = 11.4,
  length = 24.0
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Flat squared top deck over arch for urban underpass bridge look
  s.moveTo(-outerRadius, 0);
  s.lineTo(-outerRadius, innerRadius + 2.8);
  s.lineTo(outerRadius, innerRadius + 2.8);
  s.lineTo(outerRadius, 0);
  s.lineTo(innerRadius, 0);
  // Inner semicircular arch cutout (ceiling apex at innerRadius + 0.4)
  s.lineTo(innerRadius, 3.2);
  s.absarc(0, 3.2, innerRadius, 0, Math.PI, false);
  s.lineTo(-innerRadius, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.12,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -length * 0.5);
  geo.computeVertexNormals();
  return normalizeGeo(geo);
}

/**
 * Curved futuristic lobby reception desk extruded along an arc.
 */
export function createReceptionDeskGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.absarc(0, 0, 2.75, Math.PI * 0.18, Math.PI * 0.82, false);
  s.absarc(0, 0, 1.95, Math.PI * 0.82, Math.PI * 0.18, true);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.05,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return normalizeGeo(geo);
}

/**
 * Sculpted LatheGeometry ducted fan VTOL turbine shroud + central hub.
 * Open vertical bore along local Y axis (rotateX to tilt thrust vector!).
 */
export function createDuctedFanGeo(outerRadius = 0.62, height = 0.42): THREE.BufferGeometry {
  const hh = height * 0.5;
  const pts = [
    new THREE.Vector2(outerRadius * 0.72, -hh),
    new THREE.Vector2(outerRadius * 0.96, -hh * 0.7),
    new THREE.Vector2(outerRadius, 0),
    new THREE.Vector2(outerRadius * 0.94, hh * 0.85),
    new THREE.Vector2(outerRadius * 0.78, hh),
    new THREE.Vector2(outerRadius * 0.66, hh * 0.6),
    new THREE.Vector2(outerRadius * 0.64, -hh * 0.75),
    new THREE.Vector2(outerRadius * 0.72, -hh),
  ];
  const shroud = new THREE.LatheGeometry(pts, 14);
  const hub = new THREE.CylinderGeometry(outerRadius * 0.2, outerRadius * 0.22, height * 0.6, 8);
  const blade1 = new THREE.CylinderGeometry(0.03, 0.03, outerRadius * 1.32, 5);
  blade1.rotateZ(Math.PI / 2);
  const blade2 = blade1.clone();
  blade2.rotateY(Math.PI / 2);
  return mergePartsSafe([shroud, hub, blade1, blade2]);
}

/**
 * Aero-Interceptor VTOL stealth delta fighter jet (sculpted 3D fuselage spine + thin airfoil delta wings + twin canted tail fins).
 * Local forward = -Z.
 */
export function createDeltaJetHullGeo(): THREE.BufferGeometry {
  const fuseRing = (wB: number, wM: number, wT: number, yB: number, yM: number, yT: number): [number, number][] => [
    [-wB, yB],
    [wB, yB],
    [wM, yM],
    [wT, yT],
    [0, yT + 0.14],
    [-wT, yT],
    [-wM, yM],
  ];
  const fuselage = createLoftedMeshGeo(
    [
      { z: -3.35, pts: fuseRing(0.05, 0.1, 0.05, -0.06, 0.0, 0.05) },
      { z: -2.25, pts: fuseRing(0.28, 0.44, 0.24, -0.18, 0.02, 0.22) },
      { z: -1.15, pts: fuseRing(0.46, 0.72, 0.44, -0.24, 0.04, 0.36) },
      { z: 0.05, pts: fuseRing(0.56, 0.84, 0.5, -0.26, 0.05, 0.4) },
      { z: 1.45, pts: fuseRing(0.52, 0.78, 0.44, -0.24, 0.04, 0.32) },
      { z: 2.65, pts: fuseRing(0.42, 0.6, 0.34, -0.18, 0.02, 0.2) },
    ],
    Math.PI * 0.28
  );

  // Thin aerodynamic swept delta wings (real thin airfoil thickness, not a flat slab!)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.45, 0.35);
  wingShape.lineTo(2.85, -1.65);
  wingShape.lineTo(2.65, -2.18);
  wingShape.lineTo(0.6, -1.92);
  wingShape.lineTo(0.45, -1.92);
  wingShape.closePath();
  const wingR = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  wingR.rotateX(-Math.PI / 2);
  wingR.translate(0, -0.04, 0);

  const wingShapeL = new THREE.Shape();
  wingShapeL.moveTo(-0.45, 0.35);
  wingShapeL.lineTo(-0.45, -1.92);
  wingShapeL.lineTo(-0.6, -1.92);
  wingShapeL.lineTo(-2.65, -2.18);
  wingShapeL.lineTo(-2.85, -1.65);
  wingShapeL.closePath();
  const wingL = new THREE.ExtrudeGeometry(wingShapeL, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  wingL.rotateX(-Math.PI / 2);
  wingL.translate(0, -0.04, 0);

  // Twin canted stealth vertical tail fins
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(1.25, 0);
  finShape.lineTo(0.85, 0.92);
  finShape.lineTo(-0.18, 0.85);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  finGeo.center();
  finGeo.rotateY(Math.PI / 2);
  const finL = finGeo.clone();
  finL.rotateZ(0.34);
  finL.translate(-0.78, 0.56, 1.88);
  const finR = finGeo.clone();
  finR.rotateZ(-0.34);
  finR.translate(0.78, 0.56, 1.88);
  finGeo.dispose();

  return mergePartsSafe([fuselage, wingL, wingR, finL, finR]);
}

/**
 * Armored Heavy Gunship / Military VTOL Dropship lofted 3D fuselage with tapered nose,
 * broad cargo bay, and upswept rear V-tail boom. Local forward = -Z.
 */
export function createGunshipHullGeo(): THREE.BufferGeometry {
  const hullRing = (wB: number, wM: number, wT: number, yB: number, yM: number, yT: number): [number, number][] => [
    [-wB, yB],
    [wB, yB],
    [wM, yM],
    [wT, yT],
    [0, yT + 0.14],
    [-wT, yT],
    [-wM, yM],
  ];
  const fuselage = createLoftedMeshGeo(
    [
      { z: -3.35, pts: hullRing(0.45, 0.72, 0.42, -0.32, 0.02, 0.24) },
      { z: -2.45, pts: hullRing(0.88, 1.32, 0.86, -0.62, 0.08, 0.54) },
      { z: -1.15, pts: hullRing(1.22, 1.72, 1.12, -0.78, 0.16, 1.18) },
      { z: 0.75, pts: hullRing(1.28, 1.78, 1.08, -0.78, 0.2, 1.24) },
      { z: 2.15, pts: hullRing(1.04, 1.46, 0.88, -0.62, 0.26, 1.06) },
      { z: 3.45, pts: hullRing(0.76, 0.96, 0.62, -0.22, 0.34, 0.78) },
    ],
    Math.PI * 0.25
  );

  // Twin V-tail rear stabilizers
  const stabShape = new THREE.Shape();
  stabShape.moveTo(0, 0);
  stabShape.lineTo(1.25, 0);
  stabShape.lineTo(0.85, 0.96);
  stabShape.lineTo(-0.1, 0.9);
  stabShape.closePath();
  const stab = new THREE.ExtrudeGeometry(stabShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  stab.center();
  stab.rotateY(Math.PI / 2);
  const stL = stab.clone(); stL.rotateZ(0.45); stL.translate(-0.98, 1.12, 2.88);
  const stR = stab.clone(); stR.rotateZ(-0.45); stR.translate(0.98, 1.12, 2.88);
  stab.dispose();

  return mergePartsSafe([fuselage, stL, stR]);
}

/**
 * Futuristic Sport Superbike / Cyber-Cycle lofted 3D fairing with sculpted nose cowl,
 * side radiator pods, contoured fuel tank, narrow saddle, and upswept sport tail. Local forward = -Z.
 */
export function createHoverSpeederHullGeo(): THREE.BufferGeometry {
  const ring = (wB: number, wM: number, wT: number, yB: number, yM: number, yT: number): [number, number][] => [
    [-wB, yB],
    [wB, yB],
    [wM, yM],
    [wT, yT],
    [0, yT + 0.05],
    [-wT, yT],
    [-wM, yM],
  ];
  const fairing = createLoftedMeshGeo(
    [
      { z: -2.02, pts: ring(0.08, 0.14, 0.08, 0.04, 0.18, 0.28) },
      { z: -1.48, pts: ring(0.18, 0.34, 0.22, -0.08, 0.2, 0.48) },
      { z: -0.78, pts: ring(0.24, 0.4, 0.26, -0.14, 0.22, 0.58) },
      { z: -0.18, pts: ring(0.22, 0.34, 0.2, -0.14, 0.2, 0.52) },
      { z: 0.42, pts: ring(0.18, 0.24, 0.16, -0.06, 0.16, 0.34) },
      { z: 1.05, pts: ring(0.18, 0.28, 0.2, 0.08, 0.28, 0.48) },
      { z: 1.72, pts: ring(0.08, 0.14, 0.08, 0.34, 0.46, 0.56) },
    ],
    Math.PI * 0.24
  );

  // Twin front suspension fork tubes holding the front hover hub
  const forkL = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.2, 0.48, -0.68),
      new THREE.Vector3(-0.22, -0.05, -1.25),
    ]),
    6,
    0.045,
    6,
    false
  );
  const forkR = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.2, 0.48, -0.68),
      new THREE.Vector3(0.22, -0.05, -1.25),
    ]),
    6,
    0.045,
    6,
    false
  );
  // Twin rear swingarm spars
  const armL = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.2, 0.04, 0.25),
      new THREE.Vector3(-0.22, -0.12, 1.12),
    ]),
    6,
    0.042,
    6,
    false
  );
  const armR = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.2, 0.04, 0.25),
      new THREE.Vector3(0.22, -0.12, 1.12),
    ]),
    6,
    0.042,
    6,
    false
  );

  return mergePartsSafe([fairing, forkL, forkR, armL, armR]);
}

/**
 * Multi-section lofted Tactical Off-Road Buggy / Military Pickup armored body
 * with tapered front nose, flared fender arches, open-side cabin tub, and pickup cargo bed.
 * Local forward = -Z. Wheel wells align at x = ±1.02, y = -0.34, z = ±1.28.
 */
export function createTacticalBuggyHullGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Lofted tapered front hood & front fender bay (z = -2.08 to -0.58)
  const nose = createLoftedMeshGeo(
    [
      { z: -2.08, pts: makeCarRing(0.56, 0.64, 0.68, 0.64, 0.52, -0.06, 0.06, 0.24, 0.36, 0.40, 0.44) },
      { z: -1.78, pts: makeCarRing(0.50, 0.72, 0.84, 0.80, 0.62, -0.06, 0.14, 0.30, 0.42, 0.46, 0.50) },
      { z: -1.28, pts: makeCarRing(0.46, 0.52, 0.84, 0.82, 0.64, 0.02, 0.22, 0.36, 0.46, 0.50, 0.55) },
      { z: -0.58, pts: makeCarRing(0.62, 0.76, 0.82, 0.78, 0.68, -0.08, 0.08, 0.34, 0.50, 0.54, 0.58) },
    ],
    Math.PI * 0.24
  );
  parts.push(nose);

  // 2. Central lower armored floor tub & cut-down side doors (open cab!)
  const tubFloor = new THREE.BoxGeometry(1.48, 0.14, 2.75);
  tubFloor.translate(0, -0.08, 0.08);
  parts.push(tubFloor);

  for (const side of [-1, 1]) {
    const doorShape = new THREE.Shape();
    doorShape.moveTo(-0.6, -0.06);
    doorShape.lineTo(0.8, -0.06);
    doorShape.lineTo(0.88, 0.48);
    doorShape.lineTo(0.54, 0.52);
    doorShape.lineTo(0.28, 0.30);
    doorShape.lineTo(-0.34, 0.30);
    doorShape.lineTo(-0.6, 0.54);
    doorShape.closePath();
    const door = new THREE.ExtrudeGeometry(doorShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    door.translate(0, 0, -0.07);
    door.rotateY(-Math.PI / 2);
    door.translate(side * 0.72, 0, 0);
    parts.push(door);
  }

  // 3. Rear pickup bed & sculpted rear quarter panels with wheel well clearance
  const bedBase = new THREE.BoxGeometry(1.36, 0.22, 1.32);
  bedBase.translate(0, 0.06, 1.40);
  parts.push(bedBase);

  const tailgate = new THREE.ExtrudeGeometry(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.74, -0.04);
      s.lineTo(0.74, -0.04);
      s.lineTo(0.7, 0.46);
      s.lineTo(-0.7, 0.46);
      s.closePath();
      return s;
    })(),
    { depth: 0.12, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 1 }
  );
  tailgate.translate(0, 0, 1.98);
  parts.push(tailgate);

  const rearDeckShape = new THREE.Shape();
  rearDeckShape.moveTo(0.68, -0.06);
  rearDeckShape.lineTo(0.84, -0.06);
  rearDeckShape.lineTo(0.96, 0.22);
  rearDeckShape.lineTo(1.62, 0.22);
  rearDeckShape.lineTo(1.74, -0.02);
  rearDeckShape.lineTo(2.04, -0.02);
  rearDeckShape.lineTo(2.08, 0.46);
  rearDeckShape.lineTo(1.88, 0.56);
  rearDeckShape.lineTo(0.72, 0.56);
  rearDeckShape.closePath();
  for (const side of [-1, 1]) {
    const qPanel = new THREE.ExtrudeGeometry(rearDeckShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    qPanel.translate(0, 0, -0.09);
    qPanel.rotateY(-Math.PI / 2);
    qPanel.translate(side * 0.72, 0, 0);
    parts.push(qPanel);
  }

  return mergePartsSafe(parts);
}

/**
 * Beveled trapezoidal off-road wheel-arch fender flare wrapping cleanly over a tire.
 * Oriented along local Z axis, protruding toward +X.
 */
export function createBuggyFenderFlareGeo(
  innerRadius = 0.62,
  width = 0.34,
  thickness = 0.12
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-innerRadius - 0.16, -0.08);
  s.lineTo(-innerRadius - 0.04, 0.24);
  s.quadraticCurveTo(-innerRadius * 0.52, innerRadius * 0.66, 0, innerRadius * 0.66);
  s.quadraticCurveTo(innerRadius * 0.52, innerRadius * 0.66, innerRadius + 0.04, 0.24);
  s.lineTo(innerRadius + 0.16, -0.08);
  s.lineTo(innerRadius + 0.02, -0.08);
  s.lineTo(innerRadius - 0.08, 0.18);
  s.quadraticCurveTo(innerRadius * 0.45, innerRadius * 0.54, 0, innerRadius * 0.54);
  s.quadraticCurveTo(-innerRadius * 0.45, innerRadius * 0.54, -innerRadius + 0.08, 0.18);
  s.lineTo(-innerRadius - 0.02, -0.08);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: thickness * 0.25,
    bevelSize: thickness * 0.2,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-width * 0.5, 0, 0);
  return normalizeGeo(geo);
}

/**
 * Sleek beveled swept forward canard fin for aircraft (Interceptor / Valkyrie Shuttle).
 */
export function createAeroCanardGeo(span = 0.95, rootChord = 0.62): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, rootChord * 0.5);
  s.lineTo(span, -rootChord * 0.18);
  s.lineTo(span * 0.92, -rootChord * 0.5);
  s.lineTo(0, -rootChord * 0.35);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.03, 0);
  return normalizeGeo(geo);
}

/**
 * Sleek 3D lofted twin-boom luxury Valkyrie Shuttle fuselage + thin swept connecting wings.
 * Local forward = -Z.
 */
export function createTwinBoomShuttleHullGeo(): THREE.BufferGeometry {
  const sRing = (wB: number, wM: number, wT: number, yB: number, yM: number, yT: number): [number, number][] => [
    [-wB, yB],
    [wB, yB],
    [wM, yM],
    [wT, yT],
    [0, yT + 0.12],
    [-wT, yT],
    [-wM, yM],
  ];
  const core = createLoftedMeshGeo(
    [
      { z: -2.9, pts: sRing(0.14, 0.24, 0.14, -0.1, 0.0, 0.08) },
      { z: -2.1, pts: sRing(0.45, 0.72, 0.5, -0.28, 0.02, 0.3) },
      { z: -0.9, pts: sRing(0.76, 1.05, 0.78, -0.44, 0.06, 0.52) },
      { z: 0.45, pts: sRing(0.8, 1.08, 0.76, -0.46, 0.06, 0.56) },
      { z: 1.85, pts: sRing(0.68, 0.94, 0.62, -0.36, 0.04, 0.42) },
      { z: 2.68, pts: sRing(0.42, 0.58, 0.36, -0.2, 0.02, 0.2) },
    ],
    Math.PI * 0.25
  );

  // Swept horizontal wings connecting core to twin side booms
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-2.25, -0.9);
  wingShape.lineTo(2.25, -0.9);
  wingShape.lineTo(2.15, -0.05);
  wingShape.lineTo(0.85, 0.92);
  wingShape.lineTo(-0.85, 0.92);
  wingShape.lineTo(-2.15, -0.05);
  wingShape.closePath();

  const wings = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  wings.center();
  wings.rotateX(-Math.PI / 2);
  wings.translate(0, -0.06, 0.35);

  return mergePartsSafe([core, wings]);
}

/**
 * Sculpted V-taper armored humanoid mech torso with beveled pectoral plates.
 * Centered horizontally, waist near bottom y = -0.45, shoulder line near y = +0.45.
 */
export function createHumanoidChestGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Front silhouette in XY (+Y up)
  s.moveTo(-0.28, -0.42);
  s.lineTo(0.28, -0.42);
  s.lineTo(0.42, -0.08);
  s.lineTo(0.56, 0.24);
  s.lineTo(0.44, 0.44);
  s.lineTo(0.18, 0.46);
  s.lineTo(0, 0.36);
  s.lineTo(-0.18, 0.46);
  s.lineTo(-0.44, 0.44);
  s.lineTo(-0.56, 0.24);
  s.lineTo(-0.42, -0.08);
  s.closePath();

  const torso = new THREE.ExtrudeGeometry(s, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 4,
  });
  torso.center();

  // Sloped front sternum plate for authentic sci-fi mech read
  const pecShape = new THREE.Shape();
  pecShape.moveTo(-0.34, 0.0);
  pecShape.lineTo(0.34, 0.0);
  pecShape.lineTo(0.44, 0.28);
  pecShape.lineTo(0, 0.34);
  pecShape.lineTo(-0.44, 0.28);
  pecShape.closePath();
  const pec = new THREE.ExtrudeGeometry(pecShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.025,
    bevelSegments: 1,
  });
  pec.center();
  pec.translate(0, 0.12, 0.24);

  return mergePartsSafe([torso, pec]);
}

/**
 * Angular tactical combat mech helmet shell (replaces flat cylinder head).
 */
export function createHumanoidHelmetGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // Side profile (+X -> forward -Z after rotateY, flip to +Z for robot facing)
  s.moveTo(-0.16, -0.14);
  s.lineTo(0.12, -0.15);
  s.lineTo(0.24, -0.04);
  s.lineTo(0.22, 0.1);
  s.lineTo(0.06, 0.2);
  s.lineTo(-0.14, 0.18);
  s.lineTo(-0.22, 0.04);
  s.closePath();

  const helmet = new THREE.ExtrudeGeometry(s, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  helmet.center();
  // Map +X profile to +Z forward (robot faces +Z)
  helmet.rotateY(-Math.PI / 2);
  return normalizeGeo(helmet);
}

