export type QualityTierId = 'performance' | 'mobile' | 'desktop';

export interface QualityProfile {
  id: QualityTierId;
  label: string;
  shortLabel: string;
  memoryHint: string;
  textureSize: 512 | 1024;
  maxPixelRatio: number;
  chunkRadius: 2 | 3; // 2 => 5x5 (25), 3 => 7x7 (49)
  fogBoost: number;
  castBuildingShadow: boolean;
  shadowMapSize: 0 | 1024;
  hovercarCount: number;
  enableBloom: boolean;
  bloomScale: number;
  enableSsao: boolean;
  enableSharpen: boolean;
  sharpenAmount: number;
  maxAnisotropy: number;
  localLightCount: number;
  showFullExoskeleton: boolean;
  droneCount: number;
}

export const QUALITY_PROFILES: Record<QualityTierId, QualityProfile> = {
  performance: {
    id: 'performance',
    label: 'Performa 60 FPS',
    shortLabel: '60 FPS',
    memoryHint: 'Direct Render · No Shadow/Bloom · DPR 1.0 · 5x5 Chunk',
    textureSize: 512,
    maxPixelRatio: 1.0,
    chunkRadius: 2, // 5x5 = 25 active chunks
    fogBoost: 1.24,
    castBuildingShadow: false,
    shadowMapSize: 0,
    hovercarCount: 14,
    enableBloom: false,
    bloomScale: 0.5,
    enableSsao: false,
    enableSharpen: false,
    sharpenAmount: 0.0,
    maxAnisotropy: 4,
    localLightCount: 0,
    showFullExoskeleton: false,
    droneCount: 10,
  },
  mobile: {
    id: 'mobile',
    label: 'Seimbang',
    shortLabel: 'Seimbang',
    memoryHint: 'Shadow 1024 (Hemat) · DPR 1.25 · 5x5 Chunk',
    textureSize: 512,
    maxPixelRatio: 1.25,
    chunkRadius: 2, // 5x5 = 25 active chunks
    fogBoost: 1.12,
    castBuildingShadow: true,
    shadowMapSize: 1024,
    hovercarCount: 20,
    enableBloom: false,
    bloomScale: 0.5,
    enableSsao: false,
    enableSharpen: true,
    sharpenAmount: 0.18,
    maxAnisotropy: 4,
    localLightCount: 2,
    showFullExoskeleton: true,
    droneCount: 12,
  },
  desktop: {
    id: 'desktop',
    label: 'Ultra 8GB+',
    shortLabel: 'Ultra',
    memoryHint: 'PBR 1024 · Shadow 1024 · Half-Bloom · 7x7 Chunk',
    textureSize: 1024,
    maxPixelRatio: 1.5,
    chunkRadius: 3, // 7x7 = 49 active chunks
    fogBoost: 1.0,
    castBuildingShadow: true,
    shadowMapSize: 1024,
    hovercarCount: 28,
    enableBloom: true,
    bloomScale: 0.5,
    enableSsao: false,
    enableSharpen: true,
    sharpenAmount: 0.28,
    maxAnisotropy: 8,
    localLightCount: 3,
    showFullExoskeleton: true,
    droneCount: 16,
  },
};

export const QUALITY_TIER_ORDER: QualityTierId[] = ['performance', 'mobile', 'desktop'];

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

/**
 * Automatically selects an optimal starting tier favoring smooth 30-60 FPS on phones/tablets.
 */
export function detectDeviceProfile(): QualityTierId {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'desktop';
  }

  const nav = navigator as NavigatorWithMemory;
  const deviceMemory = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const isTouch =
    window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const width = window.innerWidth;

  if (deviceMemory !== undefined && deviceMemory <= 4.5) {
    return 'performance';
  }
  if (isTouch || width < 1024 || (deviceMemory !== undefined && deviceMemory <= 6.5)) {
    return 'mobile';
  }
  return 'desktop';
}
