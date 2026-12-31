import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { X, Sparkles, Check } from 'lucide-react';
import * as THREE from 'three';
import {
  EYE_COLORS,
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_TONES,
  type AccessoryType,
  type AvatarProfile,
  type HairStyle,
  type OutfitStyle,
} from '../types';
import { StylizedAvatar } from '../scene/Avatar';

interface Props {
  profile: AvatarProfile;
  onChange: (p: AvatarProfile) => void;
  onClose: () => void;
}

function Turntable({ profile }: { profile: AvatarProfile }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.55) * 0.65;
    }
  });
  return (
    <group ref={ref} position={[0, -0.95, 0]}>
      <StylizedAvatar profile={profile} showNameTag={false} scale={1.12} anim="idle" />
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.0, 32]} />
        <meshStandardMaterial color="#3b1e63" emissive="#a855f7" emissiveIntensity={0.45} />
      </mesh>
    </group>
  );
}

const HAIR_OPTIONS: Array<{ id: HairStyle; label: string }> = [
  { id: 'long', label: 'Long Wavy' },
  { id: 'bob', label: 'Bob Cut' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'buns', label: 'Twin Buns' },
  { id: 'quiff', label: 'Quiff' },
  { id: 'fringe', label: 'Soft Fringe' },
];

const OUTFIT_OPTIONS: Array<{ id: OutfitStyle; label: string }> = [
  { id: 'dress', label: 'Star Dress' },
  { id: 'gown', label: 'Gown' },
  { id: 'hoodie', label: 'Cozy Hoodie' },
  { id: 'jacket', label: 'Jacket' },
  { id: 'suit', label: 'Velvet Suit' },
  { id: 'shirt', label: 'Island Shirt' },
];

const ACCESSORY_OPTIONS: Array<{ id: AccessoryType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'flowercrown', label: 'Flowers' },
  { id: 'halo', label: 'Halo' },
  { id: 'catears', label: 'Cat Ears' },
  { id: 'heartglasses', label: 'Glasses' },
  { id: 'bow', label: 'Bow' },
  { id: 'partyhat', label: '2027 Hat' },
  { id: 'crown', label: 'Crown' },
];

export function AvatarCustomizer({ profile, onChange, onClose }: Props) {
  const set = <K extends keyof AvatarProfile>(key: K, val: AvatarProfile[K]) => {
    onChange({ ...profile, [key]: val });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-strong animate-in"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(920px, 96vw)',
          maxHeight: '90vh',
          borderRadius: 28,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          overflow: 'hidden',
        }}
      >
        {/* Left: Live 3D Avatar Preview */}
        <div
          style={{
            position: 'relative',
            minHeight: 310,
            background: 'radial-gradient(circle at 50% 35%, #3b1c6d 0%, #120b2d 78%)',
          }}
        >
          <Canvas camera={{ fov: 36, position: [0, 0.75, 4.1] }}>
            <ambientLight intensity={0.85} />
            <directionalLight position={[3, 4, 5]} intensity={1.8} color="#fff1f5" />
            <pointLight position={[-3, 2, -2]} intensity={3.5} color="#c084fc" />
            <pointLight position={[3, 1, 2]} intensity={2.5} color="#ffd166" />
            <Turntable profile={profile} />
          </Canvas>
          <div
            style={{
              position: 'absolute',
              bottom: 14,
              left: 0,
              right: 0,
              textAlign: 'center',
              fontSize: 13,
              color: 'rgba(255,255,255,0.75)',
            }}
          >
            <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 5, color: '#ffd166' }} />
            Live 3D Preview • <strong>{profile.name || 'Love'}</strong>
          </div>
        </div>

        {/* Right: Controls */}
        <div
          className="scroll-thin"
          style={{
            padding: 22,
            overflowY: 'auto',
            maxHeight: '88vh',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 22 }} className="font-serif">
                Customize Your Avatar ✨
              </h2>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Changes sync instantly with your partner
              </div>
            </div>
            <button className="icon-chip" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>

          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Display Name
            </label>
            <input
              className="field-input"
              maxLength={18}
              value={profile.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Your cute name"
            />
          </div>

          {/* Style silhouette */}
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Proportions
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['feminine', 'masculine', 'neutral'] as const).map((bt) => (
                <button
                  key={bt}
                  className={`icon-chip ${profile.bodyType === bt ? 'active' : ''}`}
                  style={{ flex: 1, textTransform: 'capitalize' }}
                  onClick={() => set('bodyType', bt)}
                >
                  {bt}
                </button>
              ))}
            </div>
          </div>

          {/* Skin tone */}
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Skin Tone
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SKIN_TONES.map((c) => (
                <button
                  key={c}
                  onClick={() => set('skinTone', c)}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: c,
                    border: profile.skinTone === c ? '3px solid #ffd166' : '2px solid rgba(255,255,255,0.2)',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Hairstyle */}
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Hairstyle
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {HAIR_OPTIONS.map((h) => (
                <button
                  key={h.id}
                  className={`icon-chip ${profile.hairStyle === h.id ? 'active' : ''}`}
                  onClick={() => set('hairStyle', h.id)}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          {/* Hair color */}
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Hair Colour
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {HAIR_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => set('hairColor', c)}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: c,
                    border: profile.hairColor === c ? '3px solid #ff6fa5' : '2px solid rgba(255,255,255,0.22)',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Eye color */}
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Eye Colour
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {EYE_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => set('eyeColor', c)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: c,
                    border: profile.eyeColor === c ? '3px solid #67e8f9' : '2px solid rgba(255,255,255,0.2)',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Outfit */}
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Outfit
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {OUTFIT_OPTIONS.map((o) => (
                <button
                  key={o.id}
                  className={`icon-chip ${profile.outfitStyle === o.id ? 'active' : ''}`}
                  onClick={() => set('outfitStyle', o.id)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* Outfit color */}
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Outfit Colour
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {OUTFIT_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => set('outfitColor', c)}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: c,
                    border: profile.outfitColor === c ? '3px solid #ffd166' : '2px solid rgba(255,255,255,0.22)',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Accessories */}
          <div>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
              Accessory
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {ACCESSORY_OPTIONS.map((acc) => (
                <button
                  key={acc.id}
                  className={`icon-chip ${profile.accessory === acc.id ? 'active' : ''}`}
                  onClick={() => set('accessory', acc.id)}
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>

          <button className="btn-primary" style={{ width: '100%', marginTop: 4 }} onClick={onClose}>
            <Check size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            Save Look & Continue ❤️
          </button>
        </div>
      </div>
    </div>
  );
}
