export type HairStyle = 'long' | 'bob' | 'ponytail' | 'buns' | 'quiff' | 'fringe';
export type OutfitStyle = 'dress' | 'hoodie' | 'suit' | 'shirt' | 'gown' | 'jacket';
export type AccessoryType = 'none' | 'halo' | 'catears' | 'flowercrown' | 'heartglasses' | 'bow' | 'partyhat' | 'crown';

export type CoupleActionType =
  | 'hug'
  | 'kiss'
  | 'dance'
  | 'sleep'
  | 'holdhands'
  | 'cuddle'
  | 'sit'
  | 'spin'
  | 'piggyback'
  | 'fireworks';

export type SoloActionType = 'wave' | 'blowkiss' | 'hearts' | 'popcorn';
export type AnyActionType = CoupleActionType | SoloActionType;
export type CompanionMode = 'follow' | 'walk' | 'stay' | 'explore' | 'relax';
export type MemoryReactionType = 'heart' | 'love' | 'cute';
export type MemoryCategory = 'firsts' | 'dates' | 'trips' | 'celebrations' | 'everyday';

export const MEMORY_CATEGORIES: Array<{ id: MemoryCategory; label: string; emoji: string }> = [
  { id: 'firsts', label: 'Firsts', emoji: '✨' },
  { id: 'dates', label: 'Dates', emoji: '🌹' },
  { id: 'trips', label: 'Trips', emoji: '✈️' },
  { id: 'celebrations', label: 'Celebrations', emoji: '🎆' },
  { id: 'everyday', label: 'Everyday', emoji: '💕' },
];

export type CinemaEnvironment = 'outdoor' | 'indoor';
export type CinemaPose = 'sit' | 'lean' | 'cuddle' | 'holdhands' | 'popcorn' | 'stand';
export type PhotoMomentLighting = 'moonlight' | 'golden' | 'neon' | 'starlight';
export type PhotoMomentPose = 'hug' | 'holdhands' | 'sit' | 'dance' | 'kiss';

export interface CinemaVideoItem {
  id: string;
  title: string;
  kind: 'reel' | 'upload' | 'url';
  url?: string;
  durationSec?: number;
}

export interface CinemaState {
  environment: CinemaEnvironment;
  videoId: string;
  title: string;
  kind: 'reel' | 'upload' | 'url';
  url?: string;
  playing: boolean;
  positionSec: number;
  updatedAt: number;
  lightsDimmed: boolean;
  rainAmbience: boolean;
  videos: CinemaVideoItem[];
}

export interface InteractionPreferences {
  allowHug: boolean;
  allowKiss: boolean;
  allowDance: boolean;
  allowSleep: boolean;
  allowHoldHands: boolean;
  allowCuddle: boolean;
  allowSit: boolean;
  aiAutoGreet: boolean;
  aiAutoAffection: boolean;
}

export const DEFAULT_PREFERENCES: InteractionPreferences = {
  allowHug: true,
  allowKiss: true,
  allowDance: true,
  allowSleep: true,
  allowHoldHands: true,
  allowCuddle: true,
  allowSit: true,
  aiAutoGreet: true,
  aiAutoAffection: true,
};

export interface MemoryPhoto {
  id: string;
  url: string;
  title: string;
  caption: string;
  date: string;
  category?: MemoryCategory;
  uploadedBySeat: 0 | 1;
  uploadedByName: string;
  uploadedAt: number;
  reactions: Record<MemoryReactionType, number[]>;
}

export interface LoveNote {
  id: string;
  authorSeat: 0 | 1;
  authorName: string;
  text: string;
  createdAt: number;
  readBy: number[];
  reactions: Record<string, number[]>;
}

export interface AvatarProfile {
  name: string;
  hairStyle: HairStyle;
  hairColor: string;
  outfitStyle: OutfitStyle;
  outfitColor: string;
  accentColor: string;
  skinTone: string;
  accessory: AccessoryType;
  eyeColor: string;
  bodyType: 'feminine' | 'masculine' | 'neutral';
}

export interface PlayerTransform {
  x: number;
  y: number;
  z: number;
  ry: number;
  vx?: number;
  vz?: number;
  anim?: 'idle' | 'walk' | 'run' | 'jump' | 'sit';
}

export interface PlayerState {
  seat: 0 | 1;
  role: PlayerRole;
  profile: AvatarProfile;
  online: boolean;
  pos: PlayerTransform;
  action?: AnyActionType | null;
  actionUntil?: number;
}

export interface InteractionRequest {
  id: string;
  type: CoupleActionType;
  fromSeat: 0 | 1;
  fromName: string;
  createdAt: number;
  expiresAt: number;
}

export type PlayerRole = 'boyfriend' | 'girlfriend';

export interface MusicTrack {
  id: string;
  title: string;
  artist?: string;
  kind: 'synth' | 'upload';
  url?: string;
  durationSec?: number;
}

export interface SharedMusicState {
  trackId: string;
  title: string;
  kind: 'synth' | 'upload';
  url?: string;
  playing: boolean;
  positionSec: number;
  updatedAt: number;
  playlist: MusicTrack[];
}

export interface FollowLinkState {
  mode: 'none' | 'follow' | 'holdhands';
  leaderSeat?: 0 | 1;
  followerSeat?: 0 | 1;
  startedAt?: number;
}

export interface RoomPublicInfo {
  exists: boolean;
  room: string;
  boyfriendName: string;
  girlfriendName: string;
  boyfriendOnline: boolean;
  girlfriendOnline: boolean;
  couplePhotoUrl?: string;
  girlfriendProfile?: AvatarProfile;
  boyfriendProfile?: AvatarProfile;
  memoriesCount?: number;
  notesCount?: number;
  occupied: number;
  full: boolean;
}

export interface CoupleActionAnchor {
  x: number;
  y: number;
  z: number;
  ry: number;
  moving?: boolean;
  anim?: 'idle' | 'walk' | 'run';
}

export interface ActiveCoupleAction {
  type: CoupleActionType;
  startedAt: number;
  endsAt: number;
  initiatorSeat: 0 | 1;
  isAiPartner?: boolean;
  anchor: CoupleActionAnchor;
}

export interface ChatMessage {
  id: string;
  seat: 0 | 1 | 'system';
  name: string;
  text: string;
  timestamp: number;
  kind?: 'text' | 'heart' | 'system';
  reactions?: Record<string, number[]>; // emoji -> seat numbers
}

export type MiniGameType =
  | 'truth_or_dare'
  | 'couple_quiz'
  | 'know_me'
  | 'never_have_i_ever'
  | 'would_you_rather'
  | 'guess_favourite'
  | 'love_wheel'
  | 'heart_hunt';

export interface MiniGameState {
  type: MiniGameType;
  promptIndex: number;
  promptText: string;
  options?: string[];
  subType?: 'truth' | 'dare';
  turnSeat: 0 | 1;
  answers: Partial<Record<0 | 1, string>>;
  revealed: boolean;
  wheelAngle?: number;
  wheelResult?: string;
  scores: [number, number];
  foundHearts?: number[]; // indices 0..9
  startedAt: number;
}

export interface CelebrationState {
  active: boolean;
  startedAt: number;
  endsAt: number;
  triggeredBy?: string;
  mode: 'normal' | 'countdown' | 'midnight';
}

export interface GraphicsSettings {
  quality: 'auto' | 'high' | 'medium' | 'low';
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  cameraSensitivity: number;
  invertY: boolean;
}

export interface LocationDef {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  description: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  spawnX: number;
  spawnZ: number;
  spawnRy: number;
}

export const HAIR_COLORS = [
  '#1b1416',
  '#3e2723',
  '#6d4c41',
  '#b5835a',
  '#e6be8a',
  '#c0392b',
  '#ff7aa8',
  '#9b59b6',
  '#56ccf2',
  '#eef2ff',
];

export const SKIN_TONES = [
  '#ffe5d9',
  '#f8d0b8',
  '#eab896',
  '#d19468',
  '#a56c43',
  '#6e4228',
];

export const OUTFIT_COLORS = [
  '#ff6fa5',
  '#8e6cff',
  '#ffd166',
  '#3ec6ff',
  '#ff4d6d',
  '#2dd4bf',
  '#f8fafc',
  '#1e1b4b',
  '#fb7185',
  '#a78bfa',
];

export const EYE_COLORS = [
  '#4f46e5',
  '#7c3aed',
  '#0284c7',
  '#10b981',
  '#92400e',
  '#ec4899',
  '#1f2937',
];

export const DEFAULT_PROFILE_HOST: AvatarProfile = {
  name: 'Alex',
  hairStyle: 'quiff',
  hairColor: '#24191e',
  outfitStyle: 'jacket',
  outfitColor: '#2e256b',
  accentColor: '#ffd166',
  skinTone: '#f8d0b8',
  accessory: 'none',
  eyeColor: '#4f46e5',
  bodyType: 'masculine',
};

export const DEFAULT_PROFILE_PARTNER: AvatarProfile = {
  name: 'Maya',
  hairStyle: 'long',
  hairColor: '#4b2c26',
  outfitStyle: 'dress',
  outfitColor: '#ff6fa5',
  accentColor: '#ffd166',
  skinTone: '#ffe5d9',
  accessory: 'flowercrown',
  eyeColor: '#7c3aed',
  bodyType: 'feminine',
};

export const DEFAULT_SETTINGS: GraphicsSettings = {
  quality: 'auto',
  musicVolume: 0.45,
  sfxVolume: 0.65,
  muted: false,
  cameraSensitivity: 1.0,
  invertY: false,
};

export const COUPLE_ACTION_META: Record<
  CoupleActionType,
  { label: string; emoji: string; durationMs: number; color: string; desc: string }
> = {
  hug: { label: 'Hug', emoji: '🤗', durationMs: 7000, color: '#ff7aa8', desc: 'Wrap each other in a warm embrace' },
  kiss: { label: 'Kiss', emoji: '💋', durationMs: 5500, color: '#ff4d6d', desc: 'Share a sweet midnight kiss' },
  dance: { label: 'Dance', emoji: '💃', durationMs: 14000, color: '#a855f7', desc: 'Dance together under the stars' },
  sleep: { label: 'Sleep Together', emoji: '🥰', durationMs: 60 * 60 * 1000, color: '#818cf8', desc: 'Lie down peacefully side-by-side in bed' },
  holdhands: { label: 'Hold Hands', emoji: '🫶', durationMs: 60 * 60 * 1000, color: '#f472b6', desc: 'Hold hands and walk together' },
  cuddle: { label: 'Cuddle', emoji: '🫂', durationMs: 14000, color: '#fb7185', desc: 'Snuggle close together' },
  sit: { label: 'Sit Together', emoji: '🪑', durationMs: 60 * 60 * 1000, color: '#60a5fa', desc: 'Sit side by side and relax' },
  spin: { label: 'Spin Together', emoji: '💫', durationMs: 7500, color: '#facc15', desc: 'Twirl together in a shower of sparkles' },
  piggyback: { label: 'Piggyback', emoji: '🎉', durationMs: 10000, color: '#fb923c', desc: 'Jump on for a playful piggyback ride' },
  fireworks: { label: 'Fireworks', emoji: '🎆', durationMs: 9500, color: '#38bdf8', desc: 'Watch a private skyburst arm-in-arm' },
};

export const COMPANION_MODE_META: Record<
  CompanionMode,
  { label: string; emoji: string; desc: string }
> = {
  follow: { label: 'Follow Me', emoji: '👣', desc: 'Your partner follows closely wherever you go' },
  walk: { label: 'Walk Together', emoji: '🚶', desc: 'Walks peacefully right beside you' },
  stay: { label: 'Stay Here', emoji: '🧍', desc: 'Stays nearby and watches you lovingly' },
  explore: { label: 'Explore Together', emoji: '🗺️', desc: 'Wanders around scenic island spots' },
  relax: { label: 'Relax Together', emoji: '🌙', desc: 'Rests & sits comfortably near the bonfire or beach' },
};

export const SOLO_ACTION_META: Record<
  SoloActionType,
  { label: string; emoji: string; durationMs: number; color: string }
> = {
  wave: { label: 'Wave', emoji: '👋', durationMs: 3200, color: '#38bdf8' },
  blowkiss: { label: 'Blow Kiss', emoji: '😘', durationMs: 3000, color: '#ff6fa5' },
  hearts: { label: 'Send Hearts', emoji: '💕', durationMs: 3200, color: '#ff4d6d' },
  popcorn: { label: 'Eat Popcorn', emoji: '🍿', durationMs: 5000, color: '#ffd166' },
};
