import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getCinemaWorldLayout } from '../world/locations';
import type { CinemaState } from '../types';
import { resolveMediaUrl } from '../network/socketClient';

interface PrivateCinemaProps {
  cinema: CinemaState;
  roomToken: string;
  serverOffsetMs: number;
  localVolume: number;
  localMuted: boolean;
  onVideoElementReady?: (el: HTMLVideoElement | null) => void;
  onVideoError?: (msg: string) => void;
  onClickScreen?: () => void;
}

function createMarqueeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 1024, 192);
  bg.addColorStop(0, '#1e0b2e');
  bg.addColorStop(0.5, '#3b1047');
  bg.addColorStop(1, '#1c0d30');
  ctx.fillStyle = bg;
  ctx.roundRect(10, 10, 1004, 172, 28);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffd166';
  ctx.roundRect(16, 16, 992, 160, 24);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = '#ff6fa5';
  ctx.shadowBlur = 28;
  ctx.font = '700 66px "Playfair Display", serif';
  ctx.fillStyle = '#fff5f9';
  ctx.fillText('Movie Night – Just You & Me ♥', 512, 96);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawDefaultMovieReel(canvas: HTMLCanvasElement, t: number, playing: boolean) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0f0a2b');
  grad.addColorStop(0.5, '#2b134a');
  grad.addColorStop(1, '#131d47');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Drifting dreamy bokeh / stars
  for (let i = 0; i < 36; i++) {
    const px = ((i * 97 + t * (playing ? 18 : 2) * (1 + (i % 3) * 0.25)) % (w + 40)) - 20;
    const py = ((i * 53 + Math.sin(t * 0.7 + i) * 26) % h + h) % h;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(255,209,102,0.38)' : i % 2 === 0 ? 'rgba(255,111,165,0.35)' : 'rgba(103,232,249,0.28)';
    ctx.beginPath();
    ctx.arc(px, py, 3 + (i % 5) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Romantic pulsing heart centerpiece
  const pulse = 1 + Math.sin(t * (playing ? 2.4 : 0.6)) * 0.08;
  ctx.save();
  ctx.translate(w / 2, h / 2 - 22);
  ctx.scale(pulse, pulse);
  ctx.font = '86px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff4d6d';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#ff6fa5';
  ctx.fillText('♥', 0, 0);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = '700 42px "Playfair Display", serif';
  ctx.fillStyle = '#fff5f9';
  ctx.fillText('Our Private Cinema', w / 2, h / 2 + 64);
  ctx.font = '500 22px Outfit, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(
    playing ? 'Upload an MP4/WebM or paste an authorized video link below 🎬' : 'PAUSED — Tap Play to resume',
    w / 2,
    h / 2 + 108
  );
}

export function PrivateCinema({
  cinema,
  roomToken,
  serverOffsetMs,
  localVolume,
  localMuted,
  onVideoElementReady,
  onVideoError,
  onClickScreen,
}: PrivateCinemaProps) {
  const layout = useMemo(() => getCinemaWorldLayout(), []);
  const marqueeTex = useMemo(() => createMarqueeTexture(), []);
  const screenLightRef = useRef<THREE.PointLight>(null);
  const rainRef = useRef<THREE.Points>(null);

  // Built-in animated movie reel canvas texture (always active & playable even without uploading!)
  const { reelCanvas, reelTex } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 540;
    drawDefaultMovieReel(c, 0, true);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { reelCanvas: c, reelTex: tex };
  }, []);

  // Real HTML5 <video> element + THREE.VideoTexture when an upload or authorized URL is selected
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);
  const [videoTex, setVideoTex] = useState<THREE.VideoTexture | null>(null);
  const activeUrl = useMemo(
    () => (cinema.kind !== 'reel' && cinema.url ? resolveMediaUrl(cinema.url, cinema.kind === 'upload' ? roomToken : undefined) : ''),
    [cinema.kind, cinema.url, roomToken]
  );

  useEffect(() => {
    if (!activeUrl) {
      setVideoEl(null);
      setVideoTex(null);
      onVideoElementReady?.(null);
      return;
    }

    const vid = document.createElement('video');
    vid.src = activeUrl;
    vid.crossOrigin = 'anonymous';
    vid.playsInline = true;
    vid.preload = 'metadata';
    vid.loop = true;
    vid.volume = localMuted ? 0 : localVolume;
    vid.muted = localMuted;

    const handleErr = () => {
      onVideoError?.('This video source cannot be played on the 3D screen (check CORS or MP4/WebM format).');
    };
    vid.addEventListener('error', handleErr);

    const tex = new THREE.VideoTexture(vid);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;

    setVideoEl(vid);
    setVideoTex(tex);
    onVideoElementReady?.(vid);

    return () => {
      vid.removeEventListener('error', handleErr);
      vid.pause();
      vid.src = '';
      tex.dispose();
      onVideoElementReady?.(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUrl]);

  // Keep independent local volume/mute synced without touching partner's device!
  useEffect(() => {
    if (videoEl) {
      videoEl.volume = localMuted ? 0 : Math.max(0, Math.min(1, localVolume));
      videoEl.muted = localMuted;
    }
  }, [videoEl, localVolume, localMuted]);

  // Synchronize playback position & play/pause state with server authority
  useEffect(() => {
    if (!videoEl) return;
    const serverNow = Date.now() + serverOffsetMs;
    const targetPos = cinema.playing
      ? Math.max(0, cinema.positionSec + (serverNow - cinema.updatedAt) / 1000)
      : Math.max(0, cinema.positionSec);

    if (Math.abs(videoEl.currentTime - targetPos) > 1.6) {
      try {
        if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
          videoEl.currentTime = targetPos % videoEl.duration;
        } else {
          videoEl.currentTime = targetPos;
        }
      } catch {
        // video metadata still loading
      }
    }

    if (cinema.playing) {
      void videoEl.play().catch(() => {
        // mobile autoplay policy may require one user tap
      });
    } else {
      videoEl.pause();
    }
  }, [videoEl, cinema.playing, cinema.positionSec, cinema.updatedAt, serverOffsetMs]);

  // Gentle outdoor rain particle geometry
  const rainGeo = useMemo(() => {
    const count = 260;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = Math.random() * 10;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => () => {
    marqueeTex.dispose();
    reelTex.dispose();
    rainGeo.dispose();
  }, [marqueeTex, reelTex, rainGeo]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (cinema.kind === 'reel' || !videoTex) {
      drawDefaultMovieReel(reelCanvas, t, cinema.playing);
      reelTex.needsUpdate = true;
    }
    if (screenLightRef.current) {
      const base = cinema.lightsDimmed ? 11.5 : 8.0;
      screenLightRef.current.intensity = base + Math.sin(t * 2.1) * 1.4;
    }
    if (rainRef.current && cinema.rainAmbience && cinema.environment === 'outdoor') {
      const attr = rainRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - delta * 11;
        if (y < 0.2) y = 9.5;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  });

  const isIndoor = cinema.environment === 'indoor';
  const screenTex = videoTex && cinema.kind !== 'reel' ? videoTex : reelTex;

  return (
    <group position={[layout.cx, layout.cy, layout.cz]}>
      {/* Raised cinema lounge deck */}
      <mesh position={[0, 0.1, 0.4]} receiveShadow castShadow>
        <boxGeometry args={[12.5, 0.2, 9.8]} />
        <meshStandardMaterial color={isIndoor ? '#241226' : '#2c1e3e'} roughness={0.72} />
      </mesh>
      {/* Plush velvet carpet in front of sofa */}
      <mesh position={[0, 0.21, 0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[7.8, 5.4]} />
        <meshStandardMaterial color={isIndoor ? '#4c1632' : '#3a1c52'} roughness={0.96} />
      </mesh>

      {/* Cozy Indoor Screening Room Walls & Ceiling (only visible when switched to Indoor!) */}
      {isIndoor && (
        <group>
          <mesh position={[-6.1, 3.2, 0.4]} receiveShadow>
            <boxGeometry args={[0.3, 6.2, 9.8]} />
            <meshStandardMaterial color="#1b0e24" roughness={0.85} />
          </mesh>
          <mesh position={[6.1, 3.2, 0.4]} receiveShadow>
            <boxGeometry args={[0.3, 6.2, 9.8]} />
            <meshStandardMaterial color="#1b0e24" roughness={0.85} />
          </mesh>
          <mesh position={[0, 3.2, -4.35]}>
            <boxGeometry args={[12.5, 6.2, 0.3]} />
            <meshStandardMaterial color="#160a21" roughness={0.85} />
          </mesh>
          <mesh position={[0, 6.25, 0.4]}>
            <boxGeometry args={[12.5, 0.25, 9.8]} />
            <meshStandardMaterial color="#12091d" roughness={0.9} />
          </mesh>
          {/* Draped velvet curtains framing the screen */}
          {[-4.35, 4.35].map((cx, i) => (
            <mesh key={i} position={[cx, 3.0, -3.4]}>
              <cylinderGeometry args={[0.45, 0.58, 5.2, 12]} />
              <meshStandardMaterial color="#7f1d3e" roughness={0.88} />
            </mesh>
          ))}
        </group>
      )}

      {/* Outdoor wooden screen truss pillars */}
      {[-4.1, 4.1].map((px, i) => (
        <mesh key={i} position={[px, 2.7, -3.65]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 5.4, 10]} />
          <meshStandardMaterial color="#3c2640" roughness={0.65} />
        </mesh>
      ))}

      {/* Marquee Sign: "Movie Night – Just You & Me ♥" */}
      <group position={[0, 5.75, -3.45]}>
        <mesh>
          <boxGeometry args={[7.4, 1.35, 0.22]} />
          <meshStandardMaterial color="#1b0c2b" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.12]}>
          <planeGeometry args={[7.1, 1.2]} />
          <meshBasicMaterial map={marqueeTex} />
        </mesh>
      </group>

      {/* HUGE Cinema Video Screen (Clickable for controls) */}
      <group
        position={[0, 2.9, -3.55]}
        onClick={(e) => {
          e.stopPropagation();
          onClickScreen?.();
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[7.9, 4.55, 0.2]} />
          <meshStandardMaterial color="#0f0a1c" metalness={0.5} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 0.115]}>
          <planeGeometry args={[7.5, 4.22]} />
          <meshBasicMaterial map={screenTex} toneMapped={false} />
        </mesh>

        {/* Colorful Celebration Balloons Garland framing Screen (matching the reel!) */}
        {[
          [-4.0, 2.25, '#ff4d6d'],
          [-3.4, 2.4, '#ffd166'],
          [-2.6, 2.42, '#4ade80'],
          [-1.6, 2.45, '#ff6fa5'],
          [1.6, 2.45, '#67e8f9'],
          [2.6, 2.42, '#ffd166'],
          [3.4, 2.4, '#c084fc'],
          [4.0, 2.25, '#ff4d6d'],
          [-4.1, 1.4, '#fb923c'],
          [-4.1, 0.5, '#67e8f9'],
          [4.1, 1.4, '#ff6fa5'],
          [4.1, 0.5, '#4ade80'],
        ].map(([bx, by, col], i) => (
          <mesh key={i} position={[Number(bx), Number(by), 0.16]}>
            <sphereGeometry args={[0.26, 10, 10]} />
            <meshStandardMaterial color={String(col)} emissive={String(col)} emissiveIntensity={0.4} roughness={0.28} />
          </mesh>
        ))}

        {/* Twin Tall Studio Speaker Towers flanking Cinema Screen */}
        {[-4.55, 4.55].map((sx, i) => (
          <group key={i} position={[sx, -0.7, 0.25]}>
            <mesh castShadow>
              <boxGeometry args={[1.05, 3.1, 0.78]} />
              <meshStandardMaterial color="#181129" roughness={0.42} />
            </mesh>
            {[0.72, -0.25, -1.0].map((sy, j) => (
              <mesh key={j} position={[0, sy, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.3, 0.3, 0.05, 16]} />
                <meshStandardMaterial color="#2a2248" emissive={j === 0 ? '#ffd166' : '#ff6fa5'} emissiveIntensity={0.8} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Soft cinematic screen bounce light illuminating the couple on the sofa! */}
      <pointLight
        ref={screenLightRef}
        position={[0, 2.8, -1.6]}
        color="#c8b6ff"
        intensity={cinema.lightsDimmed ? 11.5 : 8}
        distance={16}
        decay={1.6}
      />

      {/* Ambient decorative lights (dim automatically when movie lights are dimmed!) */}
      {!cinema.lightsDimmed && (
        <>
          <pointLight position={[-4.5, 2.6, 2.0]} color="#ffd166" intensity={5} distance={10} decay={2} />
          <pointLight position={[4.5, 2.6, 2.0]} color="#ff6fa5" intensity={5} distance={10} decay={2} />
        </>
      )}

      {/* Comfortable Two-Person Couple Sofa (facing screen at -Z) */}
      <group position={[0, 0.2, 2.1]}>
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 0.48, 1.15]} />
          <meshStandardMaterial color="#581c5b" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.72, 0.44]} castShadow>
          <boxGeometry args={[2.8, 0.78, 0.28]} />
          <meshStandardMaterial color="#4a154d" roughness={0.88} />
        </mesh>
        {/* Armrests */}
        {[-1.32, 1.32].map((ax, i) => (
          <mesh key={i} position={[ax, 0.56, 0]} castShadow>
            <boxGeometry args={[0.26, 0.48, 1.15]} />
            <meshStandardMaterial color="#4a154d" roughness={0.88} />
          </mesh>
        ))}
        {/* Cozy throw blanket & cushions */}
        <mesh position={[-0.75, 0.56, 0.22]} scale={[1.1, 0.55, 0.7]}>
          <sphereGeometry args={[0.3, 10, 8]} />
          <meshStandardMaterial color="#ff6fa5" roughness={0.9} />
        </mesh>
        <mesh position={[0.75, 0.56, 0.22]} scale={[1.1, 0.55, 0.7]}>
          <sphereGeometry args={[0.3, 10, 8]} />
          <meshStandardMaterial color="#ffd166" roughness={0.9} />
        </mesh>
      </group>

      {/* Cozy Bean Bags flanking sofa */}
      {[
        { pos: [-2.65, 0.48, 1.25] as [number, number, number], col: '#a855f7' },
        { pos: [2.65, 0.48, 1.25] as [number, number, number], col: '#ff6fa5' },
      ].map((bb, i) => (
        <mesh key={i} position={bb.pos} scale={[1.15, 0.72, 1.1]} castShadow>
          <sphereGeometry args={[0.62, 14, 12]} />
          <meshStandardMaterial color={bb.col} roughness={0.92} />
        </mesh>
      ))}

      {/* Low snack table with Popcorn Bucket & Drinks */}
      <group position={[0, 0.2, 0.55]}>
        <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.65, 0.14, 0.85]} />
          <meshStandardMaterial color="#3c2623" roughness={0.6} />
        </mesh>
        {/* Popcorn bucket */}
        <mesh position={[0, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.15, 0.36, 12]} />
          <meshStandardMaterial color="#ff4d6d" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.68, 0]}>
          <sphereGeometry args={[0.19, 10, 8]} />
          <meshStandardMaterial color="#fef08a" roughness={0.9} />
        </mesh>
        {/* Two glowing drinks */}
        {[-0.48, 0.48].map((dx, i) => (
          <mesh key={i} position={[dx, 0.46, 0.05]}>
            <cylinderGeometry args={[0.08, 0.065, 0.3, 10]} />
            <meshStandardMaterial color={i === 0 ? '#38bdf8' : '#f472b6'} emissive={i === 0 ? '#38bdf8' : '#f472b6'} emissiveIntensity={0.45} />
          </mesh>
        ))}
      </group>

      {/* Optional soft falling rain particles for Outdoor Cinema */}
      {!isIndoor && cinema.rainAmbience && (
        <points ref={rainRef} geometry={rainGeo}>
          <pointsMaterial color="#a5f3fc" size={0.14} transparent opacity={0.55} />
        </points>
      )}
    </group>
  );
}
