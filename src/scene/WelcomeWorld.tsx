import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../world/locations';

interface WelcomeGateProps {
  boyfriendName: string;
  girlfriendName: string;
}

function createWelcomeBannerTexture(bfName: string, gfName: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  // Royal midnight velvet card with luminous gold-pink frame
  const bg = ctx.createLinearGradient(0, 0, 1024, 384);
  bg.addColorStop(0, '#140928');
  bg.addColorStop(0.5, '#2b1246');
  bg.addColorStop(1, '#180c2f');
  ctx.fillStyle = bg;
  ctx.roundRect(12, 12, 1000, 360, 36);
  ctx.fill();

  const border = ctx.createLinearGradient(0, 0, 1024, 384);
  border.addColorStop(0, '#ffd166');
  border.addColorStop(0.5, '#ff6fa5');
  border.addColorStop(1, '#ffd166');
  ctx.lineWidth = 10;
  ctx.strokeStyle = border;
  ctx.roundRect(18, 18, 988, 348, 32);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top line
  ctx.save();
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 22;
  ctx.font = '800 48px Outfit, sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('WELCOME TO MIDNIGHT ISLAND', 512, 92);
  ctx.restore();

  // Dynamic personalized couple names line!
  ctx.save();
  ctx.shadowColor = '#ff6fa5';
  ctx.shadowBlur = 32;
  ctx.font = '700 76px "Playfair Display", serif';
  ctx.fillStyle = '#fff5f9';
  ctx.fillText(`${bfName} ♥ ${gfName}`, 512, 200);
  ctx.restore();

  // Tagline
  ctx.font = '500 34px Outfit, sans-serif';
  ctx.fillStyle = '#fbcfe8';
  ctx.fillText('Two Hearts. One Beautiful World.  •  2027', 512, 294);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function create2027LetterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 768, 256);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = '#fff7cc';
  ctx.shadowBlur = 38;
  ctx.font = '800 184px Outfit, sans-serif';
  ctx.fillStyle = '#fffdf2';
  ctx.fillText('2027', 384, 134);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function Golden2027Arch({ onReadLetter }: { onReadLetter?: () => void }) {
  const y = getTerrainHeight(7.2, 21.8);
  const numTex = useMemo(() => create2027LetterTexture(), []);
  useEffect(() => () => numTex.dispose(), [numTex]);

  return (
    <group
      position={[7.2, y, 21.8]}
      rotation={[0, -0.35, 0]}
      onClick={(e) => { e.stopPropagation(); onReadLetter?.(); }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      {/* Glowing bright semicircular 2027 light arch lined with bulbs */}
      <mesh position={[0, 0.2, 0]}>
        <torusGeometry args={[3.1, 0.1, 10, 48, Math.PI]} />
        <meshStandardMaterial color="#fff8cc" emissive="#ffd166" emissiveIntensity={2.6} />
      </mesh>
      {Array.from({ length: 15 }).map((_, i) => {
        const a = (i / 14) * Math.PI;
        return (
          <mesh key={i} position={[Math.cos(a) * 3.1, 0.2 + Math.sin(a) * 3.1, 0.08]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#fff" emissive="#ffe599" emissiveIntensity={3.0} />
          </mesh>
        );
      })}
      {/* Huge illuminated 2027 text */}
      <mesh position={[0, 1.38, 0.05]}>
        <planeGeometry args={[4.9, 1.75]} />
        <meshBasicMaterial map={numTex} transparent />
      </mesh>
      {/* Flanking glowing wooden lantern boxes & roses */}
      {[-2.4, 2.4].map((lx, i) => (
        <group key={i} position={[lx, 0, 1.3]}>
          <mesh position={[0, 0.28, 0]}>
            <boxGeometry args={[0.42, 0.56, 0.42]} />
            <meshStandardMaterial color="#fff4cc" emissive="#ffd166" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[0, 0.58, 0]}>
            <boxGeometry args={[0.48, 0.08, 0.48]} />
            <meshStandardMaterial color="#2c1d3d" />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 1.8, 1.2]} color="#ffd166" intensity={9} distance={14} decay={1.8} />
    </group>
  );
}

export function GrandWelcomeGate({ boyfriendName, girlfriendName }: WelcomeGateProps) {
  const y = getTerrainHeight(0, 21.5);
  const bannerTex = useMemo(
    () => createWelcomeBannerTexture(boyfriendName || 'Boyfriend', girlfriendName || 'Girlfriend'),
    [boyfriendName, girlfriendName]
  );
  useEffect(() => () => bannerTex.dispose(), [bannerTex]);

  return (
    <group position={[0, y, 21.5]}>
      {/* Wooden Plank Welcome Pier / Boardwalk matching the reel! */}
      <group position={[0, -0.02, 2.2]}>
        {Array.from({ length: 14 }).map((_, i) => (
          <mesh key={i} position={[0, 0, -2.6 + i * 0.62]} receiveShadow castShadow>
            <boxGeometry args={[4.2, 0.14, 0.54]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#6e4736' : '#5f3b2c'} roughness={0.78} />
          </mesh>
        ))}
        {/* Pier side railing posts & warm glowing lantern globes */}
        {[-2.0, 2.0].map((rx) =>
          [-1.5, 0.8, 3.1, 5.1].map((rz, j) => (
            <group key={`${rx}-${j}`} position={[rx, 0.05, rz]}>
              <mesh position={[0, 0.48, 0]}>
                <cylinderGeometry args={[0.06, 0.075, 0.96, 8]} />
                <meshStandardMaterial color="#4a2e23" />
              </mesh>
              <mesh position={[0, 1.0, 0]}>
                <sphereGeometry args={[0.14, 10, 8]} />
                <meshStandardMaterial color="#fff8cc" emissive={j % 2 === 0 ? '#ffd166' : '#ff6fa5'} emissiveIntensity={2.4} />
              </mesh>
            </group>
          ))
        )}
      </group>

      {/* Hanging glowing red/pink festive lanterns under the welcome arch */}
      {[-2.8, -1.6, 1.6, 2.8].map((lx, i) => (
        <group key={i} position={[lx, 4.15 - Math.abs(lx) * 0.18, 0.35]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.5, 5]} />
            <meshBasicMaterial color="#ffd166" />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.2, 10, 8]} />
            <meshStandardMaterial color="#ff4d6d" emissive={i % 2 === 0 ? '#ff4d6d' : '#ffd166'} emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}
      {/* Grand ornate marble & gold entrance pillars */}
      {[-4.4, 4.4].map((px, i) => (
        <group key={i} position={[px, 0, 0]}>
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.15, 0.7, 1.15]} />
            <meshStandardMaterial color="#2a1d44" roughness={0.45} metalness={0.3} />
          </mesh>
          <mesh position={[0, 3.0, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.42, 4.8, 16]} />
            <meshStandardMaterial color="#f6e7c1" metalness={0.45} roughness={0.28} />
          </mesh>
          {/* Glowing golden halo rings wrapping pillar */}
          {[1.6, 3.2, 4.8].map((ry, ri) => (
            <mesh key={ri} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.42, 0.045, 8, 20]} />
              <meshStandardMaterial color="#ffd166" emissive="#ffd166" emissiveIntensity={1.6} />
            </mesh>
          ))}
          {/* Rose & flower ornament clusters */}
          {[0.9, 2.4, 4.1].map((fy, fi) => (
            <mesh key={fi} position={[i === 0 ? 0.38 : -0.38, fy, 0.35]}>
              <dodecahedronGeometry args={[0.26, 0]} />
              <meshStandardMaterial color={fi % 2 === 0 ? '#ff4d6d' : '#ff99c2'} emissive="#ff4d6d" emissiveIntensity={0.7} />
            </mesh>
          ))}
          {/* Glowing finial globe */}
          <mesh position={[0, 5.75, 0]}>
            <sphereGeometry args={[0.38, 16, 14]} />
            <meshStandardMaterial color="#fff8d6" emissive="#ffd166" emissiveIntensity={2.5} />
          </mesh>
        </group>
      ))}

      {/* Grand illuminated overhead arch */}
      <mesh position={[0, 5.45, 0]}>
        <torusGeometry args={[4.45, 0.16, 12, 48, Math.PI]} />
        <meshStandardMaterial color="#ffd166" emissive="#ffd166" emissiveIntensity={1.5} metalness={0.65} roughness={0.2} />
      </mesh>
      <mesh position={[0, 5.2, 0]}>
        <torusGeometry args={[4.2, 0.1, 10, 48, Math.PI]} />
        <meshStandardMaterial color="#ff6fa5" emissive="#ff4d6d" emissiveIntensity={1.8} />
      </mesh>

      {/* Personalized Double-Sided 3D Welcome Banner (clean framing above avatars) */}
      <group position={[0, 4.7, 0]}>
        <mesh castShadow>
          <boxGeometry args={[7.4, 2.6, 0.22]} />
          <meshStandardMaterial color="#1d0d36" metalness={0.5} roughness={0.3} />
        </mesh>
        {/* Front (facing spawn south +Z) */}
        <mesh position={[0, 0, 0.12]}>
          <planeGeometry args={[7.1, 2.4]} />
          <meshBasicMaterial map={bannerTex} />
        </mesh>
        {/* Back (visible looking south from heart) */}
        <mesh position={[0, 0, -0.12]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[7.1, 2.4]} />
          <meshBasicMaterial map={bannerTex} />
        </mesh>
      </group>

      {/* Romantic Entrance Rose Garland Lamp Posts lining approach */}
      {[-3.2, 3.2].map((lx, i) => (
        <mesh key={i} position={[lx, 0.15, 2.4]}>
          <sphereGeometry args={[0.24, 12, 10]} />
          <meshStandardMaterial color="#fff" emissive="#ff7aa8" emissiveIntensity={2.2} />
        </mesh>
      ))}
      <pointLight position={[0, 5.2, 1.8]} color="#ffd166" intensity={10} distance={18} decay={1.7} />
      <pointLight position={[0, 3.2, -1.8]} color="#ff7aa8" intensity={7} distance={15} decay={1.8} />
    </group>
  );
}

export function GiantCentralHeart({
  onTapHeart,
}: {
  onTapHeart: () => void;
}) {
  const y = getTerrainHeight(0, 6.2);
  const heartRef = useRef<THREE.Mesh>(null);
  const burstRef = useRef<THREE.Group>(null);
  const [pulseBoost, setPulseBoost] = useState(0);

  // Real sculpted extruded 3D Heart Geometry!
  const heartGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -1.1);
    shape.bezierCurveTo(1.2, -0.3, 1.75, 0.85, 0.9, 1.45);
    shape.bezierCurveTo(0.45, 1.75, 0.1, 1.35, 0, 1.08);
    shape.bezierCurveTo(-0.1, 1.35, -0.45, 1.75, -0.9, 1.45);
    shape.bezierCurveTo(-1.75, 0.85, -1.2, -0.3, 0, -1.1);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.55,
      bevelEnabled: true,
      bevelSegments: 8,
      steps: 2,
      bevelSize: 0.18,
      bevelThickness: 0.2,
    });
    geo.center();
    return geo;
  }, []);

  useEffect(() => () => heartGeo.dispose(), [heartGeo]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (pulseBoost > 0) setPulseBoost((v) => Math.max(0, v - delta * 0.5));
    if (heartRef.current) {
      heartRef.current.rotation.y = Math.sin(t * 0.45) * 0.35;
      heartRef.current.position.y = 2.65 + Math.sin(t * 1.8) * 0.12;
      const s = 1 + Math.sin(t * 3.0) * 0.045 + pulseBoost * 0.18;
      heartRef.current.scale.setScalar(s);
      const mat = heartRef.current.material as THREE.MeshPhysicalMaterial;
      mat.emissiveIntensity = 1.15 + pulseBoost * 1.8;
    }
    if (burstRef.current) {
      burstRef.current.visible = pulseBoost > 0.05;
      burstRef.current.children.forEach((ch, idx) => {
        const a = (idx / 12) * Math.PI * 2 + t;
        const r = 1.2 + (1 - pulseBoost) * 2.2;
        ch.position.set(Math.cos(a) * r, 2.2 + (1 - pulseBoost) * 2.8 + (idx % 3) * 0.2, Math.sin(a) * r);
        ch.scale.setScalar(0.16 * Math.max(0.2, pulseBoost));
      });
    }
  });

  return (
    <group position={[0, y, 6.2]}>
      {/* Circular marble & glowing water fountain platform */}
      <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[3.4, 3.65, 0.28, 36]} />
        <meshStandardMaterial color="#352554" roughness={0.42} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.29, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.15, 3.1, 42]} />
        <meshStandardMaterial color="#38bdf8" emissive="#67e8f9" emissiveIntensity={0.85} roughness={0.12} />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.35, 0.06, 8, 48]} />
        <meshStandardMaterial color="#ffd166" emissive="#ffd166" emissiveIntensity={1.6} />
      </mesh>

      {/* Ornate pedestal */}
      <mesh position={[0, 0.65, 0]} castShadow>
        <cylinderGeometry args={[0.95, 1.3, 0.9, 24]} />
        <meshStandardMaterial color="#f6e7c1" metalness={0.35} roughness={0.3} />
      </mesh>

      {/* Interactive Giant Glowing 3D Heart Sculpture! */}
      <mesh
        ref={heartRef}
        geometry={heartGeo}
        position={[0, 2.65, 0]}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          setPulseBoost(1);
          onTapHeart();
        }}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = 'auto'; }}
      >
        <meshPhysicalMaterial
          color="#ff6fa5"
          emissive="#ff4d6d"
          emissiveIntensity={1.2}
          roughness={0.12}
          metalness={0.15}
          clearcoat={1}
          clearcoatRoughness={0.08}
        />
      </mesh>

      {/* Burst heart particles when tapped */}
      <group ref={burstRef} visible={false}>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh key={i}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={i % 2 === 0 ? '#ff6fa5' : '#ffd166'} />
          </mesh>
        ))}
      </group>

      <pointLight position={[0, 3.0, 0.8]} color="#ff6fa5" intensity={10 + pulseBoost * 12} distance={18} decay={1.6} />
    </group>
  );
}
