import express from 'express';
import http from 'http';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGIN
  ? process.env.ALLOWED_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  : true;

const app = express();
app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  maxHttpBufferSize: 32768,
  pingInterval: 10000,
  pingTimeout: 20000,
});

const rooms = new Map();

const COUPLE_ACTIONS = new Set([
  'hug',
  'kiss',
  'dance',
  'sleep',
  'holdhands',
  'cuddle',
  'sit',
  'spin',
  'piggyback',
  'fireworks',
]);
const COMPANION_MODES = new Set(['follow', 'walk', 'stay', 'explore', 'relax']);
const MEMORY_REACTIONS = new Set(['heart', 'love', 'cute']);
const DEFAULT_PREFERENCES = {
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
const ACTION_PREF_KEY = {
  hug: 'allowHug',
  kiss: 'allowKiss',
  dance: 'allowDance',
  sleep: 'allowSleep',
  holdhands: 'allowHoldHands',
  cuddle: 'allowCuddle',
  sit: 'allowSit',
};
const SOLO_ACTIONS = new Set(['wave', 'blowkiss', 'hearts', 'popcorn']);
const MEMORY_CATEGORIES = new Set(['firsts', 'dates', 'trips', 'celebrations', 'everyday']);

function createDefaultCinemaState() {
  return {
    environment: 'outdoor',
    videoId: 'starlight-reel',
    title: 'Starlight Memories Reel',
    kind: 'reel',
    playing: true,
    positionSec: 0,
    updatedAt: Date.now(),
    lightsDimmed: false,
    rainAmbience: false,
    videos: [
      { id: 'starlight-reel', title: 'Starlight Memories Reel', kind: 'reel' },
    ],
  };
}

function getEffectiveCinemaPosition(cinema) {
  if (!cinema.playing) return cinema.positionSec || 0;
  return Math.max(0, (cinema.positionSec || 0) + (Date.now() - (cinema.updatedAt || Date.now())) / 1000);
}
const HAIR_STYLES = new Set(['long', 'bob', 'ponytail', 'buns', 'quiff', 'fringe']);
const OUTFIT_STYLES = new Set(['dress', 'hoodie', 'suit', 'shirt', 'gown', 'jacket']);
const ACCESSORIES = new Set([
  'none',
  'halo',
  'catears',
  'flowercrown',
  'heartglasses',
  'bow',
  'partyhat',
  'crown',
]);
const BODY_TYPES = new Set(['feminine', 'masculine', 'neutral']);
const ANIMS = new Set(['idle', 'walk', 'run', 'jump', 'sit']);
const REACTION_EMOJIS = new Set(['❤️', '🥰', '😂', '💋', '✨', '🔥', '🥹', '🎆']);

const COUPLE_DURATIONS = {
  hug: 7000,
  kiss: 5500,
  dance: 18000,
  sleep: 60 * 60 * 1000, // stays peacefully sleeping until player wakes up
  holdhands: 60 * 60 * 1000, // stays locked until either player releases hands!
  cuddle: 14000,
  sit: 60 * 60 * 1000,
  spin: 7500,
  piggyback: 12000,
  fireworks: 9500,
};

const DEFAULT_PLAYLIST = [
  { id: 'moonlit-celesta', title: 'Moonlit Celesta', artist: 'Midnight Island', kind: 'synth', durationSec: 0 },
  { id: 'starlight-waltz', title: 'Starlight Waltz', artist: 'Midnight Island', kind: 'synth', durationSec: 0 },
  { id: 'midnight-dance', title: 'Midnight Dance', artist: 'Midnight Island', kind: 'synth', durationSec: 0 },
];

const TRUTH_PROMPTS = [
  'What was the exact moment you realized you liked me?',
  'What is one little habit of mine that secretly makes you smile?',
  'If we could teleport anywhere together right now, where would we go?',
  'What is your favourite memory of us from 2026?',
  'What is one dream you want us to achieve together in 2027?',
  'What song instantly reminds you of me?',
  'What compliment from me meant the most to you?',
  'What outfit of mine do you think looks best on me?',
];

const DARE_PROMPTS = [
  'Walk over and give your partner a Hug 🤗 on the island right now!',
  'Blow a kiss 😘 toward your partner and say 3 cute words in chat.',
  'Take a selfie together at the 2027 Photo Booth 📸!',
  'Dance together on the Dance Floor for the next 15 seconds 💃!',
  'Send 3 romantic quick messages in a row in the chat ❤️',
  'Meet on top of the Love Bridge 🌈 and share a Kiss 💋!',
  'Hold Hands and walk together to the Beach 🌙!',
  'Trigger "Celebrate Together ❤️" and watch the fireworks together!',
];

const COUPLE_QUIZ_PROMPTS = [
  { q: 'Ideal New Year’s Eve date night?', options: ['Stargazing on a beach', 'Dancing all night', 'Cozy movie & blankets', 'Rooftop fireworks'] },
  { q: 'Who takes longer to get ready?', options: ['Me 😅', 'My partner 😇', 'Equal tie!'] },
  { q: 'Most romantic time of day?', options: ['Golden sunset', 'Midnight under stars', 'Sleepy Sunday morning', 'Rainy afternoon'] },
  { q: 'Who fell first?', options: ['Me!', 'My partner!', 'Both at once 💞'] },
  { q: 'Dream 2027 vacation together?', options: ['Paris lights', 'Tokyo neon nights', 'Maldives beach villa', 'Swiss snowy cabin'] },
];

const KNOW_ME_PROMPTS = [
  'What is my ultimate late-night comfort food?',
  'If I won a surprise weekend trip, mountains or beach?',
  'What is the first thing I check when I wake up?',
  'What is my biggest comfort movie or show?',
  'Which superpower would I secretly pick?',
  'What always cheers me up instantly when I’m stressed?',
];

const NEVER_HAVE_I_EVER_PROMPTS = [
  'Never have I ever reread our old chat messages just to smile.',
  'Never have I ever practiced saying something cute before saying it.',
  'Never have I ever dreamed about our future home together.',
  'Never have I ever smiled at my phone in public because of you.',
  'Never have I ever stayed up way too late just talking to you.',
  'Never have I ever secretly saved a photo of you as my wallpaper.',
];

const WOULD_YOU_RATHER_PROMPTS = [
  { q: 'Pick our 2027 magical night:', options: ['Private island fireworks', 'Hot air balloon at sunrise'] },
  { q: 'For our next weekend:', options: ['Cook dinner together at home', 'Try a fancy new restaurant'] },
  { q: 'Sweetest gesture:', options: ['Handwritten love letter', 'Surprise road trip'] },
  { q: 'Cozy mood:', options: ['Slow dance in the kitchen', 'Watch shooting stars on a blanket'] },
  { q: 'Memory keeper:', options: ['Polaroid scrapbook', 'Shared yearly video reel'] },
];

const GUESS_FAVOURITE_PROMPTS = [
  'My all-time favourite dessert',
  'My favourite colour to wear',
  'My dream pet',
  'My go-to drink order',
  'My favourite season of the year',
  'My favourite thing we do together',
];

const LOVE_WHEEL_SLICES = [
  'Warm Hug 🤗',
  'Midnight Kiss 💋',
  'Slow Dance 💃',
  'Star Hill Selfie 📸',
  'Piggyback Ride 🥰',
  'Write a 2027 Wish ✨',
  'Cuddle by Bonfire 🔥',
  'Fireworks Storm 🎆',
];

const cleanStr = (val, maxLen) => String(val ?? '').trim().slice(0, maxLen);
const validHex = (val, fallback) => (/^#[0-9a-f]{6}$/i.test(String(val ?? '')) ? String(val) : fallback);
const clampNum = (val, min, max, fallback = 0) =>
  Number.isFinite(Number(val)) ? Math.max(min, Math.min(max, Number(val))) : fallback;

function sanitizeRoomId(val) {
  return String(val ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32)
    .toUpperCase();
}

function generateRoomId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let code = 'LOVE';
  for (let i = 0; i < 4; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

function defaultBoyfriendProfile(name = 'Boyfriend') {
  return {
    name: cleanStr(name, 18) || 'Boyfriend',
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
}

function defaultGirlfriendProfile(name = 'Girlfriend') {
  return {
    name: cleanStr(name, 18) || 'Girlfriend',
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
}

function sanitizeProfile(raw, fallbackName = 'Love', seat = 0) {
  const base = seat === 0 ? defaultBoyfriendProfile(fallbackName) : defaultGirlfriendProfile(fallbackName);
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    name: cleanStr(src.name, 18) || base.name,
    hairStyle: HAIR_STYLES.has(src.hairStyle) ? src.hairStyle : base.hairStyle,
    hairColor: validHex(src.hairColor, base.hairColor),
    outfitStyle: OUTFIT_STYLES.has(src.outfitStyle) ? src.outfitStyle : base.outfitStyle,
    outfitColor: validHex(src.outfitColor, base.outfitColor),
    accentColor: validHex(src.accentColor, base.accentColor),
    skinTone: validHex(src.skinTone, base.skinTone),
    accessory: ACCESSORIES.has(src.accessory) ? src.accessory : base.accessory,
    eyeColor: validHex(src.eyeColor, base.eyeColor),
    bodyType: BODY_TYPES.has(src.bodyType) ? src.bodyType : base.bodyType,
  };
}

function getNextMidnight2027Ms() {
  return new Date('2027-01-01T00:00:00+05:30').getTime();
}

function createDefaultMusicState() {
  return {
    trackId: DEFAULT_PLAYLIST[0].id,
    title: DEFAULT_PLAYLIST[0].title,
    kind: 'synth',
    playing: true,
    positionSec: 0,
    updatedAt: Date.now(),
    playlist: DEFAULT_PLAYLIST.map((t) => ({ ...t })),
  };
}

function createSeat(seatIdx, profile, claimed = false) {
  return {
    token: crypto.randomUUID(),
    role: seatIdx === 0 ? 'boyfriend' : 'girlfriend',
    claimed,
    sid: null,
    profile,
    pos: {
      x: seatIdx === 0 ? -1.1 : 1.1,
      y: 0.72,
      z: 24.5,
      ry: Math.PI,
      anim: 'idle',
    },
    action: null,
    actionUntil: 0,
  };
}

function sanitizePreferences(raw, fallback = DEFAULT_PREFERENCES) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = { ...DEFAULT_PREFERENCES, ...fallback };
  for (const key of Object.keys(DEFAULT_PREFERENCES)) {
    if (typeof src[key] === 'boolean') out[key] = src[key];
  }
  return out;
}

function getBedAnchor() {
  const houseX = -16;
  const houseZ = 3;
  const houseRy = Math.PI * 0.42;
  const cos = Math.cos(houseRy);
  const sin = Math.sin(houseRy);
  const lx = -1.8;
  const lz = -1.6;
  return {
    x: houseX + lx * cos + lz * sin,
    y: 1.88,
    z: houseZ - lx * sin + lz * cos,
    ry: houseRy,
    moving: false,
    anim: 'idle',
  };
}

function authRoomToken(req, r) {
  const tok = cleanStr(req.headers['x-island-token'] || req.query.token, 100);
  if (!tok) return -1;
  return r.seats.findIndex((s) => s && s.token === tok);
}

function createRoom({
  roomId,
  boyfriendName = 'Boyfriend',
  girlfriendName = 'Girlfriend',
  boyfriendProfile,
  girlfriendProfile,
} = {}) {
  const id = sanitizeRoomId(roomId) || generateRoomId();
  const bfProf = sanitizeProfile(boyfriendProfile, cleanStr(boyfriendName, 18) || 'Boyfriend', 0);
  const gfProf = sanitizeProfile(girlfriendProfile, cleanStr(girlfriendName, 18) || 'Girlfriend', 1);
  const r = {
    id,
    createdAt: Date.now(),
    boyfriendName: bfProf.name,
    girlfriendName: gfProf.name,
    couplePhotoUrl: '',
    // Pre-create both couple identities so BOTH avatars ALWAYS exist!
    seats: [createSeat(0, bfProf, false), createSeat(1, gfProf, false)],
    pending: null,
    activeAction: null,
    actionTimer: null,
    followLink: { mode: 'none' },
    companionMode: 'follow',
    preferences: { ...DEFAULT_PREFERENCES },
    memories: [],
    loveNotes: [],
    lastLocation: 'dance',
    chat: [],
    miniGame: null,
    celebration: { active: false, startedAt: 0, endsAt: 0, mode: 'normal' },
    music: createDefaultMusicState(),
    cinema: createDefaultCinemaState(),
    countdownTarget: getNextMidnight2027Ms(),
  };
  rooms.set(id, r);
  scheduleSave();
  return r;
}

// Persistent disk storage so rooms & couple identities, photos, notes & preferences survive restarts
let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const payload = {};
      for (const [id, r] of rooms.entries()) {
        payload[id] = {
          id: r.id,
          createdAt: r.createdAt,
          boyfriendName: r.boyfriendName,
          girlfriendName: r.girlfriendName,
          couplePhotoUrl: r.couplePhotoUrl || '',
          seats: r.seats.map((s) =>
            s
              ? {
                  token: s.token,
                  role: s.role,
                  claimed: s.claimed,
                  profile: s.profile,
                  pos: s.pos,
                }
              : null
          ),
          companionMode: r.companionMode || 'follow',
          preferences: r.preferences || DEFAULT_PREFERENCES,
          memories: Array.isArray(r.memories) ? r.memories : [],
          loveNotes: Array.isArray(r.loveNotes) ? r.loveNotes : [],
          lastLocation: r.lastLocation || 'dance',
          chat: r.chat.slice(-80),
          music: r.music,
          cinema: r.cinema || createDefaultCinemaState(),
          countdownTarget: r.countdownTarget,
        };
      }
      fs.writeFileSync(ROOMS_FILE, JSON.stringify(payload, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to persist rooms:', err);
    }
  }, 450);
}

function loadRoomsFromDisk() {
  try {
    if (!fs.existsSync(ROOMS_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
    for (const [id, data] of Object.entries(raw || {})) {
      const r = {
        id,
        createdAt: data.createdAt || Date.now(),
        boyfriendName: data.boyfriendName || data.seats?.[0]?.profile?.name || 'Boyfriend',
        girlfriendName: data.girlfriendName || data.seats?.[1]?.profile?.name || 'Girlfriend',
        couplePhotoUrl: data.couplePhotoUrl || '',
        seats: [0, 1].map((idx) => {
          const s = data.seats?.[idx];
          if (!s) return createSeat(idx, idx === 0 ? defaultBoyfriendProfile() : defaultGirlfriendProfile(), false);
          return {
            token: s.token || crypto.randomUUID(),
            role: idx === 0 ? 'boyfriend' : 'girlfriend',
            claimed: Boolean(s.claimed),
            sid: null,
            profile: sanitizeProfile(s.profile, idx === 0 ? data.boyfriendName : data.girlfriendName, idx),
            pos: s.pos || { x: idx === 0 ? -1.4 : 1.4, y: 0.9, z: 6.5, ry: Math.PI, anim: 'idle' },
            action: null,
            actionUntil: 0,
          };
        }),
        pending: null,
        activeAction: null,
        actionTimer: null,
        followLink: { mode: 'none' },
        companionMode: COMPANION_MODES.has(data.companionMode) ? data.companionMode : 'follow',
        preferences: sanitizePreferences(data.preferences),
        memories: Array.isArray(data.memories) ? data.memories : [],
        loveNotes: Array.isArray(data.loveNotes) ? data.loveNotes : [],
        lastLocation: data.lastLocation || 'dance',
        chat: Array.isArray(data.chat) ? data.chat : [],
        miniGame: null,
        celebration: { active: false, startedAt: 0, endsAt: 0, mode: 'normal' },
        music: data.music?.playlist ? data.music : createDefaultMusicState(),
        cinema: data.cinema?.videos ? data.cinema : createDefaultCinemaState(),
        countdownTarget: data.countdownTarget || getNextMidnight2027Ms(),
      };
      rooms.set(id, r);
    }
    if (rooms.size > 0) {
      console.log(`Loaded ${rooms.size} persistent couple room(s) from disk.`);
    }
  } catch (err) {
    console.error('Could not load rooms.json:', err);
  }
}

loadRoomsFromDisk();

function serializePlayers(r) {
  return r.seats.map((s, idx) =>
    s
      ? {
          seat: idx,
          role: idx === 0 ? 'boyfriend' : 'girlfriend',
          profile: s.profile,
          online: Boolean(s.sid),
          pos: s.pos,
          action: s.action || null,
          actionUntil: s.actionUntil || 0,
        }
      : null
  );
}

function getEffectiveMusicPosition(music) {
  if (!music.playing) return music.positionSec || 0;
  return Math.max(0, (music.positionSec || 0) + (Date.now() - (music.updatedAt || Date.now())) / 1000);
}

function buildMiniGameState(type, turnSeat = 0, existingScores = [0, 0], subType = 'truth', prevIndex = -1) {
  const nextIndex = (len) => {
    if (len <= 1) return 0;
    const candidate = Math.floor(Math.random() * len);
    return candidate === prevIndex ? (candidate + 1) % len : candidate;
  };
  const now = Date.now();
  switch (type) {
    case 'truth_or_dare': {
      const list = subType === 'dare' ? DARE_PROMPTS : TRUTH_PROMPTS;
      const idx = nextIndex(list.length);
      return { type, subType, promptIndex: idx, promptText: list[idx], turnSeat, answers: {}, revealed: false, scores: existingScores, startedAt: now };
    }
    case 'couple_quiz': {
      const idx = nextIndex(COUPLE_QUIZ_PROMPTS.length);
      const item = COUPLE_QUIZ_PROMPTS[idx];
      return { type, promptIndex: idx, promptText: item.q, options: item.options, turnSeat, answers: {}, revealed: false, scores: existingScores, startedAt: now };
    }
    case 'know_me': {
      const idx = nextIndex(KNOW_ME_PROMPTS.length);
      return { type, promptIndex: idx, promptText: KNOW_ME_PROMPTS[idx], turnSeat, answers: {}, revealed: false, scores: existingScores, startedAt: now };
    }
    case 'never_have_i_ever': {
      const idx = nextIndex(NEVER_HAVE_I_EVER_PROMPTS.length);
      return { type, promptIndex: idx, promptText: NEVER_HAVE_I_EVER_PROMPTS[idx], options: ['I Have 🙈', 'Never! 😇'], turnSeat, answers: {}, revealed: false, scores: existingScores, startedAt: now };
    }
    case 'would_you_rather': {
      const idx = nextIndex(WOULD_YOU_RATHER_PROMPTS.length);
      const item = WOULD_YOU_RATHER_PROMPTS[idx];
      return { type, promptIndex: idx, promptText: item.q, options: item.options, turnSeat, answers: {}, revealed: false, scores: existingScores, startedAt: now };
    }
    case 'guess_favourite': {
      const idx = nextIndex(GUESS_FAVOURITE_PROMPTS.length);
      return { type, promptIndex: idx, promptText: GUESS_FAVOURITE_PROMPTS[idx], turnSeat, answers: {}, revealed: false, scores: existingScores, startedAt: now };
    }
    case 'love_wheel':
      return { type, promptIndex: 0, promptText: 'Spin the Love Wheel for a romantic surprise!', options: LOVE_WHEEL_SLICES, turnSeat, answers: {}, revealed: false, wheelAngle: 0, wheelResult: '', scores: existingScores, startedAt: now };
    case 'heart_hunt':
      return { type, promptIndex: 0, promptText: 'Explore the island together to find all 10 glowing crystal hearts!', turnSeat, answers: {}, revealed: false, foundHearts: [], scores: [0, 0], startedAt: now };
    default:
      return null;
  }
}

function pushSystemMessage(r, text) {
  const msg = {
    id: crypto.randomUUID(),
    seat: 'system',
    name: 'Midnight Island',
    text,
    timestamp: Date.now(),
    kind: 'system',
    reactions: {},
  };
  r.chat.push(msg);
  if (r.chat.length > 100) r.chat.shift();
  io.to(r.id).emit('chat', msg);
  scheduleSave();
}

// REST API endpoints
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size, serverNow: Date.now(), countdownTarget: getNextMidnight2027Ms() });
});

app.post('/api/rooms', (req, res) => {
  if (rooms.size >= 1000) {
    return res.status(503).json({ error: 'Server is busy right now. Please try again shortly.' });
  }
  const { boyfriendName, girlfriendName, boyfriendProfile, girlfriendProfile } = req.body || {};
  const r = createRoom({ boyfriendName, girlfriendName, boyfriendProfile, girlfriendProfile });
  res.json({
    room: r.id,
    invitePath: `/join/${r.id}`,
    boyfriendName: r.boyfriendName,
    girlfriendName: r.girlfriendName,
  });
});

app.get('/api/rooms/:id', (req, res) => {
  const id = sanitizeRoomId(req.params.id);
  const r = rooms.get(id);
  if (!r) return res.status(404).json({ exists: false, error: 'Island not found.' });
  const onlineCount = r.seats.filter((s) => s?.sid).length;
  res.json({
    exists: true,
    room: id,
    boyfriendName: r.seats[0]?.profile?.name || r.boyfriendName,
    girlfriendName: r.seats[1]?.profile?.name || r.girlfriendName,
    boyfriendOnline: Boolean(r.seats[0]?.sid),
    girlfriendOnline: Boolean(r.seats[1]?.sid),
    couplePhotoUrl: r.couplePhotoUrl || '',
    boyfriendProfile: r.seats[0]?.profile,
    girlfriendProfile: r.seats[1]?.profile,
    memoriesCount: r.memories.length,
    notesCount: r.loveNotes.length,
    occupied: onlineCount,
    full: onlineCount >= 2,
  });
});

// Authenticated private photo serving (strangers cannot view couple photos without room token!)
app.get('/api/rooms/:id/media/:filename', (req, res) => {
  const id = sanitizeRoomId(req.params.id);
  const r = rooms.get(id);
  if (!r) return res.status(404).end();
  const safeFile = path.basename(String(req.params.filename || ''));
  if (!safeFile.startsWith(`${id}-`)) return res.status(403).end();
  // Allow couple profile photo on invite screen, require valid room token for personal Memories photos
  const isCoupleProfilePic = r.couplePhotoUrl && r.couplePhotoUrl.endsWith(`/${safeFile}`);
  if (!isCoupleProfilePic && authRoomToken(req, r) < 0) {
    return res.status(401).json({ error: 'Private memory — valid island token required.' });
  }
  const fullPath = path.join(UPLOADS_DIR, safeFile);
  if (!fs.existsSync(fullPath)) return res.status(404).end();

  // Immutable caching prevents redundant downloads of full-resolution photos
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');

  const ext = path.extname(safeFile).toLowerCase();
  const mimeMap = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.ogg': 'video/ogg',
  };
  if (mimeMap[ext]) {
    res.setHeader('Content-Type', mimeMap[ext]);
  }

  // HTTP Range support for smooth MP4/WebM seeking on desktop, Android & iPhone Safari!
  const range = req.headers.range;
  if (range && /\.(mp4|webm|mov|m4v|ogg)$/i.test(safeFile)) {
    const stat = fs.statSync(fullPath);
    const total = stat.size;
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
    const chunkSize = end - start + 1;
    const mime = mimeMap[ext] || 'video/mp4';
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': mime,
    });
    fs.createReadStream(fullPath, { start, end }).pipe(res);
    return;
  }

  res.sendFile(fullPath);
});

function resolveImageExt(contentType, rawName) {
  const ct = String(contentType || '').toLowerCase();
  if (ct.includes('image/png')) return '.png';
  if (ct.includes('image/webp')) return '.webp';
  if (ct.includes('image/gif')) return '.gif';
  if (ct.includes('image/jpeg') || ct.includes('image/jpg')) return '.jpg';
  const m = String(rawName || '').match(/\.(jpg|jpeg|png|webp|gif)$/i);
  return m ? m[0].toLowerCase() : '.jpg';
}

// Upload couple profile photo shown on invite card (lossless full resolution, up to 25 MB)
app.post(
  '/api/rooms/:id/couple-photo',
  express.raw({
    type: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'application/octet-stream'],
    limit: '25mb',
  }),
  (req, res) => {
    const id = sanitizeRoomId(req.params.id);
    const r = rooms.get(id);
    if (!r) return res.status(404).json({ error: 'Island not found.' });
    if (authRoomToken(req, r) < 0) return res.status(401).json({ error: 'Unauthorized.' });
    if (!Buffer.isBuffer(req.body) || req.body.length < 32) {
      return res.status(400).json({ error: 'Invalid image file.' });
    }
    const rawName = cleanStr(req.query.name || 'couple.jpg', 80);
    const ext = resolveImageExt(req.headers['content-type'], rawName);
    const filename = `${id}-profile-${crypto.randomBytes(5).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), req.body);
    r.couplePhotoUrl = `/api/rooms/${id}/media/${filename}`;
    scheduleSave();
    io.to(id).emit('couplePhoto', { url: r.couplePhotoUrl });
    res.json({ url: r.couplePhotoUrl });
  }
);

// Upload a photo to Our Memories Garden (lossless original bytes preserved, up to 25 MB)
app.post(
  '/api/rooms/:id/memories',
  express.raw({
    type: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'application/octet-stream'],
    limit: '25mb',
  }),
  (req, res) => {
    const id = sanitizeRoomId(req.params.id);
    const r = rooms.get(id);
    if (!r) return res.status(404).json({ error: 'Island not found.' });
    const seatIdx = authRoomToken(req, r);
    if (seatIdx < 0) return res.status(401).json({ error: 'Unauthorized — please open your private island link.' });
    if (!Buffer.isBuffer(req.body) || req.body.length < 32) {
      return res.status(400).json({ error: 'Please select a valid image file.' });
    }
    const rawName = cleanStr(req.query.name || 'memory.jpg', 80);
    const ext = resolveImageExt(req.headers['content-type'], rawName);
    const filename = `${id}-mem-${crypto.randomBytes(6).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), req.body);

    const rawCat = String(req.query.category || 'dates');
    const memory = {
      id: `mem-${crypto.randomBytes(5).toString('hex')}`,
      url: `/api/rooms/${id}/media/${filename}`,
      title: cleanStr(req.query.title, 60) || 'Sweet Memory',
      caption: cleanStr(req.query.caption, 280) || '',
      date: cleanStr(req.query.date, 24) || new Date().toISOString().slice(0, 10),
      category: MEMORY_CATEGORIES.has(rawCat) ? rawCat : 'dates',
      uploadedBySeat: seatIdx,
      uploadedByName: r.seats[seatIdx].profile.name,
      uploadedAt: Date.now(),
      reactions: { heart: [], love: [], cute: [] },
    };
    r.memories.push(memory);
    scheduleSave();
    io.to(id).emit('memories', r.memories);
    pushSystemMessage(r, `📸 ${memory.uploadedByName} added "${memory.title}" to Our Memories Garden!`);
    res.json({ memory, memories: r.memories });
  }
);

// Edit memory caption / title / date
app.patch('/api/rooms/:id/memories/:photoId', (req, res) => {
  const id = sanitizeRoomId(req.params.id);
  const r = rooms.get(id);
  if (!r) return res.status(404).json({ error: 'Island not found.' });
  if (authRoomToken(req, r) < 0) return res.status(401).json({ error: 'Unauthorized.' });
  const mem = r.memories.find((m) => m.id === req.params.photoId);
  if (!mem) return res.status(404).json({ error: 'Memory not found.' });
  if (req.body?.title !== undefined) mem.title = cleanStr(req.body.title, 60) || mem.title;
  if (req.body?.caption !== undefined) mem.caption = cleanStr(req.body.caption, 280);
  if (req.body?.date !== undefined) mem.date = cleanStr(req.body.date, 24) || mem.date;
  if (req.body?.category !== undefined && MEMORY_CATEGORIES.has(req.body.category)) {
    mem.category = req.body.category;
  }
  scheduleSave();
  io.to(id).emit('memories', r.memories);
  res.json({ memory: mem });
});

// Delete a memory photo
app.delete('/api/rooms/:id/memories/:photoId', (req, res) => {
  const id = sanitizeRoomId(req.params.id);
  const r = rooms.get(id);
  if (!r) return res.status(404).json({ error: 'Island not found.' });
  if (authRoomToken(req, r) < 0) return res.status(401).json({ error: 'Unauthorized.' });
  const idx = r.memories.findIndex((m) => m.id === req.params.photoId);
  if (idx < 0) return res.status(404).json({ error: 'Memory not found.' });
  const [removed] = r.memories.splice(idx, 1);
  // Best-effort file cleanup
  try {
    const fileName = path.basename(removed.url);
    const full = path.join(UPLOADS_DIR, fileName);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  } catch {
    // ignore cleanup errors
  }
  scheduleSave();
  io.to(id).emit('memories', r.memories);
  res.json({ ok: true });
});

// Persistent reaction on a memory photo (heart / love / cute)
app.post('/api/rooms/:id/memories/:photoId/react', (req, res) => {
  const id = sanitizeRoomId(req.params.id);
  const r = rooms.get(id);
  if (!r) return res.status(404).json({ error: 'Island not found.' });
  const seatIdx = authRoomToken(req, r);
  if (seatIdx < 0) return res.status(401).json({ error: 'Unauthorized.' });
  const mem = r.memories.find((m) => m.id === req.params.photoId);
  if (!mem) return res.status(404).json({ error: 'Memory not found.' });
  const kind = String(req.body?.reaction || '');
  if (!MEMORY_REACTIONS.has(kind)) return res.status(400).json({ error: 'Invalid reaction.' });
  if (!mem.reactions) mem.reactions = { heart: [], love: [], cute: [] };
  const list = Array.isArray(mem.reactions[kind]) ? mem.reactions[kind] : [];
  const existing = list.indexOf(seatIdx);
  if (existing >= 0) list.splice(existing, 1);
  else list.push(seatIdx);
  mem.reactions[kind] = list;
  scheduleSave();
  io.to(id).emit('memories', r.memories);
  res.json({ memory: mem });
});

// Upload an authorized video file for Private Cinema screening (up to 60 MB)
app.post(
  '/api/rooms/:id/video',
  express.raw({
    type: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime', 'application/octet-stream'],
    limit: '60mb',
  }),
  (req, res) => {
    const id = sanitizeRoomId(req.params.id);
    const r = rooms.get(id);
    if (!r) return res.status(404).json({ error: 'Island not found.' });
    const seatIdx = authRoomToken(req, r);
    if (seatIdx < 0) return res.status(401).json({ error: 'Unauthorized.' });
    if (!Buffer.isBuffer(req.body) || req.body.length < 100) {
      return res.status(400).json({ error: 'Please choose a valid MP4/WebM video file.' });
    }
    const rawName = cleanStr(req.query.name || 'movie.mp4', 80);
    const extMatch = rawName.match(/\.(mp4|webm|ogg|mov|m4v)$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.mp4';
    const title = cleanStr(req.query.title, 60) || rawName.replace(/\.(mp4|webm|ogg|mov|m4v)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Movie Night';
    const filename = `${id}-vid-${crypto.randomBytes(6).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), req.body);

    const video = {
      id: `vid-${crypto.randomBytes(4).toString('hex')}`,
      title,
      kind: 'upload',
      url: `/api/rooms/${id}/media/${filename}`,
    };
    if (!r.cinema) r.cinema = createDefaultCinemaState();
    r.cinema.videos.push(video);
    r.cinema.videoId = video.id;
    r.cinema.title = video.title;
    r.cinema.kind = 'upload';
    r.cinema.url = video.url;
    r.cinema.positionSec = 0;
    r.cinema.playing = true;
    r.cinema.updatedAt = Date.now();
    scheduleSave();
    io.to(id).emit('cinemaState', r.cinema);
    pushSystemMessage(r, `🎬 ${r.seats[seatIdx].profile.name} loaded "${video.title}" in the Private Cinema!`);
    res.json({ video, cinema: r.cinema });
  }
);

// MP3 / Audio Upload for Shared Music Playlist (no external dependencies needed)
app.post(
  '/api/rooms/:id/audio',
  express.raw({
    type: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'application/octet-stream'],
    limit: '15mb',
  }),
  (req, res) => {
    const id = sanitizeRoomId(req.params.id);
    const r = rooms.get(id);
    if (!r) return res.status(404).json({ error: 'Room not found.' });
    if (!Buffer.isBuffer(req.body) || req.body.length < 100) {
      return res.status(400).json({ error: 'Please select a valid MP3/audio file.' });
    }
    const rawName = cleanStr(req.query.name || 'Our Song.mp3', 80);
    const extMatch = rawName.match(/\.(mp3|wav|ogg|m4a|mp4)$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.mp3';
    const title = rawName.replace(/\.(mp3|wav|ogg|m4a|mp4)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Our Song';
    const filename = `${id}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), req.body);

    const track = {
      id: `upload-${crypto.randomBytes(4).toString('hex')}`,
      title: title.slice(0, 48),
      artist: 'Uploaded Song',
      kind: 'upload',
      url: `/uploads/${filename}`,
    };
    r.music.playlist.push(track);
    r.music.trackId = track.id;
    r.music.title = track.title;
    r.music.kind = 'upload';
    r.music.url = track.url;
    r.music.positionSec = 0;
    r.music.playing = true;
    r.music.updatedAt = Date.now();
    scheduleSave();

    io.to(r.id).emit('musicState', r.music);
    pushSystemMessage(r, `🎵 Added "${track.title}" to your shared playlist!`);
    res.json({ track, music: r.music });
  }
);

// Socket.IO realtime server
io.on('connection', (socket) => {
  let room = null;
  let seat = -1;
  let lastChatAt = 0;
  let lastMoveAt = 0;
  let lastCelebrateAt = 0;

  const me = () => (room && seat >= 0 && room.seats[seat]?.sid === socket.id ? room.seats[seat] : null);
  const partner = () => (room && seat >= 0 ? room.seats[1 - seat] : null);
  const partnerSid = () => partner()?.sid || null;

  socket.on('pingCheck', (clientTs, cb) => {
    if (typeof cb === 'function') cb({ serverNow: Date.now(), echo: clientTs });
  });

  socket.on('enter', (data, cb) => {
    if (typeof cb !== 'function' || !data) return;

    // Allow re-entering cleanly if socket reused
    if (room && seat >= 0) {
      room.seats[seat].sid = null;
      socket.leave(room.id);
      room = null;
      seat = -1;
    }

    let id = sanitizeRoomId(data.room);
    let r = id ? rooms.get(id) : null;
    const isCreate = Boolean(data.createCouple) || (!id && !data.token);

    if (isCreate && !r) {
      if (rooms.size >= 1000) return cb({ error: 'Server is busy. Try again in a moment.' });
      const bfName = cleanStr(data.boyfriendName || data.profile?.name, 18) || 'Boyfriend';
      const gfName = cleanStr(data.girlfriendName, 18) || 'Girlfriend';
      r = createRoom({
        roomId: id || undefined,
        boyfriendName: bfName,
        girlfriendName: gfName,
        boyfriendProfile: data.boyfriendProfile || (data.profile ? { ...data.profile, name: bfName } : undefined),
        girlfriendProfile: data.girlfriendProfile,
      });
      id = r.id;
    } else if (!r) {
      return cb({ error: 'This island no longer exists. Ask your partner for the latest link!' });
    }

    const incomingToken = cleanStr(data.token, 80);
    let idx = incomingToken ? r.seats.findIndex((s) => s && s.token === incomingToken) : -1;
    const isReturning = idx >= 0;

    if (idx < 0) {
      if (isCreate) {
        // Creator is always Boyfriend (seat 0)
        idx = 0;
      } else if (data.preferredRole === 'girlfriend' && !r.seats[1]?.sid) {
        // Partner opening /join/ROOMID automatically gets Girlfriend (seat 1)
        idx = 1;
      } else if (data.preferredRole === 'boyfriend' && !r.seats[0]?.sid) {
        idx = 0;
      } else if (!r.seats[1]?.sid && r.seats[0]?.claimed) {
        // Second visitor to an existing couple island automatically takes Girlfriend seat!
        idx = 1;
      } else if (!r.seats[0]?.sid) {
        idx = 0;
      } else if (!r.seats[1]?.sid) {
        idx = 1;
      } else {
        return cb({ error: 'Both Boyfriend and Girlfriend are already inside this private island ❤️' });
      }
    }

    const seatObj = r.seats[idx];
    // Refresh / restore profile carefully (never overwrite girlfriend's saved custom look on bare join!)
    if (data.profile && (isCreate || data.updateProfileOnJoin)) {
      seatObj.profile = sanitizeProfile(data.profile, seatObj.profile.name, idx);
    } else if (isReturning) {
      // keep saved server avatar appearance intact!
    }

    // Replace stale socket id if same player refreshed
    if (seatObj.sid && seatObj.sid !== socket.id) {
      const oldSock = io.sockets.sockets.get(seatObj.sid);
      if (oldSock) oldSock.emit('replaced');
    }

    seatObj.sid = socket.id;
    seatObj.claimed = true;
    room = r;
    seat = idx;
    socket.join(id);
    scheduleSave();

    cb({
      room: id,
      seat: idx,
      role: seatObj.role,
      token: seatObj.token,
      boyfriendName: r.seats[0].profile.name,
      girlfriendName: r.seats[1].profile.name,
      couplePhotoUrl: r.couplePhotoUrl || '',
      serverNow: Date.now(),
      countdownTarget: r.countdownTarget,
      players: serializePlayers(r),
      chat: r.chat,
      miniGame: r.miniGame,
      celebration: r.celebration,
      activeAction: r.activeAction,
      followLink: r.followLink,
      companionMode: r.companionMode || 'follow',
      preferences: r.preferences || DEFAULT_PREFERENCES,
      memories: r.memories || [],
      loveNotes: r.loveNotes || [],
      lastLocation: r.lastLocation || 'dance',
      music: r.music,
      cinema: r.cinema || createDefaultCinemaState(),
    });

    io.to(id).emit('players', serializePlayers(r));
    if (!isReturning) {
      pushSystemMessage(
        r,
        idx === 0
          ? `${seatObj.profile.name} created Midnight Island for ${r.boyfriendName} ❤️ ${r.girlfriendName}`
          : `${seatObj.profile.name} came online! Taking control from AI companion ✨`
      );
    } else if (partnerSid()) {
      pushSystemMessage(r, `${seatObj.profile.name} is back online and took control of their character 💫`);
    }
  });

  socket.on('updateProfile', (rawProfile) => {
    const s = me();
    if (!s || !rawProfile) return;
    s.profile = sanitizeProfile(rawProfile, s.profile.name, seat);
    if (seat === 0) room.boyfriendName = s.profile.name;
    else room.girlfriendName = s.profile.name;
    io.to(room.id).emit('players', serializePlayers(room));
    scheduleSave();
  });

  socket.on('move', (p) => {
    const s = me();
    if (!s || !p || typeof p !== 'object') return;
    const now = Date.now();
    if (now - lastMoveAt < 25) return;
    lastMoveAt = now;

    s.pos = {
      x: clampNum(p.x, -32, 32, s.pos.x),
      y: clampNum(p.y, -1, 14, s.pos.y),
      z: clampNum(p.z, -32, 32, s.pos.z),
      ry: clampNum(p.ry, -Math.PI * 100, Math.PI * 100, s.pos.ry),
      vx: clampNum(p.vx, -20, 20, 0),
      vz: clampNum(p.vz, -20, 20, 0),
      anim: ANIMS.has(p.anim) ? p.anim : 'idle',
    };

    const target = partnerSid();
    if (target) {
      io.to(target).emit('move', { seat, pos: s.pos });
    }
  });

  // Synchronized Hold Hands shared walking movement!
  socket.on('holdHandsMove', (anchor) => {
    const s = me();
    if (!s || !room.activeAction || room.activeAction.type !== 'holdhands' || !anchor) return;
    const nextAnchor = {
      x: clampNum(anchor.x, -29, 29, room.activeAction.anchor.x),
      y: clampNum(anchor.y, -0.2, 10, room.activeAction.anchor.y),
      z: clampNum(anchor.z, -29, 29, room.activeAction.anchor.z),
      ry: clampNum(anchor.ry, -Math.PI * 100, Math.PI * 100, room.activeAction.anchor.ry),
      moving: Boolean(anchor.moving),
      anim: anchor.anim === 'run' ? 'run' : anchor.anim === 'walk' ? 'walk' : 'idle',
    };
    room.activeAction.anchor = nextAnchor;

    // Keep persisted seat positions matched to side-by-side hold-hands anchor
    const rx = Math.cos(nextAnchor.ry);
    const rz = -Math.sin(nextAnchor.ry);
    room.seats[0].pos = { ...room.seats[0].pos, x: nextAnchor.x - rx * 0.34, y: nextAnchor.y, z: nextAnchor.z - rz * 0.34, ry: nextAnchor.ry, anim: nextAnchor.anim };
    room.seats[1].pos = { ...room.seats[1].pos, x: nextAnchor.x + rx * 0.34, y: nextAnchor.y, z: nextAnchor.z + rz * 0.34, ry: nextAnchor.ry, anim: nextAnchor.anim };

    const target = partnerSid();
    if (target) {
      io.to(target).emit('holdHandsAnchor', nextAnchor);
    }
  });

  socket.on('setFollow', (mode) => {
    const s = me();
    if (!s) return;
    if (mode === 'follow' && partner()?.sid) {
      room.followLink = {
        mode: 'follow',
        followerSeat: seat,
        leaderSeat: 1 - seat,
        startedAt: Date.now(),
      };
      io.to(room.id).emit('followLink', room.followLink);
      pushSystemMessage(room, `🚶 ${s.profile.name} is now following ${partner().profile.name}`);
    } else {
      room.followLink = { mode: 'none' };
      io.to(room.id).emit('followLink', room.followLink);
    }
  });

  socket.on('soloAction', (type) => {
    const s = me();
    if (!s || !SOLO_ACTIONS.has(type)) return;
    const until = Date.now() + 3200;
    s.action = type;
    s.actionUntil = until;
    io.to(room.id).emit('soloAction', { seat, type, until, fromName: s.profile.name });
  });

  // Offline AI companion authoritative position sync (so joining partner spawns at exact spot!)
  socket.on('companionMove', (p) => {
    const s = me();
    const other = partner();
    if (!s || !other || other.sid || !p || typeof p !== 'object') return;
    other.pos = {
      x: clampNum(p.x, -32, 32, other.pos.x),
      y: clampNum(p.y, -1, 14, other.pos.y),
      z: clampNum(p.z, -32, 32, other.pos.z),
      ry: clampNum(p.ry, -Math.PI * 100, Math.PI * 100, other.pos.ry),
      anim: ANIMS.has(p.anim) ? p.anim : 'idle',
    };
  });

  // Companion mode & preferences persistence
  socket.on('setCompanionMode', (mode) => {
    const s = me();
    if (!s || !COMPANION_MODES.has(mode)) return;
    room.companionMode = mode;
    io.to(room.id).emit('companionMode', mode);
    scheduleSave();
  });

  socket.on('updatePreferences', (rawPrefs) => {
    const s = me();
    if (!s || !rawPrefs) return;
    room.preferences = sanitizePreferences(rawPrefs, room.preferences);
    io.to(room.id).emit('preferences', room.preferences);
    scheduleSave();
  });

  socket.on('setLocation', (locId) => {
    if (!me()) return;
    room.lastLocation = cleanStr(locId, 32) || room.lastLocation;
    scheduleSave();
  });

  // Love Notes (persistent offline messages & reactions)
  socket.on('loveNote:add', (text) => {
    const s = me();
    const t = cleanStr(text, 280);
    if (!s || !t) return;
    const note = {
      id: `note-${crypto.randomBytes(5).toString('hex')}`,
      authorSeat: seat,
      authorName: s.profile.name,
      text: t,
      createdAt: Date.now(),
      readBy: [seat],
      reactions: {},
    };
    room.loveNotes.unshift(note);
    if (room.loveNotes.length > 100) room.loveNotes.pop();
    io.to(room.id).emit('loveNotes', room.loveNotes);
    pushSystemMessage(room, `💌 ${s.profile.name} left a Love Note on the garden board!`);
    scheduleSave();
  });

  socket.on('loveNote:read', () => {
    const s = me();
    if (!s) return;
    let changed = false;
    for (const n of room.loveNotes) {
      if (!Array.isArray(n.readBy)) n.readBy = [];
      if (!n.readBy.includes(seat)) {
        n.readBy.push(seat);
        changed = true;
      }
    }
    if (changed) {
      io.to(room.id).emit('loveNotes', room.loveNotes);
      scheduleSave();
    }
  });

  socket.on('loveNote:react', ({ noteId, emoji }) => {
    const s = me();
    if (!s || !REACTION_EMOJIS.has(emoji)) return;
    const note = room.loveNotes.find((n) => n.id === noteId);
    if (!note) return;
    if (!note.reactions) note.reactions = {};
    const list = Array.isArray(note.reactions[emoji]) ? note.reactions[emoji] : [];
    const idx = list.indexOf(seat);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(seat);
    note.reactions[emoji] = list;
    io.to(room.id).emit('loveNotes', room.loveNotes);
    scheduleSave();
  });

  socket.on('ask', (type, opts) => {
    const s = me();
    const otherSeat = partner();
    if (!s || !COUPLE_ACTIONS.has(type) || !otherSeat) return;

    // Respect saved interaction preferences
    const prefKey = ACTION_PREF_KEY[type];
    if (prefKey && room.preferences?.[prefKey] === false) {
      return socket.emit('declined', { type, byName: otherSeat.profile.name, reason: 'preference' });
    }

    const pSid = partnerSid();
    // If partner is OFFLINE -> start synchronized interaction immediately with AI companion!
    if (!pSid) {
      const now = Date.now();
      const duration = COUPLE_DURATIONS[type] || 7000;
      let anchor;
      if (type === 'sleep') {
        anchor = getBedAnchor();
      } else {
        const useCompanionX = Number.isFinite(opts?.companionX) ? opts.companionX : otherSeat.pos.x;
        const useCompanionZ = Number.isFinite(opts?.companionZ) ? opts.companionZ : otherSeat.pos.z;
        const midX = (s.pos.x + useCompanionX) / 2;
        const midY = Math.max(s.pos.y, otherSeat.pos.y);
        const midZ = (s.pos.z + useCompanionZ) / 2;
        const angle =
          type === 'holdhands' || type === 'fireworks' || type === 'sit' || type === 'cuddle'
            ? s.pos.ry
            : Math.atan2(useCompanionX - s.pos.x, useCompanionZ - s.pos.z);
        anchor = {
          x: clampNum(midX, -28, 28, s.pos.x),
          y: clampNum(midY, 0, 10, s.pos.y),
          z: clampNum(midZ, -28, 28, s.pos.z),
          ry: Number.isFinite(angle) ? angle : Math.PI,
          moving: false,
          anim: 'idle',
        };
      }
      const active = {
        type,
        startedAt: now,
        endsAt: now + duration,
        initiatorSeat: seat,
        isAiPartner: true,
        anchor,
      };
      room.activeAction = active;
      if (room.actionTimer) clearTimeout(room.actionTimer);
      if (type !== 'holdhands' && type !== 'sleep' && type !== 'sit') {
        room.actionTimer = setTimeout(() => {
          if (room && room.activeAction?.startedAt === active.startedAt) {
            room.activeAction = null;
            io.to(room.id).emit('actionEnded');
          }
        }, duration + 150);
      }
      io.to(room.id).emit('action', active);
      return;
    }

    // Partner is ONLINE -> send live consent request!
    const now = Date.now();
    const req = {
      id: crypto.randomUUID(),
      type,
      fromSeat: seat,
      fromName: s.profile.name,
      createdAt: now,
      expiresAt: now + 25000,
    };
    room.pending = req;
    io.to(pSid).emit('ask', req);
  });

  socket.on('answer', (ok) => {
    const s = me();
    const p = room?.pending;
    if (!s || !p || p.fromSeat === seat) return;
    room.pending = null;
    if (Date.now() > p.expiresAt) return;

    const pSid = partnerSid();
    if (ok !== true) {
      if (pSid) io.to(pSid).emit('declined', { type: p.type, byName: s.profile.name });
      return;
    }

    const initiator = room.seats[p.fromSeat];
    const responder = room.seats[seat];
    if (!initiator || !responder) return;

    let anchor;
    if (p.type === 'sleep') {
      anchor = getBedAnchor();
    } else {
      const midX = (initiator.pos.x + responder.pos.x) / 2;
      const midY = Math.max(initiator.pos.y, responder.pos.y);
      const midZ = (initiator.pos.z + responder.pos.z) / 2;
      const angle =
        p.type === 'holdhands' || p.type === 'fireworks' || p.type === 'sit' || p.type === 'cuddle'
          ? initiator.pos.ry
          : Math.atan2(responder.pos.x - initiator.pos.x, responder.pos.z - initiator.pos.z);
      anchor = {
        x: clampNum(midX, -28, 28, 0),
        y: clampNum(midY, 0, 10, 0.9),
        z: clampNum(midZ, -28, 28, 0),
        ry: Number.isFinite(angle) ? angle : Math.PI,
        moving: false,
        anim: 'idle',
      };
    }

    const now = Date.now();
    const duration = COUPLE_DURATIONS[p.type] || 7000;
    const active = {
      type: p.type,
      startedAt: now,
      endsAt: now + duration,
      initiatorSeat: p.fromSeat,
      isAiPartner: false,
      anchor,
    };
    room.activeAction = active;
    if (p.type === 'holdhands') {
      room.followLink = { mode: 'holdhands', leaderSeat: p.fromSeat, followerSeat: seat, startedAt: now };
      io.to(room.id).emit('followLink', room.followLink);
    }

    if (room.actionTimer) clearTimeout(room.actionTimer);
    if (p.type !== 'holdhands' && p.type !== 'sleep' && p.type !== 'sit') {
      room.actionTimer = setTimeout(() => {
        if (room && room.activeAction?.startedAt === active.startedAt) {
          room.activeAction = null;
          io.to(room.id).emit('actionEnded');
        }
      }, duration + 150);
    }

    io.to(room.id).emit('action', active);
  });

  socket.on('cancelAction', () => {
    const s = me();
    if (!s) return;
    if (room.pending) {
      room.pending = null;
      io.to(room.id).emit('requestCancelled');
    }
    if (room.activeAction) {
      const wasHoldHands = room.activeAction.type === 'holdhands';
      room.activeAction = null;
      if (room.actionTimer) {
        clearTimeout(room.actionTimer);
        room.actionTimer = null;
      }
      if (wasHoldHands) {
        room.followLink = { mode: 'none' };
        io.to(room.id).emit('followLink', room.followLink);
        pushSystemMessage(room, `${s.profile.name} gently let go of hands 💕`);
      }
      io.to(room.id).emit('actionEnded');
    }
  });

  // Synchronized Private Cinema playback & environment controls
  socket.on('cinema:update', (cmd) => {
    const s = me();
    if (!s || !cmd || typeof cmd !== 'object') return;
    if (!room.cinema) room.cinema = createDefaultCinemaState();
    const c = room.cinema;
    const now = Date.now();
    switch (cmd.action) {
      case 'play':
        c.positionSec = getEffectiveCinemaPosition(c);
        c.playing = true;
        c.updatedAt = now;
        break;
      case 'pause':
        c.positionSec = getEffectiveCinemaPosition(c);
        c.playing = false;
        c.updatedAt = now;
        break;
      case 'seek':
        c.positionSec = Math.max(0, Number(cmd.positionSec) || 0);
        c.updatedAt = now;
        break;
      case 'select': {
        const vid = c.videos.find((v) => v.id === cmd.videoId);
        if (!vid) return;
        c.videoId = vid.id;
        c.title = vid.title;
        c.kind = vid.kind;
        c.url = vid.url;
        c.positionSec = 0;
        c.playing = true;
        c.updatedAt = now;
        pushSystemMessage(room, `🎬 ${s.profile.name} started "${vid.title}" in the Cinema!`);
        break;
      }
      case 'addUrl': {
        const url = cleanStr(cmd.url, 400);
        if (!/^https?:\/\//i.test(url)) return;
        const vid = {
          id: `url-${crypto.randomBytes(4).toString('hex')}`,
          title: cleanStr(cmd.title, 60) || 'Shared Stream',
          kind: 'url',
          url,
        };
        c.videos.push(vid);
        c.videoId = vid.id;
        c.title = vid.title;
        c.kind = 'url';
        c.url = vid.url;
        c.positionSec = 0;
        c.playing = true;
        c.updatedAt = now;
        pushSystemMessage(room, `🎬 ${s.profile.name} queued "${vid.title}" in the Private Cinema!`);
        break;
      }
      case 'environment':
        c.environment = cmd.environment === 'indoor' ? 'indoor' : 'outdoor';
        break;
      case 'lights':
        c.lightsDimmed = Boolean(cmd.lightsDimmed);
        break;
      case 'rain':
        c.rainAmbience = Boolean(cmd.rainAmbience);
        break;
      default:
        return;
    }
    io.to(room.id).emit('cinemaState', c);
    scheduleSave();
  });

  // Synchronized shared music controls
  socket.on('music', (cmd) => {
    const s = me();
    if (!s || !cmd || typeof cmd !== 'object') return;
    const now = Date.now();
    const m = room.music;
    switch (cmd.action) {
      case 'play':
        m.positionSec = getEffectiveMusicPosition(m);
        m.playing = true;
        m.updatedAt = now;
        break;
      case 'pause':
        m.positionSec = getEffectiveMusicPosition(m);
        m.playing = false;
        m.updatedAt = now;
        break;
      case 'seek':
        m.positionSec = Math.max(0, Number(cmd.positionSec) || 0);
        m.updatedAt = now;
        break;
      case 'select': {
        const track = m.playlist.find((t) => t.id === cmd.trackId);
        if (!track) return;
        m.trackId = track.id;
        m.title = track.title;
        m.kind = track.kind;
        m.url = track.url;
        m.positionSec = 0;
        m.playing = true;
        m.updatedAt = now;
        pushSystemMessage(room, `🎵 ${s.profile.name} changed the song to "${track.title}"`);
        break;
      }
      default:
        return;
    }
    io.to(room.id).emit('musicState', m);
    scheduleSave();
  });

  socket.on('celebrate', (mode) => {
    const s = me();
    if (!s) return;
    const now = Date.now();
    if (now - lastCelebrateAt < 1800) return;
    lastCelebrateAt = now;

    if (mode === 'countdown') {
      room.countdownTarget = now + 10000;
      room.celebration = { active: true, startedAt: now, endsAt: now + 35000, triggeredBy: s.profile.name, mode: 'countdown' };
      io.to(room.id).emit('countdownUpdate', { target: room.countdownTarget, serverNow: now });
      io.to(room.id).emit('celebration', room.celebration);
      pushSystemMessage(room, `⏳ ${s.profile.name} started a 10-second New Year countdown!`);
      return;
    }

    room.celebration = { active: true, startedAt: now, endsAt: now + 22000, triggeredBy: s.profile.name, mode: 'midnight' };
    io.to(room.id).emit('celebration', room.celebration);
    pushSystemMessage(room, `🎆 ${s.profile.name} triggered the Midnight Celebration! Happy New Year 2027 ❤️`);
  });

  socket.on('chat', (payload) => {
    const s = me();
    if (!s) return;
    const now = Date.now();
    if (now - lastChatAt < 220) return;
    lastChatAt = now;

    const text = typeof payload === 'string' ? cleanStr(payload, 280) : cleanStr(payload?.text, 280);
    const kind = payload?.kind === 'heart' ? 'heart' : 'text';
    if (!text) return;

    const msg = {
      id: crypto.randomUUID(),
      seat,
      name: s.profile.name,
      text,
      timestamp: now,
      kind,
      reactions: {},
    };
    room.chat.push(msg);
    if (room.chat.length > 120) room.chat.shift();
    io.to(room.id).emit('chat', msg);
    scheduleSave();
  });

  socket.on('react', ({ msgId, emoji }) => {
    const s = me();
    if (!s || !REACTION_EMOJIS.has(emoji)) return;
    const msg = room.chat.find((m) => m.id === msgId);
    if (!msg) return;
    if (!msg.reactions) msg.reactions = {};
    const list = msg.reactions[emoji] || [];
    const idx = list.indexOf(seat);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(seat);
    msg.reactions[emoji] = list;
    io.to(room.id).emit('chatReaction', { msgId, emoji, seats: list });
  });

  socket.on('typing', (isTyping) => {
    const s = me();
    const pSid = partnerSid();
    if (!s || !pSid) return;
    io.to(pSid).emit('typing', { seat, name: s.profile.name, isTyping: Boolean(isTyping) });
  });

  socket.on('minigame', (cmd) => {
    const s = me();
    if (!s || !cmd || typeof cmd !== 'object') return;
    switch (cmd.action) {
      case 'start': {
        const sub = cmd.subType === 'dare' ? 'dare' : 'truth';
        room.miniGame = buildMiniGameState(cmd.type, seat, [0, 0], sub, -1);
        io.to(room.id).emit('minigame', room.miniGame);
        if (cmd.type === 'heart_hunt') {
          pushSystemMessage(room, `💎 ${s.profile.name} started the Hidden Heart Hunt! Find all 10 glowing hearts!`);
        }
        break;
      }
      case 'next': {
        if (!room.miniGame) return;
        const sub = cmd.subType === 'dare' ? 'dare' : cmd.subType === 'truth' ? 'truth' : room.miniGame.subType || 'truth';
        const nextTurn = room.miniGame.turnSeat === 0 ? 1 : 0;
        room.miniGame = buildMiniGameState(room.miniGame.type, nextTurn, room.miniGame.scores || [0, 0], sub, room.miniGame.promptIndex);
        io.to(room.id).emit('minigame', room.miniGame);
        break;
      }
      case 'answer': {
        if (!room.miniGame) return;
        const val = cleanStr(cmd.value, 160);
        if (!val) return;
        room.miniGame.answers[seat] = val;
        const onlineCount = room.seats.filter((q) => q?.sid).length;
        const answerCount = Object.keys(room.miniGame.answers).length;
        if (answerCount >= 2 || onlineCount <= 1) {
          room.miniGame.revealed = true;
          if (room.miniGame.type === 'couple_quiz' && room.miniGame.answers[0] && room.miniGame.answers[1] && room.miniGame.answers[0] === room.miniGame.answers[1]) {
            room.miniGame.scores = [room.miniGame.scores[0] + 1, room.miniGame.scores[1] + 1];
          }
        }
        io.to(room.id).emit('minigame', room.miniGame);
        break;
      }
      case 'reveal':
        if (!room.miniGame) return;
        room.miniGame.revealed = true;
        io.to(room.id).emit('minigame', room.miniGame);
        break;
      case 'point': {
        if (!room.miniGame) return;
        const targetSeat = cmd.seat === 1 ? 1 : 0;
        room.miniGame.scores[targetSeat] = (room.miniGame.scores[targetSeat] || 0) + 1;
        io.to(room.id).emit('minigame', room.miniGame);
        break;
      }
      case 'spin': {
        if (!room.miniGame || room.miniGame.type !== 'love_wheel') return;
        const idx = Math.floor(Math.random() * LOVE_WHEEL_SLICES.length);
        const sliceDeg = 360 / LOVE_WHEEL_SLICES.length;
        const base = (room.miniGame.wheelAngle || 0) + 1440;
        room.miniGame.wheelAngle = base - (base % 360) + (360 - idx * sliceDeg - sliceDeg / 2);
        room.miniGame.wheelResult = LOVE_WHEEL_SLICES[idx];
        room.miniGame.revealed = true;
        io.to(room.id).emit('minigame', room.miniGame);
        pushSystemMessage(room, `🎡 Love Wheel landed on: ${LOVE_WHEEL_SLICES[idx]}`);
        break;
      }
      case 'collectHeart': {
        if (!room.miniGame || room.miniGame.type !== 'heart_hunt') return;
        const idx = Number(cmd.index);
        if (!Number.isInteger(idx) || idx < 0 || idx > 9) return;
        if (!room.miniGame.foundHearts) room.miniGame.foundHearts = [];
        if (!room.miniGame.foundHearts.includes(idx)) {
          room.miniGame.foundHearts.push(idx);
          room.miniGame.scores[seat] = (room.miniGame.scores[seat] || 0) + 1;
          io.to(room.id).emit('minigame', room.miniGame);
          if (room.miniGame.foundHearts.length === 10) {
            pushSystemMessage(room, `💖 You found ALL 10 hidden crystal hearts together! Fireworks time!`);
            const now = Date.now();
            room.celebration = { active: true, startedAt: now, endsAt: now + 18000, triggeredBy: 'Heart Hunt Winners', mode: 'midnight' };
            io.to(room.id).emit('celebration', room.celebration);
          } else {
            pushSystemMessage(room, `💎 ${s.profile.name} found a hidden heart! (${room.miniGame.foundHearts.length}/10)`);
          }
        }
        break;
      }
      case 'close':
        room.miniGame = null;
        io.to(room.id).emit('minigame', null);
        break;
      default:
        break;
    }
  });

  socket.on('disconnect', () => {
    const s = me();
    if (!s) return;
    s.sid = null;
    if (room.pending && room.pending.fromSeat === seat) {
      room.pending = null;
      io.to(room.id).emit('requestCancelled');
    }
    // Keep seat identity & saved avatar intact so refresh/reconnect never duplicates!
    if (room.followLink?.followerSeat === seat || room.followLink?.leaderSeat === seat) {
      room.followLink = { mode: 'none' };
      io.to(room.id).emit('followLink', room.followLink);
    }
    if (room.activeAction?.type === 'holdhands') {
      room.activeAction = null;
      io.to(room.id).emit('actionEnded');
    }
    io.to(room.id).emit('players', serializePlayers(room));
    pushSystemMessage(room, `${s.profile.name} went offline — their AI companion will stay right beside you ❤️`);
    scheduleSave();
  });
});

// Serve built Vite frontend (dist/) if available, else public/
const distDir = path.join(__dirname, 'dist');
const staticDir = fs.existsSync(path.join(distDir, 'index.html')) ? distDir : path.join(__dirname, 'public');
app.use(express.static(staticDir));

app.get('/join/:roomId', (_req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});
app.get('/island/:roomId', (_req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/socket.io') && !req.path.startsWith('/uploads')) {
    return res.sendFile(path.join(staticDir, 'index.html'));
  }
  next();
});

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, () => {
  console.log(`Midnight Island server running at http://localhost:${PORT} (serving ${staticDir})`);
});
