import type { GraphicsSettings } from '../types';

export interface QualityProfile {
  tier: 'low' | 'medium' | 'high';
  isMobile: boolean;
  dpr: [number, number];
  shadows: boolean;
  shadowMapSize: number;
  starCount: number;
  fireflyCount: number;
  oceanSegs: number;
  terrainSegs: number;
  enableSecondaryLights: boolean;
  confettiCount: number;
}

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const narrowTouch =
    ('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.innerWidth <= 900;
  return mobileUA || narrowTouch;
}

export function resolveQualityProfile(setting: GraphicsSettings['quality']): QualityProfile {
  const mobile = isMobileDevice();
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const cores = nav?.hardwareConcurrency || 4;
  const memory = nav?.deviceMemory || (mobile ? 4 : 8);

  let tier: 'low' | 'medium' | 'high';
  if (setting === 'low' || setting === 'medium' || setting === 'high') {
    tier = setting;
  } else {
    // Intelligent automatic tiering based on real device capability
    if (mobile && (cores <= 4 || memory <= 3 || window.innerWidth <= 420)) {
      tier = 'low';
    } else if (mobile || cores <= 4 || memory <= 4) {
      tier = 'medium';
    } else {
      tier = 'high';
    }
  }

  if (tier === 'low') {
    return {
      tier,
      isMobile: mobile,
      dpr: [1, 1],
      shadows: false,
      shadowMapSize: 512,
      starCount: 750,
      fireflyCount: 65,
      oceanSegs: 40,
      terrainSegs: 48,
      enableSecondaryLights: false,
      confettiCount: 70,
    };
  }
  if (tier === 'medium') {
    return {
      tier,
      isMobile: mobile,
      dpr: [1, 1.35],
      shadows: !mobile,
      shadowMapSize: 1024,
      starCount: 1500,
      fireflyCount: 130,
      oceanSegs: 64,
      terrainSegs: 64,
      enableSecondaryLights: false,
      confettiCount: 120,
    };
  }
  return {
    tier,
    isMobile: mobile,
    dpr: [1, 2],
    shadows: true,
    shadowMapSize: 2048,
    starCount: 2800,
    fireflyCount: 220,
    oceanSegs: 92,
    terrainSegs: 84,
    enableSecondaryLights: true,
    confettiCount: 200,
  };
}
