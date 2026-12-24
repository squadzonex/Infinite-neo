import * as THREE from 'three';
import { hash2D, mulberry32, periodicFbm2D } from './noise';

export interface ProceduralMaterialLibrary {
  roadMaterial: THREE.MeshStandardMaterial;
  roadCrossMaterial: THREE.MeshStandardMaterial;
  sidewalkMaterial: THREE.MeshStandardMaterial;
  curbMaterial: THREE.MeshStandardMaterial;
  gratingMaterial: THREE.MeshStandardMaterial;
  buildingFacades: THREE.MeshStandardMaterial[];
  lobbyMarbleMaterial: THREE.MeshStandardMaterial;
  darkTrimMaterial: THREE.MeshStandardMaterial;
  lampPoleMaterial: THREE.MeshStandardMaterial;
  glassCanopyMaterial: THREE.MeshStandardMaterial;
  radarDomeMaterial: THREE.MeshStandardMaterial;
  helipadMaterial: THREE.MeshBasicMaterial;
  containerMaterial: THREE.MeshStandardMaterial;
  foliageMaterial: THREE.MeshStandardMaterial;
  bushMaterial: THREE.MeshStandardMaterial;
  barkMaterial: THREE.MeshStandardMaterial;
  sandbagMaterial: THREE.MeshStandardMaterial;
  wreckMaterial: THREE.MeshStandardMaterial;
  drumMaterial: THREE.MeshStandardMaterial;
  lightShaftMaterial: THREE.MeshBasicMaterial;
  glowPoolMaterial: THREE.MeshBasicMaterial;
  holoSignMaterials: [
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
    THREE.MeshBasicMaterial,
  ];
  emissiveMaterials: {
    cyan: THREE.MeshStandardMaterial;
    amber: THREE.MeshStandardMaterial;
    magenta: THREE.MeshStandardMaterial;
    warmWhite: THREE.MeshStandardMaterial;
    beaconRed: THREE.MeshStandardMaterial;
  };
  setDaylightFactor: (nightAmount: number) => void;
  rebuildTextures: (textureSize: 256 | 512 | 1024, maxAnisotropy: number) => void;
  dispose: () => void;
}

/**
 * Real-time Heightmap -> Tangent-Space Normal Map converter using Sobel filter.
 */
export function heightMapToNormalTexture(
  heightMap: Float32Array,
  width: number,
  height: number,
  strength: number,
  maxAnisotropy: number
): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);

  const sample = (x: number, y: number): number => {
    const wx = ((x % width) + width) % width;
    const wy = ((y % height) + height) % height;
    return heightMap[wy * width + wx];
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;

      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * width + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createGrayDataTexture(
  values: Float32Array,
  width: number,
  height: number,
  maxAnisotropy: number
): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates diagonal micro-scratch energy for brushed metal, concrete, and worn asphalt.
 */
function sampleMicroScratch(u: number, v: number, x: number, y: number, seed: number): number {
  const streakA = periodicFbm2D(u * 6.0 + v * 0.8, v * 1.4, 8, 2, seed);
  const streakB = periodicFbm2D(u * 1.5, v * 8.0 - u * 1.2, 6, 2, seed + 71);
  const fine = hash2D(x, y, seed + 137);
  const scratchA = streakA > 0.72 ? (streakA - 0.72) * 3.1 : 0;
  const scratchB = streakB > 0.75 ? (streakB - 0.75) * 2.8 : 0;
  return Math.min(1, scratchA + scratchB * 0.75 + (fine > 0.96 ? 0.25 : 0));
}

function createWetAsphaltMaps(size: number, maxAnisotropy: number) {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);

  const heightMap = new Float32Array(size * size);
  const roughMap = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      const puddleNoise = periodicFbm2D(u, v, 3, 4, 421);
      const midNoise = periodicFbm2D(u, v, 12, 3, 733);
      const microGrain = hash2D(x, y, 911);
      const crackNoise = Math.abs(periodicFbm2D(u, v, 5, 3, 1231) - 0.5);
      const crackMask = 1.0 - THREE.MathUtils.smoothstep(crackNoise, 0.0, 0.018);

      // Subtle Ambient Occlusion darkening near curb gutters & cracks
      const gutterAO = 0.55 + 0.45 * THREE.MathUtils.smoothstep(Math.min(u, 1 - u), 0.0, 0.14);
      const crackAO = 1.0 - crackMask * 0.58;

      // Subtle tire-wear tracks centered around the two lanes (u ~ 0.27 and u ~ 0.73)
      const laneDist = Math.min(Math.abs(u - 0.27), Math.abs(u - 0.73));
      const tireWear = 1.0 - THREE.MathUtils.smoothstep(laneDist, 0.04, 0.14);
      const scratch = sampleMicroScratch(u, v, x, y, 619);

      const puddleMask = THREE.MathUtils.smoothstep(puddleNoise, 0.37, 0.48);

      const rawHeight = midNoise * 0.55 + microGrain * 0.45 - crackMask * 0.48;
      heightMap[idx] = puddleMask * rawHeight + (1 - puddleMask) * 0.22;

      // Mirror-smooth puddles, slightly polished tire tracks, micro-scratches variation
      const asphaltRough =
        0.74 + midNoise * 0.14 + microGrain * 0.06 - tireWear * 0.19 - scratch * 0.14 + crackMask * 0.16;
      roughMap[idx] = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(0.035, asphaltRough, puddleMask),
        0.03,
        0.96
      );

      const baseTone = 17 + midNoise * 16 + microGrain * 9 + scratch * 5;
      const wetDarken = THREE.MathUtils.lerp(0.55, 1.0, puddleMask) * gutterAO * crackAO;
      const c = Math.max(5, Math.round(baseTone * wetDarken));

      const p = idx * 4;
      imgData.data[p] = c;
      imgData.data[p + 1] = Math.round(c * 1.04);
      imgData.data[p + 2] = Math.round(c * 1.13);
      imgData.data[p + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Subtle worn road markings & edge lane lines
  ctx.fillStyle = 'rgba(210, 224, 240, 0.42)';
  ctx.fillRect(size * 0.491, size * 0.05, size * 0.018, size * 0.26);
  ctx.fillRect(size * 0.491, size * 0.55, size * 0.018, size * 0.26);

  // Shoulder reflective cyan lines
  ctx.fillStyle = 'rgba(56, 189, 248, 0.30)';
  ctx.fillRect(Math.max(4, size * 0.025), 0, Math.max(2, size * 0.008), size);
  ctx.fillRect(size - Math.max(6, size * 0.033), 0, Math.max(2, size * 0.008), size);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = heightMapToNormalTexture(heightMap, size, size, 3.1, maxAnisotropy);
  const roughnessMap = createGrayDataTexture(roughMap, size, size, maxAnisotropy);

  return { map, normalMap, roughnessMap };
}

function createSidewalkMaps(size: number, maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);

  const heightMap = new Float32Array(size * size);
  const roughMap = new Float32Array(size * size);
  const tiles = 8;
  const tilePx = size / tiles;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ty = y % tilePx;
    const tileYIdx = Math.floor(y / tilePx);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const tx = x % tilePx;
      const tileXIdx = Math.floor(x / tilePx);
      const idx = y * size + x;

      const edgeDist = Math.min(tx, tilePx - tx, ty, tilePx - ty);
      const isSeam = edgeDist < Math.max(1.5, tilePx * 0.045);
      // Soft Ambient Occlusion halo darkening smoothly near every concrete slab joint
      const seamAO = 0.56 + 0.44 * THREE.MathUtils.smoothstep(edgeDist, 0.0, tilePx * 0.16);

      const tileShift = (hash2D(tileXIdx, tileYIdx, 503) - 0.5) * 0.12;
      const damp = periodicFbm2D(u, v, 4, 4, 211);
      const grain = hash2D(x, y, 313);
      const crackNoise = Math.abs(periodicFbm2D(u, v, 7, 3, 887) - 0.5);
      const crackMask = 1.0 - THREE.MathUtils.smoothstep(crackNoise, 0.0, 0.015);
      const scratch = sampleMicroScratch(u, v, x, y, 409);

      const h = isSeam ? 0.1 : 0.72 + grain * 0.12 + tileShift * 0.45 - crackMask * 0.42;
      heightMap[idx] = h;

      const wetMask = THREE.MathUtils.smoothstep(damp, 0.34, 0.56);
      const baseRough = isSeam ? 0.92 : THREE.MathUtils.lerp(0.18, 0.78, wetMask);
      roughMap[idx] = THREE.MathUtils.clamp(
        baseRough - scratch * 0.15 + crackMask * 0.14,
        0.08,
        0.96
      );

      const base = isSeam ? 22 : 52 + tileShift * 74 + grain * 9 + scratch * 6;
      const wetFactor = THREE.MathUtils.lerp(0.68, 1.0, wetMask);
      const crackAO = 1.0 - crackMask * 0.52;
      const val = Math.max(10, Math.min(255, Math.round(base * wetFactor * seamAO * crackAO)));

      const p = idx * 4;
      imgData.data[p] = val;
      imgData.data[p + 1] = Math.round(val * 1.03);
      imgData.data[p + 2] = Math.round(val * 1.09);
      imgData.data[p + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = heightMapToNormalTexture(heightMap, size, size, 3.6, maxAnisotropy);
  const roughnessMap = createGrayDataTexture(roughMap, size, size, maxAnisotropy);

  return { map, normalMap, roughnessMap };
}

/**
 * Cracked weathered concrete with heavy bottom AO & edge wear for curbs and building plinths.
 */
function createCurbConcreteMaps(size: number, maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);

  const heightMap = new Float32Array(size * size);
  const roughMap = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      const blockEdge = Math.min((u * 4) % 1, 1 - ((u * 4) % 1));
      const jointAO = 0.52 + 0.48 * THREE.MathUtils.smoothstep(blockEdge, 0.0, 0.06);
      // Grime & Ambient Occlusion darkened toward bottom of curb/plinth
      const bottomAO = 0.52 + 0.48 * THREE.MathUtils.smoothstep(v, 0.0, 0.45);
      const noise = periodicFbm2D(u, v, 6, 4, 1543);
      const crackNoise = Math.abs(periodicFbm2D(u, v, 9, 3, 2111) - 0.5);
      const crack = 1.0 - THREE.MathUtils.smoothstep(crackNoise, 0.0, 0.022);
      const grain = hash2D(x, y, 727);
      const scratch = sampleMicroScratch(u, v, x, y, 991);

      heightMap[idx] = 0.65 + noise * 0.2 + grain * 0.1 - crack * 0.5 - (1 - jointAO) * 0.4;
      roughMap[idx] = THREE.MathUtils.clamp(
        0.72 + noise * 0.18 - scratch * 0.16 + crack * 0.12,
        0.35,
        0.96
      );

      // Subtle yellow/amber safety paint wear along very top edge of curb blocks
      const isTopEdge = v > 0.86 && ((u * 8) % 1) < 0.62;
      const base = (58 + noise * 28 + grain * 12) * jointAO * bottomAO * (1 - crack * 0.55);

      const p = idx * 4;
      if (isTopEdge && noise > 0.36) {
        imgData.data[p] = Math.min(255, Math.round(base * 1.65 + 42));
        imgData.data[p + 1] = Math.min(255, Math.round(base * 1.38 + 26));
        imgData.data[p + 2] = Math.round(base * 0.65);
      } else {
        const c = Math.max(12, Math.min(255, Math.round(base)));
        imgData.data[p] = c;
        imgData.data[p + 1] = Math.round(c * 1.02);
        imgData.data[p + 2] = Math.round(c * 1.06);
      }
      imgData.data[p + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = heightMapToNormalTexture(heightMap, size, size, 4.0, maxAnisotropy);
  const roughnessMap = createGrayDataTexture(roughMap, size, size, maxAnisotropy);

  return { map, normalMap, roughnessMap };
}

/**
 * Metallic storm-drain grating with recessed perforated slots, deep AO, and scratched steel finish.
 */
function createGratingMaps(size: number, maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);

  const heightMap = new Float32Array(size * size);
  const roughMap = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      const border = u < 0.08 || u > 0.92 || v < 0.08 || v > 0.92;
      const barY = (v * 9) % 1;
      const barX = (u * 3) % 1;
      const isSlot = !border && barY > 0.34 && barY < 0.84 && barX > 0.14 && barX < 0.88;
      const scratch = sampleMicroScratch(u, v, x, y, 509);
      const grain = hash2D(x, y, 179);

      if (isSlot) {
        heightMap[idx] = 0.05;
        roughMap[idx] = 0.92;
        const p = idx * 4;
        imgData.data[p] = 6;
        imgData.data[p + 1] = 8;
        imgData.data[p + 2] = 11;
        imgData.data[p + 3] = 255;
      } else {
        heightMap[idx] = border ? 0.92 : 0.84 + grain * 0.06;
        roughMap[idx] = THREE.MathUtils.clamp(0.28 + grain * 0.18 - scratch * 0.16, 0.12, 0.65);
        const steel = Math.round((border ? 64 : 58) + grain * 16 + scratch * 26);
        const p = idx * 4;
        imgData.data[p] = steel;
        imgData.data[p + 1] = Math.round(steel * 1.04);
        imgData.data[p + 2] = Math.round(steel * 1.12);
        imgData.data[p + 3] = 255;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const normalMap = heightMapToNormalTexture(heightMap, size, size, 4.2, maxAnisotropy);
  const roughnessMap = createGrayDataTexture(roughMap, size, size, maxAnisotropy);

  return { map, normalMap, roughnessMap };
}

interface FacadeStyle {
  seed: number;
  cols: number;
  rows: number;
  frameColor: [number, number, number];
  glassColor: [number, number, number];
  windowColors: string[];
  litProbability: number;
  hasNeonBand: boolean;
  neonBandColor: string;
}

function createFacadeMaps(style: FacadeStyle, size: number, maxAnisotropy: number) {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = size;
  emissiveCanvas.height = size;
  const eCtx = emissiveCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const heightMap = new Float32Array(size * size);
  const roughMap = new Float32Array(size * size);
  const metalMap = new Float32Array(size * size);

  const rng = mulberry32(style.seed);
  const cellW = size / style.cols;
  const cellH = size / style.rows;

  // Base metallic frame with panel-seam AO & micro-scratches
  const aImg = aCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    // Rain-streak weathering descending vertically
    const streak = periodicFbm2D(v * 0.25, (y / size) * 0.1, 4, 2, style.seed + 19);
    // Subtle vertical Ambient Occlusion darkening toward the ground (bottom of UV)
    const baseAO = 0.68 + 0.32 * THREE.MathUtils.smoothstep(1.0 - v, 0.0, 0.28);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const micro = hash2D(x, y, style.seed);
      const scratch = sampleMicroScratch(u, v, x, y, style.seed + 313);
      const panelEdge = Math.min((u * style.cols) % 1, 1 - ((u * style.cols) % 1));
      const panelAO = 0.72 + 0.28 * THREE.MathUtils.smoothstep(panelEdge, 0.0, 0.14);

      const rainWeath = 1.0 - Math.max(0, periodicFbm2D(u * 3.0, v * 0.35, 6, 2, style.seed + 55) - 0.55) * 0.35;
      const ao = panelAO * baseAO * rainWeath * (0.94 + streak * 0.06);

      heightMap[idx] = 0.86 + micro * 0.05 - (1 - panelAO) * 0.2;
      roughMap[idx] = THREE.MathUtils.clamp(0.32 + micro * 0.11 - scratch * 0.15, 0.14, 0.62);
      metalMap[idx] = 0.9;

      const p = idx * 4;
      aImg.data[p] = Math.round(style.frameColor[0] * ao + scratch * 12);
      aImg.data[p + 1] = Math.round(style.frameColor[1] * ao + scratch * 12);
      aImg.data[p + 2] = Math.round(style.frameColor[2] * ao + scratch * 14);
      aImg.data[p + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);

  // Draw recessed glass windows with perimeter Ambient Occlusion shadow & mullions
  for (let r = 0; r < style.rows; r++) {
    const floorActive = rng() < 0.72;
    const isBandFloor = style.hasNeonBand && r % 8 === 0;

    for (let c = 0; c < style.cols; c++) {
      const padX = Math.max(2, Math.floor(cellW * 0.15));
      const padY = Math.max(2, Math.floor(cellH * 0.21));
      const wx = Math.floor(c * cellW + padX);
      const wy = Math.floor(r * cellH + padY);
      const ww = Math.max(2, Math.floor(cellW - padX * 2));
      const wh = Math.max(2, Math.floor(cellH - padY * 2));

      // Recessed AO bevel ring around every window pane
      aCtx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      aCtx.lineWidth = Math.max(1, Math.floor(cellW * 0.04));
      aCtx.strokeRect(wx - 0.5, wy - 0.5, ww + 1, wh + 1);

      for (let py = wy; py < wy + wh && py < size; py++) {
        for (let px = wx; px < wx + ww && px < size; px++) {
          const idx = py * size + px;
          heightMap[idx] = 0.14;
          roughMap[idx] = 0.06;
          metalMap[idx] = 0.94;
        }
      }

      aCtx.fillStyle = `rgb(${style.glassColor[0]}, ${style.glassColor[1]}, ${style.glassColor[2]})`;
      aCtx.fillRect(wx, wy, ww, wh);

      // Subtle vertical center mullion bar inside wider windows
      if (ww >= 8) {
        aCtx.fillStyle = 'rgba(8, 12, 20, 0.72)';
        aCtx.fillRect(Math.floor(wx + ww * 0.5), wy, 1, wh);
      }

      const litChance = floorActive ? style.litProbability : style.litProbability * 0.18;
      if (isBandFloor) {
        eCtx.fillStyle = style.neonBandColor;
        eCtx.fillRect(wx, wy + Math.floor(wh * 0.35), ww, Math.max(2, Math.floor(wh * 0.3)));
      } else if (rng() < litChance) {
        const winColor = style.windowColors[Math.floor(rng() * style.windowColors.length)];
        eCtx.fillStyle = winColor;
        eCtx.fillRect(wx, wy, ww, wh);

        // Interior depth silhouette: ceiling strip + blinds/desks
        if (wh > 6 && rng() < 0.52) {
          eCtx.fillStyle = 'rgba(0,0,0,0.48)';
          eCtx.fillRect(wx, wy, ww, Math.floor(wh * 0.3));
        }
        if (ww >= 8) {
          eCtx.fillStyle = 'rgba(0,0,0,0.58)';
          eCtx.fillRect(Math.floor(wx + ww * 0.5), wy, 1, wh);
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  const normalMap = heightMapToNormalTexture(heightMap, size, size, 3.6, maxAnisotropy);
  const roughnessMap = createGrayDataTexture(roughMap, size, size, maxAnisotropy);
  const metalnessMap = createGrayDataTexture(metalMap, size, size, maxAnisotropy);

  return { map, emissiveMap, normalMap, roughnessMap, metalnessMap };
}

/**
 * Generates high-contrast procedural holographic neon signage graphics (zero external images).
 */
function createHoloSignTexture(variant: 0 | 1 | 2): THREE.CanvasTexture {
  const w = 128;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palette =
    variant === 0
      ? { bg: '#041b29', primary: '#22d3ee', accent: '#e0f2fe', frame: '#38bdf8' }
      : variant === 1
        ? { bg: '#261404', primary: '#f59e0b', accent: '#fef3c7', frame: '#fb923c' }
        : { bg: '#24072b', primary: '#e879f9', accent: '#fae8ff', frame: '#c084fc' };

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, w, h);

  // Outer glowing border
  ctx.strokeStyle = palette.frame;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Abstract futuristic emblem circle at top
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w / 2, 56, 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = palette.primary;
  ctx.beginPath();
  ctx.moveTo(w / 2, 34);
  ctx.lineTo(w / 2 + 18, 66);
  ctx.lineTo(w / 2 - 18, 66);
  ctx.closePath();
  ctx.fill();

  // Crisp stylized neo-glyph bars (vertical signage layout)
  ctx.fillStyle = palette.accent;
  const glyphY = [108, 152, 196, 240, 284];
  glyphY.forEach((gy, i) => {
    const pattern = (i + variant) % 3;
    if (pattern === 0) {
      ctx.fillRect(30, gy, 68, 8);
      ctx.fillRect(58, gy, 10, 30);
      ctx.fillRect(34, gy + 22, 60, 6);
    } else if (pattern === 1) {
      ctx.fillRect(32, gy, 64, 7);
      ctx.fillRect(32, gy + 10, 8, 20);
      ctx.fillRect(88, gy + 10, 8, 20);
      ctx.fillRect(46, gy + 18, 36, 6);
    } else {
      ctx.fillRect(30, gy, 24, 8);
      ctx.fillRect(74, gy, 24, 8);
      ctx.fillRect(36, gy + 14, 56, 7);
      ctx.fillRect(50, gy + 25, 28, 6);
    }
  });

  // Glowing lower telemetry bars
  ctx.fillStyle = palette.primary;
  ctx.fillRect(26, 336, 76, 12);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(26, 354, 48, 6);

  // Subtle CRT/hologram scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates soft vertical light-shaft gradient texture for volumetric street-lamp & canopy cones.
 */
function createLightShaftTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.55)');
  grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.24)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates radial puddle light-pool bounce texture for wet asphalt & intersection glow.
 */
function createGlowPoolTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.62)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.24)');
  grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createHelipadTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c1522';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.88)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(size * 0.34, size * 0.28, 18, size * 0.44);
  ctx.fillRect(size * 0.66 - 18, size * 0.28, 18, size * 0.44);
  ctx.fillRect(size * 0.34, size * 0.47, size * 0.32, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Corrugated rusted steel shipping container texture (macro rust patches + vertical ribs + rain streaks).
 */
function createCorrugatedContainerMaps(size: number, maxAnisotropy: number) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const heightMap = new Float32Array(size * size);
  const roughMap = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const grimeVert = 0.65 + 0.35 * THREE.MathUtils.smoothstep(v, 0.0, 0.55);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const rib = Math.sin(u * Math.PI * 2 * 18) * 0.5 + 0.5;
      const macroRust = periodicFbm2D(u, v, 4, 3, 2203);
      const streak = periodicFbm2D(u * 5.0, v * 0.5, 4, 2, 1907);
      const grain = hash2D(x, y, 607);
      const isRust = macroRust > 0.58 || (streak > 0.72 && v < 0.75);

      heightMap[idx] = rib * 0.72 + grain * 0.1 + (isRust ? -0.14 : 0.0);
      roughMap[idx] = isRust ? 0.88 : THREE.MathUtils.clamp(0.46 + grain * 0.18, 0.28, 0.85);

      const p = idx * 4;
      if (isRust) {
        const rs = (0.72 + grain * 0.28) * grimeVert;
        imgData.data[p] = Math.round(112 * rs);
        imgData.data[p + 1] = Math.round(58 * rs);
        imgData.data[p + 2] = Math.round(34 * rs);
      } else {
        const tone = (0.68 + rib * 0.28 + grain * 0.08) * grimeVert;
        imgData.data[p] = Math.round(62 * tone);
        imgData.data[p + 1] = Math.round(86 * tone);
        imgData.data[p + 2] = Math.round(98 * tone);
      }
      imgData.data[p + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;
  const normalMap = heightMapToNormalTexture(heightMap, size, size, 4.4, maxAnisotropy);
  const roughnessMap = createGrayDataTexture(roughMap, size, size, maxAnisotropy);
  return { map, normalMap, roughnessMap };
}

/**
 * Natural mottled olive/forest-green foliage texture (zero flat plastic blobs).
 */
function createFoliageTexture(dry: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = periodicFbm2D(u, v, 8, 3, dry ? 3119 : 2999);
      const n2 = hash2D(x, y, dry ? 443 : 859);
      const lum = 0.52 + n1 * 0.42 + n2 * 0.16;
      const p = (y * size + x) * 4;
      if (dry) {
        img.data[p] = Math.round(96 * lum);
        img.data[p + 1] = Math.round(94 * lum);
        img.data[p + 2] = Math.round(52 * lum);
      } else {
        img.data[p] = Math.round(62 * lum);
        img.data[p + 1] = Math.round(88 * lum);
        img.data[p + 2] = Math.round(44 * lum);
      }
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createProceduralMaterials(
  renderer: THREE.WebGLRenderer,
  initialTextureSize: 256 | 512 | 1024 = 512,
  initialAnisotropyCap = 8
): ProceduralMaterialLibrary {
  const hwMaxAniso = renderer.capabilities.getMaxAnisotropy();
  let currentTexSize = initialTextureSize;
  let currentAniso = Math.min(initialAnisotropyCap, hwMaxAniso);
  let disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const nightShaderState = {
    nightAmount: { value: 0.0 },
  };

  // 1. Wet Asphalt Road Material
  let asphaltMaps = createWetAsphaltMaps(currentTexSize, currentAniso);
  disposableTextures.push(asphaltMaps.map, asphaltMaps.normalMap, asphaltMaps.roughnessMap);

  const makeRoadMaterial = (rot90: boolean) => {
    const mapTex = rot90 ? asphaltMaps.map.clone() : asphaltMaps.map;
    if (rot90) {
      mapTex.center.set(0.5, 0.5);
      mapTex.rotation = Math.PI / 2;
      mapTex.needsUpdate = true;
      disposableTextures.push(mapTex);
    }
    const mat = new THREE.MeshStandardMaterial({
      map: mapTex,
      normalMap: asphaltMaps.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: asphaltMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.08,
      envMapIntensity: 0.78,
    });
    disposableMaterials.push(mat);
    return mat;
  };

  const roadMaterial = makeRoadMaterial(false);
  const roadCrossMaterial = makeRoadMaterial(true);

  // 2. Sidewalk Concrete Material with Joint AO & Micro-Scratches
  const swMaps = createSidewalkMaps(currentTexSize, currentAniso);
  swMaps.map.repeat.set(4, 4);
  swMaps.normalMap.repeat.set(4, 4);
  swMaps.roughnessMap.repeat.set(4, 4);
  disposableTextures.push(swMaps.map, swMaps.normalMap, swMaps.roughnessMap);

  const sidewalkMaterial = new THREE.MeshStandardMaterial({
    map: swMaps.map,
    normalMap: swMaps.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: swMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.06,
    envMapIntensity: 0.72,
  });
  disposableMaterials.push(sidewalkMaterial);

  // 3. Cracked Concrete Curb & Podium Plinth Material
  const curbMaps = createCurbConcreteMaps(currentTexSize, currentAniso);
  curbMaps.map.repeat.set(2, 1);
  curbMaps.normalMap.repeat.set(2, 1);
  curbMaps.roughnessMap.repeat.set(2, 1);
  disposableTextures.push(curbMaps.map, curbMaps.normalMap, curbMaps.roughnessMap);

  const curbMaterial = new THREE.MeshStandardMaterial({
    map: curbMaps.map,
    normalMap: curbMaps.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: curbMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.05,
    envMapIntensity: 0.9,
  });
  disposableMaterials.push(curbMaterial);

  // 4. Metallic Storm-Drain Grating Material
  const grateSize = Math.min(256, currentTexSize) as 256;
  const grateMaps = createGratingMaps(grateSize, currentAniso);
  disposableTextures.push(grateMaps.map, grateMaps.normalMap, grateMaps.roughnessMap);

  const gratingMaterial = new THREE.MeshStandardMaterial({
    map: grateMaps.map,
    normalMap: grateMaps.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: grateMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.88,
    envMapIntensity: 1.35,
  });
  disposableMaterials.push(gratingMaterial);

  // 5. Four Sci-Fi Building Facade Materials:
  // [0] Corporate Blue Glass, [1] Dark Brushed Copper, [2] Sci-Fi Neon Grid, [3] Neo-Brutalist Concrete Horizontal Slits
  const facadeStyles: FacadeStyle[] = [
    {
      seed: 1001,
      cols: 16,
      rows: 32,
      frameColor: [20, 34, 52],
      glassColor: [9, 24, 44],
      windowColors: ['#ffdca8', '#9ee8ff', '#fff2d6', '#7dd3fc'],
      litProbability: 0.44,
      hasNeonBand: true,
      neonBandColor: '#22d3ee',
    },
    {
      seed: 2002,
      cols: 12,
      rows: 24,
      frameColor: [46, 30, 22], // Dark brushed copper panel
      glassColor: [18, 14, 18],
      windowColors: ['#fbbf24', '#fde68a', '#f8fafc', '#fb923c'],
      litProbability: 0.38,
      hasNeonBand: true,
      neonBandColor: '#f59e0b',
    },
    {
      seed: 3003,
      cols: 20,
      rows: 28,
      frameColor: [18, 24, 34],
      glassColor: [8, 16, 28],
      windowColors: ['#67e8f9', '#e0f2fe', '#c4b5fd', '#bae6fd'],
      litProbability: 0.46,
      hasNeonBand: true,
      neonBandColor: '#38bdf8',
    },
    {
      seed: 4004,
      cols: 4, // Wide horizontal concrete slits for Neo-Brutalist Arcology
      rows: 20,
      frameColor: [42, 45, 50],
      glassColor: [8, 12, 18],
      windowColors: ['#fb923c', '#38bdf8', '#fde68a'],
      litProbability: 0.36,
      hasNeonBand: false,
      neonBandColor: '#f59e0b',
    },
  ];

  const buildingFacades = facadeStyles.map((style, facadeIdx) => {
    const f = createFacadeMaps(style, currentTexSize, currentAniso);
    f.map.repeat.set(1, 2);
    f.emissiveMap.repeat.set(1, 2);
    f.normalMap.repeat.set(1, 2);
    f.roughnessMap.repeat.set(1, 2);
    f.metalnessMap.repeat.set(1, 2);
    disposableTextures.push(f.map, f.emissiveMap, f.normalMap, f.roughnessMap, f.metalnessMap);

    const mat = new THREE.MeshStandardMaterial({
      map: f.map,
      normalMap: f.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: f.roughnessMap,
      roughness: 1.0,
      metalnessMap: f.metalnessMap,
      metalness: 1.0,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: f.emissiveMap,
      emissiveIntensity: 0.55,
      envMapIntensity: 1.05,
    });

    // Optimized GLSL World-Space Parallax Interior Mapping Shader with 95m LOD cutoff
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uNightAmount = nightShaderState.nightAmount;
      shader.uniforms.uWarmBias = { value: facadeIdx === 1 || facadeIdx === 3 ? 1.0 : 0.35 };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWorldPosInterior;
           varying vec3 vWorldNormInterior;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vWorldPosInterior = (modelMatrix * vec4(transformed, 1.0)).xyz;
           vWorldNormInterior = normalize(mat3(modelMatrix) * objectNormal);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWorldPosInterior;
           varying vec3 vWorldNormInterior;
           uniform float uNightAmount;
           uniform float uWarmBias;
           float interiorHash(vec3 p) {
             return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453123);
           }`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float vertMask = 1.0 - smoothstep(0.55, 0.78, abs(vWorldNormInterior.y));
           float isGlassPane = 1.0 - smoothstep(0.08, 0.24, roughnessFactor);
           vec3 toCam = vWorldPosInterior - cameraPosition;
           if (vertMask > 0.05 && isGlassPane > 0.05 && dot(toCam, toCam) < 9025.0) {
             vec3 cellSize = vec3(3.6, 3.6, 3.6);
             vec3 rd = normalize(toCam);
             vec3 posIn = vWorldPosInterior - vWorldNormInterior * 0.04;
             vec3 cellIdx = floor(posIn / cellSize);
             vec3 localPos = fract(posIn / cellSize);
             vec3 safeRd = vec3(
               abs(rd.x) < 0.001 ? 0.001 : rd.x,
               abs(rd.y) < 0.001 ? 0.001 : rd.y,
               abs(rd.z) < 0.001 ? 0.001 : rd.z
             );
             vec3 targetPlane = step(vec3(0.0), safeRd);
             vec3 tWalls = (targetPlane - localPos) * cellSize / safeRd;
             float tHit = clamp(min(min(tWalls.x, tWalls.y), tWalls.z), 0.0, 6.0);
             vec3 hitPos = clamp(localPos + (safeRd * tHit) / cellSize, 0.0, 1.0);
             float rHash = interiorHash(cellIdx);
             float isLit = step(0.46 - uNightAmount * 0.22, rHash);
             float isCeiling = smoothstep(0.90, 0.98, hitPos.y);
             float isFloor = 1.0 - smoothstep(0.02, 0.12, hitPos.y);
             float depthFade = exp(-tHit * 0.34);
             float stripX = smoothstep(0.28, 0.42, hitPos.x) * (1.0 - smoothstep(0.58, 0.72, hitPos.x));
             float stripZ = smoothstep(0.28, 0.42, hitPos.z) * (1.0 - smoothstep(0.58, 0.72, hitPos.z));
             float ceilLight = isCeiling * max(stripX, stripZ);
             vec3 warmCol = vec3(1.0, 0.80, 0.50);
             vec3 coolCol = vec3(0.58, 0.86, 1.0);
             vec3 roomTint = mix(coolCol, warmCol, step(1.0 - uWarmBias, fract(rHash * 7.13)));
             vec3 wallShade = roomTint * (0.28 + 0.55 * depthFade) * mix(0.26, 1.0, isLit);
             wallShade = mix(wallShade, wallShade * 0.38, isFloor);
             vec3 dayDepth = mix(vec3(0.08, 0.14, 0.20), wallShade * 0.42, 0.45 + 0.35 * ceilLight);
             vec3 nightDepth = wallShade * (0.36 + 0.45 * ceilLight) * isLit;
             vec3 interiorColor = mix(dayDepth, nightDepth, uNightAmount);
             // Slight 3D recessed darkening behind glass + volumetric interior glow
             diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.74, isGlassPane * vertMask * (1.0 - uNightAmount * 0.45));
             totalEmissiveRadiance += interiorColor * isGlassPane * vertMask;
           }`
        );
    };
    mat.customProgramCacheKey = () => `parallax-facade-${facadeIdx}`;

    disposableMaterials.push(mat);
    return mat;
  });

  // Polished Marble / Architectural Lobby Interior Material
  const lobbyMarbleMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8dde4,
    roughness: 0.22,
    metalness: 0.14,
    envMapIntensity: 1.35,
  });
  disposableMaterials.push(lobbyMarbleMaterial);

  // 6. Gritty Tactical Cover & Vegetation Materials (created once in Shared Asset Pool)
  const contMaps = createCorrugatedContainerMaps(Math.min(512, currentTexSize), currentAniso);
  disposableTextures.push(contMaps.map, contMaps.normalMap, contMaps.roughnessMap);
  const containerMaterial = new THREE.MeshStandardMaterial({
    map: contMaps.map,
    normalMap: contMaps.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap: contMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.68,
    envMapIntensity: 0.9,
  });

  const foliageTex = createFoliageTexture(false, currentAniso);
  const bushTex = createFoliageTexture(true, currentAniso);
  disposableTextures.push(foliageTex, bushTex);

  const foliageMaterial = new THREE.MeshStandardMaterial({
    map: foliageTex,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.65,
  });
  const bushMaterial = new THREE.MeshStandardMaterial({
    map: bushTex,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.6,
  });
  const barkMaterial = new THREE.MeshStandardMaterial({
    color: 0x3f352c,
    roughness: 0.95,
    metalness: 0.02,
  });
  const sandbagMaterial = new THREE.MeshStandardMaterial({
    color: 0x8f8264,
    roughness: 0.94,
    metalness: 0.02,
  });
  const wreckMaterial = new THREE.MeshStandardMaterial({
    color: 0x5c3e32,
    roughness: 0.84,
    metalness: 0.58,
  });
  const drumMaterial = new THREE.MeshStandardMaterial({
    color: 0x4c5952,
    roughness: 0.58,
    metalness: 0.72,
  });

  // Architectural Dark Trim, Street Lamp Steel & Clearcoat Canopy Glass
  const darkTrimMaterial = new THREE.MeshStandardMaterial({
    color: 0x1d2229,
    roughness: 0.44,
    metalness: 0.82,
    envMapIntensity: 1.15,
  });
  const lampPoleMaterial = new THREE.MeshStandardMaterial({
    color: 0x2a313a,
    roughness: 0.34,
    metalness: 0.86,
    envMapIntensity: 1.2,
  });
  const glassCanopyMaterial = new THREE.MeshStandardMaterial({
    color: 0x193142,
    roughness: 0.09,
    metalness: 0.38,
    transparent: true,
    opacity: 0.54,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
  });
  const radarDomeMaterial = new THREE.MeshStandardMaterial({
    color: 0x224a5e,
    emissive: new THREE.Color(0x0891b2),
    emissiveIntensity: 0.14,
    roughness: 0.12,
    metalness: 0.32,
    transparent: true,
    opacity: 0.52,
    envMapIntensity: 1.55,
  });
  const helipadTex = createHelipadTexture();
  disposableTextures.push(helipadTex);
  const helipadMaterial = new THREE.MeshBasicMaterial({
    map: helipadTex,
    color: new THREE.Color(1.0, 1.0, 1.0),
  });
  disposableMaterials.push(
    containerMaterial,
    foliageMaterial,
    bushMaterial,
    barkMaterial,
    sandbagMaterial,
    wreckMaterial,
    drumMaterial,
    darkTrimMaterial,
    lampPoleMaterial,
    glassCanopyMaterial,
    radarDomeMaterial,
    helipadMaterial
  );

  // 7. Procedural Volumetric Light Shafts & Ground Glow Bounce Pools
  const shaftTex = createLightShaftTexture();
  const poolTex = createGlowPoolTexture();
  disposableTextures.push(shaftTex, poolTex);

  const lightShaftMaterial = new THREE.MeshBasicMaterial({
    map: shaftTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glowPoolMaterial = new THREE.MeshBasicMaterial({
    map: poolTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposableMaterials.push(lightShaftMaterial, glowPoolMaterial);

  // 8. Procedural Holographic 3D Billboard Materials (Cyan, Amber, Magenta)
  const holoStaticTextures = [
    createHoloSignTexture(0),
    createHoloSignTexture(1),
    createHoloSignTexture(2),
  ];
  disposableTextures.push(...holoStaticTextures);

  const holoSignMaterials = holoStaticTextures.map((tex) => {
    const m = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(1.45, 1.45, 1.45),
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    disposableMaterials.push(m);
    return m;
  }) as [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];

  // 9. Emissive Neon & Beacon Materials
  const makeEmissive = (hex: number, intensity: number) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: new THREE.Color(hex),
      emissiveIntensity: intensity,
      roughness: 0.2,
      metalness: 0.1,
    });
    disposableMaterials.push(m);
    return m;
  };

  const emissiveMaterials = {
    cyan: makeEmissive(0x22d3ee, 0.72),
    amber: makeEmissive(0xf59e0b, 0.68),
    magenta: makeEmissive(0xe879f9, 0.58),
    warmWhite: makeEmissive(0xfff1d6, 0.78),
    beaconRed: makeEmissive(0xef4444, 1.6),
  };

  return {
    roadMaterial,
    roadCrossMaterial,
    sidewalkMaterial,
    curbMaterial,
    gratingMaterial,
    buildingFacades,
    lobbyMarbleMaterial,
    darkTrimMaterial,
    lampPoleMaterial,
    glassCanopyMaterial,
    radarDomeMaterial,
    helipadMaterial,
    containerMaterial,
    foliageMaterial,
    bushMaterial,
    barkMaterial,
    sandbagMaterial,
    wreckMaterial,
    drumMaterial,
    lightShaftMaterial,
    glowPoolMaterial,
    holoSignMaterials,
    emissiveMaterials,
    setDaylightFactor: (nightAmount: number) => {
      nightShaderState.nightAmount.value = nightAmount;
      // Restrained emissive windows & neon so night scenes stay crisp without glare
      const windowScale = THREE.MathUtils.lerp(0.06, 0.68, nightAmount);
      for (const f of buildingFacades) {
        f.emissiveIntensity = windowScale;
      }
      const neonScale = THREE.MathUtils.lerp(0.28, 1.12, nightAmount);
      emissiveMaterials.cyan.emissiveIntensity = neonScale;
      emissiveMaterials.amber.emissiveIntensity = neonScale * 0.90;
      emissiveMaterials.magenta.emissiveIntensity = neonScale * 0.84;
      emissiveMaterials.warmWhite.emissiveIntensity = neonScale * 0.88;
      radarDomeMaterial.emissiveIntensity = THREE.MathUtils.lerp(0.05, 0.24, nightAmount);

      lightShaftMaterial.opacity = THREE.MathUtils.lerp(0.0, 0.11, nightAmount);
      glowPoolMaterial.opacity = THREE.MathUtils.lerp(0.0, 0.14, nightAmount);
      const holoBright = THREE.MathUtils.lerp(0.72, 0.96, nightAmount);
      for (const hm of holoSignMaterials) {
        hm.color.setRGB(holoBright, holoBright, holoBright);
      }
    },
    rebuildTextures: (textureSize: 256 | 512 | 1024, maxAnisotropy: number) => {
      const nextAniso = Math.min(maxAnisotropy, hwMaxAniso);
      if (textureSize === currentTexSize && nextAniso === currentAniso) {
        return;
      }
      currentTexSize = textureSize;
      currentAniso = nextAniso;

      const staticKeep = new Set<THREE.Texture>([
        shaftTex,
        poolTex,
        helipadTex,
        foliageTex,
        bushTex,
        contMaps.map,
        contMaps.normalMap,
        contMaps.roughnessMap,
        ...holoStaticTextures,
      ]);
      const oldTextures = disposableTextures.filter((t) => !staticKeep.has(t));
      disposableTextures = [...staticKeep];

      asphaltMaps = createWetAsphaltMaps(currentTexSize, currentAniso);
      const rotMap = asphaltMaps.map.clone();
      rotMap.center.set(0.5, 0.5);
      rotMap.rotation = Math.PI / 2;
      rotMap.needsUpdate = true;
      disposableTextures.push(
        asphaltMaps.map,
        rotMap,
        asphaltMaps.normalMap,
        asphaltMaps.roughnessMap
      );

      roadMaterial.map = asphaltMaps.map;
      roadMaterial.normalMap = asphaltMaps.normalMap;
      roadMaterial.roughnessMap = asphaltMaps.roughnessMap;
      roadMaterial.needsUpdate = true;

      roadCrossMaterial.map = rotMap;
      roadCrossMaterial.normalMap = asphaltMaps.normalMap;
      roadCrossMaterial.roughnessMap = asphaltMaps.roughnessMap;
      roadCrossMaterial.needsUpdate = true;

      const nextSw = createSidewalkMaps(currentTexSize, currentAniso);
      nextSw.map.repeat.set(4, 4);
      nextSw.normalMap.repeat.set(4, 4);
      nextSw.roughnessMap.repeat.set(4, 4);
      disposableTextures.push(nextSw.map, nextSw.normalMap, nextSw.roughnessMap);

      sidewalkMaterial.map = nextSw.map;
      sidewalkMaterial.normalMap = nextSw.normalMap;
      sidewalkMaterial.roughnessMap = nextSw.roughnessMap;
      sidewalkMaterial.needsUpdate = true;

      const nextCurb = createCurbConcreteMaps(currentTexSize, currentAniso);
      nextCurb.map.repeat.set(2, 1);
      nextCurb.normalMap.repeat.set(2, 1);
      nextCurb.roughnessMap.repeat.set(2, 1);
      disposableTextures.push(nextCurb.map, nextCurb.normalMap, nextCurb.roughnessMap);

      curbMaterial.map = nextCurb.map;
      curbMaterial.normalMap = nextCurb.normalMap;
      curbMaterial.roughnessMap = nextCurb.roughnessMap;
      curbMaterial.needsUpdate = true;

      const nextGrate = createGratingMaps(Math.min(256, currentTexSize), currentAniso);
      disposableTextures.push(nextGrate.map, nextGrate.normalMap, nextGrate.roughnessMap);
      gratingMaterial.map = nextGrate.map;
      gratingMaterial.normalMap = nextGrate.normalMap;
      gratingMaterial.roughnessMap = nextGrate.roughnessMap;
      gratingMaterial.needsUpdate = true;

      facadeStyles.forEach((style, idx) => {
        const f = createFacadeMaps(style, currentTexSize, currentAniso);
        f.map.repeat.set(1, 2);
        f.emissiveMap.repeat.set(1, 2);
        f.normalMap.repeat.set(1, 2);
        f.roughnessMap.repeat.set(1, 2);
        f.metalnessMap.repeat.set(1, 2);
        disposableTextures.push(f.map, f.emissiveMap, f.normalMap, f.roughnessMap, f.metalnessMap);

        const mat = buildingFacades[idx];
        mat.map = f.map;
        mat.emissiveMap = f.emissiveMap;
        mat.normalMap = f.normalMap;
        mat.roughnessMap = f.roughnessMap;
        mat.metalnessMap = f.metalnessMap;
        mat.needsUpdate = true;
      });

      oldTextures.forEach((t) => t.dispose());
    },
    dispose: () => {
      disposableTextures.forEach((t) => t.dispose());
      disposableMaterials.forEach((m) => m.dispose());
    },
  };
}
