import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Compass,
  Copy,
  Download,
  Film,
  Footprints,
  Gamepad2,
  Heart,
  Image as ImageIcon,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Music,
  Palette,
  Settings as SettingsIcon,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  COMPANION_MODE_META,
  COUPLE_ACTION_META,
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE_HOST,
  DEFAULT_PROFILE_PARTNER,
  DEFAULT_SETTINGS,
  SOLO_ACTION_META,
  type ActiveCoupleAction,
  type AvatarProfile,
  type CelebrationState,
  type ChatMessage,
  type CinemaPose,
  type CinemaState,
  type CompanionMode,
  type CoupleActionAnchor,
  type CoupleActionType,
  type FollowLinkState,
  type GraphicsSettings,
  type InteractionPreferences,
  type InteractionRequest,
  type LoveNote,
  type MemoryPhoto,
  type MiniGameState,
  type MiniGameType,
  type PhotoMomentLighting,
  type PhotoMomentPose,
  type PlayerRole,
  type PlayerState,
  type PlayerTransform,
  type RoomPublicInfo,
  type SharedMusicState,
  type SoloActionType,
} from './types';
import { LOCATIONS } from './world/locations';
import { IslandCanvas, type SceneHandle } from './scene/IslandScene';
import { AvatarCustomizer } from './components/AvatarCustomizer';
import { ChatPanel } from './components/ChatPanel';
import { MiniGamesPanel } from './components/MiniGamesPanel';
import { MiniMap, MobileJoystick } from './components/MiniMapAndControls';
import { MusicPlayerPanel } from './components/MusicPlayerPanel';
import { MemoriesModal } from './components/MemoriesModal';
import { LoveNotesModal } from './components/LoveNotesModal';
import { PreferencesPanel } from './components/PreferencesPanel';
import { CinemaPanel } from './components/CinemaPanel';
import { PhotoMomentPanel } from './components/PhotoMomentPanel';
import {
  buildInviteUrl,
  clearRoomSession,
  extractRoomIdFromInput,
  fetchRoomInfo,
  getSocket,
  loadRoomSession,
  resolveMediaUrl,
  saveRoomSession,
  uploadCouplePhoto,
  uploadMemoryPhoto,
} from './network/socketClient';
import { soundEngine } from './audio/soundEngine';

const SETTINGS_STORAGE_KEY = 'midnight_island_settings_v2';

const DEFAULT_MUSIC: SharedMusicState = {
  trackId: 'moonlit-celesta',
  title: 'Moonlit Celesta',
  kind: 'synth',
  playing: true,
  positionSec: 0,
  updatedAt: Date.now(),
  playlist: [
    { id: 'moonlit-celesta', title: 'Moonlit Celesta', artist: 'Midnight Island', kind: 'synth' },
    { id: 'starlight-waltz', title: 'Starlight Waltz', artist: 'Midnight Island', kind: 'synth' },
    { id: 'midnight-dance', title: 'Midnight Dance', artist: 'Midnight Island', kind: 'synth' },
  ],
};

// Close-range contextual bar requested by user
const PROXIMITY_ACTIONS: CoupleActionType[] = [
  'hug',
  'kiss',
  'dance',
  'sleep',
  'holdhands',
  'cuddle',
  'sit',
];

const DEFAULT_CINEMA: CinemaState = {
  environment: 'outdoor',
  videoId: 'starlight-reel',
  title: 'Starlight Memories Reel',
  kind: 'reel',
  playing: true,
  positionSec: 0,
  updatedAt: Date.now(),
  lightsDimmed: false,
  rainAmbience: false,
  videos: [{ id: 'starlight-reel', title: 'Starlight Memories Reel', kind: 'reel' }],
};

const LOCATION_CONTEXT_ACTIONS: Record<
  string,
  { actions: CoupleActionType[]; special?: 'photo' | 'celebrate' | 'memories' | 'cinema' }
> = {
  beach: { actions: ['holdhands', 'sit', 'kiss'] },
  dance: { actions: ['dance', 'spin', 'holdhands'] },
  house: { actions: ['sleep', 'cuddle', 'hug'] },
  bonfire: { actions: ['sit', 'hug', 'cuddle'] },
  garden: { actions: ['holdhands', 'hug', 'kiss'] },
  memories: { actions: ['holdhands', 'hug'], special: 'memories' },
  cinema: { actions: ['cuddle', 'holdhands'], special: 'cinema' },
  bridge: { actions: ['holdhands', 'kiss', 'hug'] },
  ferris: { actions: ['holdhands', 'spin', 'cuddle'] },
  hill: { actions: ['cuddle', 'sit', 'fireworks'] },
  stage: { actions: ['fireworks', 'dance'], special: 'celebrate' },
  photobooth: { actions: ['hug', 'kiss'], special: 'photo' },
};

interface FloatingHeart {
  id: number;
  left: number;
  drift: number;
  emoji: string;
}

export default function App() {
  // Support BOTH permanent /island/:roomId and /join/:roomId URLs!
  const initialInviteRoom = useMemo(() => {
    const match = window.location.pathname.match(/\/(?:island|join)\/([a-zA-Z0-9_-]+)/i);
    return match ? match[1].toUpperCase() : '';
  }, []);

  const [mode, setMode] = useState<'menu' | 'play'>('menu');
  const [roomId, setRoomId] = useState(initialInviteRoom);
  const [roomToken, setRoomToken] = useState('');
  const [mySeat, setMySeat] = useState<0 | 1>(initialInviteRoom ? 1 : 0);
  const [myRole, setMyRole] = useState<PlayerRole>(initialInviteRoom ? 'girlfriend' : 'boyfriend');

  // Couple Creation Setup state (customizable BEFORE creating the permanent island!)
  const [boyfriendDraft, setBoyfriendDraft] = useState<AvatarProfile>({ ...DEFAULT_PROFILE_HOST, name: 'Alex' });
  const [girlfriendDraft, setGirlfriendDraft] = useState<AvatarProfile>({ ...DEFAULT_PROFILE_PARTNER, name: 'Sarah' });
  const [setupPhotoFile, setSetupPhotoFile] = useState<File | null>(null);
  const [setupPhotoPreview, setSetupPhotoPreview] = useState('');
  const [couplePhotoUrl, setCouplePhotoUrl] = useState('');
  const [customizingTarget, setCustomizingTarget] = useState<'me' | 'boyfriendDraft' | 'girlfriendDraft' | null>(null);
  const setupPhotoInputRef = useRef<HTMLInputElement>(null);

  // Invite link / Permanent return state
  const [inviteInfo, setInviteInfo] = useState<RoomPublicInfo | null>(null);
  const [inviteLoading, setInviteLoading] = useState(Boolean(initialInviteRoom));
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [profile, setProfile] = useState<AvatarProfile>(DEFAULT_PROFILE_HOST);
  const [settings, setSettings] = useState<GraphicsSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as GraphicsSettings;
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

  // Persistent world states
  const [connected, setConnected] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [countdownTarget, setCountdownTarget] = useState(() =>
    new Date('2027-01-01T00:00:00+05:30').getTime()
  );
  const [countdownText, setCountdownText] = useState('00:00:00');
  const [players, setPlayers] = useState<Array<PlayerState | null>>([null, null]);
  const [activeAction, setActiveAction] = useState<ActiveCoupleAction | null>(null);
  const [followLink, setFollowLink] = useState<FollowLinkState>({ mode: 'none' });
  const [companionMode, setCompanionMode] = useState<CompanionMode>('follow');
  const [preferences, setPreferences] = useState<InteractionPreferences>(DEFAULT_PREFERENCES);
  const [memories, setMemories] = useState<MemoryPhoto[]>([]);
  const [loveNotes, setLoveNotes] = useState<LoveNote[]>([]);
  const [cinema, setCinema] = useState<CinemaState>(DEFAULT_CINEMA);
  const [cinemaOpen, setCinemaOpen] = useState(false);
  const [cinemaSeated, setCinemaSeated] = useState(false);
  const [cinemaPose, setCinemaPose] = useState<CinemaPose>('cuddle');
  const [cinemaVideoEl, setCinemaVideoEl] = useState<HTMLVideoElement | null>(null);
  const [cinemaVideoErr, setCinemaVideoErr] = useState('');
  const [photoMomentOpen, setPhotoMomentOpen] = useState(false);
  const [photoMomentPose, setPhotoMomentPose] = useState<PhotoMomentPose>('hug');
  const [photoMomentLighting, setPhotoMomentLighting] = useState<PhotoMomentLighting>('moonlight');
  const [photoMomentZoom, setPhotoMomentZoom] = useState(4.4);
  const [savingShotToMem, setSavingShotToMem] = useState(false);
  const [incomingReq, setIncomingReq] = useState<InteractionRequest | null>(null);
  const [celebration, setCelebration] = useState<CelebrationState>({
    active: false,
    startedAt: 0,
    endsAt: 0,
    mode: 'normal',
  });
  const [musicState, setMusicState] = useState<SharedMusicState>(DEFAULT_MUSIC);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [unreadChat, setUnreadChat] = useState(0);
  const [partnerTypingName, setPartnerTypingName] = useState<string | null>(null);
  const [miniGame, setMiniGame] = useState<MiniGameState | null>(null);

  // Panels & modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [interactionsOpen, setInteractionsOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [memoriesOpen, setMemoriesOpen] = useState(false);
  const [initialMemoryId, setInitialMemoryId] = useState<string | null>(null);
  const [loveNotesOpen, setLoveNotesOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<'follow' | 'photobooth' | 'celebration' | 'cinema' | 'photomoment'>('follow');

  const [currentLoc, setCurrentLoc] = useState({ id: 'dance', name: 'Romantic Dance Floor', icon: '💃' });
  const [nearPartner, setNearPartner] = useState(true);
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const [myMiniMapPos, setMyMiniMapPos] = useState<PlayerTransform>({ x: 0, y: 0.9, z: 6.5, ry: Math.PI });
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const joystickRef = useRef({ x: 0, y: 0 });
  const jumpRequestRef = useRef(false);
  const sceneHandleRef = useRef<SceneHandle | null>(null);
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;
  const heartIdRef = useRef(1);
  const autoRejoinedRef = useRef(false);

  const partnerSeat: 0 | 1 = mySeat === 0 ? 1 : 0;
  const partner = players[partnerSeat];
  const bfName = players[0]?.profile.name || boyfriendDraft.name;
  const gfName = players[1]?.profile.name || girlfriendDraft.name;

  const unreadNotesCount = useMemo(
    () => loveNotes.filter((n) => n.authorSeat !== mySeat && !(n.readBy || []).includes(mySeat)).length,
    [loveNotes, mySeat]
  );

  const showToast = useCallback((text: string) => {
    setToast(text);
    window.setTimeout(() => {
      setToast((prev) => (prev === text ? null : prev));
    }, 3400);
  }, []);

  const spawnFloatingHearts = useCallback((count = 8, emoji = '❤️') => {
    const batch: FloatingHeart[] = Array.from({ length: count }).map((_, i) => ({
      id: heartIdRef.current++,
      left: 30 + Math.random() * 40 + (i % 3) * 4,
      drift: (Math.random() - 0.5) * 140,
      emoji: i % 3 === 0 ? '💖' : i % 2 === 0 ? emoji : '✨',
    }));
    setHearts((prev) => [...prev.slice(-24), ...batch]);
    window.setTimeout(() => {
      setHearts((prev) => prev.filter((h) => !batch.some((b) => b.id === h.id)));
    }, 3400);
  }, []);

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  // Load permanent island metadata if opened via /island/LOVE... or /join/LOVE...
  useEffect(() => {
    if (!initialInviteRoom) {
      setInviteLoading(false);
      return;
    }
    let active = true;
    (async () => {
      const info = await fetchRoomInfo(initialInviteRoom);
      if (!active) return;
      if (info?.exists) {
        setInviteInfo(info);
        if (info.couplePhotoUrl) setCouplePhotoUrl(info.couplePhotoUrl);
        // Auto-reconnect seamlessly if this browser already owns a seat in this permanent island!
        const saved = loadRoomSession(initialInviteRoom);
        if (saved && !autoRejoinedRef.current) {
          autoRejoinedRef.current = true;
          enterExistingRoom(initialInviteRoom, saved.token, saved.role, false);
        }
      } else {
        setErrorMsg('This permanent island link was not found. Ask your partner for the latest link.');
      }
      setInviteLoading(false);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialInviteRoom]);

  // Persist independent volume & graphics settings
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    soundEngine.setVolumes(settings.musicVolume, settings.sfxVolume, settings.muted);
  }, [settings]);

  // Sync shared music state whenever server broadcasts update
  useEffect(() => {
    soundEngine.syncMusicState(musicState, serverOffsetMs);
  }, [musicState, serverOffsetMs]);

  // Sync procedural rain ambience for outdoor cinema
  useEffect(() => {
    soundEngine.setRainAmbience(Boolean(cinema.rainAmbience && cinema.environment === 'outdoor' && (cinemaSeated || currentLoc.id === 'cinema')));
  }, [cinema.rainAmbience, cinema.environment, cinemaSeated, currentLoc.id]);

  // Countdown ticker
  useEffect(() => {
    const updateClock = () => {
      const rem = Math.max(0, countdownTarget - (Date.now() + serverOffsetMs));
      if (rem <= 0) {
        setCountdownText('HAPPY 2027! 🎆');
        return;
      }
      const total = Math.floor(rem / 1000);
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const pad = (n: number) => String(n).padStart(2, '0');
      setCountdownText(`${pad(h)}:${pad(m)}:${pad(s)}`);
    };
    updateClock();
    const id = window.setInterval(updateClock, 500);
    return () => clearInterval(id);
  }, [countdownTarget, serverOffsetMs]);

  // Keyboard shortcut E for quick interactions
  useEffect(() => {
    if (mode !== 'play') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key.toLowerCase() === 'e') setInteractionsOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  useEffect(() => {
    soundEngine.setIntense(celebration.active);
    if (!celebration.active) return;
    const rem = Math.max(500, celebration.endsAt - (Date.now() + serverOffsetMs));
    const t = window.setTimeout(() => {
      setCelebration((prev) => ({ ...prev, active: false }));
      setCameraMode((prev) => (prev === 'celebration' ? 'follow' : prev));
    }, rem);
    return () => clearTimeout(t);
  }, [celebration, serverOffsetMs]);

  // Wire Socket.IO realtime listeners
  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
      const start = performance.now();
      socket.emit('pingCheck', start, (res?: { serverNow: number }) => {
        setLatencyMs(Math.round(performance.now() - start));
        if (res?.serverNow) setServerOffsetMs(res.serverNow - Date.now());
      });
    };
    const onDisconnect = () => setConnected(false);
    const onPlayers = (list: Array<PlayerState | null>) => setPlayers(list);
    const onMove = ({ seat, pos }: { seat: 0 | 1; pos: PlayerTransform }) => {
      setPlayers((prev) => {
        const next = [...prev];
        if (next[seat]) next[seat] = { ...next[seat]!, pos };
        return next;
      });
    };
    const onHoldHandsAnchor = (anchor: CoupleActionAnchor) => {
      setActiveAction((prev) => (prev && prev.type === 'holdhands' ? { ...prev, anchor } : prev));
    };
    const onFollowLink = (link: FollowLinkState) => setFollowLink(link);
    const onCompanionMode = (cm: CompanionMode) => setCompanionMode(cm);
    const onPreferences = (pr: InteractionPreferences) => setPreferences(pr);
    const onMemories = (list: MemoryPhoto[]) => setMemories(list);
    const onLoveNotes = (list: LoveNote[]) => setLoveNotes(list);
    const onCouplePhoto = ({ url }: { url: string }) => setCouplePhotoUrl(url);
    const onCinemaState = (cs: CinemaState) => setCinema(cs);
    const onMusicState = (m: SharedMusicState) => setMusicState(m);
    const onSoloAction = ({ seat, type, until, fromName }: { seat: 0 | 1; type: SoloActionType; until: number; fromName: string }) => {
      setPlayers((prev) => {
        const next = [...prev];
        if (next[seat]) next[seat] = { ...next[seat]!, action: type, actionUntil: until };
        return next;
      });
      if (type === 'hearts' || type === 'blowkiss') {
        spawnFloatingHearts(10, type === 'blowkiss' ? '💋' : '❤️');
        soundEngine.playHeartChime();
      }
      showToast(`${fromName}: ${SOLO_ACTION_META[type].label} ${SOLO_ACTION_META[type].emoji}`);
    };
    const onAsk = (req: InteractionRequest) => {
      setIncomingReq(req);
      soundEngine.playHeartChime();
    };
    const onDeclined = ({ byName, reason }: { byName: string; reason?: string }) => {
      showToast(
        reason === 'preference'
          ? `${byName} has disabled this interaction in preferences 💕`
          : `${byName} said maybe in a moment 💕`
      );
    };
    const onAction = (act: ActiveCoupleAction) => {
      setIncomingReq(null);
      setActiveAction(act);
      setInteractionsOpen(false);
      spawnFloatingHearts(12, COUPLE_ACTION_META[act.type].emoji);
      soundEngine.playHeartChime();
      showToast(
        act.type === 'holdhands'
          ? 'Holding hands! Move together to walk side-by-side 🫶'
          : act.type === 'sleep'
          ? 'Sweet dreams together in Our House 🥰'
          : `${COUPLE_ACTION_META[act.type].label} ${COUPLE_ACTION_META[act.type].emoji} together!`
      );
    };
    const onActionEnded = () => setActiveAction(null);
    const onReqCancelled = () => setIncomingReq(null);
    const onCelebration = (cel: CelebrationState) => {
      setCelebration(cel);
      if (cel.active) {
        spawnFloatingHearts(16, '🎆');
        soundEngine.playHeartChime();
        setCameraMode('celebration');
        window.setTimeout(() => {
          setCameraMode((prev) => (prev === 'celebration' ? 'follow' : prev));
        }, 7000);
      }
    };
    const onCountdownUpdate = ({ target, serverNow }: { target: number; serverNow: number }) => {
      setCountdownTarget(target);
      setServerOffsetMs(serverNow - Date.now());
    };
    const onChat = (msg: ChatMessage) => {
      setChat((prev) => [...prev.slice(-119), msg]);
      if (msg.kind === 'heart') {
        spawnFloatingHearts(10, '❤️');
        soundEngine.playHeartChime();
      } else if (msg.kind !== 'system') {
        soundEngine.playMessagePop();
      }
      if (!chatOpenRef.current && msg.kind !== 'system') {
        setUnreadChat((u) => u + 1);
      }
    };
    const onReaction = ({ msgId, emoji, seats }: { msgId: string; emoji: string; seats: number[] }) => {
      setChat((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, reactions: { ...(m.reactions || {}), [emoji]: seats } } : m))
      );
    };
    const onTyping = ({ name, isTyping }: { name: string; isTyping: boolean }) => {
      setPartnerTypingName(isTyping ? name : null);
    };
    const onMiniGame = (state: MiniGameState | null) => setMiniGame(state);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('players', onPlayers);
    socket.on('move', onMove);
    socket.on('holdHandsAnchor', onHoldHandsAnchor);
    socket.on('followLink', onFollowLink);
    socket.on('companionMode', onCompanionMode);
    socket.on('preferences', onPreferences);
    socket.on('memories', onMemories);
    socket.on('loveNotes', onLoveNotes);
    socket.on('couplePhoto', onCouplePhoto);
    socket.on('cinemaState', onCinemaState);
    socket.on('musicState', onMusicState);
    socket.on('soloAction', onSoloAction);
    socket.on('ask', onAsk);
    socket.on('declined', onDeclined);
    socket.on('action', onAction);
    socket.on('actionEnded', onActionEnded);
    socket.on('requestCancelled', onReqCancelled);
    socket.on('celebration', onCelebration);
    socket.on('countdownUpdate', onCountdownUpdate);
    socket.on('chat', onChat);
    socket.on('chatReaction', onReaction);
    socket.on('typing', onTyping);
    socket.on('minigame', onMiniGame);

    if (socket.connected) onConnect();

    const pingId = window.setInterval(() => {
      if (socket.connected) {
        const s = performance.now();
        socket.emit('pingCheck', s, (res?: { serverNow: number }) => {
          setLatencyMs(Math.round(performance.now() - s));
          if (res?.serverNow) setServerOffsetMs(res.serverNow - Date.now());
        });
      }
    }, 10000);

    return () => {
      window.clearInterval(pingId);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('players', onPlayers);
      socket.off('move', onMove);
      socket.off('holdHandsAnchor', onHoldHandsAnchor);
      socket.off('followLink', onFollowLink);
      socket.off('companionMode', onCompanionMode);
      socket.off('preferences', onPreferences);
      socket.off('memories', onMemories);
      socket.off('loveNotes', onLoveNotes);
      socket.off('couplePhoto', onCouplePhoto);
      socket.off('cinemaState', onCinemaState);
      socket.off('musicState', onMusicState);
      socket.off('soloAction', onSoloAction);
      socket.off('ask', onAsk);
      socket.off('declined', onDeclined);
      socket.off('action', onAction);
      socket.off('actionEnded', onActionEnded);
      socket.off('requestCancelled', onReqCancelled);
      socket.off('celebration', onCelebration);
      socket.off('countdownUpdate', onCountdownUpdate);
      socket.off('chat', onChat);
      socket.off('chatReaction', onReaction);
      socket.off('typing', onTyping);
      socket.off('minigame', onMiniGame);
    };
  }, [showToast, spawnFloatingHearts]);

  const applyEnterResponse = useCallback(
    async (
      res: {
        error?: string;
        room?: string;
        seat?: 0 | 1;
        role?: PlayerRole;
        token?: string;
        boyfriendName?: string;
        girlfriendName?: string;
        couplePhotoUrl?: string;
        serverNow?: number;
        countdownTarget?: number;
        players?: Array<PlayerState | null>;
        chat?: ChatMessage[];
        miniGame?: MiniGameState | null;
        celebration?: CelebrationState;
        activeAction?: ActiveCoupleAction | null;
        followLink?: FollowLinkState;
        companionMode?: CompanionMode;
        preferences?: InteractionPreferences;
        memories?: MemoryPhoto[];
        loveNotes?: LoveNote[];
        cinema?: CinemaState;
        music?: SharedMusicState;
      },
      cleanedRoom?: string,
      pendingCouplePhoto?: File | null
    ) => {
      if (res?.error) {
        setErrorMsg(res.error);
        if (cleanedRoom) clearRoomSession(cleanedRoom);
        return;
      }
      if (!res.room || res.seat === undefined || !res.token) {
        setErrorMsg('Could not enter the island. Please try again.');
        return;
      }
      const role: PlayerRole = res.role || (res.seat === 0 ? 'boyfriend' : 'girlfriend');
      saveRoomSession({ room: res.room, token: res.token, seat: res.seat, role });
      setRoomId(res.room);
      setRoomToken(res.token);
      setMySeat(res.seat);
      setMyRole(role);
      if (res.couplePhotoUrl) setCouplePhotoUrl(res.couplePhotoUrl);
      if (res.serverNow) setServerOffsetMs(res.serverNow - Date.now());
      if (res.countdownTarget) setCountdownTarget(res.countdownTarget);
      if (res.players) {
        setPlayers(res.players);
        const meFromServer = res.players[res.seat];
        if (meFromServer?.profile) setProfile(meFromServer.profile);
      }
      if (res.chat) setChat(res.chat);
      setMiniGame(res.miniGame || null);
      if (res.celebration) setCelebration(res.celebration);
      setActiveAction(res.activeAction || null);
      if (res.followLink) setFollowLink(res.followLink);
      if (res.companionMode) setCompanionMode(res.companionMode);
      if (res.preferences) setPreferences(res.preferences);
      if (res.memories) setMemories(res.memories);
      if (res.loveNotes) setLoveNotes(res.loveNotes);
      if (res.cinema) setCinema(res.cinema);
      if (res.music) {
        setMusicState(res.music);
        soundEngine.syncMusicState(res.music, res.serverNow ? res.serverNow - Date.now() : 0);
      }

      if (pendingCouplePhoto) {
        const up = await uploadCouplePhoto(res.room, res.token, pendingCouplePhoto);
        if (up.url) setCouplePhotoUrl(up.url);
      }

      setJoinModalOpen(false);
      setMode('play');
      window.history.replaceState({}, '', `/island/${res.room}`);
      const pOnline = res.players?.[res.seat === 0 ? 1 : 0]?.online;
      const pName = res.players?.[res.seat === 0 ? 1 : 0]?.profile?.name || 'your partner';
      showToast(
        pOnline
          ? `Both of you are here! Welcome home ❤️`
          : `Welcome home! ${pName} is right beside you as an AI Companion ✨`
      );
    },
    [showToast]
  );

  // Create permanent couple island saving BOTH names, BOTH custom avatars, and couple profile photo!
  const createCoupleIsland = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    setErrorMsg('');
    const bf = boyfriendDraft.name.trim() || 'Alex';
    const gf = girlfriendDraft.name.trim() || 'Sarah';
    const bfProf: AvatarProfile = { ...boyfriendDraft, name: bf };
    const gfProf: AvatarProfile = { ...girlfriendDraft, name: gf };
    const photoToUpload = setupPhotoFile;
    getSocket().emit(
      'enter',
      {
        createCouple: true,
        boyfriendName: bf,
        girlfriendName: gf,
        boyfriendProfile: bfProf,
        girlfriendProfile: gfProf,
        profile: bfProf,
      },
      (res: Parameters<typeof applyEnterResponse>[0]) => {
        void applyEnterResponse(res, undefined, photoToUpload);
      }
    );
  };

  // Enter an existing permanent island (never creates a duplicate!)
  const enterExistingRoom = (
    targetRoomId: string,
    explicitToken?: string,
    preferredRole: PlayerRole = 'girlfriend',
    updateProfileOnJoin = false
  ) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setErrorMsg('');
    const cleaned = extractRoomIdFromInput(targetRoomId);
    if (!cleaned) {
      setErrorMsg('Please paste a valid island link or room code.');
      return;
    }
    const saved = explicitToken ? { token: explicitToken } : loadRoomSession(cleaned);
    getSocket().emit(
      'enter',
      {
        room: cleaned,
        token: saved?.token,
        preferredRole,
        updateProfileOnJoin,
        profile: updateProfileOnJoin ? profile : undefined,
      },
      (res: Parameters<typeof applyEnterResponse>[0]) => {
        void applyEnterResponse(res, cleaned);
      }
    );
  };

  const handleCopyInvite = async () => {
    if (!roomId) return;
    const url = buildInviteUrl(roomId);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast(`Permanent island link copied! Share with ${gfName} 💌`);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Permanent Midnight Island link:', url);
    }
  };

  const handleMoveEmit = useCallback((t: PlayerTransform) => {
    setMyMiniMapPos(t);
    getSocket().emit('move', t);
  }, []);

  const handleCompanionMoveEmit = useCallback((t: PlayerTransform) => {
    getSocket().emit('companionMove', t);
  }, []);

  const handleHoldHandsMove = useCallback((anchor: CoupleActionAnchor) => {
    setMyMiniMapPos({ x: anchor.x, y: anchor.y, z: anchor.z, ry: anchor.ry, anim: anchor.anim || 'idle' });
    getSocket().emit('holdHandsMove', anchor);
  }, []);

  // Trigger couple interaction: IMMEDIATE with AI companion when offline, CONSENT REQUEST when online!
  const triggerCoupleAction = (type: CoupleActionType) => {
    soundEngine.unlock();
    soundEngine.playClick();
    const companionPos = sceneHandleRef.current?.getPartnerTransform();
    getSocket().emit('ask', type, companionPos ? { companionX: companionPos.x, companionZ: companionPos.z } : undefined);
    setInteractionsOpen(false);
    if (partner?.online) {
      showToast(`Sent ${COUPLE_ACTION_META[type].label} ${COUPLE_ACTION_META[type].emoji} invite to ${partner.profile.name}`);
    }
  };

  const triggerSoloAction = (type: SoloActionType) => {
    soundEngine.unlock();
    soundEngine.playClick();
    getSocket().emit('soloAction', type);
    setInteractionsOpen(false);
  };

  const triggerCelebrate = (celMode: 'midnight' | 'countdown' = 'midnight') => {
    soundEngine.unlock();
    soundEngine.playHeartChime();
    getSocket().emit('celebrate', celMode);
  };

  const toggleFollowPartner = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    if (partner?.online) {
      const amFollowing = followLink.mode === 'follow' && followLink.followerSeat === mySeat;
      getSocket().emit('setFollow', amFollowing ? 'none' : 'follow');
      showToast(amFollowing ? 'Back to independent movement!' : `Following ${partner.profile.name}!`);
    } else {
      const next: CompanionMode = companionMode === 'follow' ? 'stay' : 'follow';
      getSocket().emit('setCompanionMode', next);
      showToast(`${COMPANION_MODE_META[next].emoji} Companion mode: ${COMPANION_MODE_META[next].label}`);
    }
  };

  const handleOpenPhotoBooth = () => {
    soundEngine.unlock();
    setPhotoMomentOpen(true);
    setCameraMode('photomoment');
    showToast('Choose your pose & lighting, then Snap Photo! 📸');
  };

  const handleOpenCinema = () => {
    soundEngine.unlock();
    sceneHandleRef.current?.teleportTo(-18, -17.5, Math.PI);
    setCinemaSeated(true);
    setCinemaOpen(true);
    setCinemaPose('cuddle');
    showToast('Welcome to Private Cinema! Pick a movie or upload MP4/WebM 🎬');
  };

  const handleSaveScreenshotToMemories = async () => {
    if (!photoPreviewUrl || !roomId || !roomToken) return;
    setSavingShotToMem(true);
    try {
      const blob = await fetch(photoPreviewUrl).then((r) => r.blob());
      const res = await uploadMemoryPhoto(roomId, roomToken, blob, {
        title: `${bfName} & ${gfName}`,
        caption: `Captured together on Midnight Island ❤️`,
        date: new Date().toISOString().slice(0, 10),
        category: 'celebrations',
        fileName: `midnight-island-${Date.now()}.png`,
      });
      if (res.memory) {
        showToast('Saved straight into Our Memories Garden! 📸❤️');
        setPhotoPreviewUrl(null);
      } else {
        showToast(res.error || 'Could not save photo.');
      }
    } catch {
      showToast('Could not save screenshot.');
    }
    setSavingShotToMem(false);
  };

  const handleSnapPhoto = () => {
    soundEngine.playClick();
    const url = sceneHandleRef.current?.capturePhoto(`${bfName} ♥ ${gfName} • 2027`);
    if (url) {
      setPhotoPreviewUrl(url);
      soundEngine.playHeartChime();
    }
  };

  const contextCfg = LOCATION_CONTEXT_ACTIONS[currentLoc.id];
  const amFollowing = followLink.mode === 'follow' && followLink.followerSeat === mySeat;
  const isHoldingHands = activeAction?.type === 'holdhands';
  const isSleeping = activeAction?.type === 'sleep';

  // Active avatar profile being customized
  const customizerProfile =
    customizingTarget === 'boyfriendDraft'
      ? boyfriendDraft
      : customizingTarget === 'girlfriendDraft'
      ? girlfriendDraft
      : profile;

  const handleCustomizerChange = (nextProf: AvatarProfile) => {
    if (customizingTarget === 'boyfriendDraft') setBoyfriendDraft(nextProf);
    else if (customizingTarget === 'girlfriendDraft') setGirlfriendDraft(nextProf);
    else {
      setProfile(nextProf);
      if (mode === 'play') getSocket().emit('updateProfile', nextProf);
    }
  };

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* Live 3D Shared Permanent World */}
      <IslandCanvas
        mode={mode}
        mySeat={mySeat}
        myProfile={profile}
        players={players}
        activeAction={activeAction}
        followLink={followLink}
        companionMode={companionMode}
        preferences={preferences}
        memories={memories}
        roomToken={roomToken}
        unreadNotesCount={unreadNotesCount}
        cinema={cinema}
        cinemaSeated={cinemaSeated}
        cinemaPose={cinemaPose}
        photoMomentActive={photoMomentOpen}
        photoMomentPose={photoMomentPose}
        photoMomentLighting={photoMomentLighting}
        photoMomentZoom={photoMomentZoom}
        celebration={celebration}
        countdownTarget={countdownTarget}
        serverOffsetMs={serverOffsetMs}
        miniGame={miniGame}
        settings={settings}
        cameraMode={cameraMode}
        joystickRef={joystickRef}
        jumpRequestRef={jumpRequestRef}
        sceneHandleRef={sceneHandleRef}
        onMoveEmit={handleMoveEmit}
        onCompanionMoveEmit={handleCompanionMoveEmit}
        onHoldHandsMove={handleHoldHandsMove}
        onLocationChange={(id, name, icon) => {
          setCurrentLoc({ id, name, icon });
          if (mode === 'play') getSocket().emit('setLocation', id);
        }}
        onCollectHeart={(index) => {
          soundEngine.playHeartChime();
          spawnFloatingHearts(10, '💎');
          getSocket().emit('minigame', { action: 'collectHeart', index });
        }}
        onPartnerProximity={(near) => setNearPartner(near)}
        onOpenMemory={(photoId) => {
          setInitialMemoryId(photoId);
          setMemoriesOpen(true);
        }}
        onOpenLoveNotes={() => setLoveNotesOpen(true)}
        onAiAutoHug={() => {
          if (!activeAction && !partner?.online && preferences.allowHug) {
            triggerCoupleAction('hug');
          }
        }}
        onVideoElementReady={setCinemaVideoEl}
        onVideoError={setCinemaVideoErr}
        onOpenCinemaPanel={handleOpenCinema}
        boyfriendName={bfName}
        girlfriendName={gfName}
        onTapCentralHeart={() => {
          soundEngine.unlock();
          soundEngine.playHeartChime();
          spawnFloatingHearts(18, '❤️');
          showToast('OUR LOVE, OUR WORLD, OUR FOREVER ❤️');
        }}
      />

      {/* Floating heart visual bursts */}
      {hearts.map((h) => (
        <div
          key={h.id}
          className="floating-heart"
          style={{ left: `${h.left}%`, bottom: '110px', '--drift': `${h.drift}px` } as React.CSSProperties}
        >
          {h.emoji}
        </div>
      ))}

      {/* Toast notifications */}
      {toast && (
        <div
          className="glass-strong animate-in"
          style={{
            position: 'fixed',
            top: mode === 'play' ? 68 : 20,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '10px 20px',
            borderRadius: 999,
            fontSize: 13.5,
            fontWeight: 600,
            zIndex: 70,
            borderColor: 'rgba(255,209,102,0.55)',
            whiteSpace: 'nowrap',
            maxWidth: '92vw',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {toast}
        </div>
      )}

      {/* ============== MAIN MENU: PERMANENT COUPLE CREATION / JOIN SCREEN ============== */}
      {mode === 'menu' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 25,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            background: 'radial-gradient(circle at 50% 45%, rgba(28,12,56,0.18) 0%, rgba(7,9,31,0.62) 100%)',
            pointerEvents: 'none',
          }}
        >
          <div
            className="glass-strong animate-in scroll-thin"
            style={{
              pointerEvents: 'auto',
              width: 'min(510px, 95vw)',
              maxHeight: '92vh',
              overflowY: 'auto',
              borderRadius: 34,
              padding: '28px 26px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 13,
            }}
          >
            <div className="icon-chip" style={{ borderColor: 'rgba(255,209,102,0.5)', color: '#ffd166', fontSize: 12 }}>
              ✨ PERMANENT COUPLE WORLD • {countdownText}
            </div>

            <div>
              <h1 className="font-serif text-glow" style={{ margin: 0, fontSize: 'clamp(28px, 6vw, 40px)', lineHeight: 1.08 }}>
                MIDNIGHT ISLAND ❤️
              </h1>
              <p style={{ margin: '5px 0 0', fontSize: 14.5, color: 'rgba(255,224,240,0.88)' }}>
                “Both of us always here — online or offline.”
              </p>
            </div>

            {/* RETURNING / INVITED PARTNER VIEW (/island/LOVE... or /join/LOVE...) */}
            {initialInviteRoom ? (
              inviteLoading ? (
                <div style={{ padding: 20, color: 'var(--text-muted)' }}>Opening your private world... ✨</div>
              ) : inviteInfo ? (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 13 }}>
                  <div className="glass" style={{ padding: 18, borderRadius: 22, borderColor: 'rgba(255,111,165,0.55)' }}>
                    {inviteInfo.couplePhotoUrl && (
                      <img
                        src={resolveMediaUrl(inviteInfo.couplePhotoUrl)}
                        alt="Couple"
                        style={{
                          width: 94,
                          height: 94,
                          borderRadius: '50%',
                          objectFit: 'cover',
                          border: '3px solid #ffd166',
                          marginBottom: 10,
                          boxShadow: '0 0 24px rgba(255,111,165,0.5)',
                        }}
                      />
                    )}
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Our Private Island • {inviteInfo.room}</div>
                    <div className="font-serif" style={{ fontSize: 26, fontWeight: 700, marginTop: 2 }}>
                      {inviteInfo.boyfriendName} <span style={{ color: '#ff6fa5' }}>❤️</span> {inviteInfo.girlfriendName}
                    </div>
                    <div style={{ fontSize: 12, color: '#ffd166', marginTop: 6 }}>
                      {inviteInfo.memoriesCount || 0} Memories 📸 • {inviteInfo.notesCount || 0} Love Notes 💌
                    </div>
                  </div>

                  <button
                    className="btn-primary pulse-glow"
                    style={{ width: '100%', fontSize: 16, padding: '14px 24px' }}
                    onClick={() => enterExistingRoom(inviteInfo.room, undefined, 'girlfriend', false)}
                  >
                    Enter Our Island as {inviteInfo.girlfriendName} ❤️
                  </button>

                  {!inviteInfo.boyfriendOnline && (
                    <button
                      className="btn-ghost"
                      style={{ width: '100%', fontSize: 13.5 }}
                      onClick={() => enterExistingRoom(inviteInfo.room, undefined, 'boyfriend', false)}
                    >
                      Enter as {inviteInfo.boyfriendName} (Boyfriend)
                    </button>
                  )}

                  {errorMsg && <div style={{ color: '#fda4af', fontSize: 13 }}>{errorMsg}</div>}
                </div>
              ) : (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ color: '#fda4af', fontSize: 13.5 }}>{errorMsg}</div>
                  <button
                    className="btn-primary"
                    onClick={() => {
                      window.history.replaceState({}, '', '/');
                      window.location.reload();
                    }}
                  >
                    Create Permanent Island
                  </button>
                </div>
              )
            ) : (
              /* PERMANENT COUPLE CREATION SCREEN */
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 11 }}>
                {/* Couple profile photo uploader */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
                  <input
                    ref={setupPhotoInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setSetupPhotoFile(f);
                      setSetupPhotoPreview(URL.createObjectURL(f));
                    }}
                  />
                  <button
                    className="glass"
                    onClick={() => setupPhotoInputRef.current?.click()}
                    style={{
                      width: 78,
                      height: 78,
                      borderRadius: '50%',
                      overflow: 'hidden',
                      padding: 0,
                      border: '2px dashed rgba(255,209,102,0.65)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 11,
                      color: '#ffd166',
                    }}
                    title="Upload couple profile photo"
                  >
                    {setupPhotoPreview ? (
                      <img src={setupPhotoPreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span>📸<br />Photo</span>
                    )}
                  </button>
                  <div style={{ textAlign: 'left', fontSize: 12, color: 'var(--text-muted)' }}>
                    <strong style={{ color: '#fff', display: 'block' }}>Couple Profile Photo</strong>
                    Shown on your private invite screen
                  </div>
                </div>

                {/* Names + Individual Avatar Customizers */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, textAlign: 'left' }}>
                  <div>
                    <label style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      Boyfriend Name
                    </label>
                    <input
                      className="field-input"
                      maxLength={18}
                      value={boyfriendDraft.name}
                      onChange={(e) => setBoyfriendDraft({ ...boyfriendDraft, name: e.target.value })}
                    />
                    <button
                      className="icon-chip"
                      style={{ width: '100%', marginTop: 6, fontSize: 11.5 }}
                      onClick={() => setCustomizingTarget('boyfriendDraft')}
                    >
                      <Palette size={12} /> Customize {boyfriendDraft.name || 'BF'}
                    </button>
                  </div>
                  <div>
                    <label style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      Girlfriend Name
                    </label>
                    <input
                      className="field-input"
                      maxLength={18}
                      value={girlfriendDraft.name}
                      onChange={(e) => setGirlfriendDraft({ ...girlfriendDraft, name: e.target.value })}
                    />
                    <button
                      className="icon-chip"
                      style={{ width: '100%', marginTop: 6, fontSize: 11.5 }}
                      onClick={() => setCustomizingTarget('girlfriendDraft')}
                    >
                      <Palette size={12} /> Customize {girlfriendDraft.name || 'GF'}
                    </button>
                  </div>
                </div>

                <button
                  className="btn-primary pulse-glow"
                  style={{ width: '100%', fontSize: 16, padding: '14px 24px', marginTop: 4 }}
                  onClick={createCoupleIsland}
                >
                  Create Our Island ❤️
                </button>

                <button
                  className="btn-ghost"
                  style={{ width: '100%', fontSize: 14 }}
                  onClick={() => {
                    soundEngine.unlock();
                    setErrorMsg('');
                    setJoinModalOpen(true);
                  }}
                >
                  <Link2 size={15} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                  Open Existing Island Link
                </button>

                {errorMsg && <div style={{ color: '#fda4af', fontSize: 13 }}>{errorMsg}</div>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============== IN-GAME HUD ============== */}
      {mode === 'play' && (
        <>
          {/* Top bar */}
          <div
            style={{
              position: 'fixed',
              top: 10,
              left: 12,
              right: 12,
              zIndex: 35,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              pointerEvents: 'none',
            }}
          >
            <div className="glass" style={{ pointerEvents: 'auto', borderRadius: 999, padding: '5px 12px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: connected ? '#34d399' : '#f87171' }} />
                {profile.name}
              </span>
              <span style={{ color: '#ff6fa5' }}>♥</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: partner?.online ? '#34d399' : '#c084fc' }} />
                {partner?.profile?.name || (myRole === 'boyfriend' ? gfName : bfName)}
                <span style={{ fontSize: 10, opacity: 0.72 }}>{partner?.online ? '' : '(AI)'}</span>
              </span>
              <span className="desktop-only" style={{ fontSize: 10.5, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                {connected ? <Wifi size={11} color="#34d399" /> : <WifiOff size={11} color="#f87171" />}
                {latencyMs !== null ? `${latencyMs}ms` : '...'}
              </span>
            </div>

            <div className="glass desktop-only" style={{ pointerEvents: 'auto', borderRadius: 999, padding: '5px 14px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
              <span style={{ fontWeight: 600 }}>{currentLoc.icon} {currentLoc.name}</span>
              <span style={{ opacity: 0.35 }}>|</span>
              <span className="gold-glow" style={{ color: '#ffd166', fontWeight: 800 }}>🎆 {countdownText}</span>
            </div>

            <div style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 5 }}>
              <button className="icon-chip glass" onClick={handleCopyInvite} title="Copy permanent island link">
                {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
                <span className="desktop-only">{copied ? 'Copied!' : roomId}</span>
              </button>
              <button className="icon-chip glass" onClick={() => { setInitialMemoryId(null); setMemoriesOpen(true); }} title="Our Memories Garden">
                <ImageIcon size={14} />
              </button>
              <button className="icon-chip glass" onClick={() => setLoveNotesOpen(true)} title="Love Notes Board" style={{ position: 'relative' }}>
                <Mail size={14} />
                {unreadNotesCount > 0 && (
                  <span style={{ position: 'absolute', top: -4, right: -4, width: 15, height: 15, borderRadius: '50%', background: '#ff4d6d', color: '#fff', fontSize: 9.5, fontWeight: 700, lineHeight: '15px', textAlign: 'center' }}>
                    {unreadNotesCount}
                  </span>
                )}
              </button>
              <button className={`icon-chip glass ${cinemaOpen ? 'active' : ''}`} onClick={handleOpenCinema} title="Private Cinema Movie Night">
                <Film size={14} />
              </button>
              <button className={`icon-chip glass ${photoMomentOpen ? 'active' : ''}`} onClick={handleOpenPhotoBooth} title="Couple Photo Moment">
                <Camera size={14} />
              </button>
              <button className={`icon-chip glass ${musicOpen ? 'active' : ''}`} onClick={() => { soundEngine.unlock(); setMusicOpen((v) => !v); }} title="Shared Music Player">
                <Music size={14} />
              </button>
              <button className="icon-chip glass" onClick={() => setPrefsOpen(true)} title="Companion Mode & Preferences">
                <Compass size={14} />
              </button>
              <button className="icon-chip glass" onClick={() => setCustomizingTarget('me')} title="Customize Avatar">
                <Palette size={14} />
              </button>
              <button className="icon-chip glass" onClick={() => setSettingsOpen(true)} title="Settings">
                <SettingsIcon size={14} />
              </button>
            </div>
          </div>

          {/* Location context quick pill */}
          {contextCfg && !activeAction && !interactionsOpen && (
            <div
              className="glass animate-in"
              style={{
                position: 'fixed',
                top: 58,
                left: 14,
                borderRadius: 18,
                padding: '6px 10px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                zIndex: 32,
                maxWidth: 'calc(100vw - 190px)',
                overflowX: 'auto',
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap' }}>
                {currentLoc.icon} {currentLoc.name}:
              </span>
              {contextCfg.actions.map((act) => (
                <button key={act} className="icon-chip" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => triggerCoupleAction(act)}>
                  {COUPLE_ACTION_META[act].emoji} {COUPLE_ACTION_META[act].label}
                </button>
              ))}
              {contextCfg.special === 'memories' && (
                <button className="icon-chip active" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => { setInitialMemoryId(null); setMemoriesOpen(true); }}>
                  📸 Open Gallery
                </button>
              )}
              {contextCfg.special === 'cinema' && (
                <button className="icon-chip active" style={{ fontSize: 11, padding: '4px 8px' }} onClick={handleOpenCinema}>
                  🎬 Sit & Watch
                </button>
              )}
              {contextCfg.special === 'photo' && (
                <button className="icon-chip active" style={{ fontSize: 11, padding: '4px 8px' }} onClick={handleOpenPhotoBooth}>
                  📸 Booth
                </button>
              )}
              {contextCfg.special === 'celebrate' && (
                <button className="icon-chip active" style={{ fontSize: 11, padding: '4px 8px' }} onClick={() => triggerCelebrate('midnight')}>
                  🎆 Fireworks
                </button>
              )}
            </div>
          )}

          {/* Mini-map */}
          {showMiniMap && (
            <MiniMap
              myPos={myMiniMapPos}
              partner={partner}
              miniGame={miniGame}
              onTeleport={(x, z, ry) => {
                sceneHandleRef.current?.teleportTo(x, z, ry);
                setCameraMode('follow');
              }}
            />
          )}

          {/* Photo Booth floating shutter */}
          {cameraMode === 'photobooth' && (
            <div className="glass-strong animate-in" style={{ position: 'fixed', top: 118, left: '50%', transform: 'translateX(-50%)', borderRadius: 999, padding: '8px 14px', display: 'flex', gap: 8, zIndex: 42 }}>
              <button className="btn-primary" style={{ padding: '8px 18px' }} onClick={handleSnapPhoto}>
                <Camera size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Snap Polaroid!
              </button>
              <button className="btn-ghost" style={{ padding: '8px 14px' }} onClick={() => setCameraMode('follow')}>Done</button>
            </div>
          )}

          {/* Close-Range Contextual Interaction Bar (WORKS WITH BOTH REAL PARTNER & OFFLINE AI COMPANION!) */}
          {nearPartner && !activeAction && !interactionsOpen && (
            <div
              className="glass-strong animate-in scroll-thin"
              style={{
                position: 'fixed',
                bottom: 74,
                left: '50%',
                transform: 'translateX(-50%)',
                borderRadius: 999,
                padding: '6px 10px',
                display: 'flex',
                gap: 5,
                zIndex: 37,
                maxWidth: 'calc(100vw - 16px)',
                overflowX: 'auto',
                borderColor: 'rgba(255,111,165,0.55)',
              }}
            >
              {PROXIMITY_ACTIONS.map((act) => (
                <button
                  key={act}
                  className="icon-chip"
                  style={{ fontSize: 11.5, padding: '5px 10px' }}
                  onClick={() => triggerCoupleAction(act)}
                >
                  {COUPLE_ACTION_META[act].emoji} {COUPLE_ACTION_META[act].label}
                </button>
              ))}
            </div>
          )}

          {/* Active Couple Action / Sleep / Hold Hands bar */}
          {activeAction && (
            <div
              className="glass-strong animate-in"
              style={{
                position: 'fixed',
                bottom: 76,
                left: '50%',
                transform: 'translateX(-50%)',
                borderRadius: 999,
                padding: '8px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                zIndex: 39,
                borderColor: 'rgba(255,209,102,0.65)',
              }}
            >
              <span style={{ fontSize: 13.5, fontWeight: 700 }}>
                {isHoldingHands
                  ? '🫶 Holding Hands — move to walk together!'
                  : isSleeping
                  ? '🥰 Sleeping peacefully together...'
                  : `${COUPLE_ACTION_META[activeAction.type].emoji} ${COUPLE_ACTION_META[activeAction.type].label}`}
              </span>
              <button className="icon-chip" onClick={() => getSocket().emit('cancelAction')}>
                <X size={12} /> {isHoldingHands ? 'Release Hands' : isSleeping ? 'Wake Up' : 'End'}
              </button>
            </div>
          )}

          {/* Incoming online consent toast */}
          {incomingReq && (
            <div
              className="glass-strong animate-in"
              style={{
                position: 'fixed',
                top: 96,
                left: '50%',
                transform: 'translateX(-50%)',
                borderRadius: 22,
                padding: '14px 20px',
                zIndex: 55,
                textAlign: 'center',
                borderColor: 'rgba(255,111,165,0.75)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                minWidth: 270,
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 700 }}>
                {incomingReq.fromName} asks: {COUPLE_ACTION_META[incomingReq.type].label} {COUPLE_ACTION_META[incomingReq.type].emoji}?
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={() => { getSocket().emit('answer', true); setIncomingReq(null); }}>
                  Accept ❤️
                </button>
                <button className="btn-ghost" style={{ padding: '8px 16px' }} onClick={() => { getSocket().emit('answer', false); setIncomingReq(null); }}>
                  Not now
                </button>
              </div>
            </div>
          )}

          {/* Mobile Touch Controls */}
          {isTouchDevice && <MobileJoystick joystickRef={joystickRef} onJump={() => { jumpRequestRef.current = true; }} />}

          {/* Bottom Floating Action Bar */}
          <div
            className="glass-strong"
            style={{
              position: 'fixed',
              bottom: 12,
              left: '50%',
              transform: 'translateX(-50%)',
              borderRadius: 999,
              padding: '7px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              zIndex: 38,
              maxWidth: 'calc(100vw - 16px)',
              overflowX: 'auto',
            }}
          >
            <button
              className={`icon-chip ${amFollowing || (!partner?.online && companionMode === 'follow') ? 'active' : ''}`}
              onClick={toggleFollowPartner}
              title="Toggle Follow / Walk Together"
            >
              <Footprints size={14} />
              <span className="desktop-only">{partner?.online ? (amFollowing ? 'Stop' : 'Follow') : COMPANION_MODE_META[companionMode].label}</span>
            </button>

            <button className={`icon-chip ${interactionsOpen ? 'active' : ''}`} onClick={() => setInteractionsOpen((v) => !v)}>
              <Heart size={14} />
              <span className="desktop-only">Interact</span>
            </button>

            <button className="btn-gold pulse-glow" style={{ padding: '8px 14px', fontSize: 12.5, whiteSpace: 'nowrap' }} onClick={() => triggerCelebrate('midnight')}>
              <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Celebrate ❤️
            </button>

            <button className={`icon-chip ${gamesOpen ? 'active' : ''}`} onClick={() => setGamesOpen(true)}>
              <Gamepad2 size={14} />
              <span className="desktop-only">Games</span>
            </button>

            <button
              className={`icon-chip ${chatOpen ? 'active' : ''}`}
              onClick={() => setChatOpen((v) => { if (!v) setUnreadChat(0); return !v; })}
              style={{ position: 'relative' }}
            >
              <MessageCircle size={14} />
              <span className="desktop-only">Chat</span>
              {unreadChat > 0 && !chatOpen && (
                <span style={{ position: 'absolute', top: -4, right: -4, background: '#ff4d6d', color: '#fff', borderRadius: '50%', width: 17, height: 17, fontSize: 10, fontWeight: 700, lineHeight: '17px', textAlign: 'center' }}>
                  {unreadChat}
                </span>
              )}
            </button>

            <button className="icon-chip" onClick={() => setMapOpen(true)}>
              <MapPin size={14} />
              <span className="desktop-only">Places</span>
            </button>
          </div>

          {/* Expanded Interaction Menu */}
          {interactionsOpen && (
            <div
              className="glass-strong animate-in scroll-thin"
              style={{
                position: 'fixed',
                bottom: 80,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 'min(490px, calc(100vw - 24px))',
                maxHeight: '60vh',
                overflowY: 'auto',
                borderRadius: 24,
                padding: 16,
                zIndex: 42,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  Couple Interactions 💕 {!partner?.online && <span style={{ fontSize: 11, color: '#c084fc' }}>(Instant AI Mode)</span>}
                </div>
                <button className="icon-chip" onClick={() => setInteractionsOpen(false)}><X size={13} /></button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(Object.keys(COUPLE_ACTION_META) as CoupleActionType[]).map((key) => {
                  const meta = COUPLE_ACTION_META[key];
                  return (
                    <button
                      key={key}
                      onClick={() => triggerCoupleAction(key)}
                      className="glass"
                      style={{ borderRadius: 14, padding: '10px 6px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, borderColor: `${meta.color}55` }}
                    >
                      <span style={{ fontSize: 22 }}>{meta.emoji}</span>
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '12px 0 6px' }}>Quick Emotes</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(Object.keys(SOLO_ACTION_META) as SoloActionType[]).map((key) => (
                  <button key={key} className="icon-chip" style={{ padding: '9px 6px', borderRadius: 12 }} onClick={() => triggerSoloAction(key)}>
                    {SOLO_ACTION_META[key].emoji} {SOLO_ACTION_META[key].label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Modals */}
          {cinemaOpen && (
            <CinemaPanel
              roomId={roomId}
              roomToken={roomToken}
              cinema={cinema}
              videoEl={cinemaVideoEl}
              videoError={cinemaVideoErr}
              cinemaPose={cinemaPose}
              localVolume={settings.musicVolume}
              localMuted={settings.muted}
              onVolumeChange={(vol) => setSettings((s) => ({ ...s, musicVolume: vol, muted: vol === 0 }))}
              onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
              onCinemaCommand={(cmd) => { soundEngine.unlock(); getSocket().emit('cinema:update', cmd); }}
              onPoseChange={(p) => {
                setCinemaPose(p);
                if (p === 'stand') setCinemaSeated(false);
                else setCinemaSeated(true);
              }}
              onScreenshot={handleSnapPhoto}
              onClearError={() => setCinemaVideoErr('')}
              onClose={() => { setCinemaOpen(false); setCinemaSeated(false); }}
            />
          )}

          {photoMomentOpen && (
            <PhotoMomentPanel
              pose={photoMomentPose}
              lighting={photoMomentLighting}
              zoom={photoMomentZoom}
              onChangePose={setPhotoMomentPose}
              onChangeLighting={setPhotoMomentLighting}
              onChangeZoom={setPhotoMomentZoom}
              onSnap={handleSnapPhoto}
              onClose={() => { setPhotoMomentOpen(false); setCameraMode('follow'); }}
            />
          )}

          {musicOpen && (
            <MusicPlayerPanel
              roomId={roomId}
              isSolo={false}
              music={musicState}
              serverOffsetMs={serverOffsetMs}
              volume={settings.musicVolume}
              muted={settings.muted}
              onVolumeChange={(vol) => setSettings((s) => ({ ...s, musicVolume: vol, muted: vol === 0 }))}
              onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
              onCommand={(cmd) => { soundEngine.unlock(); getSocket().emit('music', cmd); }}
              onClose={() => setMusicOpen(false)}
            />
          )}

          {chatOpen && (
            <ChatPanel
              messages={chat}
              mySeat={mySeat}
              partnerTypingName={partnerTypingName}
              onSend={(text, kind) => getSocket().emit('chat', { text, kind })}
              onReact={(msgId, emoji) => getSocket().emit('react', { msgId, emoji })}
              onTyping={(isTyping) => getSocket().emit('typing', isTyping)}
              onClose={() => setChatOpen(false)}
            />
          )}

          {gamesOpen && (
            <MiniGamesPanel
              miniGame={miniGame}
              mySeat={mySeat}
              players={players}
              onStart={(type: MiniGameType, subType?: 'truth' | 'dare') => getSocket().emit('minigame', { action: 'start', type, subType })}
              onNext={(subType?: 'truth' | 'dare') => getSocket().emit('minigame', { action: 'next', subType })}
              onAnswer={(value: string) => getSocket().emit('minigame', { action: 'answer', value })}
              onReveal={() => getSocket().emit('minigame', { action: 'reveal' })}
              onSpin={() => getSocket().emit('minigame', { action: 'spin' })}
              onAwardPoint={(seat: 0 | 1) => getSocket().emit('minigame', { action: 'point', seat })}
              onCloseGame={() => getSocket().emit('minigame', { action: 'close' })}
              onClosePanel={() => setGamesOpen(false)}
            />
          )}

          {memoriesOpen && (
            <MemoriesModal
              roomId={roomId}
              roomToken={roomToken}
              mySeat={mySeat}
              memories={memories}
              initialPhotoId={initialMemoryId}
              onClose={() => setMemoriesOpen(false)}
            />
          )}

          {loveNotesOpen && (
            <LoveNotesModal
              notes={loveNotes}
              mySeat={mySeat}
              onAdd={(text) => getSocket().emit('loveNote:add', text)}
              onMarkRead={() => getSocket().emit('loveNote:read')}
              onReact={(noteId, emoji) => getSocket().emit('loveNote:react', { noteId, emoji })}
              onClose={() => setLoveNotesOpen(false)}
            />
          )}

          {prefsOpen && (
            <PreferencesPanel
              companionMode={companionMode}
              preferences={preferences}
              partnerName={partner?.profile.name || (myRole === 'boyfriend' ? gfName : bfName)}
              partnerOnline={Boolean(partner?.online)}
              onChangeMode={(m) => getSocket().emit('setCompanionMode', m)}
              onChangePreferences={(p) => getSocket().emit('updatePreferences', p)}
              onClose={() => setPrefsOpen(false)}
            />
          )}

          {mapOpen && (
            <div className="modal-backdrop" onClick={() => setMapOpen(false)}>
              <div className="glass-strong animate-in scroll-thin" onClick={(e) => e.stopPropagation()} style={{ width: 'min(580px, 95vw)', maxHeight: '84vh', borderRadius: 28, padding: 22, overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <h2 style={{ margin: 0, fontSize: 22 }} className="font-serif">Explore Midnight Island 🗺️</h2>
                  <button className="icon-chip" onClick={() => setMapOpen(false)}><X size={16} /></button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
                  {LOCATIONS.map((loc) => (
                    <button
                      key={loc.id}
                      onClick={() => {
                        sceneHandleRef.current?.teleportTo(loc.spawnX, loc.spawnZ, loc.spawnRy);
                        setCameraMode('follow');
                        setMapOpen(false);
                        showToast(`Arrived at ${loc.name} ${loc.icon}`);
                      }}
                      className="glass"
                      style={{ borderRadius: 16, padding: 12, textAlign: 'left', borderColor: `${loc.color}55` }}
                    >
                      <div style={{ fontSize: 20 }}>{loc.icon}</div>
                      <div style={{ fontWeight: 700, fontSize: 14, marginTop: 4 }}>{loc.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>{loc.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Open existing permanent link modal */}
      {joinModalOpen && (
        <div className="modal-backdrop" onClick={() => setJoinModalOpen(false)}>
          <div className="glass-strong animate-in" onClick={(e) => e.stopPropagation()} style={{ width: 'min(420px, 94vw)', borderRadius: 28, padding: 26, textAlign: 'center' }}>
            <Users size={30} color="#ff6fa5" style={{ marginBottom: 8 }} />
            <h2 style={{ margin: '0 0 6px', fontSize: 24 }} className="font-serif">Enter Our Island ❤️</h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--text-muted)' }}>
              Paste your permanent island link or code (e.g. LOVE1234).
            </p>
            <input
              className="field-input"
              placeholder="e.g. LOVE1234 or /island/LOVE1234"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && joinInput.trim() && enterExistingRoom(joinInput)}
              style={{ textAlign: 'center', fontWeight: 600 }}
            />
            {errorMsg && <div style={{ color: '#fda4af', fontSize: 13, marginTop: 10 }}>{errorMsg}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button className="btn-ghost" style={{ flex: 1 }} onClick={() => setJoinModalOpen(false)}>Cancel</button>
              <button className="btn-primary" style={{ flex: 1.5 }} onClick={() => enterExistingRoom(joinInput)} disabled={!joinInput.trim()}>
                Enter Island ✨
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Avatar Customizer (works for BF draft, GF draft, OR live avatar!) */}
      {customizingTarget && (
        <AvatarCustomizer
          profile={customizerProfile}
          onChange={handleCustomizerChange}
          onClose={() => setCustomizingTarget(null)}
        />
      )}

      {/* Settings */}
      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="glass-strong animate-in" onClick={(e) => e.stopPropagation()} style={{ width: 'min(420px, 94vw)', borderRadius: 28, padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 22 }} className="font-serif">Settings ⚙️</h2>
              <button className="icon-chip" onClick={() => setSettingsOpen(false)}><X size={16} /></button>
            </div>
            <div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Graphics Quality</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {(['auto', 'high', 'medium', 'low'] as const).map((q) => (
                  <button key={q} className={`icon-chip ${settings.quality === q ? 'active' : ''}`} style={{ textTransform: 'capitalize' }} onClick={() => setSettings((s) => ({ ...s, quality: q }))}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Mini-Map</span>
                <button className="icon-chip" style={{ fontSize: 11, padding: '2px 10px' }} onClick={() => setShowMiniMap((v) => !v)}>
                  {showMiniMap ? 'Shown' : 'Hidden'}
                </button>
              </label>
            </div>
            <div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                <span>My Music Volume</span><span>{Math.round(settings.musicVolume * 100)}%</span>
              </label>
              <input type="range" min={0} max={1} step={0.05} value={settings.musicVolume} onChange={(e) => setSettings((s) => ({ ...s, musicVolume: Number(e.target.value), muted: false }))} style={{ width: '100%' }} />
            </div>
            <div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Sound Effects</span><span>{Math.round(settings.sfxVolume * 100)}%</span>
              </label>
              <input type="range" min={0} max={1} step={0.05} value={settings.sfxVolume} onChange={(e) => setSettings((s) => ({ ...s, sfxVolume: Number(e.target.value) }))} style={{ width: '100%' }} />
            </div>
            <button className="btn-primary" onClick={() => setSettingsOpen(false)}>Done</button>
          </div>
        </div>
      )}

      {/* Photo Booth Polaroid Preview */}
      {photoPreviewUrl && (
        <div className="modal-backdrop" onClick={() => setPhotoPreviewUrl(null)}>
          <div className="glass-strong animate-in" onClick={(e) => e.stopPropagation()} style={{ width: 'min(580px, 94vw)', borderRadius: 26, padding: 20, textAlign: 'center' }}>
            <img src={photoPreviewUrl} alt="Midnight Island Polaroid" style={{ width: '100%', borderRadius: 16 }} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14, flexWrap: 'wrap' }}>
              <button className="btn-gold" disabled={savingShotToMem} onClick={() => void handleSaveScreenshotToMemories()}>
                <Heart size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {savingShotToMem ? 'Saving...' : 'Save to Memories Garden'}
              </button>
              <button className="btn-primary" onClick={() => { const a = document.createElement('a'); a.href = photoPreviewUrl; a.download = `Midnight-Island-${Date.now()}.png`; a.click(); }}>
                <Download size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Download PNG
              </button>
              <button className="btn-ghost" onClick={() => setPhotoPreviewUrl(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
