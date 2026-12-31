import { memo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Film,
  Footprints,
  Gamepad2,
  Hand,
  Heart,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Music,
  Palette,
  Settings as SettingsIcon,
  Sparkles,
  X,
} from 'lucide-react';
import {
  COUPLE_ACTION_META,
  SOLO_ACTION_META,
  type CoupleActionType,
  type SoloActionType,
} from '../types';

export interface ActionToolbarProps {
  isMobile: boolean;
  isHoldingHands: boolean;
  isFollowing: boolean;
  unreadChat: number;
  unreadNotes: number;
  copied: boolean;
  onCoupleAction: (type: CoupleActionType) => void;
  onSoloAction: (type: SoloActionType) => void;
  onToggleFollow: () => void;
  onReleaseHands: () => void;
  onCelebrate: () => void;
  onOpenChat: () => void;
  onOpenMemories: () => void;
  onOpenCinema: () => void;
  onOpenLoveNotes: () => void;
  onOpenMusic: () => void;
  onOpenPhotoMoment: () => void;
  onOpenGames: () => void;
  onOpenPlaces: () => void;
  onOpenAvatar: () => void;
  onOpenPrefs: () => void;
  onOpenSettings: () => void;
  onToggleMiniMap: () => void;
  onCopyInvite: () => void;
}

const SECONDARY_COUPLE: CoupleActionType[] = ['sleep', 'cuddle', 'sit', 'spin', 'piggyback', 'fireworks'];
const QUICK_EMOTES: SoloActionType[] = ['wave', 'blowkiss', 'hearts'];

export const ActionToolbar = memo(function ActionToolbar(props: ActionToolbarProps) {
  // Start collapsed on narrow mobile phones so the 3D island view is 100% open & unobstructed
  const [collapsed, setCollapsed] = useState(props.isMobile);
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryActions: Array<{
    key: string;
    label: string;
    emoji?: string;
    icon?: React.ReactNode;
    active?: boolean;
    badge?: number;
    onClick: () => void;
  }> = [
    { key: 'hug', label: 'Hug', emoji: '🤗', onClick: () => props.onCoupleAction('hug') },
    { key: 'kiss', label: 'Kiss', emoji: '💋', onClick: () => props.onCoupleAction('kiss') },
    { key: 'dance', label: 'Dance', emoji: '💃', onClick: () => props.onCoupleAction('dance') },
    {
      key: 'hold',
      label: props.isHoldingHands ? 'Let Go' : 'Hold',
      icon: <Hand size={16} />,
      active: props.isHoldingHands,
      onClick: () => (props.isHoldingHands ? props.onReleaseHands() : props.onCoupleAction('holdhands')),
    },
    {
      key: 'walk',
      label: props.isFollowing ? 'Stop' : 'Walk',
      icon: <Footprints size={16} />,
      active: props.isFollowing,
      onClick: props.onToggleFollow,
    },
    {
      key: 'chat',
      label: 'Chat',
      icon: <MessageCircle size={16} />,
      badge: props.unreadChat,
      onClick: props.onOpenChat,
    },
    {
      key: 'more',
      label: 'More',
      icon: <MoreHorizontal size={16} />,
      active: moreOpen,
      badge: props.unreadNotes,
      onClick: () => setMoreOpen((v) => !v),
    },
  ];

  return (
    <>
      {/* Single compact floating vertical toolbar anchored on RIGHT SIDE */}
      <nav
        aria-label="Island actions"
        className="action-toolbar glass-strong"
        style={{
          position: 'fixed',
          right: 'calc(10px + var(--safe-right))',
          top: '50%',
          transform: 'translateY(-50%)',
          zIndex: 41,
          borderRadius: 22,
          padding: collapsed ? 5 : '7px 5px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 5,
          maxHeight: 'calc(100vh - 120px - var(--safe-top) - var(--safe-bottom))',
          overflowY: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        {/* Collapse / expand button */}
        <button
          onClick={() => {
            setCollapsed((v) => !v);
            if (!collapsed) setMoreOpen(false);
          }}
          aria-label={collapsed ? 'Expand actions' : 'Collapse actions'}
          title={collapsed ? 'Open Actions' : 'Hide Actions'}
          style={{
            width: collapsed ? 42 : 52,
            height: collapsed ? 42 : 28,
            borderRadius: collapsed ? 18 : 12,
            background: collapsed
              ? 'linear-gradient(135deg, rgba(255,111,165,0.45), rgba(168,85,247,0.45))'
              : 'rgba(255,255,255,0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          {collapsed ? (
            <>
              <Heart size={18} color="#fff" fill="#ff6fa5" />
              {(props.unreadChat > 0 || props.unreadNotes > 0) && (
                <span className="toolbar-dot" />
              )}
            </>
          ) : (
            <ChevronRight size={15} />
          )}
        </button>

        {!collapsed &&
          primaryActions.map((a) => (
            <button
              key={a.key}
              className={`toolbar-btn ${a.active ? 'active' : ''}`}
              onClick={a.onClick}
              title={a.label}
            >
              <span className="toolbar-icon">
                {a.emoji ? a.emoji : a.icon}
              </span>
              <span className="toolbar-label">{a.label}</span>
              {a.badge && a.badge > 0 ? (
                <span className="toolbar-badge">{a.badge > 9 ? '9+' : a.badge}</span>
              ) : null}
            </button>
          ))}

        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            aria-label="Show toolbar"
            style={{
              background: 'transparent',
              fontSize: 9,
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: '#ffe4f2',
              padding: '0 2px 2px',
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <ChevronLeft size={10} />
            Act
          </button>
        )}
      </nav>

      {/* Secondary "More" slide-out glass panel right beside toolbar */}
      {moreOpen && !collapsed && (
        <div
          className="glass-strong animate-in scroll-thin"
          style={{
            position: 'fixed',
            right: 'calc(76px + var(--safe-right))',
            top: '50%',
            transform: 'translateY(-50%)',
            width: 'min(290px, calc(100vw - 92px - var(--safe-left) - var(--safe-right)))',
            maxHeight: 'calc(100vh - 110px - var(--safe-top) - var(--safe-bottom))',
            overflowY: 'auto',
            borderRadius: 24,
            padding: 14,
            zIndex: 42,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: 13.5 }}>More Actions ✨</span>
            <button className="icon-chip" style={{ padding: 5 }} onClick={() => setMoreOpen(false)}>
              <X size={13} />
            </button>
          </div>

          <button
            className="btn-gold"
            style={{ width: '100%', padding: '9px 12px', fontSize: 12.5 }}
            onClick={() => { props.onCelebrate(); setMoreOpen(false); }}
          >
            <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
            Celebrate Together ❤️
          </button>

          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>COUPLE MOMENTS</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
            {SECONDARY_COUPLE.map((key) => (
              <button
                key={key}
                className="icon-chip"
                style={{ flexDirection: 'column', padding: '7px 4px', borderRadius: 12, fontSize: 10.5, gap: 2 }}
                onClick={() => { props.onCoupleAction(key); setMoreOpen(false); }}
              >
                <span style={{ fontSize: 17 }}>{COUPLE_ACTION_META[key].emoji}</span>
                <span>{key === 'sleep' ? 'Sleep' : key === 'piggyback' ? 'Piggy' : key === 'fireworks' ? 'Sky' : COUPLE_ACTION_META[key].label.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>EMOTES</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
            {QUICK_EMOTES.map((key) => (
              <button
                key={key}
                className="icon-chip"
                style={{ flexDirection: 'column', padding: '6px 4px', borderRadius: 12, fontSize: 10.5, gap: 2 }}
                onClick={() => { props.onSoloAction(key); setMoreOpen(false); }}
              >
                <span style={{ fontSize: 16 }}>{SOLO_ACTION_META[key].emoji}</span>
                <span>{key === 'blowkiss' ? 'Blow' : SOLO_ACTION_META[key].label.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>ISLAND & TOOLS</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenMemories(); setMoreOpen(false); }}>
              <ImageIcon size={15} /><span>Memories</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenCinema(); setMoreOpen(false); }}>
              <Film size={15} /><span>Cinema</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenLoveNotes(); setMoreOpen(false); }}>
              <Mail size={15} /><span>Notes{props.unreadNotes > 0 ? ` (${props.unreadNotes})` : ''}</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenMusic(); setMoreOpen(false); }}>
              <Music size={15} /><span>Music</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenPhotoMoment(); setMoreOpen(false); }}>
              <Camera size={15} /><span>Photo</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenGames(); setMoreOpen(false); }}>
              <Gamepad2 size={15} /><span>Games</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenPlaces(); setMoreOpen(false); }}>
              <MapPin size={15} /><span>Places</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenAvatar(); setMoreOpen(false); }}>
              <Palette size={15} /><span>Avatar</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenPrefs(); setMoreOpen(false); }}>
              <Compass size={15} /><span>Mode</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onToggleMiniMap(); setMoreOpen(false); }}>
              <MapPin size={15} /><span>Map</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onCopyInvite(); setMoreOpen(false); }}>
              <Copy size={15} /><span>{props.copied ? 'Copied' : 'Invite'}</span>
            </button>
            <button className="icon-chip" style={toolTile} onClick={() => { props.onOpenSettings(); setMoreOpen(false); }}>
              <SettingsIcon size={15} /><span>Settings</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
});

const toolTile: React.CSSProperties = {
  flexDirection: 'column',
  padding: '8px 4px',
  borderRadius: 12,
  fontSize: 10.5,
  gap: 3,
};
