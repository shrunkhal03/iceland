import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export function OceanWater({ segments = 64 }: { segments?: number }) {
  const meshRef = useRef<THREE.Mesh>(null);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uMoonDir: { value: new THREE.Vector3(-22, 42, -108).normalize() },
        },
        vertexShader: `
          uniform float uTime;
          varying vec3 vWorldPos;
          varying float vWave;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            float w1 = sin(wp.x * 0.14 + uTime * 1.1) * 0.18;
            float w2 = cos(wp.z * 0.17 - uTime * 0.85) * 0.14;
            float w3 = sin((wp.x + wp.z) * 0.28 + uTime * 1.7) * 0.06;
            float wave = w1 + w2 + w3;
            wp.y += wave;
            vWave = wave;
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform vec3 uMoonDir;
          varying vec3 vWorldPos;
          varying float vWave;

          void main() {
            float dist = length(vWorldPos.xz);

            // Animated ripple normal approximation
            float nx = cos(vWorldPos.x * 0.22 + uTime * 1.2) * 0.18 + sin(vWorldPos.z * 0.35 - uTime * 1.5) * 0.1;
            float nz = sin(vWorldPos.z * 0.25 - uTime * 0.9) * 0.18 + cos(vWorldPos.x * 0.31 + uTime * 1.3) * 0.1;
            vec3 normal = normalize(vec3(nx, 1.0, nz));
            vec3 viewDir = normalize(cameraPosition - vWorldPos);

            // Fresnel water reflection feel
            float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.2);

            vec3 deepOcean = vec3(0.04, 0.14, 0.34);
            vec3 midOcean = vec3(0.08, 0.36, 0.56);
            vec3 bioCyan = vec3(0.18, 0.85, 0.96);
            vec3 skyReflect = vec3(0.32, 0.2, 0.52);

            vec3 col = mix(midOcean, deepOcean, smoothstep(26.0, 95.0, dist));
            col = mix(col, skyReflect, fresnel * 0.65);

            // Vibrant bioluminescent turquoise shoreline ring glow
            float shoreFoam = smoothstep(37.5, 29.5, dist) * smoothstep(22.0, 30.0, dist);
            float pulse = 0.75 + 0.25 * sin(uTime * 2.2 - dist * 1.8);
            col += bioCyan * shoreFoam * 0.58 * pulse;

            // Lagoon glow under Love Bridge (17, -7)
            float lagoonDist = length(vWorldPos.xz - vec2(17.0, -7.0));
            float lagoonGlow = smoothstep(11.0, 2.0, lagoonDist);
            col = mix(col, vec3(0.12, 0.52, 0.76), lagoonGlow * 0.55);

            // Moon specular path shimmering across waves
            vec3 halfVec = normalize(uMoonDir + viewDir);
            float spec = pow(max(dot(normal, halfVec), 0.0), 96.0);
            float wideSpec = pow(max(dot(normal, halfVec), 0.0), 16.0);
            col += vec3(1.0, 0.94, 0.84) * spec * 1.35;
            col += vec3(0.75, 0.55, 0.95) * wideSpec * 0.38;

            // Warm pink/gold stage reflection shimmer near center north
            vec3 stageGlowDir = normalize(vec3(0.0, 6.0, -10.0) - vWorldPos);
            float stageSpec = pow(max(dot(normal, normalize(stageGlowDir + viewDir)), 0.0), 18.0);
            col += vec3(1.0, 0.45, 0.75) * stageSpec * 0.16;

            // Subtle wave crest sparkle
            col += vec3(0.45, 0.72, 1.0) * smoothstep(0.18, 0.36, vWave) * 0.14;

            // Distance fade smoothly into horizon
            float fog = smoothstep(125.0, 200.0, dist);
            col = mix(col, vec3(0.16, 0.08, 0.28), fog);

            gl_FragColor = vec4(col, 0.93);
          }
        `,
      }),
    []
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} material={material}>
      <planeGeometry args={[420, 420, segments, segments]} />
    </mesh>
  );
}
