import { useEffect, useRef, useState } from 'react';
import { Music2, Pause, Play, Upload, Volume2, VolumeX, X } from 'lucide-react';
import type { SharedMusicState } from '../types';
import { uploadRoomAudio } from '../network/socketClient';
import { soundEngine } from '../audio/soundEngine';

interface Props {
  roomId: string;
  isSolo: boolean;
  music: SharedMusicState;
  serverOffsetMs: number;
  volume: number;
  muted: boolean;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onCommand: (cmd: { action: 'play' | 'pause' | 'select' | 'seek'; trackId?: string; positionSec?: number }) => void;
  onClose: () => void;
}

export function MusicPlayerPanel({
  roomId,
  isSolo,
  music,
  serverOffsetMs,
  volume,
  muted,
  onVolumeChange,
  onToggleMute,
  onCommand,
  onClose,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const [posDisplay, setPosDisplay] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      const el = soundEngine.getAudioElement();
      if (music.kind === 'upload' && el) {
        setPosDisplay(el.currentTime || 0);
        setDuration(Number.isFinite(el.duration) ? el.duration : 0);
      } else {
        const eff = music.playing
          ? music.positionSec + (Date.now() + serverOffsetMs - music.updatedAt) / 1000
          : music.positionSec;
        setPosDisplay(Math.max(0, eff));
        setDuration(0);
      }
    }, 350);
    return () => window.clearInterval(id);
  }, [music, serverOffsetMs]);

  const fmt = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    if (isSolo) {
      setUploadMsg('Create a private island to share uploaded MP3s with your partner!');
      return;
    }
    setUploading(true);
    setUploadMsg('Uploading song for both of you...');
    const res = await uploadRoomAudio(roomId, file);
    setUploading(false);
    if (res.error) {
      setUploadMsg(res.error);
    } else if (res.track) {
      setUploadMsg(`Synced "${res.track.title}" for both players! 🎵`);
      window.setTimeout(() => setUploadMsg(''), 3000);
    }
  };

  return (
    <div
      className="glass-strong animate-in"
      style={{
        position: 'fixed',
        left: 14,
        bottom: 84,
        width: 'min(350px, calc(100vw - 28px))',
        borderRadius: 24,
        padding: 16,
        zIndex: 42,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Music2 size={18} color="#ffd166" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Shared Music Player 🎵</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Synced live for both • Your volume is independent
            </div>
          </div>
        </div>
        <button className="icon-chip" onClick={onClose}>
          <X size={13} />
        </button>
      </div>

      {/* Now playing card */}
      <div
        className="glass"
        style={{
          padding: 12,
          borderRadius: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          borderColor: 'rgba(255,209,102,0.35)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {music.title}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {music.kind === 'upload' ? 'Shared MP3' : 'Built-in Midnight Soundtrack'} • {music.playing ? 'Playing' : 'Paused'}
            </div>
          </div>
          <button
            className="btn-primary"
            style={{ width: 40, height: 40, padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
            onClick={() => onCommand({ action: music.playing ? 'pause' : 'play' })}
          >
            {music.playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
        </div>

        {/* Synchronized playback scrub bar for uploaded MP3s */}
        {music.kind === 'upload' && duration > 0 && (
          <div>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.5}
              value={Math.min(posDisplay, duration)}
              onChange={(e) => onCommand({ action: 'seek', positionSec: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: 'var(--text-muted)' }}>
              <span>{fmt(posDisplay)}</span>
              <span>{fmt(duration)}</span>
            </div>
          </div>
        )}
      </div>

      {/* Independent local volume control */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="icon-chip" onClick={onToggleMute} style={{ padding: 6 }}>
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={muted ? 0 : volume}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          style={{ flex: 1 }}
        />
        <span style={{ fontSize: 11, color: 'var(--text-muted)', width: 32, textAlign: 'right' }}>
          {muted ? '0%' : `${Math.round(volume * 100)}%`}
        </span>
      </div>

      {/* Shared Playlist */}
      <div className="scroll-thin" style={{ maxHeight: 150, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
        {music.playlist.map((t) => {
          const active = t.id === music.trackId;
          return (
            <button
              key={t.id}
              onClick={() => onCommand({ action: 'select', trackId: t.id })}
              className={`icon-chip ${active ? 'active' : ''}`}
              style={{
                justifyContent: 'space-between',
                borderRadius: 12,
                padding: '8px 12px',
                fontSize: 12.5,
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {active ? '🎶 ' : '🎵 '}
                {t.title}
              </span>
              <span style={{ fontSize: 10, opacity: 0.7 }}>{t.kind === 'upload' ? 'MP3' : 'Synth'}</span>
            </button>
          );
        })}
      </div>

      {/* MP3 Upload button */}
      <div>
        <input
          ref={fileRef}
          type="file"
          accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,.mp3,.wav,.m4a"
          style={{ display: 'none' }}
          onChange={(e) => {
            void handleFilePick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button
          className="btn-ghost"
          style={{ width: '100%', fontSize: 12.5, padding: '9px 14px' }}
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
        >
          <Upload size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {uploading ? 'Uploading MP3...' : 'Upload Our MP3 Song'}
        </button>
        {uploadMsg && (
          <div style={{ fontSize: 11.5, color: '#ffd166', textAlign: 'center', marginTop: 6 }}>{uploadMsg}</div>
        )}
      </div>
    </div>
  );
}
