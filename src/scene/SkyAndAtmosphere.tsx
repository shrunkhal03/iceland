import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createGlowSpriteTexture, createMoonTexture } from './textures';

interface Props {
  starCount?: number;
  particleCount?: number;
}

export function SkyAndAtmosphere({ starCount = 3200, particleCount = 260 }: Props) {
  const starsRef = useRef<THREE.Points>(null);
  const firefliesRef = useRef<THREE.Points>(null);
  const cloudsRef = useRef<THREE.Group>(null);
  const shootingRef = useRef<THREE.Mesh>(null);
  const shootState = useRef({ active: false, t: 0, cooldown: 3.5, start: new THREE.Vector3(), dir: new THREE.Vector3() });

  const moonTex = useMemo(() => createMoonTexture(), []);
  const moonGlowTex = useMemo(
    () => createGlowSpriteTexture('rgba(255,244,225,1)', 'rgba(170,130,255,0)'),
    []
  );
  const sparkleTex = useMemo(
    () => createGlowSpriteTexture('rgba(255,240,210,1)', 'rgba(255,110,180,0)'),
    []
  );

  // Midnight gradient sky dome shader
  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          varying vec3 vWorldPos;
          uniform float uTime;
          void main() {
            vec3 dir = normalize(vWorldPos);
            float h = clamp(dir.y, -0.2, 1.0);
            vec3 zenith = vec3(0.025, 0.035, 0.14);
            vec3 mid = vec3(0.085, 0.06, 0.25);
            vec3 horizon = vec3(0.28, 0.11, 0.34);
            vec3 warmGlow = vec3(0.46, 0.18, 0.38);

            vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.28, h));
            col = mix(col, zenith, smoothstep(0.24, 0.78, h));

            // Subtle aurora-like violet/pink ribbon near the horizon
            float ribbon = sin(dir.x * 4.5 + uTime * 0.08) * cos(dir.z * 3.8 - uTime * 0.06);
            float band = smoothstep(0.1, 0.35, h) * (1.0 - smoothstep(0.35, 0.7, h));
            col += vec3(0.14, 0.04, 0.22) * max(0.0, ribbon) * band * 0.65;
            col += vec3(0.02, 0.12, 0.2) * max(0.0, -ribbon) * band * 0.5;

            // Moon directional blush
            vec3 moonDir = normalize(vec3(-0.18, 0.34, -0.92));
            float moonGlow = pow(max(0.0, dot(dir, moonDir)), 10.0);
            col += warmGlow * moonGlow * 0.55;

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    []
  );

  // Twinkling stars geometry & custom shader
  const { starGeo, starMat } = useMemo(() => {
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#dbeafe'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#fbcfe8'),
      new THREE.Color('#ddd6fe'),
    ];
    for (let i = 0; i < starCount; i++) {
      const r = 135 + Math.random() * 55;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.94 + 0.06); // Upper hemisphere
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) + 4;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      sizes[i] = 1.4 + Math.random() * 3.4;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = 0.45 + 0.55 * sin(uTime * 1.9 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (1.2 + 0.35 * sin(uTime * 2.2 + aPhase));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 2.2);
          gl_FragColor = vec4(vColor, glow * vAlpha);
        }
      `,
    });
    return { starGeo: geo, starMat: mat };
  }, [starCount]);

  // Floating magical fireflies & pink dust
  const { fireflyGeo, fireflyPhases } = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    const col = new Float32Array(particleCount * 3);
    const ph = new Float32Array(particleCount);
    const palette = [
      new THREE.Color('#ffd166'),
      new THREE.Color('#ff7aa8'),
      new THREE.Color('#c084fc'),
      new THREE.Color('#67e8f9'),
    ];
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 2 + Math.random() * 28;
      pos[i * 3] = Math.cos(angle) * dist;
      pos[i * 3 + 1] = 1.2 + Math.random() * 8.5;
      pos[i * 3 + 2] = Math.sin(angle) * dist;
      const c = palette[i % palette.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      ph[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return { fireflyGeo: geo, fireflyPhases: ph };
  }, [particleCount]);

  // Stylized drifting clouds ring
  const clouds = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const dist = 72 + Math.random() * 26;
      arr.push({
        x: Math.cos(angle) * dist,
        y: 16 + Math.random() * 16,
        z: Math.sin(angle) * dist,
        scale: 4.5 + Math.random() * 4.5,
        speed: 0.008 + Math.random() * 0.008,
        tint: i % 3 === 0 ? '#5b3c7d' : i % 2 === 0 ? '#403478' : '#70447c',
      });
    }
    return arr;
  }, []);

  useEffect(() => () => {
    moonTex.dispose();
    moonGlowTex.dispose();
    sparkleTex.dispose();
    skyMaterial.dispose();
    starGeo.dispose();
    starMat.dispose();
    fireflyGeo.dispose();
  }, [moonTex, moonGlowTex, sparkleTex, skyMaterial, starGeo, starMat, fireflyGeo]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    skyMaterial.uniforms.uTime.value = t;
    starMat.uniforms.uTime.value = t;

    if (starsRef.current) {
      starsRef.current.rotation.y = t * 0.003;
    }
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y = t * 0.008;
    }
    if (firefliesRef.current) {
      const posAttr = firefliesRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const y = posAttr.getY(i) + Math.sin(t * 0.9 + fireflyPhases[i]) * delta * 0.35;
        const x = posAttr.getX(i) + Math.cos(t * 0.45 + fireflyPhases[i]) * delta * 0.22;
        posAttr.setXY(i, x, y > 11 ? 1.2 : y < 1 ? 10.5 : y);
      }
      posAttr.needsUpdate = true;
    }

    // Occasional shooting star across the midnight sky
    const ss = shootState.current;
    if (shootingRef.current) {
      if (!ss.active) {
        ss.cooldown -= delta;
        if (ss.cooldown <= 0) {
          ss.active = true;
          ss.t = 0;
          ss.start.set(-45 + Math.random() * 90, 42 + Math.random() * 18, -75 - Math.random() * 25);
          ss.dir.set(32 * (Math.random() > 0.5 ? 1 : -1), -12, 6).normalize();
          shootingRef.current.visible = true;
        }
      } else {
        ss.t += delta * 48;
        shootingRef.current.position.copy(ss.start).addScaledVector(ss.dir, ss.t);
        shootingRef.current.lookAt(
          shootingRef.current.position.x + ss.dir.x,
          shootingRef.current.position.y + ss.dir.y,
          shootingRef.current.position.z + ss.dir.z
        );
        if (ss.t > 55) {
          ss.active = false;
          ss.cooldown = 4 + Math.random() * 5;
          shootingRef.current.visible = false;
        }
      }
    }
  });

  return (
    <group>
      {/* Sky dome */}
      <mesh material={skyMaterial}>
        <sphereGeometry args={[210, 32, 24]} />
      </mesh>

      {/* Stars */}
      <points ref={starsRef} geometry={starGeo} material={starMat} />

      {/* Massive glowing Moon */}
      <group position={[-22, 42, -108]}>
        <mesh>
          <sphereGeometry args={[17, 36, 36]} />
          <meshBasicMaterial map={moonTex} />
        </mesh>
        <sprite scale={[64, 64, 1]}>
          <spriteMaterial
            map={moonGlowTex}
            transparent
            opacity={0.72}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        <sprite scale={[96, 96, 1]}>
          <spriteMaterial
            map={moonGlowTex}
            color="#a78bfa"
            transparent
            opacity={0.32}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      </group>

      {/* Shooting star */}
      <mesh ref={shootingRef} visible={false}>
        <cylinderGeometry args={[0.04, 0.28, 7.5, 8]} />
        <meshBasicMaterial color="#fff7cc" transparent opacity={0.9} blending={THREE.AdditiveBlending} />
      </mesh>

      {/* Stylized glowing drifting clouds */}
      <group ref={cloudsRef}>
        {clouds.map((c, idx) => (
          <group key={idx} position={[c.x, c.y, c.z]} scale={c.scale}>
            <mesh position={[0, 0, 0]}>
              <sphereGeometry args={[1.6, 12, 10]} />
              <meshStandardMaterial color={c.tint} emissive={c.tint} emissiveIntensity={0.35} transparent opacity={0.48} roughness={1} />
            </mesh>
            <mesh position={[1.45, -0.25, 0.2]}>
              <sphereGeometry args={[1.15, 10, 8]} />
              <meshStandardMaterial color={c.tint} emissive="#9333ea" emissiveIntensity={0.22} transparent opacity={0.42} roughness={1} />
            </mesh>
            <mesh position={[-1.4, -0.2, -0.15]}>
              <sphereGeometry args={[1.2, 10, 8]} />
              <meshStandardMaterial color={c.tint} emissive="#ec4899" emissiveIntensity={0.18} transparent opacity={0.4} roughness={1} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Floating golden & pink magic fireflies */}
      <points ref={firefliesRef} geometry={fireflyGeo}>
        <pointsMaterial
          map={sparkleTex}
          size={0.55}
          vertexColors
          transparent
          opacity={0.85}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
