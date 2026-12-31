import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { getTerrainHeight } from '../world/locations';
import type { MemoryPhoto } from '../types';
import { resolveMediaUrl } from '../network/socketClient';

// Shared ref-counted texture cache (no duplicate GPU image loads or memory bloat!)
const memoryTextureCache = new Map<string, { tex: THREE.Texture; refs: number; aspect: number }>();
const sharedLoader = new THREE.TextureLoader();
sharedLoader.setCrossOrigin('anonymous');

interface MemoriesGardenProps {
  memories: MemoryPhoto[];
  roomToken: string;
  unreadNotesCount: number;
  onOpenMemory: (photoId: string | null) => void;
  onOpenLoveNotes: () => void;
}

function createEntranceSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  const bg = ctx.createLinearGradient(0, 0, 768, 192);
  bg.addColorStop(0, '#2a153d');
  bg.addColorStop(0.5, '#421d52');
  bg.addColorStop(1, '#26123a');
  ctx.fillStyle = bg;
  ctx.roundRect(10, 10, 748, 172, 32);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffd166';
  ctx.roundRect(14, 14, 740, 164, 28);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = '#ff6fa5';
  ctx.shadowBlur = 26;
  ctx.font = '700 62px "Playfair Display", serif';
  ctx.fillStyle = '#fff5f9';
  ctx.fillText('Our Little Memories ♥', 384, 96);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlaceholderTexture(label: string, accent = '#ff6fa5'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#2a1647');
  g.addColorStop(1, '#151238');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '64px sans-serif';
  ctx.fillStyle = '#ff99c2';
  ctx.fillText('♥', 128, 108);
  ctx.font = '600 22px Outfit, sans-serif';
  ctx.fillStyle = '#fdf4ff';
  ctx.fillText(label, 128, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNoteBoardTexture(unreadCount: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3b241d';
  ctx.roundRect(8, 8, 496, 304, 22);
  ctx.fill();
  ctx.fillStyle = '#f8e9d2';
  ctx.roundRect(26, 26, 460, 268, 12);
  ctx.fill();

  // Pinned cute sticky notes
  const notes = [
    { x: 56, y: 82, w: 120, h: 98, col: '#ffd6e7', txt: 'Miss u ♥' },
    { x: 198, y: 92, w: 120, h: 98, col: '#fff1b8', txt: 'Love Notes' },
    { x: 340, y: 84, w: 118, h: 98, col: '#e0d4ff', txt: 'Tap to read' },
  ];
  notes.forEach((n, i) => {
    ctx.save();
    ctx.translate(n.x + n.w / 2, n.y + n.h / 2);
    ctx.rotate((i - 1) * 0.08);
    ctx.fillStyle = n.col;
    ctx.fillRect(-n.w / 2, -n.h / 2, n.w, n.h);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(0, -n.h / 2 + 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 18px Outfit, sans-serif';
    ctx.fillStyle = '#351b47';
    ctx.textAlign = 'center';
    ctx.fillText(n.txt, 0, 8);
    ctx.restore();
  });

  ctx.textAlign = 'center';
  ctx.font = '800 32px Outfit, sans-serif';
  ctx.fillStyle = '#4a1d54';
  ctx.fillText('OUR LOVE NOTES 💌', 256, 62);
  ctx.font = '600 22px Outfit, sans-serif';
  ctx.fillStyle = unreadCount > 0 ? '#e11d48' : '#6d4b75';
  ctx.fillText(
    unreadCount > 0 ? `${unreadCount} New Note(s) Waiting!` : 'Tap to write a note ❤️',
    256,
    248
  );

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function PhotoFrameMesh({
  memory,
  roomToken,
  position,
  rotationY = 0,
  size = [1.25, 1.05],
  style = 'stand',
  onClick,
}: {
  memory?: MemoryPhoto;
  roomToken: string;
  position: [number, number, number];
  rotationY?: number;
  size?: [number, number];
  style?: 'stand' | 'wall' | 'heart' | 'hanging';
  onClick: () => void;
}) {
  const { gl } = useThree();
  const [loadedData, setLoadedData] = useState<{ tex: THREE.Texture; aspect: number } | null>(null);
  const placeholderTex = useMemo(
    () => createPlaceholderTexture(memory ? memory.title.slice(0, 14) : 'Add Photo', style === 'heart' ? '#ff4d6d' : '#ffd166'),
    [memory?.title, style]
  );

  useEffect(() => {
    if (!memory?.url) {
      setLoadedData(null);
      return;
    }
    const url = resolveMediaUrl(memory.url, roomToken);
    const cached = memoryTextureCache.get(url);
    if (cached) {
      cached.refs++;
      setLoadedData({ tex: cached.tex, aspect: cached.aspect });
      return () => {
        cached.refs--;
        if (cached.refs <= 0) {
          cached.tex.dispose();
          memoryTextureCache.delete(url);
        }
      };
    }

    let cancelled = false;
    sharedLoader.load(
      url,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        // Preserve full sharpness at grazing angles & preserve exact natural aspect ratio
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
        tex.needsUpdate = true;

        const img = tex.image as HTMLImageElement | undefined;
        const aspect =
          img && img.naturalWidth > 0 && img.naturalHeight > 0
            ? img.naturalWidth / img.naturalHeight
            : size[0] / size[1];

        memoryTextureCache.set(url, { tex, refs: 1, aspect });
        setLoadedData({ tex, aspect });
      },
      undefined,
      () => {
        if (!cancelled) setLoadedData(null);
      }
    );

    return () => {
      cancelled = true;
      const entry = memoryTextureCache.get(url);
      if (entry) {
        entry.refs--;
        if (entry.refs <= 0) {
          entry.tex.dispose();
          memoryTextureCache.delete(url);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memory?.url, roomToken, gl]);

  useEffect(() => () => placeholderTex.dispose(), [placeholderTex]);

  const activeTex = loadedData?.tex || placeholderTex;
  // Fit photo inside frame backing using its exact natural aspect ratio (never stretches faces!)
  const maxW = size[0];
  const maxH = size[1];
  const natAspect = loadedData?.aspect || maxW / maxH;
  const frameAspect = maxW / maxH;
  const w = natAspect >= frameAspect ? maxW : maxH * natAspect;
  const h = natAspect >= frameAspect ? maxW / natAspect : maxH;
  const frameColor = style === 'heart' ? '#ff6fa5' : style === 'hanging' ? '#ffd166' : '#6c4435';

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Stand post for pathway photo stands */}
      {style === 'stand' && (
        <mesh position={[0, -0.78, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.08, 1.5, 8]} />
          <meshStandardMaterial color="#4a2e23" roughness={0.85} />
        </mesh>
      )}
      {/* Hanging ribbon string for tree ornaments */}
      {style === 'hanging' && (
        <mesh position={[0, h / 2 + 0.35, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.7, 5]} />
          <meshBasicMaterial color="#ffd166" />
        </mesh>
      )}

      {/* Glowing frame backing */}
      <mesh castShadow>
        <boxGeometry args={[w + 0.2, h + 0.2, 0.09]} />
        <meshStandardMaterial
          color={frameColor}
          emissive={style === 'heart' ? '#ff4d6d' : '#ffd166'}
          emissiveIntensity={style === 'heart' ? 0.6 : 0.24}
          roughness={0.55}
        />
      </mesh>
      {/* Photograph plane front */}
      <mesh position={[0, 0, 0.052]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={activeTex} />
      </mesh>
      {/* Photograph plane back for double-sided tree/stand visibility */}
      <mesh position={[0, 0, -0.052]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={activeTex} />
      </mesh>

      {/* Cute top heart emblem for heart frames */}
      {style === 'heart' && (
        <mesh position={[0, h / 2 + 0.2, 0.04]}>
          <octahedronGeometry args={[0.14, 0]} />
          <meshStandardMaterial color="#ffb3d1" emissive="#ff4d6d" emissiveIntensity={2.0} />
        </mesh>
      )}
    </group>
  );
}

export function MemoriesGarden({
  memories,
  roomToken,
  unreadNotesCount,
  onOpenMemory,
  onOpenLoveNotes,
}: MemoriesGardenProps) {
  const y = getTerrainHeight(11, 17);
  const badgeRef = useRef<THREE.Mesh>(null);
  const boardTex = useMemo(() => createNoteBoardTexture(unreadNotesCount), [unreadNotesCount]);
  const signTex = useMemo(() => createEntranceSignTexture(), []);
  useEffect(() => () => boardTex.dispose(), [boardTex]);
  useEffect(() => () => signTex.dispose(), [signTex]);

  useFrame((state) => {
    if (badgeRef.current) {
      const t = state.clock.elapsedTime;
      badgeRef.current.position.y = 2.68 + Math.sin(t * 3.8) * 0.14;
      badgeRef.current.rotation.y = t * 1.4;
    }
  });

  // 9 dedicated decorative frame slots throughout the garden (wall, stands, heart frames, hanging tree)
  const slots: Array<{
    pos: [number, number, number];
    ry: number;
    size: [number, number];
    style: 'stand' | 'wall' | 'heart' | 'hanging';
  }> = [
    // Romantic curved Photo Wall (3 centerpiece frames)
    { pos: [-1.75, 2.05, -2.55], ry: 0.22, size: [1.35, 1.1], style: 'wall' },
    { pos: [0, 2.15, -2.8], ry: 0, size: [1.55, 1.25], style: 'heart' },
    { pos: [1.75, 2.05, -2.55], ry: -0.22, size: [1.35, 1.1], style: 'wall' },
    // Small wooden photo stands along garden pathway
    { pos: [-3.4, 1.5, 0.2], ry: 0.8, size: [1.05, 0.88], style: 'stand' },
    { pos: [-2.8, 1.45, 2.6], ry: 1.25, size: [0.95, 0.82], style: 'stand' },
    { pos: [3.2, 1.5, 0.6], ry: -0.85, size: [1.05, 0.88], style: 'heart' },
    // Hanging photos dangling from the glowing blossom memory tree!
    { pos: [2.6, 2.45, -1.0], ry: -0.45, size: [0.78, 0.72], style: 'hanging' },
    { pos: [3.9, 2.6, -1.6], ry: -0.95, size: [0.78, 0.72], style: 'hanging' },
    { pos: [3.3, 2.35, -2.4], ry: -0.15, size: [0.78, 0.72], style: 'hanging' },
  ];

  return (
    <group position={[11, y, 17]}>
      {/* Warm wooden garden deck */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[5.2, 5.5, 0.16, 28]} />
        <meshStandardMaterial color="#372447" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[5.15, 0.05, 8, 42]} />
        <meshStandardMaterial color="#ffd166" emissive="#ffd166" emissiveIntensity={1.6} />
      </mesh>

      {/* Romantic curved Photo Wall wooden backdrop */}
      <mesh position={[0, 2.05, -2.88]} castShadow receiveShadow>
        <boxGeometry args={[5.6, 3.2, 0.2]} />
        <meshStandardMaterial color="#4e2e34" roughness={0.82} />
      </mesh>
      {/* Top fairy light garland on photo wall */}
      {[-2.2, -1.1, 0, 1.1, 2.2].map((lx, i) => (
        <mesh key={i} position={[lx, 3.72, -2.75]}>
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshStandardMaterial color="#fff8cc" emissive={i % 2 === 0 ? '#ffd166' : '#ff6fa5'} emissiveIntensity={2.5} />
        </mesh>
      ))}

      {/* Glowing Decorative Memory Blossom Tree (holds hanging photos!) */}
      <group position={[3.35, 0.1, -1.65]}>
        <mesh position={[0, 1.75, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.28, 3.5, 10]} />
          <meshStandardMaterial color="#593731" roughness={0.9} />
        </mesh>
        <mesh position={[0, 3.6, 0]}>
          <sphereGeometry args={[1.45, 14, 12]} />
          <meshStandardMaterial color="#ff99c2" emissive="#ff6fa5" emissiveIntensity={0.62} roughness={0.7} />
        </mesh>
        <mesh position={[-0.9, 3.2, 0.5]}>
          <sphereGeometry args={[0.92, 12, 10]} />
          <meshStandardMaterial color="#f9a8d4" emissive="#c084fc" emissiveIntensity={0.5} roughness={0.7} />
        </mesh>
        <mesh position={[0.85, 3.25, -0.4]}>
          <sphereGeometry args={[0.88, 12, 10]} />
          <meshStandardMaterial color="#fde68a" emissive="#fbbf24" emissiveIntensity={0.45} roughness={0.7} />
        </mesh>
      </group>

      {/* All 9 interactive couple photo frames */}
      {slots.map((slot, idx) => {
        const mem = memories[idx];
        return (
          <PhotoFrameMesh
            key={idx}
            memory={mem}
            roomToken={roomToken}
            position={slot.pos}
            rotationY={slot.ry}
            size={slot.size}
            style={slot.style}
            onClick={() => onOpenMemory(mem ? mem.id : null)}
          />
        );
      })}

      {/* Dedicated Love Notes Message Board */}
      <group
        position={[-1.4, 0.1, 3.05]}
        rotation={[0, 0.52, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onOpenLoveNotes();
        }}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh position={[-0.9, 0.85, 0]}>
          <cylinderGeometry args={[0.06, 0.08, 1.7, 8]} />
          <meshStandardMaterial color="#4a2e23" />
        </mesh>
        <mesh position={[0.9, 0.85, 0]}>
          <cylinderGeometry args={[0.06, 0.08, 1.7, 8]} />
          <meshStandardMaterial color="#4a2e23" />
        </mesh>
        <mesh position={[0, 1.65, 0]} castShadow>
          <boxGeometry args={[2.15, 1.38, 0.12]} />
          <meshStandardMaterial color="#3b241d" roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.65, 0.07]}>
          <planeGeometry args={[2.0, 1.24]} />
          <meshBasicMaterial map={boardTex} />
        </mesh>
        {/* Glowing bobbing notification above message board when partner left an unread Love Note! */}
        {unreadNotesCount > 0 && (
          <mesh ref={badgeRef} position={[0, 2.68, 0.08]}>
            <octahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial color="#ff99c2" emissive="#ff4d6d" emissiveIntensity={2.8} />
          </mesh>
        )}
      </group>

      {/* Glowing warm garden entrance arch & "Our Little Memories ♥" Sign */}
      <group position={[-0.2, 0.1, 4.7]}>
        {[-2.35, 2.35].map((px, i) => (
          <mesh key={i} position={[px, 1.85, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.13, 3.7, 8]} />
            <meshStandardMaterial color="#4e2e34" roughness={0.78} />
          </mesh>
        ))}
        <mesh position={[0, 3.65, 0]}>
          <boxGeometry args={[4.9, 1.15, 0.2]} />
          <meshStandardMaterial color="#241133" roughness={0.4} />
        </mesh>
        <mesh position={[0, 3.65, 0.11]}>
          <planeGeometry args={[4.6, 1.0]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        <mesh position={[0, 3.65, -0.11]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[4.6, 1.0]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
      </group>

      {/* Cozy romantic garden benches for sitting together */}
      {[
        { pos: [-2.4, 0.12, -0.9] as [number, number, number], ry: 0.72 },
        { pos: [1.8, 0.12, 2.3] as [number, number, number], ry: -0.7 },
      ].map((b, i) => (
        <group key={i} position={b.pos} rotation={[0, b.ry, 0]}>
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.95, 0.12, 0.62]} />
            <meshStandardMaterial color="#6c4435" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.78, -0.26]} rotation={[0.12, 0, 0]} castShadow>
            <boxGeometry args={[1.95, 0.56, 0.1]} />
            <meshStandardMaterial color="#593629" roughness={0.75} />
          </mesh>
          {[-0.75, 0.75].map((lx, j) => (
            <mesh key={j} position={[lx, 0.2, 0]}>
              <boxGeometry args={[0.1, 0.4, 0.52]} />
              <meshStandardMaterial color="#2c1d3d" metalness={0.4} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Glowing golden garden lanterns */}
      {[
        [-4.2, -1.8],
        [4.2, 1.8],
        [-3.9, 2.2],
      ].map(([lx, lz], i) => (
        <group key={i} position={[lx, 0.1, lz]}>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.05, 0.08, 1.1, 6]} />
            <meshStandardMaterial color="#2a1e3d" />
          </mesh>
          <mesh position={[0, 1.18, 0]}>
            <octahedronGeometry args={[0.18, 0]} />
            <meshStandardMaterial color="#fff8cc" emissive="#ffd166" emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}

      {/* Soft warm garden lighting */}
      <pointLight position={[0, 3.8, -0.5]} color="#ffd8b3" intensity={10} distance={16} decay={1.8} />
      <pointLight position={[2.8, 3.2, -1.2]} color="#ff99c2" intensity={6.5} distance={12} decay={2} />
    </group>
  );
}
