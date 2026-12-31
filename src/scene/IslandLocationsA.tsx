import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../world/locations';
import {
  createNewYearSignTexture,
  createWoodTexture,
  drawCountdownCanvas,
} from './textures';

interface StageProps {
  countdownTarget: number;
  serverOffsetMs: number;
  celebrating: boolean;
}

export function NewYearStage({ countdownTarget, serverOffsetMs, celebrating }: StageProps) {
  const y = getTerrainHeight(0, -10);
  const signTex = useMemo(() => createNewYearSignTexture(), []);
  const woodTex = useMemo(() => createWoodTexture('#3a2347', '#261433'), []);

  const { clockCanvas, clockTex } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 176;
    drawCountdownCanvas(c, 3600000, false);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { clockCanvas: c, clockTex: tex };
  }, []);

  const beamLeftRef = useRef<THREE.Mesh>(null);
  const beamRightRef = useRef<THREE.Mesh>(null);
  const balloonsRef = useRef<THREE.Group>(null);
  const lastSecRef = useRef<number>(-999);

  useEffect(() => {
    return () => {
      signTex.dispose();
      clockTex.dispose();
      woodTex.dispose();
    };
  }, [signTex, clockTex, woodTex]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const nowServer = Date.now() + serverOffsetMs;
    const remaining = Math.max(0, countdownTarget - nowServer);
    const secKey = Math.floor(remaining / 1000);
    if (secKey !== lastSecRef.current) {
      lastSecRef.current = secKey;
      drawCountdownCanvas(clockCanvas, remaining, celebrating || remaining === 0);
      clockTex.needsUpdate = true;
    }

    if (beamLeftRef.current) {
      beamLeftRef.current.rotation.z = Math.sin(t * 0.9) * (celebrating ? 0.55 : 0.32);
    }
    if (beamRightRef.current) {
      beamRightRef.current.rotation.z = -Math.sin(t * 0.85 + 0.7) * (celebrating ? 0.55 : 0.32);
    }
    if (balloonsRef.current) {
      balloonsRef.current.children.forEach((child, i) => {
        child.position.y = child.userData.baseY + Math.sin(t * 1.4 + i) * 0.25;
      });
    }
  });

  const balloons = useMemo(
    () => [
      { x: -6.2, y: 4.5, z: -1.5, c: '#ffd166' },
      { x: -5.4, y: 5.4, z: -1.9, c: '#ff6fa5' },
      { x: -6.8, y: 3.9, z: -0.9, c: '#c084fc' },
      { x: 6.2, y: 4.6, z: -1.5, c: '#ffd166' },
      { x: 5.5, y: 5.5, z: -1.9, c: '#67e8f9' },
      { x: 6.8, y: 4.0, z: -0.9, c: '#ff4d6d' },
    ],
    []
  );

  return (
    <group position={[0, y, -10]}>
      {/* Raised stage platform */}
      <mesh position={[0, 0.35, 0]} receiveShadow castShadow>
        <boxGeometry args={[14.5, 0.7, 7.6]} />
        <meshStandardMaterial map={woodTex} roughness={0.45} metalness={0.25} />
      </mesh>
      {/* Glowing stage front trim */}
      <mesh position={[0, 0.68, 3.82]}>
        <boxGeometry args={[14.5, 0.14, 0.12]} />
        <meshStandardMaterial color="#ffd166" emissive="#ffd166" emissiveIntensity={2.0} />
      </mesh>
      {/* Stage steps */}
      <mesh position={[0, 0.18, 4.2]} receiveShadow>
        <boxGeometry args={[5.8, 0.36, 0.9]} />
        <meshStandardMaterial color="#3c2352" roughness={0.5} />
      </mesh>

      {/* Ornate golden side pillars */}
      {[-6.5, 6.5].map((px, i) => (
        <group key={i} position={[px, 0.7, -2.5]}>
          <mesh position={[0, 4.1, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.32, 8.2, 12]} />
            <meshStandardMaterial color="#ffd166" metalness={0.75} roughness={0.22} emissive="#f59e0b" emissiveIntensity={0.28} />
          </mesh>
          <mesh position={[0, 8.35, 0]}>
            <octahedronGeometry args={[0.52, 0]} />
            <meshStandardMaterial color="#fff8d6" emissive="#ffd166" emissiveIntensity={2.4} />
          </mesh>
        </group>
      ))}

      {/* Giant illuminated HAPPY NEW YEAR 2027 Sign */}
      <group position={[0, 6.2, -2.5]}>
        <mesh castShadow>
          <boxGeometry args={[13.2, 4.95, 0.35]} />
          <meshStandardMaterial color="#1a0f38" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.19]}>
          <planeGeometry args={[12.8, 4.65]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
        {/* Back glow rim */}
        <mesh position={[0, 0, -0.19]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[12.8, 4.65]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
      </group>

      {/* Live synchronized digital countdown clock */}
      <group position={[0, 2.75, -2.25]}>
        <mesh castShadow>
          <boxGeometry args={[7.4, 1.85, 0.3]} />
          <meshStandardMaterial color="#120928" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.16]}>
          <planeGeometry args={[7.1, 1.62]} />
          <meshBasicMaterial map={clockTex} />
        </mesh>
      </group>

      {/* Sweeping volumetric-feel spotlight cones */}
      <mesh ref={beamLeftRef} position={[-5.4, 6.5, 2.4]}>
        <coneGeometry args={[2.6, 13, 16, 1, true]} />
        <meshBasicMaterial
          color="#ff6fa5"
          transparent
          opacity={celebrating ? 0.18 : 0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={beamRightRef} position={[5.4, 6.5, 2.4]}>
        <coneGeometry args={[2.6, 13, 16, 1, true]} />
        <meshBasicMaterial
          color="#67e8f9"
          transparent
          opacity={celebrating ? 0.18 : 0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Golden & pink celebration balloons */}
      <group ref={balloonsRef}>
        {balloons.map((b, i) => (
          <group key={i} position={[b.x, b.y, b.z]} userData={{ baseY: b.y }}>
            <mesh>
              <sphereGeometry args={[0.52, 16, 14]} />
              <meshStandardMaterial color={b.c} emissive={b.c} emissiveIntensity={0.45} metalness={0.65} roughness={0.18} />
            </mesh>
            <mesh position={[0, -1.6, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 2.4, 4]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.45} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Warm stage illumination */}
      <pointLight position={[0, 6.5, 2.5]} color="#ffd166" intensity={celebrating ? 16 : 9} distance={24} decay={1.6} />
      <pointLight position={[-5, 4, 2]} color="#ff6fa5" intensity={7} distance={16} decay={2} />
      <pointLight position={[5, 4, 2]} color="#c084fc" intensity={7} distance={16} decay={2} />
    </group>
  );
}

export function DanceFloor({ celebrating }: { celebrating: boolean }) {
  const y = getTerrainHeight(0, 2.5);
  const tilesRef = useRef<THREE.Group>(null);
  const discoRef = useRef<THREE.Mesh>(null);
  const palette = useMemo(
    () => ['#ff6fa5', '#c084fc', '#67e8f9', '#ffd166', '#f472b6', '#818cf8'],
    []
  );

  const tiles = useMemo(() => {
    const arr = [];
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = -3; iz <= 3; iz++) {
        arr.push({ x: ix * 1.12, z: iz * 1.12, id: (ix + 3) * 7 + (iz + 3) });
      }
    }
    return arr;
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const speed = celebrating ? 5.2 : 2.6;
    if (tilesRef.current) {
      tilesRef.current.children.forEach((child, idx) => {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const wave = Math.sin(t * speed + (idx % 7) * 0.7 + Math.floor(idx / 7) * 0.7);
        const colorIdx = (Math.floor(t * (celebrating ? 3 : 1.2)) + idx) % palette.length;
        mat.emissive.set(palette[colorIdx]);
        mat.emissiveIntensity = wave > 0 ? 0.65 + wave * 0.75 : 0.16;
      });
    }
    if (discoRef.current) {
      discoRef.current.rotation.y = t * 0.85;
    }
  });

  return (
    <group position={[0, y + 0.04, 2.5]}>
      {/* Border frame */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[8.5, 0.08, 8.5]} />
        <meshStandardMaterial color="#1e153d" metalness={0.5} roughness={0.35} />
      </mesh>
      <group ref={tilesRef}>
        {tiles.map((t) => (
          <mesh key={t.id} position={[t.x, 0.08, t.z]} receiveShadow>
            <boxGeometry args={[1.0, 0.06, 1.0]} />
            <meshStandardMaterial color="#2a1f52" emissive="#c084fc" emissiveIntensity={0.4} roughness={0.22} metalness={0.35} />
          </mesh>
        ))}
      </group>

      {/* Corner neon light posts & mirror ball arch */}
      {[
        [-4.2, -4.2],
        [4.2, -4.2],
        [-4.2, 4.2],
        [4.2, 4.2],
      ].map(([px, pz], i) => (
        <group key={i} position={[px, 0, pz]}>
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 4.4, 8]} />
            <meshStandardMaterial color="#281d4d" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 4.45, 0]}>
            <sphereGeometry args={[0.2, 10, 10]} />
            <meshStandardMaterial color="#fff" emissive={i % 2 === 0 ? '#ff6fa5' : '#67e8f9'} emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}
      {/* Floating spinning disco mirror ball */}
      <mesh ref={discoRef} position={[0, 5.1, 0]}>
        <icosahedronGeometry args={[0.62, 1]} />
        <meshStandardMaterial color="#f8fafc" metalness={0.95} roughness={0.1} emissive="#e879f9" emissiveIntensity={0.35} />
      </mesh>
      <pointLight position={[0, 4.8, 0]} color="#e879f9" intensity={8} distance={14} decay={2} />
    </group>
  );
}

export function RomanticBeach() {
  const y = getTerrainHeight(0, 22);
  const lanternsRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (lanternsRef.current) {
      lanternsRef.current.children.forEach((child, i) => {
        child.position.y = 0.14 + Math.sin(t * 1.4 + i * 1.3) * 0.08;
        child.rotation.y = t * 0.25 + i;
      });
    }
  });

  return (
    <group position={[0, y, 22]}>
      {/* Glowing Heart Driftwood Arch facing ocean */}
      <group position={[0, 0, 2.8]}>
        <mesh position={[-1.4, 1.5, 0]} rotation={[0, 0, -0.35]} castShadow>
          <torusGeometry args={[1.9, 0.18, 10, 26, Math.PI * 1.1]} />
          <meshStandardMaterial color="#7b5246" emissive="#ff7aa8" emissiveIntensity={0.35} roughness={0.8} />
        </mesh>
        <mesh position={[1.4, 1.5, 0]} rotation={[0, Math.PI, -0.35]} castShadow>
          <torusGeometry args={[1.9, 0.18, 10, 26, Math.PI * 1.1]} />
          <meshStandardMaterial color="#7b5246" emissive="#ffd166" emissiveIntensity={0.35} roughness={0.8} />
        </mesh>
        {/* Glowing neon heart inside arch apex */}
        <mesh position={[0, 3.1, 0]}>
          <octahedronGeometry args={[0.38, 1]} />
          <meshStandardMaterial color="#ffb3d1" emissive="#ff4d6d" emissiveIntensity={2.2} />
        </mesh>
      </group>

      {/* Cozy picnic blanket & pillows */}
      <mesh position={[0, 0.06, -1.2]} rotation={[-Math.PI / 2, 0, 0.12]} receiveShadow>
        <planeGeometry args={[4.2, 3.2]} />
        <meshStandardMaterial color="#6d285c" roughness={0.92} />
      </mesh>
      {[
        [-1.1, -1.5, '#ff7aa8'],
        [1.1, -1.5, '#ffd166'],
        [0, -2.0, '#c084fc'],
      ].map(([px, pz, c], i) => (
        <mesh key={i} position={[Number(px), 0.22, Number(pz)]} scale={[1.2, 0.45, 0.85]} castShadow>
          <sphereGeometry args={[0.45, 12, 10]} />
          <meshStandardMaterial color={String(c)} roughness={0.8} />
        </mesh>
      ))}
      <pointLight position={[0, 1.2, -1]} color="#ff99c2" intensity={4.5} distance={10} decay={2} />

      {/* Floating glowing paper lanterns drifting on moonlit water */}
      <group ref={lanternsRef} position={[0, -y, 11]}>
        {[
          [-5.5, 0.15, -1.2],
          [-2.2, 0.15, 2.4],
          [1.6, 0.15, 0.8],
          [4.8, 0.15, 3.2],
          [-0.4, 0.15, 4.8],
          [6.5, 0.15, -0.5],
        ].map(([lx, ly, lz], i) => (
          <group key={i} position={[lx, ly, lz]}>
            <mesh>
              <cylinderGeometry args={[0.26, 0.22, 0.42, 8]} />
              <meshStandardMaterial color="#fff7cc" emissive={i % 2 === 0 ? '#ffd166' : '#ff7aa8'} emissiveIntensity={1.8} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

export function CoupleHouse() {
  const y = getTerrainHeight(-16, 3);
  const woodTex = useMemo(() => createWoodTexture('#6b4436', '#45281e'), []);

  useEffect(() => () => woodTex.dispose(), [woodTex]);

  return (
    <group position={[-16, y, 3]} rotation={[0, Math.PI * 0.42, 0]}>
      {/* Wooden porch deck */}
      <mesh position={[0, 0.18, 0]} receiveShadow castShadow>
        <boxGeometry args={[8.4, 0.36, 7.2]} />
        <meshStandardMaterial map={woodTex} roughness={0.7} />
      </mesh>
      {/* Back & side cozy walls (open front for full walkable view!) */}
      <mesh position={[0, 2.35, -3.1]} castShadow receiveShadow>
        <boxGeometry args={[7.4, 4.0, 0.3]} />
        <meshStandardMaterial color="#3c264a" roughness={0.75} />
      </mesh>
      <mesh position={[-3.55, 2.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.3, 4.0, 6.2]} />
        <meshStandardMaterial color="#4a2e59" roughness={0.75} />
      </mesh>
      <mesh position={[3.55, 2.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.3, 4.0, 6.2]} />
        <meshStandardMaterial color="#4a2e59" roughness={0.75} />
      </mesh>

      {/* Big glowing heart-framed window on back wall */}
      <mesh position={[0, 2.5, -2.92]}>
        <boxGeometry args={[3.2, 1.9, 0.12]} />
        <meshStandardMaterial color="#ffe4f2" emissive="#ffb3d1" emissiveIntensity={1.2} />
      </mesh>

      {/* Pitched cozy roof with fairy light trim */}
      <mesh position={[0, 5.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[6.4, 2.6, 4]} />
        <meshStandardMaterial color="#27173d" roughness={0.65} />
      </mesh>
      <mesh position={[0, 4.35, 3.15]}>
        <boxGeometry args={[7.6, 0.14, 0.14]} />
        <meshStandardMaterial color="#ffd166" emissive="#ffd166" emissiveIntensity={2.2} />
      </mesh>

      {/* Heart rug inside */}
      <mesh position={[0, 0.38, 0.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.95, 24]} />
        <meshStandardMaterial color="#c94b7d" roughness={0.95} />
      </mesh>

      {/* Cozy couple bed */}
      <group position={[-1.8, 0.38, -1.6]}>
        <mesh position={[0, 0.32, 0]} castShadow>
          <boxGeometry args={[2.6, 0.52, 2.2]} />
          <meshStandardMaterial color="#f5e6f0" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.44, 0.35]}>
          <boxGeometry args={[2.66, 0.38, 1.5]} />
          <meshStandardMaterial color="#ff6fa5" roughness={0.85} />
        </mesh>
        <mesh position={[-0.6, 0.68, -0.65]}>
          <boxGeometry args={[0.9, 0.22, 0.55]} />
          <meshStandardMaterial color="#fff" roughness={0.9} />
        </mesh>
        <mesh position={[0.6, 0.68, -0.65]}>
          <boxGeometry args={[0.9, 0.22, 0.55]} />
          <meshStandardMaterial color="#fff" roughness={0.9} />
        </mesh>
      </group>

      {/* Plush loveseat sofa */}
      <group position={[1.9, 0.38, -0.8]}>
        <mesh position={[0, 0.32, 0]} castShadow>
          <boxGeometry args={[2.2, 0.52, 1.0]} />
          <meshStandardMaterial color="#8b5cf6" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.72, -0.38]}>
          <boxGeometry args={[2.2, 0.58, 0.28]} />
          <meshStandardMaterial color="#7c3aed" roughness={0.85} />
        </mesh>
      </group>

      {/* Hanging warm pendant lamp */}
      <mesh position={[0, 3.6, 0]}>
        <sphereGeometry args={[0.35, 16, 14]} />
        <meshStandardMaterial color="#fff3d1" emissive="#ffd166" emissiveIntensity={2.2} />
      </mesh>
      <pointLight position={[0, 3.2, 0.5]} color="#ffbe82" intensity={12} distance={15} decay={1.7} />

      {/* Warm porch lamps */}
      {[-3.2, 3.2].map((lx, i) => (
        <mesh key={i} position={[lx, 2.5, 3.15]}>
          <sphereGeometry args={[0.18, 10, 10]} />
          <meshStandardMaterial color="#fff" emissive="#ffd166" emissiveIntensity={2.4} />
        </mesh>
      ))}
    </group>
  );
}

export function BonfireArea() {
  const y = getTerrainHeight(-12, 16);
  const flameRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (flameRef.current) {
      flameRef.current.children.forEach((child, i) => {
        child.scale.y = 0.85 + Math.sin(t * 7.5 + i * 2.1) * 0.28;
        child.scale.x = 0.9 + Math.cos(t * 6.2 + i) * 0.14;
      });
    }
    if (lightRef.current) {
      lightRef.current.intensity = 9.5 + Math.sin(t * 9.0) * 2.2;
    }
  });

  return (
    <group position={[-12, y, 16]}>
      {/* Stone fire ring */}
      {Array.from({ length: 10 }).map((_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.15, 0.16, Math.sin(a) * 1.15]} castShadow>
            <dodecahedronGeometry args={[0.3, 0]} />
            <meshStandardMaterial color="#47415c" roughness={0.95} />
          </mesh>
        );
      })}
      {/* Crossed logs */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.18, 0]} rotation={[0.45, (i * Math.PI) / 3, 1.35]}>
          <cylinderGeometry args={[0.14, 0.16, 1.65, 8]} />
          <meshStandardMaterial color="#4a2c20" roughness={0.9} />
        </mesh>
      ))}
      {/* Animated glowing fire cones */}
      <group ref={flameRef} position={[0, 0.35, 0]}>
        <mesh position={[0, 0.55, 0]}>
          <coneGeometry args={[0.58, 1.45, 7]} />
          <meshBasicMaterial color="#ff6b35" transparent opacity={0.9} />
        </mesh>
        <mesh position={[0.18, 0.45, 0.1]}>
          <coneGeometry args={[0.34, 1.1, 6]} />
          <meshBasicMaterial color="#ffd166" transparent opacity={0.92} />
        </mesh>
        <mesh position={[-0.16, 0.4, -0.08]}>
          <coneGeometry args={[0.3, 0.95, 6]} />
          <meshBasicMaterial color="#ff4d6d" transparent opacity={0.85} />
        </mesh>
      </group>
      <pointLight ref={lightRef} position={[0, 1.6, 0]} color="#ff9248" intensity={10} distance={14} decay={1.8} />

      {/* Cozy log benches */}
      {[0.4, 2.0, 3.6, 5.1].map((angle, i) => (
        <mesh
          key={i}
          position={[Math.cos(angle) * 3.1, 0.32, Math.sin(angle) * 3.1]}
          rotation={[0, -angle, Math.PI / 2]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.3, 0.32, 2.1, 10]} />
          <meshStandardMaterial color="#5c3a28" roughness={0.88} />
        </mesh>
      ))}
    </group>
  );
}
