import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Compass,
  Copy,
  Download,
  Footprints,
  Gamepad2,
  Heart,
  Link2,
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
  COUPLE_ACTION_META,
  DEFAULT_PROFILE_HOST,
  DEFAULT_PROFILE_PARTNER,
  DEFAULT_SETTINGS,
  SOLO_ACTION_META,
  type ActiveCoupleAction,
  type AvatarProfile,
  type CelebrationState,
  type ChatMessage,
  type CoupleActionAnchor,
  type CoupleActionType,
  type FollowLinkState,
  type GraphicsSettings,
  type InteractionRequest,
  type MiniGameState,
  type MiniGameType,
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
import {
  buildInviteUrl,
  clearRoomSession,
  extractRoomIdFromInput,
  fetchRoomInfo,
  getSocket,
  loadRoomSession,
  saveRoomSession,
} from './network/socketClient';
import { soundEngine } from './audio/soundEngine';

const PROFILE_STORAGE_KEY = 'midnight_island_profile_v2';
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

// Contextual destination quick actions
const LOCATION_CONTEXT_ACTIONS: Record<
  string,
  { actions: CoupleActionType[]; special?: 'photo' | 'celebrate' }
> = {
  beach: { actions: ['holdhands', 'sit', 'kiss'] },
  dance: { actions: ['dance', 'spin', 'holdhands'] },
  house: { actions: ['cuddle', 'sit', 'hug'] },
  bonfire: { actions: ['sit', 'hug', 'cuddle'] },
  garden: { actions: ['holdhands', 'hug', 'kiss'] },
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
  const initialInviteRoom = useMemo(() => {
    const match = window.location.pathname.match(/\/join\/([a-zA-Z0-9_-]+)/i);
    return match ? match[1].toUpperCase() : '';
  }, []);

  const [mode, setMode] = useState<'menu' | 'play'>('menu');
  const [isSolo, setIsSolo] = useState(false);
  const [roomId, setRoomId] = useState(initialInviteRoom);
  const [mySeat, setMySeat] = useState<0 | 1>(initialInviteRoom ? 1 : 0);
  const [myRole, setMyRole] = useState<PlayerRole>(initialInviteRoom ? 'girlfriend' : 'boyfriend');

  // Couple Creation Setup state
  const [boyfriendName, setBoyfriendName] = useState('Alex');
  const [girlfriendName, setGirlfriendName] = useState('Maya');

  // Invite link / Girlfriend join screen state
  const [inviteInfo, setInviteInfo] = useState<RoomPublicInfo | null>(null);
  const [inviteLoading, setInviteLoading] = useState(Boolean(initialInviteRoom));
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinInput, setJoinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [profile, setProfile] = useState<AvatarProfile>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as AvatarProfile;
    } catch {
      // ignore
    }
    return initialInviteRoom ? DEFAULT_PROFILE_PARTNER : DEFAULT_PROFILE_HOST;
  });

  const [settings, setSettings] = useState<GraphicsSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as GraphicsSettings;
    } catch {
      // ignore
    }
    return DEFAULT_SETTINGS;
  });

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
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [interactionsOpen, setInteractionsOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<'follow' | 'photobooth' | 'celebration'>('follow');

  const [currentLoc, setCurrentLoc] = useState({ id: 'dance', name: 'Romantic Dance Floor', icon: '💃' });
  const [nearPartner, setNearPartner] = useState(false);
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

  // Load invite room details when girlfriend opens /join/ROOMID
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
        setBoyfriendName(info.boyfriendName);
        setGirlfriendName(info.girlfriendName);
        // Check if this browser ALREADY belongs to this room (page refresh -> restore exact identity!)
        const saved = loadRoomSession(initialInviteRoom);
        if (saved && !autoRejoinedRef.current) {
          autoRejoinedRef.current = true;
          setMySeat(saved.seat);
          setMyRole(saved.role);
          enterExistingRoom(initialInviteRoom, saved.token, saved.role, false);
        }
      } else {
        setErrorMsg('This island link was not found or expired. Please ask your partner for the latest link.');
      }
      setInviteLoading(false);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialInviteRoom]);

  // Persist local profile & sync changes live to server
  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
    if (mode === 'play' && !isSolo) {
      getSocket().emit('updateProfile', profile);
    }
  }, [profile, mode, isSolo]);

  // Independent per-player volume & mute settings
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
      if (e.key.toLowerCase() === 'e') {
        setInteractionsOpen((v) => !v);
      }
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

  // Socket.IO realtime listeners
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
    const onFollowLink = (link: FollowLinkState) => {
      setFollowLink(link);
    };
    const onMusicState = (m: SharedMusicState) => {
      setMusicState(m);
    };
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
    const onDeclined = ({ byName }: { byName: string }) => {
      showToast(`${byName} said maybe in a moment 💕`);
    };
    const onAction = (act: ActiveCoupleAction) => {
      setIncomingReq(null);
      setActiveAction(act);
      setInteractionsOpen(false);
      spawnFloatingHearts(10, COUPLE_ACTION_META[act.type].emoji);
      soundEngine.playHeartChime();
      showToast(
        act.type === 'holdhands'
          ? 'Holding hands! Move together to walk side-by-side 🫶'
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
    (res: {
      error?: string;
      room?: string;
      seat?: 0 | 1;
      role?: PlayerRole;
      token?: string;
      boyfriendName?: string;
      girlfriendName?: string;
      serverNow?: number;
      countdownTarget?: number;
      players?: Array<PlayerState | null>;
      chat?: ChatMessage[];
      miniGame?: MiniGameState | null;
      celebration?: CelebrationState;
      activeAction?: ActiveCoupleAction | null;
      followLink?: FollowLinkState;
      music?: SharedMusicState;
    }, cleanedRoom?: string) => {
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
      setMySeat(res.seat);
      setMyRole(role);
      setIsSolo(false);
      if (res.boyfriendName) setBoyfriendName(res.boyfriendName);
      if (res.girlfriendName) setGirlfriendName(res.girlfriendName);
      if (res.serverNow) setServerOffsetMs(res.serverNow - Date.now());
      if (res.countdownTarget) setCountdownTarget(res.countdownTarget);
      if (res.players) {
        setPlayers(res.players);
        const meFromServer = res.players[res.seat];
        if (meFromServer?.profile) {
          setProfile(meFromServer.profile);
        }
      }
      if (res.chat) setChat(res.chat);
      setMiniGame(res.miniGame || null);
      if (res.celebration) setCelebration(res.celebration);
      setActiveAction(res.activeAction || null);
      if (res.followLink) setFollowLink(res.followLink);
      if (res.music) {
        setMusicState(res.music);
        soundEngine.syncMusicState(res.music, res.serverNow ? res.serverNow - Date.now() : 0);
      }
      setJoinModalOpen(false);
      setMode('play');
      window.history.replaceState({}, '', `/join/${res.room}`);
      showToast(
        res.seat === 0
          ? `Island ${res.room} ready! Copy & send the link to ${res.girlfriendName || 'her'} 💌`
          : `Welcome ${res.players?.[1]?.profile?.name || res.girlfriendName}! Entering as Girlfriend ❤️`
      );
    },
    [showToast]
  );

  // Boyfriend creates a new couple island with BOTH names
  const createCoupleIsland = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    setErrorMsg('');
    const bf = boyfriendName.trim() || 'Boyfriend';
    const gf = girlfriendName.trim() || 'Girlfriend';
    const bfProfile: AvatarProfile = { ...profile, name: bf, bodyType: 'masculine' };
    setProfile(bfProfile);
    getSocket().emit(
      'enter',
      {
        createCouple: true,
        boyfriendName: bf,
        girlfriendName: gf,
        profile: bfProfile,
      },
      (res: Parameters<typeof applyEnterResponse>[0]) => applyEnterResponse(res)
    );
  };

  // Girlfriend (or returning player) joins an existing couple island room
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
      setErrorMsg('Please paste a valid invite link or room code.');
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
      (res: Parameters<typeof applyEnterResponse>[0]) => applyEnterResponse(res, cleaned)
    );
  };

  const handleCopyInvite = async () => {
    if (!roomId || isSolo) {
      showToast('Create your couple island first to get an invite link!');
      return;
    }
    const url = buildInviteUrl(roomId);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast(`Invite link copied! Share with ${girlfriendName} 💌`);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Share this private invite link with your girlfriend:', url);
    }
  };

  const handleMoveEmit = useCallback(
    (t: PlayerTransform) => {
      setMyMiniMapPos(t);
      if (!isSolo) {
        getSocket().emit('move', t);
      }
    },
    [isSolo]
  );

  const handleHoldHandsMove = useCallback(
    (anchor: CoupleActionAnchor) => {
      setMyMiniMapPos({ x: anchor.x, y: anchor.y, z: anchor.z, ry: anchor.ry, anim: anchor.anim || 'idle' });
      if (!isSolo) {
        getSocket().emit('holdHandsMove', anchor);
      }
    },
    [isSolo]
  );

  const triggerCoupleAction = (type: CoupleActionType) => {
    soundEngine.unlock();
    soundEngine.playClick();
    if (isSolo) {
      const myPos = sceneHandleRef.current?.getMyTransform() || { x: 0, y: 0.9, z: 6.5, ry: Math.PI };
      const now = Date.now();
      const duration = COUPLE_ACTION_META[type].durationMs;
      setActiveAction({
        type,
        startedAt: now,
        endsAt: now + duration,
        initiatorSeat: mySeat,
        anchor: { x: myPos.x, y: myPos.y, z: myPos.z, ry: myPos.ry, moving: false, anim: 'idle' },
      });
      setInteractionsOpen(false);
      spawnFloatingHearts(10, COUPLE_ACTION_META[type].emoji);
      soundEngine.playHeartChime();
      return;
    }
    if (!partner?.online) {
      showToast(`Wait for ${partner?.profile.name || 'your partner'} to join the island first 💕`);
      return;
    }
    getSocket().emit('ask', type);
    setInteractionsOpen(false);
    showToast(`Sent ${COUPLE_ACTION_META[type].label} ${COUPLE_ACTION_META[type].emoji} invite to ${partner.profile.name}`);
  };

  const toggleFollowPartner = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    if (isSolo) return;
    const amFollowing = followLink.mode === 'follow' && followLink.followerSeat === mySeat;
    if (amFollowing) {
      getSocket().emit('setFollow', 'none');
      showToast('Back to independent movement!');
    } else if (partner?.online) {
      getSocket().emit('setFollow', 'follow');
      showToast(`Following ${partner.profile.name}! Walk freely anytime to stop.`);
    } else {
      showToast('Waiting for your partner to come online 💕');
    }
  };

  const triggerSoloAction = (type: SoloActionType) => {
    soundEngine.unlock();
    soundEngine.playClick();
    if (!isSolo) getSocket().emit('soloAction', type);
    else spawnFloatingHearts(10, SOLO_ACTION_META[type].emoji);
    setInteractionsOpen(false);
  };

  const triggerCelebrate = (celMode: 'midnight' | 'countdown' = 'midnight') => {
    soundEngine.unlock();
    soundEngine.playHeartChime();
    if (!isSolo) getSocket().emit('celebrate', celMode);
    else {
      const now = Date.now();
      setCelebration({ active: true, startedAt: now, endsAt: now + 20000, mode: celMode });
      spawnFloatingHearts(16, '🎆');
    }
  };

  const handleOpenPhotoBooth = () => {
    soundEngine.unlock();
    sceneHandleRef.current?.teleportTo(11.1, -15.8, 0.25);
    setCameraMode('photobooth');
    showToast('Smile together! Tap Snap Polaroid 📸');
  };

  const handleSnapPhoto = () => {
    soundEngine.playClick();
    const url = sceneHandleRef.current?.capturePhoto(`${boyfriendName} ♥ ${girlfriendName} • 2027`);
    if (url) {
      setPhotoPreviewUrl(url);
      soundEngine.playHeartChime();
    }
  };

  const contextCfg = LOCATION_CONTEXT_ACTIONS[currentLoc.id];
  const amFollowing = followLink.mode === 'follow' && followLink.followerSeat === mySeat;
  const isHoldingHands = activeAction?.type === 'holdhands';

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      {/* Live 3D Shared Island */}
      <IslandCanvas
        mode={mode}
        mySeat={mySeat}
        myProfile={profile}
        players={players}
        activeAction={activeAction}
        followLink={followLink}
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
        onHoldHandsMove={handleHoldHandsMove}
        onLocationChange={(id, name, icon) => setCurrentLoc({ id, name, icon })}
        onCollectHeart={(index) => {
          soundEngine.playHeartChime();
          spawnFloatingHearts(10, '💎');
          if (!isSolo) getSocket().emit('minigame', { action: 'collectHeart', index });
        }}
        onPartnerProximity={(near) => setNearPartner(near)}
      />

      {/* Floating hearts */}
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
            top: mode === 'play' ? 70 : 22,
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

      {/* ============== MAIN MENU: COUPLE CREATION / GIRLFRIEND INVITE JOIN ============== */}
      {mode === 'menu' && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 25,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            background: 'radial-gradient(circle at 50% 45%, rgba(28,12,56,0.18) 0%, rgba(7,9,31,0.6) 100%)',
            pointerEvents: 'none',
          }}
        >
          <div
            className="glass-strong animate-in"
            style={{
              pointerEvents: 'auto',
              width: 'min(480px, 94vw)',
              borderRadius: 34,
              padding: '32px 28px 26px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <div className="icon-chip" style={{ borderColor: 'rgba(255,209,102,0.5)', color: '#ffd166', fontSize: 12 }}>
              ✨ NEW YEAR 2027 • {countdownText}
            </div>

            <div>
              <h1 className="font-serif text-glow" style={{ margin: 0, fontSize: 'clamp(28px, 6vw, 42px)', lineHeight: 1.08 }}>
                MIDNIGHT ISLAND ❤️
              </h1>
              <p style={{ margin: '6px 0 0', fontSize: 15, color: 'rgba(255,224,240,0.88)' }}>
                “Two hearts. Two independent avatars. One shared world.”
              </p>
            </div>

            {/* DEDICATED GIRLFRIEND INVITE JOIN SCREEN (/join/ROOMID) */}
            {initialInviteRoom ? (
              inviteLoading ? (
                <div style={{ padding: 20, color: 'var(--text-muted)' }}>Opening your private island... ✨</div>
              ) : inviteInfo ? (
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div
                    className="glass"
                    style={{
                      padding: 18,
                      borderRadius: 22,
                      borderColor: 'rgba(255,111,165,0.55)',
                    }}
                  >
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
                      You’ve been invited to our private island
                    </div>
                    <div className="font-serif" style={{ fontSize: 26, fontWeight: 700, color: '#fff' }}>
                      {inviteInfo.boyfriendName} <span style={{ color: '#ff6fa5' }}>❤️</span> {inviteInfo.girlfriendName}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#ffd166', marginTop: 6 }}>
                      Room {inviteInfo.room} • Joining as <strong>{inviteInfo.girlfriendName} (Girlfriend)</strong>
                    </div>
                  </div>

                  <button
                    className="btn-primary pulse-glow"
                    style={{ width: '100%', fontSize: 16.5, padding: '15px 24px' }}
                    onClick={() => enterExistingRoom(inviteInfo.room, undefined, 'girlfriend', false)}
                  >
                    Enter Our Island ❤️
                  </button>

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
                    Go to Couple Setup
                  </button>
                </div>
              )
            ) : (
              /* BOYFRIEND COUPLE CREATION SETUP SCREEN */
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 11, marginTop: 4 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, textAlign: 'left' }}>
                  <div>
                    <label style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginBottom: 4, paddingLeft: 4 }}>
                      Boyfriend Name
                    </label>
                    <input
                      className="field-input"
                      maxLength={18}
                      value={boyfriendName}
                      onChange={(e) => setBoyfriendName(e.target.value)}
                      placeholder="Boyfriend name"
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'block', marginBottom: 4, paddingLeft: 4 }}>
                      Girlfriend Name
                    </label>
                    <input
                      className="field-input"
                      maxLength={18}
                      value={girlfriendName}
                      onChange={(e) => setGirlfriendName(e.target.value)}
                      placeholder="Girlfriend name"
                    />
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
                  style={{ width: '100%', fontSize: 14.5, padding: '11px 22px' }}
                  onClick={() => {
                    soundEngine.unlock();
                    setErrorMsg('');
                    setJoinModalOpen(true);
                  }}
                >
                  <Link2 size={15} style={{ verticalAlign: 'middle', marginRight: 7 }} />
                  Join Partner With Invite Link
                </button>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button className="btn-ghost" onClick={() => setCustomizerOpen(true)}>
                    <Palette size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Customize Avatar
                  </button>
                  <button className="btn-ghost" onClick={() => setSettingsOpen(true)}>
                    <SettingsIcon size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Settings
                  </button>
                </div>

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
              gap: 8,
              pointerEvents: 'none',
            }}
          >
            <div className="glass" style={{ pointerEvents: 'auto', borderRadius: 999, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 9, fontSize: 12.5 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: connected ? '#34d399' : '#f87171' }} />
                {profile.name} <span style={{ fontSize: 10, opacity: 0.7 }}>({myRole === 'boyfriend' ? 'BF' : 'GF'})</span>
              </span>
              <span style={{ color: '#ff6fa5' }}>♥</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: partner?.online ? '#fff' : 'rgba(255,255,255,0.5)' }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: partner?.online ? '#ff6fa5' : '#64748b' }} />
                {partner?.profile?.name || (myRole === 'boyfriend' ? girlfriendName : boyfriendName)}
              </span>
              <span className="desktop-only" style={{ fontSize: 11, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                {connected ? <Wifi size={12} color="#34d399" /> : <WifiOff size={12} color="#f87171" />}
                {latencyMs !== null ? `${latencyMs}ms` : '...'}
              </span>
            </div>

            <div className="glass desktop-only" style={{ pointerEvents: 'auto', borderRadius: 999, padding: '6px 14px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
              <span style={{ fontWeight: 600 }}>
                {currentLoc.icon} {currentLoc.name}
              </span>
              <span style={{ opacity: 0.35 }}>|</span>
              <span className="gold-glow" style={{ color: '#ffd166', fontWeight: 800 }}>
                🎆 {countdownText}
              </span>
            </div>

            <div style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}>
              <button className="icon-chip glass" onClick={handleCopyInvite} title="Copy private invite link for your partner">
                {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
                <span className="desktop-only">{copied ? 'Copied!' : roomId}</span>
              </button>
              <button
                className={`icon-chip glass ${musicOpen ? 'active' : ''}`}
                onClick={() => {
                  soundEngine.unlock();
                  setMusicOpen((v) => !v);
                }}
                title="Shared Music Player"
              >
                <Music size={14} />
              </button>
              <button
                className={`icon-chip glass ${showMiniMap ? 'active' : ''}`}
                onClick={() => setShowMiniMap((v) => !v)}
                title="Toggle mini-map"
              >
                <Compass size={14} />
              </button>
              <button className="icon-chip glass" onClick={() => setCustomizerOpen(true)} title="Customize Avatar">
                <Palette size={14} />
              </button>
              <button className="icon-chip glass" onClick={() => setSettingsOpen(true)} title="Settings">
                <SettingsIcon size={14} />
              </button>
            </div>
          </div>

          {/* Contextual destination interaction pill (Beach / Dance Floor / Couple House / etc.) */}
          {contextCfg && !activeAction && !interactionsOpen && (
            <div
              className="glass animate-in"
              style={{
                position: 'fixed',
                top: 62,
                left: 14,
                borderRadius: 18,
                padding: '7px 10px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                zIndex: 32,
                maxWidth: 'calc(100vw - 190px)',
                overflowX: 'auto',
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', marginRight: 2 }}>
                {currentLoc.icon} {currentLoc.name}:
              </span>
              {contextCfg.actions.map((act) => (
                <button
                  key={act}
                  className="icon-chip"
                  style={{ fontSize: 11.5, padding: '4px 9px' }}
                  onClick={() => triggerCoupleAction(act)}
                >
                  {COUPLE_ACTION_META[act].emoji} {COUPLE_ACTION_META[act].label}
                </button>
              ))}
              {contextCfg.special === 'photo' && (
                <button className="icon-chip active" style={{ fontSize: 11.5, padding: '4px 9px' }} onClick={handleOpenPhotoBooth}>
                  📸 Booth
                </button>
              )}
              {contextCfg.special === 'celebrate' && (
                <button className="icon-chip active" style={{ fontSize: 11.5, padding: '4px 9px' }} onClick={() => triggerCelebrate('midnight')}>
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

          {/* Photo Booth shutter */}
          {cameraMode === 'photobooth' && (
            <div
              className="glass-strong animate-in"
              style={{
                position: 'fixed',
                top: 118,
                left: '50%',
                transform: 'translateX(-50%)',
                borderRadius: 999,
                padding: '8px 14px',
                display: 'flex',
                gap: 8,
                zIndex: 42,
              }}
            >
              <button className="btn-primary" style={{ padding: '8px 18px' }} onClick={handleSnapPhoto}>
                <Camera size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Snap Polaroid!
              </button>
              <button className="btn-ghost" style={{ padding: '8px 14px' }} onClick={() => setCameraMode('follow')}>
                Done
              </button>
            </div>
          )}

          {/* Active Hold Hands / Follow / Couple Action bar */}
          {(activeAction || amFollowing) && (
            <div
              className="glass-strong animate-in"
              style={{
                position: 'fixed',
                bottom: 84,
                left: '50%',
                transform: 'translateX(-50%)',
                borderRadius: 999,
                padding: '8px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                zIndex: 38,
                borderColor: 'rgba(255,111,165,0.6)',
              }}
            >
              <span style={{ fontSize: 13.5, fontWeight: 700 }}>
                {isHoldingHands
                  ? '🫶 Holding Hands — move with WASD / Joystick to walk together!'
                  : amFollowing
                  ? `🚶 Following ${partner?.profile.name}`
                  : `${COUPLE_ACTION_META[activeAction!.type].emoji} ${COUPLE_ACTION_META[activeAction!.type].label}`}
              </span>
              <button
                className="icon-chip"
                onClick={() => {
                  if (activeAction) getSocket().emit('cancelAction');
                  else getSocket().emit('setFollow', 'none');
                }}
              >
                <X size={12} /> {isHoldingHands ? 'Release Hands' : amFollowing ? 'Stop Following' : 'Stop'}
              </button>
            </div>
          )}

          {/* Proximity hint */}
          {nearPartner && !activeAction && !amFollowing && !interactionsOpen && (
            <div
              className="glass desktop-only"
              style={{
                position: 'fixed',
                bottom: 84,
                left: '50%',
                transform: 'translateX(-50%)',
                borderRadius: 999,
                padding: '5px 14px',
                fontSize: 12,
                color: '#ffd6e7',
                zIndex: 30,
              }}
            >
              Press <strong>E</strong> to interact or hold hands with {partner?.profile.name} 💕
            </div>
          )}

          {/* Incoming Couple Interaction Consent Toast */}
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
                {incomingReq.fromName} asks: {COUPLE_ACTION_META[incomingReq.type].label}{' '}
                {COUPLE_ACTION_META[incomingReq.type].emoji}?
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                <button
                  className="btn-primary"
                  style={{ padding: '8px 20px' }}
                  onClick={() => {
                    getSocket().emit('answer', true);
                    setIncomingReq(null);
                  }}
                >
                  Accept ❤️
                </button>
                <button
                  className="btn-ghost"
                  style={{ padding: '8px 16px' }}
                  onClick={() => {
                    getSocket().emit('answer', false);
                    setIncomingReq(null);
                  }}
                >
                  Not now
                </button>
              </div>
            </div>
          )}

          {/* Mobile Touch Controls */}
          {isTouchDevice && (
            <MobileJoystick
              joystickRef={joystickRef}
              onJump={() => {
                jumpRequestRef.current = true;
              }}
            />
          )}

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
              className={`icon-chip ${isHoldingHands ? 'active' : ''}`}
              style={{ background: isHoldingHands ? undefined : 'rgba(255,111,165,0.22)', borderColor: 'rgba(255,111,165,0.55)' }}
              onClick={() => {
                if (isHoldingHands) getSocket().emit('cancelAction');
                else triggerCoupleAction('holdhands');
              }}
            >
              🫶 <span className="desktop-only">{isHoldingHands ? 'Release' : 'Hold Hands'}</span>
            </button>

            <button
              className={`icon-chip ${amFollowing ? 'active' : ''}`}
              onClick={toggleFollowPartner}
              title={amFollowing ? 'Stop following partner' : 'Follow partner automatically'}
            >
              <Footprints size={14} />
              <span className="desktop-only">{amFollowing ? 'Stop' : 'Follow'}</span>
            </button>

            <button
              className={`icon-chip ${interactionsOpen ? 'active' : ''}`}
              onClick={() => setInteractionsOpen((v) => !v)}
            >
              <Heart size={14} />
              <span className="desktop-only">Interact</span>
            </button>

            <button
              className="btn-gold pulse-glow"
              style={{ padding: '8px 14px', fontSize: 12.5, whiteSpace: 'nowrap' }}
              onClick={() => triggerCelebrate('midnight')}
            >
              <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Celebrate ❤️
            </button>

            <button className={`icon-chip ${gamesOpen ? 'active' : ''}`} onClick={() => setGamesOpen(true)}>
              <Gamepad2 size={14} />
              <span className="desktop-only">Games</span>
            </button>

            <button
              className={`icon-chip ${chatOpen ? 'active' : ''}`}
              onClick={() =>
                setChatOpen((v) => {
                  if (!v) setUnreadChat(0);
                  return !v;
                })
              }
              style={{ position: 'relative' }}
            >
              <MessageCircle size={14} />
              <span className="desktop-only">Chat</span>
              {unreadChat > 0 && !chatOpen && (
                <span
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -4,
                    background: '#ff4d6d',
                    color: '#fff',
                    borderRadius: '50%',
                    width: 17,
                    height: 17,
                    fontSize: 10,
                    fontWeight: 700,
                    lineHeight: '17px',
                    textAlign: 'center',
                  }}
                >
                  {unreadChat}
                </span>
              )}
            </button>

            <button className="icon-chip" onClick={() => setMapOpen(true)} title="Explore Destinations">
              <MapPin size={14} />
              <span className="desktop-only">Places</span>
            </button>
          </div>

          {/* Shared Music Player Panel */}
          {musicOpen && (
            <MusicPlayerPanel
              roomId={roomId}
              isSolo={isSolo}
              music={musicState}
              serverOffsetMs={serverOffsetMs}
              volume={settings.musicVolume}
              muted={settings.muted}
              onVolumeChange={(vol) => setSettings((s) => ({ ...s, musicVolume: vol, muted: vol === 0 }))}
              onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
              onCommand={(cmd) => {
                soundEngine.unlock();
                if (!isSolo) getSocket().emit('music', cmd);
              }}
              onClose={() => setMusicOpen(false)}
            />
          )}

          {/* Interaction Menu */}
          {interactionsOpen && (
            <div
              className="glass-strong animate-in scroll-thin"
              style={{
                position: 'fixed',
                bottom: 82,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 'min(480px, calc(100vw - 24px))',
                maxHeight: '58vh',
                overflowY: 'auto',
                borderRadius: 24,
                padding: 16,
                zIndex: 42,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Couple Interactions 💕</div>
                <button className="icon-chip" onClick={() => setInteractionsOpen(false)}>
                  <X size={13} />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(Object.keys(COUPLE_ACTION_META) as CoupleActionType[]).map((key) => {
                  const meta = COUPLE_ACTION_META[key];
                  return (
                    <button
                      key={key}
                      onClick={() => triggerCoupleAction(key)}
                      className="glass"
                      style={{
                        borderRadius: 14,
                        padding: '10px 6px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 600,
                        borderColor: `${meta.color}55`,
                      }}
                    >
                      <span style={{ fontSize: 22 }}>{meta.emoji}</span>
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', margin: '12px 0 6px' }}>
                Quick Emotes (Instant)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {(Object.keys(SOLO_ACTION_META) as SoloActionType[]).map((key) => (
                  <button
                    key={key}
                    className="icon-chip"
                    style={{ padding: '9px 6px', borderRadius: 12 }}
                    onClick={() => triggerSoloAction(key)}
                  >
                    {SOLO_ACTION_META[key].emoji} {SOLO_ACTION_META[key].label}
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                <button className="btn-ghost" style={{ flex: 1, fontSize: 12 }} onClick={toggleFollowPartner}>
                  {amFollowing ? 'Stop Following' : 'Follow Partner'}
                </button>
                <button
                  className="btn-gold"
                  style={{ flex: 1, fontSize: 12 }}
                  onClick={() => {
                    triggerCelebrate('countdown');
                    setInteractionsOpen(false);
                  }}
                >
                  ⏳ 10s Countdown
                </button>
              </div>
            </div>
          )}

          {/* Chat Panel */}
          {chatOpen && (
            <ChatPanel
              messages={chat}
              mySeat={mySeat}
              partnerTypingName={partnerTypingName}
              onSend={(text, kind) => {
                if (!isSolo) getSocket().emit('chat', { text, kind });
              }}
              onReact={(msgId, emoji) => {
                if (!isSolo) getSocket().emit('react', { msgId, emoji });
              }}
              onTyping={(isTyping) => {
                if (!isSolo) getSocket().emit('typing', isTyping);
              }}
              onClose={() => setChatOpen(false)}
            />
          )}

          {/* Mini-Games Panel */}
          {gamesOpen && (
            <MiniGamesPanel
              miniGame={miniGame}
              mySeat={mySeat}
              players={players}
              onStart={(type: MiniGameType, subType?: 'truth' | 'dare') =>
                getSocket().emit('minigame', { action: 'start', type, subType })
              }
              onNext={(subType?: 'truth' | 'dare') => getSocket().emit('minigame', { action: 'next', subType })}
              onAnswer={(value: string) => getSocket().emit('minigame', { action: 'answer', value })}
              onReveal={() => getSocket().emit('minigame', { action: 'reveal' })}
              onSpin={() => getSocket().emit('minigame', { action: 'spin' })}
              onAwardPoint={(seat: 0 | 1) => getSocket().emit('minigame', { action: 'point', seat })}
              onCloseGame={() => getSocket().emit('minigame', { action: 'close' })}
              onClosePanel={() => setGamesOpen(false)}
            />
          )}

          {/* Shared Destinations Sheet */}
          {mapOpen && (
            <div className="modal-backdrop" onClick={() => setMapOpen(false)}>
              <div
                className="glass-strong animate-in scroll-thin"
                onClick={(e) => e.stopPropagation()}
                style={{ width: 'min(580px, 95vw)', maxHeight: '84vh', borderRadius: 28, padding: 22, overflowY: 'auto' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 22 }} className="font-serif">
                      Shared Destinations 🗺️
                    </h2>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Walk together, follow your partner, or jump straight to any spot
                    </div>
                  </div>
                  <button className="icon-chip" onClick={() => setMapOpen(false)}>
                    <X size={16} />
                  </button>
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

      {/* Join Partner modal (paste code/URL) */}
      {joinModalOpen && (
        <div className="modal-backdrop" onClick={() => setJoinModalOpen(false)}>
          <div
            className="glass-strong animate-in"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(420px, 94vw)', borderRadius: 28, padding: 26, textAlign: 'center' }}
          >
            <Users size={30} color="#ff6fa5" style={{ marginBottom: 8 }} />
            <h2 style={{ margin: '0 0 6px', fontSize: 24 }} className="font-serif">
              Join Your Partner ❤️
            </h2>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--text-muted)' }}>
              Paste the invite link or room code to enter your shared island.
            </p>
            <input
              className="field-input"
              placeholder="e.g. LOVE1234 or full /join/... URL"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && joinInput.trim() && enterExistingRoom(joinInput, undefined, 'girlfriend', false)}
              style={{ textAlign: 'center', fontWeight: 600 }}
            />
            {errorMsg && <div style={{ color: '#fda4af', fontSize: 13, marginTop: 10 }}>{errorMsg}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button className="btn-ghost" style={{ flex: 1 }} onClick={() => setJoinModalOpen(false)}>
                Cancel
              </button>
              <button
                className="btn-primary"
                style={{ flex: 1.5 }}
                onClick={() => enterExistingRoom(joinInput, undefined, 'girlfriend', false)}
                disabled={!joinInput.trim()}
              >
                Enter Our Island ✨
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Avatar Customizer */}
      {customizerOpen && (
        <AvatarCustomizer profile={profile} onChange={setProfile} onClose={() => setCustomizerOpen(false)} />
      )}

      {/* Settings */}
      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div
            className="glass-strong animate-in"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(420px, 94vw)', borderRadius: 28, padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 22 }} className="font-serif">
                Settings ⚙️
              </h2>
              <button className="icon-chip" onClick={() => setSettingsOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
                Graphics Quality
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {(['auto', 'high', 'medium', 'low'] as const).map((q) => (
                  <button
                    key={q}
                    className={`icon-chip ${settings.quality === q ? 'active' : ''}`}
                    style={{ textTransform: 'capitalize' }}
                    onClick={() => setSettings((s) => ({ ...s, quality: q }))}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                <span>My Music Volume (Independent)</span>
                <span>{Math.round(settings.musicVolume * 100)}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => setSettings((s) => ({ ...s, musicVolume: Number(e.target.value), muted: false }))}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Sound Effects</span>
                <span>{Math.round(settings.sfxVolume * 100)}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => setSettings((s) => ({ ...s, sfxVolume: Number(e.target.value) }))}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <label style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Camera Sensitivity</span>
                <span>{settings.cameraSensitivity.toFixed(1)}x</span>
              </label>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.1}
                value={settings.cameraSensitivity}
                onChange={(e) => setSettings((s) => ({ ...s, cameraSensitivity: Number(e.target.value) }))}
                style={{ width: '100%' }}
              />
            </div>

            <button className="btn-primary" onClick={() => setSettingsOpen(false)}>
              Done
            </button>
          </div>
        </div>
      )}

      {/* Photo Booth Polaroid preview */}
      {photoPreviewUrl && (
        <div className="modal-backdrop" onClick={() => setPhotoPreviewUrl(null)}>
          <div
            className="glass-strong animate-in"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(580px, 94vw)', borderRadius: 26, padding: 20, textAlign: 'center' }}
          >
            <img
              src={photoPreviewUrl}
              alt="Midnight Island Polaroid"
              style={{ width: '100%', borderRadius: 16, boxShadow: '0 12px 38px rgba(0,0,0,0.6)' }}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14 }}>
              <button
                className="btn-primary"
                onClick={() => {
                  const a = document.createElement('a');
                  a.href = photoPreviewUrl;
                  a.download = `Midnight-Island-2027-${Date.now()}.png`;
                  a.click();
                }}
              >
                <Download size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Save Polaroid PNG
              </button>
              <button className="btn-ghost" onClick={() => setPhotoPreviewUrl(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
