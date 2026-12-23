// Deterministic seeded PRNG & tileable 2D fBm noise utilities (100% pure code)

export function hash2D(ix: number, iz: number, seed = 1337): number {
  let h = Math.imul(ix ^ seed, 374761393) + Math.imul(iz ^ (seed * 31), 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Tileable 2D gradient/value noise with exact integer period wrapping.
 */
export function periodicValueNoise2D(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed = 101
): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;

  const x0 = ((xi % periodX) + periodX) % periodX;
  const y0 = ((yi % periodY) + periodY) % periodY;
  const x1 = (x0 + 1) % periodX;
  const y1 = (y0 + 1) % periodY;

  const v00 = hash2D(x0, y0, seed);
  const v10 = hash2D(x1, y0, seed);
  const v01 = hash2D(x0, y1, seed);
  const v11 = hash2D(x1, y1, seed);

  const u = fade(xf);
  const v = fade(yf);

  return lerp(lerp(v00, v10, u), lerp(v01, v11, u), v);
}

/**
 * Tileable Fractal Brownian Motion (fBm) in [0, 1].
 * Base frequency should be an integer so octaves double cleanly and tile seamlessly.
 */
export function periodicFbm2D(
  u: number,
  v: number,
  basePeriod = 4,
  octaves = 5,
  seed = 101
): number {
  let total = 0;
  let amplitude = 0.5;
  let norm = 0;
  let period = basePeriod;

  for (let i = 0; i < octaves; i++) {
    total += periodicValueNoise2D(u * period, v * period, period, period, seed + i * 97) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    period *= 2;
  }

  return total / norm;
}
