import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, LOCATIONS } from '../world/locations';

function PalmTree({ position, scale = 1, rot = 0, tint = '#ff7aa8' }: { position: [number, number, number]; scale?: number; rot?: number; tint?: string }) {
  const crownRef = useRef<THREE.Group>(null);
  const phase = useMemo(() => position[0] * 0.3 + position[2] * 0.2, [position]);

  useFrame((state) => {
    if (crownRef.current) {
      const t = state.clock.elapsedTime + phase;
      crownRef.current.rotation.z = Math.sin(t * 1.1) * 0.055;
      crownRef.current.rotation.x = Math.cos(t * 0.85) * 0.04;
    }
  });

  return (
    <group position={position} rotation={[0, rot, 0]} scale={scale}>
      {/* Segmented gently curved trunk */}
      {[0, 1, 2, 3, 4].map((seg) => {
        const y = seg * 1.05;
        const lean = seg * seg * 0.055;
        return (
          <group key={seg} position={[lean, y + 0.5, 0]} rotation={[0, 0, -seg * 0.08]}>
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.26 - seg * 0.032, 0.31 - seg * 0.03, 1.15, 8]} />
              <meshStandardMaterial color={seg % 2 === 0 ? '#5c3d2e' : '#6c4937'} roughness={0.9} />
            </mesh>
            {/* Wrapped glowing fairy light band */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.27 - seg * 0.03, 0.028, 6, 12]} />
              <meshStandardMaterial color={seg % 2 === 0 ? '#ffd166' : tint} emissive={seg % 2 === 0 ? '#ffd166' : tint} emissiveIntensity={1.7} />
            </mesh>
          </group>
        );
      })}

      {/* Swaying palm fronds */}
      <group ref={crownRef} position={[1.1, 5.2, 0]}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const angle = (i / 7) * Math.PI * 2;
          return (
            <group key={i} rotation={[0, angle, 0]}>
              <mesh position={[1.35, -0.1, 0]} rotation={[0, 0, -0.42]} castShadow>
                <boxGeometry args={[2.9, 0.08, 0.62]} />
                <meshStandardMaterial
                  color="#1f6f6d"
                  emissive={i % 2 === 0 ? '#14b8a6' : tint}
                  emissiveIntensity={0.28}
                  roughness={0.65}
                />
              </mesh>
              <mesh position={[2.65, -0.78, 0]} rotation={[0, 0, -0.82]}>
                <boxGeometry args={[1.35, 0.06, 0.36]} />
                <meshStandardMaterial color="#18595f" emissive={tint} emissiveIntensity={0.38} roughness={0.65} />
              </mesh>
            </group>
          );
        })}
        {/* Glowing coconuts */}
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[Math.cos(i * 2.1) * 0.32, -0.35, Math.sin(i * 2.1) * 0.32]}>
            <sphereGeometry args={[0.18, 10, 10]} />
            <meshStandardMaterial color="#ffd166" emissive="#ffb703" emissiveIntensity={0.6} roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function IslandTerrain({
  segments = 64,
  enableSecondaryLights = false,
}: {
  segments?: number;
  enableSecondaryLights?: boolean;
}) {
  const stonesMeshRef = useRef<THREE.InstancedMesh>(null);
  const rocksMeshRef = useRef<THREE.InstancedMesh>(null);

  // Sculpted island terrain geometry with lush vertex colors (adaptive segment count for mobile!)
  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(80, 80, segments, segments);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const sandColor = new THREE.Color('#4a3c63'); // moonlit lavender-golden sand
    const warmSand = new THREE.Color('#8f708d');
    const grassLow = new THREE.Color('#193f56'); // twilight emerald-teal
    const grassHigh = new THREE.Color('#2d4a7d'); // starlit hill moss
    const lagoonBed = new THREE.Color('#134e6f');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = getTerrainHeight(x, z);
      pos.setY(i, h);

      const r = Math.hypot(x, z);
      if (h < 0.0) {
        tmp.copy(lagoonBed);
      } else if (h < 0.52 || r > 22.8) {
        // Moonlit beach sand shimmer
        const mixT = Math.max(0, Math.min(1, (h + 0.1) / 0.65));
        tmp.copy(warmSand).lerp(sandColor, mixT * 0.35);
      } else if (h > 2.2) {
        const mixT = Math.min(1, (h - 2.2) / 3.0);
        tmp.copy(grassLow).lerp(grassHigh, mixT);
      } else {
        const noise = (Math.sin(x * 0.35) * Math.cos(z * 0.35) + 1) * 0.5;
        tmp.copy(grassLow).lerp(new THREE.Color('#234c6c'), noise * 0.5);
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, [segments]);

  useEffect(() => () => terrainGeo.dispose(), [terrainGeo]);

  // Palm trees carefully positioned around perimeter without blocking main camera views or paths
  const palms = useMemo(
    () => [
      [-23, 12, 1.08, 0.5, '#ff7aa8'],
      [-25, -4, 0.95, 1.8, '#c084fc'],
      [-22, -19, 1.15, 2.5, '#67e8f9'],
      [23, -15, 1.05, 3.6, '#ff6fa5'],
      [25, 1, 1.12, 4.1, '#ffd166'],
      [22, 15, 0.96, 5.2, '#ff7aa8'],
      [11, 23, 0.92, 2.9, '#67e8f9'],
      [-10, 24, 1.02, 0.9, '#c084fc'],
      [7, -25, 1.1, 3.2, '#ffd166'],
      [-15, -23, 1.0, 1.4, '#ff7aa8'],
      [18, 21, 0.85, 4.8, '#67e8f9'],
      [-20, 21, 0.88, 0.2, '#ffd166'],
      [26, -7, 0.9, 2.1, '#e879f9'],
      [1, -26, 0.98, 5.5, '#ff6fa5'],
    ] as Array<[number, number, number, number, string]>,
    []
  );

  // Stepping-stone glowing paths connecting Dance Floor hub to every island location
  const steppingStones = useMemo(() => {
    const stones: Array<{ x: number; y: number; z: number; color: string; r: number }> = [];
    const hub = { x: 0, z: 2.5 };
    for (const loc of LOCATIONS) {
      if (loc.id === 'dance') continue;
      const steps = Math.max(4, Math.floor(Math.hypot(loc.x - hub.x, loc.z - hub.z) / 2.2));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const x = hub.x + (loc.x - hub.x) * t;
        const z = hub.z + (loc.z - hub.z) * t;
        // Skip lagoon water directly under bridge
        if (Math.hypot(x - 17, z + 7) < 5.5) continue;
        const y = getTerrainHeight(x, z);
        if (y < 0.2) continue;
        stones.push({
          x,
          y: y + 0.04,
          z,
          color: loc.color,
          r: 0.42 + (i % 2) * 0.1,
        });
      }
    }
    return stones;
  }, []);

  // Decorative shoreline rocks
  const rocks = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 22; i++) {
      const angle = (i / 22) * Math.PI * 2 + 0.14;
      const dist = 26.5 + (i % 3) * 1.4;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      // Leave south beach center open for clear ocean view
      if (z > 18 && Math.abs(x) < 7) continue;
      arr.push({
        x,
        y: getTerrainHeight(x, z) + 0.15,
        z,
        s: 0.8 + (i % 4) * 0.38,
        ry: angle,
      });
    }
    return arr;
  }, []);

  // Pathway lanterns
  const lanterns = useMemo(() => {
    return [
      [-4.8, 12],
      [4.8, 12],
      [-7.5, 4.5],
      [7.5, 4.5],
      [-6.5, -5.5],
      [6.5, -5.5],
      [8.5, 16],
      [-7.5, 19],
      [-10.5, -14],
      [7.5, -15],
    ];
  }, []);

  // Populate instancedMeshes once (cuts ~80 draw calls down to 2 draw calls!)
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    if (stonesMeshRef.current) {
      steppingStones.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s.r, 1, s.r);
        dummy.updateMatrix();
        stonesMeshRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(i % 3 === 0 ? s.color : '#44366e');
        stonesMeshRef.current!.setColorAt(i, color);
      });
      stonesMeshRef.current.instanceMatrix.needsUpdate = true;
      if (stonesMeshRef.current.instanceColor) stonesMeshRef.current.instanceColor.needsUpdate = true;
    }
    if (rocksMeshRef.current) {
      rocks.forEach((r, i) => {
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0.1, r.ry, 0.08);
        dummy.scale.set(r.s * 1.25, r.s * 0.72, r.s);
        dummy.updateMatrix();
        rocksMeshRef.current!.setMatrixAt(i, dummy.matrix);
      });
      rocksMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [steppingStones, rocks]);

  return (
    <group>
      {/* Main sculpted terrain */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.86} metalness={0.08} />
      </mesh>

      {/* Instanced glowing stepping stones (1 draw call!) */}
      <instancedMesh ref={stonesMeshRef} args={[undefined, undefined, steppingStones.length]} receiveShadow>
        <cylinderGeometry args={[1, 1.12, 0.1, 7]} />
        <meshStandardMaterial roughness={0.5} emissive="#7c56b8" emissiveIntensity={0.28} />
      </instancedMesh>

      {/* Glowing palm trees */}
      {palms.map(([x, z, scale, rot, tint], idx) => (
        <PalmTree
          key={idx}
          position={[x, getTerrainHeight(x, z) - 0.1, z]}
          scale={scale}
          rot={rot}
          tint={tint}
        />
      ))}

      {/* Instanced coastal rocks (1 draw call!) */}
      <instancedMesh ref={rocksMeshRef} args={[undefined, undefined, rocks.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#312b4f" roughness={0.95} />
      </instancedMesh>

      {/* Warm romantic pathway lanterns (emissive always on; real pointLights only on high-end GPUs!) */}
      {lanterns.map(([x, z], i) => {
        const y = getTerrainHeight(x, z);
        return (
          <group key={i} position={[x, y, z]}>
            <mesh position={[0, 0.65, 0]}>
              <cylinderGeometry args={[0.06, 0.1, 1.3, 6]} />
              <meshStandardMaterial color="#2e254d" metalness={0.4} roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.4, 0]}>
              <octahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial
                color="#fff3cc"
                emissive={i % 2 === 0 ? '#ffd166' : '#ff7aa8'}
                emissiveIntensity={2.0}
              />
            </mesh>
            {enableSecondaryLights && i % 2 === 0 && (
              <pointLight
                position={[0, 1.5, 0]}
                color={i % 2 === 0 ? '#ffd166' : '#ff7aa8'}
                intensity={2.8}
                distance={8}
                decay={2}
              />
            )}
          </group>
        );
      })}
    </group>
  );
}
