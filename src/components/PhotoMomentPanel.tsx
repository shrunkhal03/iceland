import { Camera, X } from 'lucide-react';
import type { PhotoMomentLighting, PhotoMomentPose } from '../types';

interface Props {
  pose: PhotoMomentPose;
  lighting: PhotoMomentLighting;
  zoom: number;
  onChangePose: (p: PhotoMomentPose) => void;
  onChangeLighting: (l: PhotoMomentLighting) => void;
  onChangeZoom: (z: number) => void;
  onSnap: () => void;
  onClose: () => void;
}

const POSES: Array<{ id: PhotoMomentPose; label: string; emoji: string }> = [
  { id: 'hug', label: 'Hugging', emoji: '🤗' },
  { id: 'holdhands', label: 'Hold Hands', emoji: '🫶' },
  { id: 'sit', label: 'Sitting', emoji: '🪑' },
  { id: 'dance', label: 'Dancing', emoji: '💃' },
  { id: 'kiss', label: 'Cheek-to-Cheek', emoji: '💋' },
];

const LIGHTS: Array<{ id: PhotoMomentLighting; label: string; emoji: string }> = [
  { id: 'moonlight', label: 'Moonlight', emoji: '🌙' },
  { id: 'golden', label: 'Golden Glow', emoji: '✨' },
  { id: 'neon', label: 'Pink Neon', emoji: '💖' },
  { id: 'starlight', label: 'Starlight', emoji: '🌌' },
];

export function PhotoMomentPanel({
  pose,
  lighting,
  zoom,
  onChangePose,
  onChangeLighting,
  onChangeZoom,
  onSnap,
  onClose,
}: Props) {
  return (
    <div
      className="glass-strong animate-in"
      style={{
        position: 'fixed',
        bottom: 84,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(520px, calc(100vw - 24px))',
        borderRadius: 24,
        padding: 15,
        zIndex: 44,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Couple Photo Moment 📸</div>
        <button className="icon-chip" onClick={onClose}><X size={13} /></button>
      </div>

      {/* Pose selector */}
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {POSES.map((p) => (
          <button
            key={p.id}
            className={`icon-chip ${pose === p.id ? 'active' : ''}`}
            style={{ fontSize: 11.5 }}
            onClick={() => onChangePose(p.id)}
          >
            {p.emoji} {p.label}
          </button>
        ))}
      </div>

      {/* Lighting / Backdrop mood */}
      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
        {LIGHTS.map((l) => (
          <button
            key={l.id}
            className={`icon-chip ${lighting === l.id ? 'active' : ''}`}
            style={{ fontSize: 11.5 }}
            onClick={() => onChangeLighting(l.id)}
          >
            {l.emoji} {l.label}
          </button>
        ))}
      </div>

      {/* Camera framing zoom */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Framing</span>
        <input
          type="range"
          min={2.6}
          max={8.2}
          step={0.2}
          value={zoom}
          onChange={(e) => onChangeZoom(Number(e.target.value))}
          style={{ flex: 1 }}
        />
        <button className="btn-primary" style={{ padding: '9px 18px', fontSize: 13 }} onClick={onSnap}>
          <Camera size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Snap Photo!
        </button>
      </div>
    </div>
  );
}
