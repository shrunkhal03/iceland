import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CloudRain,
  Film,
  Lamp,
  Link2,
  Maximize2,
  Pause,
  Play,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CinemaPose, CinemaState } from '../types';
import { uploadCinemaVideo } from '../network/socketClient';

interface Props {
  roomId: string;
  roomToken: string;
  cinema: CinemaState;
  videoEl: HTMLVideoElement | null;
  videoError: string;
  cinemaPose: CinemaPose;
  localVolume: number;
  localMuted: boolean;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onCinemaCommand: (cmd: Record<string, unknown>) => void;
  onPoseChange: (pose: CinemaPose) => void;
  onScreenshot: () => void;
  onClearError: () => void;
  onClose: () => void;
}

const SEAT_POSES: Array<{ id: CinemaPose; label: string; emoji: string }> = [
  { id: 'sit', label: 'Sit', emoji: '🪑' },
  { id: 'cuddle', label: 'Cuddle', emoji: '🫂' },
  { id: 'lean', label: 'Lean', emoji: '🥰' },
  { id: 'holdhands', label: 'Hold Hands', emoji: '🫶' },
  { id: 'popcorn', label: 'Popcorn', emoji: '🍿' },
  { id: 'stand', label: 'Stand Up', emoji: '🚶' },
];

export function CinemaPanel({
  roomId,
  roomToken,
  cinema,
  videoEl,
  videoError,
  cinemaPose,
  localVolume,
  localMuted,
  onVolumeChange,
  onToggleMute,
  onCinemaCommand,
  onPoseChange,
  onScreenshot,
  onClearError,
  onClose,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [curTime, setCurTime] = useState(0);
  const [dur, setDur] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (videoEl) {
        setCurTime(videoEl.currentTime || 0);
        setDur(Number.isFinite(videoEl.duration) ? videoEl.duration : 0);
      } else {
        setCurTime(0);
        setDur(0);
      }
    }, 350);
    return () => window.clearInterval(id);
  }, [videoEl]);

  const fmt = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const handleVideoFile = async (file: File | undefined) => {
    if (!file) return;
    onClearError();
    setUploading(true);
    setStatusMsg('Uploading video for both of you...');
    const res = await uploadCinemaVideo(roomId, roomToken, file, titleInput.trim() || file.name.replace(/\.[^.]+$/, ''));
    setUploading(false);
    setTitleInput('');
    if (res.error) setStatusMsg(res.error);
    else {
      setStatusMsg('Video synced to the 3D screen! 🎬');
      window.setTimeout(() => setStatusMsg(''), 3000);
    }
  };

  const handleQueueUrl = () => {
    const url = urlInput.trim();
    if (!/^https?:\/\//i.test(url)) {
      setStatusMsg('Please paste a valid https:// video URL (MP4/WebM).');
      return;
    }
    onClearError();
    onCinemaCommand({ action: 'addUrl', url, title: titleInput.trim() || 'Shared Video' });
    setUrlInput('');
    setTitleInput('');
  };

  const handleFullscreen = () => {
    if (videoEl && videoEl.requestFullscreen) {
      void videoEl.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div
      className="glass-strong animate-in scroll-thin"
      style={{
        position: 'fixed',
        right: 14,
        bottom: 84,
        width: 'min(390px, calc(100vw - 28px))',
        maxHeight: '68vh',
        overflowY: 'auto',
        borderRadius: 24,
        padding: 16,
        zIndex: 43,
        display: 'flex',
        flexDirection: 'column',
        gap: 11,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Film size={18} color="#f472b6" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Private Cinema 🎬</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Synced playback • Independent local volume
            </div>
          </div>
        </div>
        <button className="icon-chip" onClick={onClose}><X size={13} /></button>
      </div>

      {/* Environment & Atmosphere toggles */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button
          className={`icon-chip ${cinema.environment === 'outdoor' ? 'active' : ''}`}
          style={{ fontSize: 11.5 }}
          onClick={() => onCinemaCommand({ action: 'environment', environment: 'outdoor' })}
        >
          ✨ Outdoor
        </button>
        <button
          className={`icon-chip ${cinema.environment === 'indoor' ? 'active' : ''}`}
          style={{ fontSize: 11.5 }}
          onClick={() => onCinemaCommand({ action: 'environment', environment: 'indoor' })}
        >
          🛋️ Indoor
        </button>
        <button
          className={`icon-chip ${cinema.lightsDimmed ? 'active' : ''}`}
          style={{ fontSize: 11.5 }}
          onClick={() => onCinemaCommand({ action: 'lights', lightsDimmed: !cinema.lightsDimmed })}
        >
          <Lamp size={12} /> {cinema.lightsDimmed ? 'Lights On' : 'Dim'}
        </button>
        <button
          className={`icon-chip ${cinema.rainAmbience ? 'active' : ''}`}
          style={{ fontSize: 11.5 }}
          onClick={() => onCinemaCommand({ action: 'rain', rainAmbience: !cinema.rainAmbience })}
        >
          <CloudRain size={12} /> Rain
        </button>
      </div>

      {/* Playback controls */}
      <div className="glass" style={{ padding: 11, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {cinema.title}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {cinema.playing ? 'Now Playing' : 'Paused'} • {cinema.kind === 'reel' ? 'Built-in Reel' : cinema.kind === 'upload' ? 'Uploaded Video' : 'Stream URL'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            <button
              className="btn-primary"
              style={{ width: 38, height: 38, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              onClick={() => onCinemaCommand({ action: cinema.playing ? 'pause' : 'play' })}
            >
              {cinema.playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
            {videoEl && (
              <button className="icon-chip" style={{ padding: 8 }} onClick={handleFullscreen} title="Fullscreen Video">
                <Maximize2 size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Seek bar */}
        {dur > 0 && (
          <div>
            <input
              type="range"
              min={0}
              max={dur}
              step={0.5}
              value={Math.min(curTime, dur)}
              onChange={(e) => onCinemaCommand({ action: 'seek', positionSec: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)' }}>
              <span>{fmt(curTime)}</span>
              <span>{fmt(dur)}</span>
            </div>
          </div>
        )}

        {/* Independent local volume */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="icon-chip" style={{ padding: 5 }} onClick={onToggleMute}>
            {localMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          <input type="range" min={0} max={1} step={0.05} value={localMuted ? 0 : localVolume} onChange={(e) => onVolumeChange(Number(e.target.value))} style={{ flex: 1 }} />
          <span style={{ fontSize: 11, color: 'var(--text-muted)', width: 30, textAlign: 'right' }}>
            {localMuted ? '0%' : `${Math.round(localVolume * 100)}%`}
          </span>
        </div>
      </div>

      {(videoError || statusMsg) && (
        <div style={{ fontSize: 11.5, color: videoError ? '#fda4af' : '#ffd166', textAlign: 'center' }}>
          {videoError || statusMsg}
        </div>
      )}

      {/* Sofa Pose Switcher (does NOT interrupt video playback!) */}
      <div>
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 5 }}>Couple Seat Poses</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
          {SEAT_POSES.map((p) => (
            <button
              key={p.id}
              className={`icon-chip ${cinemaPose === p.id ? 'active' : ''}`}
              style={{ fontSize: 11.5, padding: '6px 4px' }}
              onClick={() => onPoseChange(p.id)}
            >
              {p.emoji} {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Movie Night Playlist */}
      {cinema.videos.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {cinema.videos.map((v) => (
            <button
              key={v.id}
              className={`icon-chip ${v.id === cinema.videoId ? 'active' : ''}`}
              style={{ justifyContent: 'space-between', borderRadius: 12, padding: '7px 11px', fontSize: 12 }}
              onClick={() => { onClearError(); onCinemaCommand({ action: 'select', videoId: v.id }); }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>🎬 {v.title}</span>
              <span style={{ fontSize: 10, opacity: 0.7 }}>{v.kind}</span>
            </button>
          ))}
        </div>
      )}

      {/* Upload Video or Add Direct Stream URL */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <input className="field-input" style={{ padding: '7px 11px', fontSize: 12 }} placeholder="Movie title (optional)" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} maxLength={60} />
        <div style={{ display: 'flex', gap: 6 }}>
          <input className="field-input" style={{ padding: '7px 11px', fontSize: 12 }} placeholder="Direct MP4/WebM HTTPS URL" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} />
          <button className="icon-chip" onClick={handleQueueUrl} title="Play URL"><Link2 size={14} /></button>
        </div>
        <input ref={fileRef} type="file" accept="video/mp4,video/webm,video/ogg,video/quicktime" style={{ display: 'none' }} onChange={(e) => { void handleVideoFile(e.target.files?.[0]); e.target.value = ''; }} />
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn-ghost" style={{ flex: 1, fontSize: 12, padding: '8px 10px' }} disabled={uploading} onClick={() => fileRef.current?.click()}>
            <Upload size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
            {uploading ? 'Uploading...' : 'Upload Video'}
          </button>
          <button className="btn-primary" style={{ fontSize: 12, padding: '8px 12px' }} onClick={onScreenshot}>
            <Camera size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Snap
          </button>
        </div>
      </div>
    </div>
  );
}
