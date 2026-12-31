import type { LocationDef } from '../types';

export const ISLAND_RADIUS = 38;

export const LOCATIONS: LocationDef[] = [
  {
    id: 'stage',
    name: 'New Year Celebration Stage',
    shortName: '2027 Stage',
    icon: '🎆',
    description: 'Grand stage with HAPPY NEW YEAR 2027 sign, live countdown & fireworks',
    x: 0,
    z: -10,
    radius: 8.5,
    color: '#ffd166',
    spawnX: 0,
    spawnZ: -3.5,
    spawnRy: Math.PI,
  },
  {
    id: 'dance',
    name: 'Romantic Dance Floor',
    shortName: 'Dance Floor',
    icon: '💃',
    description: 'Glowing rainbow LED floor & mirror ball pulsing to the night beat',
    x: 0,
    z: 2.5,
    radius: 6.2,
    color: '#c084fc',
    spawnX: 0,
    spawnZ: 6.5,
    spawnRy: Math.PI,
  },
  {
    id: 'beach',
    name: 'Romantic Beach',
    shortName: 'Beach',
    icon: '🌙',
    description: 'Moonlit bioluminescent waves, glowing sand & heart driftwood arch',
    x: 0,
    z: 22,
    radius: 9.5,
    color: '#38bdf8',
    spawnX: 0,
    spawnZ: 18,
    spawnRy: 0,
  },
  {
    id: 'house',
    name: 'Our Love Gallery Home',
    shortName: 'Love Home',
    icon: '🏡',
    description: 'Modern glass house with Memory Room, Love Notes, Movie Room, Bedroom & Balcony Swing',
    x: -16,
    z: 3,
    radius: 7.4,
    color: '#fda4af',
    spawnX: -12,
    spawnZ: 6.5,
    spawnRy: -Math.PI * 0.65,
  },
  {
    id: 'bonfire',
    name: 'Bonfire Area',
    shortName: 'Bonfire',
    icon: '🔥',
    description: 'Crackling campfire, floating embers, string lights & cozy log seats',
    x: -12,
    z: 16,
    radius: 6.2,
    color: '#fb923c',
    spawnX: -9,
    spawnZ: 15,
    spawnRy: -Math.PI * 0.5,
  },
  {
    id: 'garden',
    name: 'Heart Garden',
    shortName: 'Heart Garden',
    icon: '🌹',
    description: 'Glowing neon heart pergola, luminous flowers & sparkling fountain',
    x: 15,
    z: 7,
    radius: 7.2,
    color: '#ff6fa5',
    spawnX: 11.5,
    spawnZ: 8,
    spawnRy: Math.PI * 0.5,
  },
  {
    id: 'memories',
    name: 'Our Memories Garden',
    shortName: 'Memories',
    icon: '📸',
    description: 'Personal couple photo frames, hanging tree pictures & Love Notes board',
    x: 11,
    z: 17,
    radius: 7.6,
    color: '#fbbf24',
    spawnX: 8.2,
    spawnZ: 15.8,
    spawnRy: -Math.PI * 0.72,
  },
  {
    id: 'cinema',
    name: 'Private Cinema',
    shortName: 'Cinema',
    icon: '🎬',
    description: 'Outdoor starry movie night & cozy indoor private screening room',
    x: -18,
    z: -21,
    radius: 7.6,
    color: '#f472b6',
    spawnX: -16.5,
    spawnZ: -17.5,
    spawnRy: Math.PI,
  },
  {
    id: 'bridge',
    name: 'Love Bridge',
    shortName: 'Love Bridge',
    icon: '🌈',
    description: 'Glowing rainbow arch bridge spanning our moonlit lagoon',
    x: 17,
    z: -7,
    radius: 6.5,
    color: '#f472b6',
    spawnX: 14,
    spawnZ: -4,
    spawnRy: Math.PI * 0.75,
  },
  {
    id: 'photobooth',
    name: 'New Year Photo Booth',
    shortName: 'Photo Booth',
    icon: '📸',
    description: 'Neon 2027 photo frame — snap & save a framed polaroid together!',
    x: 12,
    z: -18,
    radius: 5.5,
    color: '#e879f9',
    spawnX: 10.5,
    spawnZ: -15,
    spawnRy: Math.PI,
  },
  {
    id: 'ferris',
    name: 'Starlight Ferris Wheel',
    shortName: 'Ferris Wheel',
    icon: '🎡',
    description: 'Towering rainbow amusement wheel glowing above the waves',
    x: -15,
    z: -11,
    radius: 7.0,
    color: '#67e8f9',
    spawnX: -12,
    spawnZ: -7.5,
    spawnRy: -Math.PI * 0.7,
  },
  {
    id: 'hill',
    name: 'Star Gazing Hill',
    shortName: 'Star Hill',
    icon: '🔭',
    description: 'Elevated lookout deck with telescope aimed right at the giant moon',
    x: -5,
    z: -24,
    radius: 6.5,
    color: '#818cf8',
    spawnX: -4,
    spawnZ: -20,
    spawnRy: Math.PI,
  },
];

// Deterministic heightfield used by terrain mesh, props, trees, and player controller
export function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);

  // Base flat-ish tropical island plateau tapering into beaches
  const islandMask = 1 - smoothstep(23, 35.5, r);
  const plateau = 0.85 * islandMask;

  // Gentle organic coastal undulation
  const ripple =
    (Math.sin(x * 0.09) * Math.cos(z * 0.08) * 0.22 +
      Math.sin((x + z) * 0.06) * 0.14) *
    smoothstep(3, 12, r) *
    (1 - smoothstep(24, 34, r));

  // Star Gazing Hill elevated peak in north-west (-5, -24)
  const hillDist = Math.hypot(x - -5, z - -24);
  const hill = 4.6 * Math.exp(-(hillDist * hillDist) / 56);

  // Slightly raised stage terrace at (0, -10)
  const stageFlatDist = Math.hypot(x - 0, z - -10);
  const stageTerrace = 0.35 * (1 - smoothstep(5.5, 9.5, stageFlatDist));

  // Subtle sandy cove depression on south beach
  const beachDist = Math.hypot(x, z - 22);
  const beachDip = -0.35 * (1 - smoothstep(5, 11, beachDist));

  // Lagoon depression under Love Bridge (17, -7)
  const lagoonDist = Math.hypot((x - 17) * 0.9, (z + 7) * 1.15);
  const lagoonDip = -1.65 * Math.exp(-(lagoonDist * lagoonDist) / 22);

  // Gently drop below water outside shore
  const oceanDrop = -2.2 * smoothstep(28, 39, r);

  // Flatten Couple House pad (-16, 3) and Dance Floor (0, 2.5) and Photo Booth (12, -18)
  const raw = plateau + ripple + hill + stageTerrace + beachDip + lagoonDip + oceanDrop;

  let h = raw;
  h = lerpFlatten(h, 0.88, Math.hypot(x - 0, z - 2.5), 6.2, 8.8);
  h = lerpFlatten(h, 0.92, Math.hypot(x - -16, z - 3), 6.0, 9.5);
  h = lerpFlatten(h, 0.9, Math.hypot(x - 15, z - 7), 6.0, 8.8);
  h = lerpFlatten(h, 0.88, Math.hypot(x - -12, z - 16), 5.0, 8.0);
  h = lerpFlatten(h, 0.92, Math.hypot(x - -15, z - -11), 6.0, 9.2);
  h = lerpFlatten(h, 0.92, Math.hypot(x - 12, z - -18), 4.6, 7.6);
  h = lerpFlatten(h, 0.55, Math.hypot(x - 0, z - 22), 5.5, 10.0);
  h = lerpFlatten(h, 0.88, Math.hypot(x - 11, z - 17), 5.8, 9.0);
  h = lerpFlatten(h, 0.9, Math.hypot(x - -18, z - -21), 6.2, 9.6);

  // Arch of Love Bridge walkable deck overrides lagoon dip directly on the bridge centerline
  const bridgeDx = x - 17;
  const bridgeDz = z - -7;
  if (Math.abs(bridgeDx) < 5.8 && Math.abs(bridgeDz) < 1.95) {
    const t = bridgeDx / 5.8;
    const bridgeH = 1.05 + Math.cos(t * Math.PI * 0.5) * 1.45;
    if (bridgeH > h) h = bridgeH;
  }

  return h;
}

export function getNearestLocation(x: number, z: number): LocationDef {
  let best = LOCATIONS[0];
  let bestScore = Infinity;
  for (const loc of LOCATIONS) {
    const d = Math.hypot(x - loc.x, z - loc.z) / (loc.radius * 0.9 + 1);
    if (d < bestScore) {
      bestScore = d;
      best = loc;
    }
  }
  return best;
}

export function clampToIsland(x: number, z: number): { x: number; z: number } {
  const maxR = 29.5;
  const r = Math.hypot(x, z);
  if (r > maxR) {
    const scale = maxR / r;
    return { x: x * scale, z: z * scale };
  }
  return { x, z };
}

export function getCinemaWorldLayout() {
  const cx = -18;
  const cz = -21;
  const cy = getTerrainHeight(cx, cz);
  const sofaZ = cz + 2.1;
  const sofaSeatY = cy + 0.2;
  const screenZ = cz - 3.6;
  return {
    cx,
    cy,
    cz,
    sofaX: cx,
    sofaY: sofaSeatY,
    sofaZ,
    screenX: cx,
    screenY: cy + 2.9,
    screenZ,
    seatFacingRy: Math.PI, // face toward screen (-Z)
  };
}

export function getCoupleBedWorldPose() {
  const houseX = -16;
  const houseZ = 3;
  const houseRy = Math.PI * 0.42;
  const houseY = getTerrainHeight(houseX, houseZ);

  // Bed local center inside CoupleHouse: [-1.8, 0.38, -1.6]
  const lx = -1.8;
  const lz = -1.6;
  const cos = Math.cos(houseRy);
  const sin = Math.sin(houseRy);
  const wx = houseX + lx * cos + lz * sin;
  const wz = houseZ - lx * sin + lz * cos;
  const mattressTopY = houseY + 0.38 + 0.58; // right on top of cozy bed blanket

  // Bed head faces -local Z, feet toward +local Z
  return {
    x: wx,
    y: mattressTopY,
    z: wz,
    ry: houseRy,
    rightX: cos,
    rightZ: -sin,
  };
}

export const HIDDEN_HEART_SPOTS: Array<{ x: number; z: number; label: string }> = [
  { x: 0, z: 24.5, label: 'Near the moonlit shore' },
  { x: -16, z: 3, label: 'Inside the Couple House' },
  { x: 0, z: 2.5, label: 'Center of the Dance Floor' },
  { x: 16.5, z: 8.5, label: 'Under the Heart Garden pergola' },
  { x: -13.5, z: 18.2, label: 'Behind the Bonfire logs' },
  { x: 17, z: -7, label: 'Top of the Love Bridge' },
  { x: 13.5, z: -18.5, label: 'Beside the 2027 Photo Booth' },
  { x: -15.5, z: -8, label: 'Base of the Ferris Wheel' },
  { x: -5, z: -24.5, label: 'Next to the Star Gazing telescope' },
  { x: 3.5, z: -11.5, label: 'On the New Year Celebration Stage' },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerpFlatten(
  current: number,
  target: number,
  dist: number,
  inner: number,
  outer: number
): number {
  const w = 1 - smoothstep(inner, outer, dist);
  return current * (1 - w) + target * w;
}
