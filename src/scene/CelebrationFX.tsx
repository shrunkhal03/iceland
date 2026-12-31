import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { soundEngine } from '../audio/soundEngine';
import { createGlowSpriteTexture } from './textures';

interface CelebrationFXProps {
  active: boolean;
  intense?: boolean;
}

const MAX_SPARKS = 540;
const MAX_CONFETTI = 220;
const FW_COLORS = [
  new THREE.Color('#ffd166'),
  new THREE.Color('#ff6fa5'),
  new THREE.Color('#c084fc'),
  new THREE.Color('#67e8f9'),
  new THREE.Color('#ff4d6d'),
  new THREE.Color('#4ade80'),
  new THREE.Color('#fff5cc'),
];

interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

export function CelebrationFX({ active, intense = false }: CelebrationFXProps) {
  const sparkGeoRef = useRef<THREE.BufferGeometry>(null);
  const confettiRef = useRef<THREE.InstancedMesh>(null);
  const sparksRef = useRef<Spark[]>([]);
  const spawnTimer = useRef(0.5);
  const sparkTex = useMemo(
    () => createGlowSpriteTexture('rgba(255,255,255,1)', 'rgba(255,120,180,0)'),
    []
  );
  useEffect(() => () => sparkTex.dispose(), [sparkTex]);

  const initialPositions = useMemo(() => new Float32Array(MAX_SPARKS * 3), []);
  const initialColors = useMemo(() => new Float32Array(MAX_SPARKS * 3), []);

  // Confetti physics data
  const confettiData = useMemo(
    () =>
      Array.from({ length: MAX_CONFETTI }).map((_, i) => ({
        x: (Math.random() - 0.5) * 26,
        y: 8 + Math.random() * 14,
        z: -6 + (Math.random() - 0.5) * 24,
        speed: 1.6 + Math.random() * 2.2,
        rotSpeed: 2 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
        color: FW_COLORS[i % FW_COLORS.length],
      })),
    []
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const sparks = sparksRef.current;

    // Launch fireworks continuously (more rapid during Celebration Together / Midnight!)
    spawnTimer.current -= dt;
    const interval = active || intense ? 0.55 : 2.35;
    if (spawnTimer.current <= 0 && sparks.length < MAX_SPARKS - 70) {
      spawnTimer.current = interval + Math.random() * (active ? 0.35 : 1.1);
      const cx = (Math.random() - 0.5) * 38;
      const cy = 15 + Math.random() * 12;
      const cz = -20 - Math.random() * 18;
      const c1 = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
      const c2 = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
      const count = 64;
      for (let i = 0; i < count; i++) {
        // Spherical burst velocity
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (6.5 + Math.random() * 5.2) * (active ? 1.15 : 0.95);
        const useC1 = i % 2 === 0;
        sparks.push({
          x: cx,
          y: cy,
          z: cz,
          vx: Math.sin(phi) * Math.cos(theta) * speed,
          vy: Math.cos(phi) * speed + 1.5,
          vz: Math.sin(phi) * Math.sin(theta) * speed,
          life: 0,
          maxLife: 1.45 + Math.random() * 0.9,
          r: useC1 ? c1.r : c2.r,
          g: useC1 ? c1.g : c2.g,
          b: useC1 ? c1.b : c2.b,
        });
      }
      if (active) soundEngine.playFireworkBoom();
    }

    // Update firework sparks
    const geo = sparkGeoRef.current;
    if (geo) {
      const posArr = geo.attributes.position.array as Float32Array;
      const colArr = geo.attributes.color.array as Float32Array;
      let writeIdx = 0;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.vx *= 1 - dt * 1.4;
        s.vy -= dt * 4.8;
        s.vz *= 1 - dt * 1.4;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        const fade = 1 - s.life / s.maxLife;
        if (writeIdx < MAX_SPARKS) {
          posArr[writeIdx * 3] = s.x;
          posArr[writeIdx * 3 + 1] = s.y;
          posArr[writeIdx * 3 + 2] = s.z;
          colArr[writeIdx * 3] = s.r * fade;
          colArr[writeIdx * 3 + 1] = s.g * fade;
          colArr[writeIdx * 3 + 2] = s.b * fade;
          writeIdx++;
        }
      }
      for (let i = writeIdx; i < MAX_SPARKS; i++) {
        posArr[i * 3 + 1] = -999;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    }

    // Falling golden & pink confetti during celebration
    if (confettiRef.current) {
      confettiRef.current.visible = active || intense;
      if (active || intense) {
        confettiData.forEach((cf, i) => {
          cf.y -= cf.speed * dt;
          if (cf.y < 0.8) cf.y = 18 + Math.random() * 6;
          dummy.position.set(
            cf.x + Math.sin(t * 1.8 + cf.phase) * 1.2,
            cf.y,
            cf.z + Math.cos(t * 1.5 + cf.phase) * 0.9
          );
          dummy.rotation.set(t * cf.rotSpeed + cf.phase, t * cf.rotSpeed * 0.7, cf.phase);
          dummy.scale.set(0.22, 0.12, 0.04);
          dummy.updateMatrix();
          confettiRef.current!.setMatrixAt(i, dummy.matrix);
          confettiRef.current!.setColorAt(i, cf.color);
        });
        confettiRef.current.instanceMatrix.needsUpdate = true;
        if (confettiRef.current.instanceColor) {
          confettiRef.current.instanceColor.needsUpdate = true;
        }
      }
    }
  });

  return (
    <group>
      {/* Firework particle sparks */}
      <points>
        <bufferGeometry ref={sparkGeoRef}>
          <bufferAttribute attach="attributes-position" args={[initialPositions, 3]} />
          <bufferAttribute attach="attributes-color" args={[initialColors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          map={sparkTex}
          size={1.4}
          vertexColors
          transparent
          opacity={0.95}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Confetti rain */}
      <instancedMesh ref={confettiRef} args={[undefined, undefined, MAX_CONFETTI]} visible={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
}
