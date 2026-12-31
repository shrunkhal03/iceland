import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../world/locations';
import { createPhotoBackdropTexture, createWoodTexture } from './textures';

export function HeartGarden() {
  const y = getTerrainHeight(15, 7);
  const ringRef = useRef<THREE.Mesh>(null);

  const flowers = useMemo(() => {
    const arr = [];
    const colors = ['#ff6fa5', '#ffd166', '#c084fc', '#fb7185', '#67e8f9'];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const dist = 3.2 + (i % 3) * 1.45;
      arr.push({
        x: Math.cos(a) * dist,
        z: Math.sin(a) * dist,
        c: colors[i % colors.length],
        s: 0.22 + (i % 2) * 0.08,
      });
    }
    return arr;
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      const s = 0.8 + ((t * 0.55) % 1) * 1.1;
      ringRef.current.scale.set(s, s, 1);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - ((t * 0.55) % 1));
    }
  });

  return (
    <group position={[15, y, 7]}>
      {/* Central glowing fountain */}
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[1.65, 1.85, 0.6, 20]} />
        <meshStandardMaterial color="#372859" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.45, 24]} />
        <meshStandardMaterial color="#38bdf8" emissive="#67e8f9" emissiveIntensity={0.85} roughness={0.1} />
      </mesh>
      <mesh ref={ringRef} position={[0, 0.64, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.56, 24]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.45} />
      </mesh>
      {/* Heart centerpiece */}
      <mesh position={[0, 1.55, 0]}>
        <octahedronGeometry args={[0.55, 1]} />
        <meshStandardMaterial color="#ff99c2" emissive="#ff4d6d" emissiveIntensity={1.9} />
      </mesh>

      {/* Glowing neon heart pergola arch */}
      <group position={[0, 0, -3.5]}>
        {[-2.3, 2.3].map((px, i) => (
          <mesh key={i} position={[px, 1.75, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.14, 3.5, 8]} />
            <meshStandardMaterial color="#ffd166" metalness={0.5} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 3.5, 0]} rotation={[0, 0, 0]}>
          <torusGeometry args={[2.3, 0.13, 10, 32, Math.PI]} />
          <meshStandardMaterial color="#ff7aa8" emissive="#ff4d6d" emissiveIntensity={2.0} />
        </mesh>
      </group>

      {/* Glowing flower beds */}
      {flowers.map((f, i) => (
        <group key={i} position={[f.x, 0.25, f.z]}>
          <mesh position={[0, 0.22, 0]}>
            <dodecahedronGeometry args={[f.s, 0]} />
            <meshStandardMaterial color={f.c} emissive={f.c} emissiveIntensity={1.1} />
          </mesh>
          <mesh position={[0, -0.02, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.42, 6]} />
            <meshStandardMaterial color="#1f6f5b" />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 3.2, 0]} color="#ff7aa8" intensity={7} distance={15} decay={2} />
    </group>
  );
}

export function LoveBridge() {
  const woodTex = useMemo(() => createWoodTexture('#6b4156', '#3d2236'), []);
  useEffect(() => () => woodTex.dispose(), [woodTex]);

  const rainbow = ['#ff4d6d', '#fb923c', '#ffd166', '#4ade80', '#38bdf8', '#c084fc'];
  const planks = useMemo(() => {
    const arr = [];
    const count = 18;
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      const x = t * 5.6;
      const h = 1.05 + Math.cos(t * Math.PI * 0.5) * 1.45;
      arr.push({ x, y: h, rotZ: Math.sin(t * Math.PI * 0.5) * -0.26 });
    }
    return arr;
  }, []);

  return (
    <group position={[17, 0, -7]}>
      {/* Walkable curved wooden bridge deck */}
      {planks.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, 0]} rotation={[0, 0, p.rotZ]} receiveShadow castShadow>
          <boxGeometry args={[0.72, 0.16, 3.6]} />
          <meshStandardMaterial map={woodTex} roughness={0.65} />
        </mesh>
      ))}

      {/* Glowing rainbow arches flanking the bridge */}
      {[-1.78, 1.78].map((rz, sideIdx) => (
        <group key={sideIdx} position={[0, 1.05, rz]}>
          {rainbow.map((col, idx) => (
            <mesh key={idx} position={[0, idx * 0.08, 0]}>
              <torusGeometry args={[5.55 - idx * 0.08, 0.065, 8, 42, Math.PI]} />
              <meshStandardMaterial color={col} emissive={col} emissiveIntensity={1.8} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Bridge end lanterns */}
      {[
        [-5.6, -1.75],
        [-5.6, 1.75],
        [5.6, -1.75],
        [5.6, 1.75],
      ].map(([lx, lz], i) => (
        <group key={i} position={[lx, 1.05, lz]}>
          <mesh position={[0, 1.05, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 2.1, 8]} />
            <meshStandardMaterial color="#2a1f47" />
          </mesh>
          <mesh position={[0, 2.2, 0]}>
            <sphereGeometry args={[0.24, 12, 12]} />
            <meshStandardMaterial color="#fff8d6" emissive={i % 2 === 0 ? '#ffd166' : '#f472b6'} emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 4.2, 0]} color="#f472b6" intensity={8} distance={15} decay={2} />
    </group>
  );
}

export function PhotoBooth() {
  const y = getTerrainHeight(12, -18);
  const backdropTex = useMemo(() => createPhotoBackdropTexture(), []);
  useEffect(() => () => backdropTex.dispose(), [backdropTex]);

  return (
    <group position={[12, y, -18]} rotation={[0, -0.35, 0]}>
      {/* Raised glossy photo deck */}
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[6.4, 0.24, 4.2]} />
        <meshStandardMaterial color="#241342" metalness={0.45} roughness={0.28} />
      </mesh>
      {/* Back neon wall */}
      <mesh position={[0, 2.45, -1.65]} castShadow>
        <boxGeometry args={[5.4, 4.4, 0.24]} />
        <meshStandardMaterial color="#1f103d" roughness={0.35} />
      </mesh>
      <mesh position={[0, 2.45, -1.52]}>
        <planeGeometry args={[5.0, 4.0]} />
        <meshBasicMaterial map={backdropTex} />
      </mesh>
      {/* Neon glowing perimeter arch */}
      <mesh position={[0, 2.45, -1.42]}>
        <torusGeometry args={[2.55, 0.1, 10, 40, Math.PI]} />
        <meshStandardMaterial color="#ff6fa5" emissive="#ff4d6d" emissiveIntensity={2.5} />
      </mesh>
      {/* Bright selfie ring light facing booth */}
      <group position={[0, 2.1, 2.1]}>
        <mesh position={[0, -1.0, 0]}>
          <cylinderGeometry args={[0.04, 0.06, 2.0, 8]} />
          <meshStandardMaterial color="#1f2937" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh>
          <torusGeometry args={[0.42, 0.055, 10, 28]} />
          <meshStandardMaterial color="#fff" emissive="#ffe4f2" emissiveIntensity={2.4} />
        </mesh>
      </group>
      <pointLight position={[0, 2.5, 1.2]} color="#ffe4f2" intensity={8} distance={10} decay={2} />
    </group>
  );
}

export function FerrisWheel() {
  const y = getTerrainHeight(-15, -11);
  const wheelRef = useRef<THREE.Group>(null);
  const cabinColors = ['#ff4d6d', '#ffd166', '#67e8f9', '#c084fc', '#4ade80', '#fb923c', '#f472b6', '#818cf8'];

  useFrame((state) => {
    if (wheelRef.current) {
      const rot = state.clock.elapsedTime * 0.24;
      wheelRef.current.rotation.z = rot;
      // Keep gondolas hanging upright
      wheelRef.current.children.forEach((child) => {
        if (child.userData.isCabin) {
          child.rotation.z = -rot;
        }
      });
    }
  });

  return (
    <group position={[-15, y, -11]} rotation={[0, 0.65, 0]}>
      {/* Base deck */}
      <mesh position={[0, 0.16, 0]} receiveShadow>
        <boxGeometry args={[8.5, 0.32, 4.5]} />
        <meshStandardMaterial color="#251946" roughness={0.5} />
      </mesh>
      {/* A-frame support legs */}
      {[-1.3, 1.3].map((zOff, i) => (
        <group key={i} position={[0, 0.3, zOff]}>
          <mesh position={[-1.9, 4.1, 0]} rotation={[0, 0, -0.4]} castShadow>
            <cylinderGeometry args={[0.18, 0.25, 9.1, 8]} />
            <meshStandardMaterial color="#433875" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[1.9, 4.1, 0]} rotation={[0, 0, 0.4]} castShadow>
            <cylinderGeometry args={[0.18, 0.25, 9.1, 8]} />
            <meshStandardMaterial color="#433875" metalness={0.6} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Rotating illuminated wheel */}
      <group ref={wheelRef} position={[0, 8.2, 0]}>
        {[-0.65, 0.65].map((zOff, i) => (
          <mesh key={i} position={[0, 0, zOff]}>
            <torusGeometry args={[5.9, 0.14, 10, 48]} />
            <meshStandardMaterial
              color={i === 0 ? '#ff7aa8' : '#67e8f9'}
              emissive={i === 0 ? '#ff4d6d' : '#38bdf8'}
              emissiveIntensity={1.6}
            />
          </mesh>
        ))}
        {/* Spokes */}
        {Array.from({ length: 8 }).map((_, i) => (
          <mesh key={i} rotation={[0, 0, (i / 8) * Math.PI * 2]}>
            <boxGeometry args={[11.7, 0.08, 0.12]} />
            <meshStandardMaterial color="#ffd166" emissive="#ffd166" emissiveIntensity={0.65} />
          </mesh>
        ))}
        {/* Center hub */}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.72, 0.72, 2.2, 16]} />
          <meshStandardMaterial color="#ffd166" emissive="#f59e0b" emissiveIntensity={0.9} metalness={0.6} roughness={0.2} />
        </mesh>

        {/* Upright colorful gondolas */}
        {cabinColors.map((col, i) => {
          const a = (i / cabinColors.length) * Math.PI * 2;
          return (
            <group
              key={i}
              position={[Math.cos(a) * 5.9, Math.sin(a) * 5.9, 0]}
              userData={{ isCabin: true }}
            >
              <mesh position={[0, -0.55, 0]}>
                <boxGeometry args={[1.05, 0.95, 1.05]} />
                <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.65} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.02, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 0.35, 6]} />
                <meshStandardMaterial color="#f8fafc" />
              </mesh>
            </group>
          );
        })}
      </group>
      <pointLight position={[0, 8.2, 3]} color="#67e8f9" intensity={9} distance={20} decay={1.8} />
    </group>
  );
}

export function StarGazingHill() {
  const y = getTerrainHeight(-5, -24);

  return (
    <group position={[-5, y, -24]}>
      {/* Wooden lookout deck */}
      <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[4.4, 4.6, 0.28, 24]} />
        <meshStandardMaterial color="#3c2a4d" roughness={0.7} />
      </mesh>
      {/* Glowing starlight rim */}
      <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[4.4, 0.055, 8, 40]} />
        <meshStandardMaterial color="#818cf8" emissive="#818cf8" emissiveIntensity={1.9} />
      </mesh>

      {/* Cozy starlight blanket & cushions */}
      <mesh position={[-1.2, 0.3, 0.6]} rotation={[-Math.PI / 2, 0, 0.2]}>
        <circleGeometry args={[1.45, 20]} />
        <meshStandardMaterial color="#4c1d95" roughness={0.95} />
      </mesh>
      <mesh position={[-1.5, 0.44, 0.2]} scale={[1.2, 0.45, 0.9]}>
        <sphereGeometry args={[0.42, 12, 10]} />
        <meshStandardMaterial color="#ff7aa8" roughness={0.85} />
      </mesh>
      <mesh position={[-0.7, 0.44, 0.9]} scale={[1.2, 0.45, 0.9]}>
        <sphereGeometry args={[0.42, 12, 10]} />
        <meshStandardMaterial color="#ffd166" roughness={0.85} />
      </mesh>

      {/* Brass telescope aimed directly at the giant glowing moon */}
      <group position={[1.4, 0.28, -0.4]} rotation={[0, 0.42, 0]}>
        {/* Tripod legs */}
        {[0, 2.1, 4.2].map((a, i) => (
          <mesh key={i} position={[Math.cos(a) * 0.35, 0.85, Math.sin(a) * 0.35]} rotation={[Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28]}>
            <cylinderGeometry args={[0.04, 0.06, 1.8, 6]} />
            <meshStandardMaterial color="#3b2640" metalness={0.5} roughness={0.4} />
          </mesh>
        ))}
        {/* Main brass tube tilted upward */}
        <mesh position={[0, 1.75, -0.15]} rotation={[0.92, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.22, 1.85, 14]} />
          <meshStandardMaterial color="#ffd166" metalness={0.85} roughness={0.2} />
        </mesh>
      </group>
      <pointLight position={[0, 2.2, 0]} color="#a78bfa" intensity={6} distance={14} decay={2} />
    </group>
  );
}
