import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { AnyActionType, AvatarProfile } from '../types';
import { createNameTagTexture } from './textures';

export interface AvatarProps {
  profile: AvatarProfile;
  position?: [number, number, number];
  rotationY?: number;
  anim?: 'idle' | 'walk' | 'run' | 'jump' | 'sit';
  action?: AnyActionType | null;
  actionRole?: 'initiator' | 'responder' | 'solo';
  online?: boolean;
  showNameTag?: boolean;
  scale?: number;
}

const lerp = THREE.MathUtils.lerp;

export function StylizedAvatar({
  profile,
  position,
  rotationY,
  anim = 'idle',
  action = null,
  actionRole = 'solo',
  online = true,
  showNameTag = true,
  scale = 1,
}: AvatarProps) {
  const rootRef = useRef<THREE.Group>(null);
  const hipsRef = useRef<THREE.Group>(null);
  const spineRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const armLRef = useRef<THREE.Group>(null);
  const armRRef = useRef<THREE.Group>(null);
  const foreLRef = useRef<THREE.Group>(null);
  const foreRRef = useRef<THREE.Group>(null);
  const legLRef = useRef<THREE.Group>(null);
  const legRRef = useRef<THREE.Group>(null);
  const eyelidLRef = useRef<THREE.Mesh>(null);
  const eyelidRRef = useRef<THREE.Mesh>(null);
  const blushLRef = useRef<THREE.Mesh>(null);
  const blushRRef = useRef<THREE.Mesh>(null);
  const mouthRef = useRef<THREE.Mesh>(null);
  const skirtRef = useRef<THREE.Mesh>(null);
  const heartBurstRef = useRef<THREE.Group>(null);

  const nameTex = useMemo(
    () => createNameTagTexture(profile.name, profile.outfitColor || '#ff6fa5', online),
    [profile.name, profile.outfitColor, online]
  );

  useEffect(() => () => nameTex.dispose(), [nameTex]);

  const blinkRef = useRef({ timer: 2.2, closing: false, amount: 0 });
  const isFeminine = profile.bodyType === 'feminine';
  const shoulderW = isFeminine ? 0.23 : 0.265;
  const waistScale = isFeminine ? 0.88 : 1.02;
  const hasDress = profile.outfitStyle === 'dress' || profile.outfitStyle === 'gown';

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const smooth = 1 - Math.exp(-12 * dt);

    if (rootRef.current && position) {
      rootRef.current.position.set(position[0], position[1], position[2]);
    }
    if (rootRef.current && rotationY !== undefined) {
      rootRef.current.rotation.y = rotationY;
    }

    // Target joint poses
    let hipsY = 0.86;
    let hipsRotX = 0;
    let hipsRotZ = 0;
    let spineRotX = 0;
    let spineRotZ = 0;
    let headRotX = 0;
    let headRotY = 0;
    let headRotZ = 0;
    let armLX = 0;
    let armLZ = 0.14;
    let armRX = 0;
    let armRZ = -0.14;
    let foreLX = -0.15;
    let foreRX = -0.15;
    let legLX = 0;
    let legRX = 0;
    let blushOpacity = 0.34;
    let closeEyes = false;
    let mouthScaleX = 1;
    let mouthScaleY = 0.7;

    if (action) {
      blushOpacity = 0.72;
      switch (action) {
        case 'hug': {
          hipsY = 0.85 + Math.sin(t * 2.5) * 0.015;
          spineRotX = 0.12;
          spineRotZ = Math.sin(t * 2.2) * 0.06;
          headRotZ = actionRole === 'initiator' ? 0.18 : -0.18;
          headRotX = 0.08;
          armLX = -1.25;
          armLZ = -0.45;
          armRX = -1.25;
          armRZ = 0.45;
          foreLX = -0.65;
          foreRX = -0.65;
          closeEyes = true;
          break;
        }
        case 'kiss': {
          hipsY = 0.85;
          spineRotX = 0.24;
          headRotX = -0.06;
          headRotZ = actionRole === 'initiator' ? 0.14 : -0.14;
          armLX = -0.95;
          armLZ = -0.25;
          armRX = -0.95;
          armRZ = 0.25;
          foreLX = -0.45;
          foreRX = -0.45;
          blushOpacity = 0.92;
          closeEyes = true;
          mouthScaleX = 0.52;
          mouthScaleY = 1.15;
          break;
        }
        case 'dance': {
          const bounce = Math.abs(Math.sin(t * 5.2));
          hipsY = 0.82 + bounce * 0.11;
          hipsRotZ = Math.sin(t * 2.6) * 0.12;
          spineRotZ = -Math.sin(t * 2.6) * 0.14;
          headRotZ = Math.sin(t * 2.6) * 0.14;
          armLX = -1.6 + Math.sin(t * 5.2) * 0.45;
          armLZ = 0.45 + Math.cos(t * 2.6) * 0.2;
          armRX = -1.6 - Math.sin(t * 5.2) * 0.45;
          armRZ = -0.45 - Math.cos(t * 2.6) * 0.2;
          legLX = Math.sin(t * 5.2) * 0.22;
          legRX = -Math.sin(t * 5.2) * 0.22;
          mouthScaleX = 1.3;
          mouthScaleY = 1.1;
          break;
        }
        case 'holdhands': {
          const isMoving = anim === 'walk' || anim === 'run';
          const freq = anim === 'run' ? 11.0 : 7.2;
          const legAmp = anim === 'run' ? 0.68 : 0.44;
          hipsY = isMoving
            ? 0.85 + Math.abs(Math.sin(t * freq)) * (anim === 'run' ? 0.08 : 0.045)
            : 0.86 + Math.sin(t * 1.9) * 0.014;

          if (isMoving) {
            legLX = Math.sin(t * freq) * legAmp;
            legRX = -Math.sin(t * freq) * legAmp;
            spineRotX = anim === 'run' ? 0.1 : 0.04;
            spineRotZ = Math.sin(t * freq) * 0.03;
          }

          // Initiator is on the left (-X), reaches RIGHT arm slightly forward & inward to meet partner's LEFT hand
          if (actionRole === 'initiator') {
            armRX = -0.34 + (isMoving ? Math.sin(t * freq) * 0.08 : Math.sin(t * 1.8) * 0.05);
            armRZ = 0.56;
            foreRX = -0.32;
            armLX = isMoving ? -Math.sin(t * freq) * (legAmp * 0.72) : 0;
            armLZ = 0.14;
            headRotZ = -0.08;
          } else {
            // Responder is on the right (+X), reaches LEFT arm inward to clasp!
            armLX = -0.34 + (isMoving ? Math.sin(t * freq) * 0.08 : Math.sin(t * 1.8) * 0.05);
            armLZ = -0.56;
            foreLX = -0.32;
            armRX = isMoving ? Math.sin(t * freq) * (legAmp * 0.72) : 0;
            armRZ = -0.14;
            headRotZ = 0.08;
          }
          blushOpacity = 0.62;
          mouthScaleX = isMoving ? 1.22 : 1.1;
          break;
        }
        case 'cuddle': {
          hipsY = 0.84 + Math.sin(t * 1.7) * 0.015;
          spineRotZ = actionRole === 'initiator' ? -0.16 : 0.16;
          headRotZ = actionRole === 'initiator' ? -0.22 : 0.22;
          armLX = actionRole === 'responder' ? -1.0 : 0;
          armRX = actionRole === 'initiator' ? -1.0 : 0;
          closeEyes = true;
          blushOpacity = 0.8;
          break;
        }
        case 'sit': {
          hipsY = 0.54;
          legLX = -1.42;
          legRX = -1.42;
          armLX = -0.35;
          armRX = -0.35;
          headRotZ = Math.sin(t * 1.2) * 0.06;
          break;
        }
        case 'spin': {
          hipsY = 0.86 + Math.abs(Math.sin(t * 6.0)) * 0.08;
          armLX = -1.15;
          armLZ = 0.65;
          armRX = -1.15;
          armRZ = -0.65;
          spineRotX = -0.12;
          mouthScaleX = 1.35;
          break;
        }
        case 'piggyback': {
          if (actionRole === 'responder') {
            hipsY = 0.66;
            legLX = -1.35;
            legRX = -1.35;
            armLX = -1.25;
            armLZ = -0.22;
            armRX = -1.25;
            armRZ = 0.22;
            spineRotX = 0.22;
            mouthScaleX = 1.3;
          } else {
            hipsY = 0.82 + Math.abs(Math.sin(t * 4.0)) * 0.05;
            spineRotX = 0.18;
            armLX = -0.5;
            armLZ = 0.35;
            armRX = -0.5;
            armRZ = -0.35;
          }
          break;
        }
        case 'fireworks': {
          hipsY = 0.86;
          headRotX = -0.48 + Math.sin(t * 1.4) * 0.08;
          headRotY = Math.sin(t * 0.9) * 0.22;
          if (actionRole === 'initiator') {
            armRX = -1.15;
            armRZ = -0.5;
          } else {
            armLX = -1.15;
            armLZ = 0.5;
          }
          mouthScaleX = 1.25;
          mouthScaleY = 1.15;
          break;
        }
        case 'wave': {
          armRX = -2.45;
          armRZ = -0.35 + Math.sin(t * 9.0) * 0.38;
          foreRX = -0.3 + Math.sin(t * 9.0) * 0.25;
          headRotZ = -0.1;
          mouthScaleX = 1.3;
          break;
        }
        case 'blowkiss': {
          armRX = -1.45 + Math.sin(t * 5.0) * 0.25;
          armRZ = 0.2;
          foreRX = -0.8 + Math.sin(t * 5.0) * 0.3;
          headRotZ = 0.12;
          blushOpacity = 0.88;
          mouthScaleX = 0.55;
          mouthScaleY = 1.15;
          break;
        }
        case 'hearts': {
          hipsY = 0.86 + Math.abs(Math.sin(t * 5.0)) * 0.08;
          armLX = -2.5;
          armLZ = 0.4;
          armRX = -2.5;
          armRZ = -0.4;
          mouthScaleX = 1.35;
          blushOpacity = 0.85;
          break;
        }
        default:
          break;
      }
    } else if (anim === 'walk' || anim === 'run') {
      const freq = anim === 'run' ? 12.5 : 8.2;
      const amp = anim === 'run' ? 0.82 : 0.52;
      hipsY = 0.85 + Math.abs(Math.sin(t * freq)) * (anim === 'run' ? 0.09 : 0.05);
      legLX = Math.sin(t * freq) * amp;
      legRX = -Math.sin(t * freq) * amp;
      armLX = -Math.sin(t * freq) * (amp * 0.85);
      armRX = Math.sin(t * freq) * (amp * 0.85);
      spineRotX = anim === 'run' ? 0.16 : 0.05;
      spineRotZ = Math.sin(t * freq) * 0.04;
    } else if (anim === 'jump') {
      hipsY = 0.9;
      armLX = -2.25;
      armRX = -2.25;
      legLX = -0.35;
      legRX = 0.28;
      mouthScaleX = 1.25;
      mouthScaleY = 1.2;
    } else if (anim === 'sit') {
      hipsY = 0.54;
      legLX = -1.42;
      legRX = -1.42;
      armLX = -0.3;
      armRX = -0.3;
    } else {
      // Gentle alive breathing idle
      hipsY = 0.86 + Math.sin(t * 2.1) * 0.015;
      spineRotX = Math.sin(t * 2.1) * 0.025;
      armLZ = 0.14 + Math.sin(t * 2.1) * 0.03;
      armRZ = -0.14 - Math.sin(t * 2.1) * 0.03;
      headRotY = Math.sin(t * 0.7) * 0.08;
    }

    // Apply smooth joint blending
    if (hipsRef.current) {
      hipsRef.current.position.y = lerp(hipsRef.current.position.y, hipsY, smooth);
      hipsRef.current.rotation.x = lerp(hipsRef.current.rotation.x, hipsRotX, smooth);
      hipsRef.current.rotation.z = lerp(hipsRef.current.rotation.z, hipsRotZ, smooth);
    }
    if (spineRef.current) {
      spineRef.current.rotation.x = lerp(spineRef.current.rotation.x, spineRotX, smooth);
      spineRef.current.rotation.z = lerp(spineRef.current.rotation.z, spineRotZ, smooth);
    }
    if (headRef.current) {
      headRef.current.rotation.x = lerp(headRef.current.rotation.x, headRotX, smooth);
      headRef.current.rotation.y = lerp(headRef.current.rotation.y, headRotY, smooth);
      headRef.current.rotation.z = lerp(headRef.current.rotation.z, headRotZ, smooth);
    }
    if (armLRef.current) {
      armLRef.current.rotation.x = lerp(armLRef.current.rotation.x, armLX, smooth);
      armLRef.current.rotation.z = lerp(armLRef.current.rotation.z, armLZ, smooth);
    }
    if (armRRef.current) {
      armRRef.current.rotation.x = lerp(armRRef.current.rotation.x, armRX, smooth);
      armRRef.current.rotation.z = lerp(armRRef.current.rotation.z, armRZ, smooth);
    }
    if (foreLRef.current) foreLRef.current.rotation.x = lerp(foreLRef.current.rotation.x, foreLX, smooth);
    if (foreRRef.current) foreRRef.current.rotation.x = lerp(foreRRef.current.rotation.x, foreRX, smooth);
    if (legLRef.current) legLRef.current.rotation.x = lerp(legLRef.current.rotation.x, legLX, smooth);
    if (legRRef.current) legRRef.current.rotation.x = lerp(legRRef.current.rotation.x, legRX, smooth);
    if (mouthRef.current) {
      mouthRef.current.scale.x = lerp(mouthRef.current.scale.x, mouthScaleX, smooth);
      mouthRef.current.scale.y = lerp(mouthRef.current.scale.y, mouthScaleY, smooth);
    }
    if (blushLRef.current && blushRRef.current) {
      (blushLRef.current.material as THREE.MeshBasicMaterial).opacity = lerp(
        (blushLRef.current.material as THREE.MeshBasicMaterial).opacity,
        blushOpacity,
        smooth
      );
      (blushRRef.current.material as THREE.MeshBasicMaterial).opacity = (blushLRef.current.material as THREE.MeshBasicMaterial).opacity;
    }

    // Automatic cute eye blinking
    const b = blinkRef.current;
    if (closeEyes) {
      b.amount = lerp(b.amount, 1, smooth);
    } else {
      b.timer -= dt;
      if (b.timer <= 0) {
        b.closing = true;
        b.timer = 2.6 + Math.random() * 2.4;
      }
      if (b.closing) {
        b.amount += dt * 11;
        if (b.amount >= 1) {
          b.amount = 1;
          b.closing = false;
        }
      } else {
        b.amount = Math.max(0, b.amount - dt * 9);
      }
    }
    if (eyelidLRef.current && eyelidRRef.current) {
      eyelidLRef.current.scale.y = Math.max(0.05, b.amount);
      eyelidRRef.current.scale.y = Math.max(0.05, b.amount);
    }

    if (skirtRef.current && (anim === 'walk' || anim === 'run' || action === 'spin' || action === 'dance')) {
      skirtRef.current.rotation.z = Math.sin(t * 6.0) * 0.06;
    }

    // Floating heart particles emitted during romantic actions
    if (heartBurstRef.current) {
      const showHearts =
        action === 'hug' ||
        action === 'kiss' ||
        action === 'cuddle' ||
        action === 'blowkiss' ||
        action === 'hearts' ||
        action === 'holdhands' ||
        action === 'spin';
      heartBurstRef.current.visible = Boolean(showHearts);
      if (showHearts) {
        heartBurstRef.current.children.forEach((ch, idx) => {
          const cycle = ((t * 0.85 + idx * 0.25) % 1);
          ch.position.y = 1.9 + cycle * 1.45;
          ch.position.x = Math.sin(t * 2.2 + idx * 2.1) * (0.28 + cycle * 0.22);
          ch.position.z = Math.cos(t * 2.0 + idx * 1.8) * 0.28;
          ch.scale.setScalar((1 - cycle * 0.65) * 0.14);
          ch.rotation.y = t * 2.2 + idx;
        });
      }
    }
  });

  const skin = profile.skinTone;
  const hair = profile.hairColor;
  const outfit = profile.outfitColor;
  const accent = profile.accentColor || '#ffd166';
  const eyeColor = profile.eyeColor || '#4f46e5';

  return (
    <group ref={rootRef} position={position} rotation={[0, rotationY || 0, 0]} scale={scale}>
      {/* Ground contact shadow disc */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#050314" transparent opacity={0.38} />
      </mesh>

      {/* Articulated Skeleton Root (Hips) */}
      <group ref={hipsRef} position={[0, 0.86, 0]}>
        {/* Pelvis / shorts / lower dress */}
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[0.38 * waistScale, 0.18, 0.26]} />
          <meshStandardMaterial color={hasDress ? outfit : '#1e1b4b'} roughness={0.6} />
        </mesh>

        {/* Flowing stylized skirt / gown */}
        {hasDress && (
          <mesh ref={skirtRef} position={[0, -0.22, 0]} castShadow>
            <cylinderGeometry
              args={[0.2, profile.outfitStyle === 'gown' ? 0.48 : 0.36, profile.outfitStyle === 'gown' ? 0.68 : 0.44, 16]}
            />
            <meshStandardMaterial color={outfit} roughness={0.45} metalness={0.12} />
          </mesh>
        )}

        {/* Legs */}
        <group ref={legLRef} position={[-0.11, -0.06, 0]}>
          <mesh position={[0, -0.28, 0]} castShadow>
            <capsuleGeometry args={[0.078, 0.36, 8, 12]} />
            <meshStandardMaterial color={hasDress ? skin : '#1e1b4b'} roughness={0.65} />
          </mesh>
          {/* Cute shoe */}
          <mesh position={[0, -0.62, 0.06]} castShadow>
            <boxGeometry args={[0.14, 0.11, 0.23]} />
            <meshStandardMaterial color={accent} roughness={0.4} />
          </mesh>
        </group>

        <group ref={legRRef} position={[0.11, -0.06, 0]}>
          <mesh position={[0, -0.28, 0]} castShadow>
            <capsuleGeometry args={[0.078, 0.36, 8, 12]} />
            <meshStandardMaterial color={hasDress ? skin : '#1e1b4b'} roughness={0.65} />
          </mesh>
          <mesh position={[0, -0.62, 0.06]} castShadow>
            <boxGeometry args={[0.14, 0.11, 0.23]} />
            <meshStandardMaterial color={accent} roughness={0.4} />
          </mesh>
        </group>

        {/* Spine / Torso */}
        <group ref={spineRef} position={[0, 0.08, 0]}>
          <mesh position={[0, 0.24, 0]} castShadow>
            <boxGeometry args={[0.38 * waistScale, 0.46, 0.24]} />
            <meshStandardMaterial color={outfit} roughness={0.5} metalness={profile.outfitStyle === 'suit' ? 0.2 : 0.06} />
          </mesh>
          {/* Outfit trim / collar / hoodie pocket / bow */}
          <mesh position={[0, 0.36, 0.126]}>
            <boxGeometry args={[0.14, 0.08, 0.03]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.22} />
          </mesh>
          {profile.outfitStyle === 'suit' && (
            <mesh position={[0, 0.2, 0.128]}>
              <boxGeometry args={[0.06, 0.26, 0.02]} />
              <meshStandardMaterial color={accent} />
            </mesh>
          )}
          {profile.outfitStyle === 'hoodie' && (
            <mesh position={[0, 0.48, -0.08]}>
              <sphereGeometry args={[0.19, 12, 10]} />
              <meshStandardMaterial color={outfit} roughness={0.75} />
            </mesh>
          )}
          {profile.outfitStyle === 'jacket' && (
            <>
              <mesh position={[-0.12, 0.24, 0.128]}>
                <boxGeometry args={[0.05, 0.44, 0.02]} />
                <meshStandardMaterial color={accent} />
              </mesh>
              <mesh position={[0.12, 0.24, 0.128]}>
                <boxGeometry args={[0.05, 0.44, 0.02]} />
                <meshStandardMaterial color={accent} />
              </mesh>
            </>
          )}

          {/* Left Arm */}
          <group ref={armLRef} position={[-shoulderW, 0.39, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[0.062, 0.2, 8, 10]} />
              <meshStandardMaterial color={hasDress ? skin : outfit} roughness={0.6} />
            </mesh>
            <group ref={foreLRef} position={[0, -0.28, 0]}>
              <mesh position={[0, -0.11, 0]} castShadow>
                <capsuleGeometry args={[0.055, 0.16, 8, 10]} />
                <meshStandardMaterial color={skin} roughness={0.65} />
              </mesh>
              <mesh position={[0, -0.22, 0]}>
                <sphereGeometry args={[0.062, 10, 10]} />
                <meshStandardMaterial color={skin} roughness={0.65} />
              </mesh>
            </group>
          </group>

          {/* Right Arm */}
          <group ref={armRRef} position={[shoulderW, 0.39, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[0.062, 0.2, 8, 10]} />
              <meshStandardMaterial color={hasDress ? skin : outfit} roughness={0.6} />
            </mesh>
            <group ref={foreRRef} position={[0, -0.28, 0]}>
              <mesh position={[0, -0.11, 0]} castShadow>
                <capsuleGeometry args={[0.055, 0.16, 8, 10]} />
                <meshStandardMaterial color={skin} roughness={0.65} />
              </mesh>
              <mesh position={[0, -0.22, 0]}>
                <sphereGeometry args={[0.062, 10, 10]} />
                <meshStandardMaterial color={skin} roughness={0.65} />
              </mesh>
            </group>
          </group>

          {/* Neck */}
          <mesh position={[0, 0.51, 0]}>
            <cylinderGeometry args={[0.075, 0.085, 0.12, 10]} />
            <meshStandardMaterial color={skin} roughness={0.65} />
          </mesh>

          {/* Cute Expressive Head */}
          <group ref={headRef} position={[0, 0.84, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.31, 24, 20]} />
              <meshStandardMaterial color={skin} roughness={0.58} />
            </mesh>

            {/* Cute ears */}
            <mesh position={[-0.3, -0.02, 0]}>
              <sphereGeometry args={[0.065, 10, 10]} />
              <meshStandardMaterial color={skin} roughness={0.6} />
            </mesh>
            <mesh position={[0.3, -0.02, 0]}>
              <sphereGeometry args={[0.065, 10, 10]} />
              <meshStandardMaterial color={skin} roughness={0.6} />
            </mesh>

            {/* Large expressive anime/indie eyes */}
            {[-0.11, 0.11].map((ex, i) => (
              <group key={i} position={[ex, 0.015, 0.258]}>
                {/* Sclera */}
                <mesh scale={[1, 1.18, 0.55]}>
                  <sphereGeometry args={[0.068, 14, 12]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                {/* Gradient Iris */}
                <mesh position={[0, -0.004, 0.028]} scale={[0.84, 1.0, 0.45]}>
                  <sphereGeometry args={[0.056, 12, 10]} />
                  <meshBasicMaterial color={eyeColor} />
                </mesh>
                {/* Pupil */}
                <mesh position={[0, -0.004, 0.044]} scale={[0.58, 0.72, 0.4]}>
                  <sphereGeometry args={[0.04, 10, 8]} />
                  <meshBasicMaterial color="#120b24" />
                </mesh>
                {/* Twin bright catchlight sparkles */}
                <mesh position={[-0.018, 0.022, 0.056]}>
                  <sphereGeometry args={[0.016, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0.018, -0.018, 0.056]}>
                  <sphereGeometry args={[0.009, 6, 6]} />
                  <meshBasicMaterial color="#ffe4f2" />
                </mesh>
                {/* Animated Eyelid */}
                <mesh
                  ref={i === 0 ? eyelidLRef : eyelidRRef}
                  position={[0, 0.01, 0.045]}
                  scale={[1.05, 0.05, 0.5]}
                >
                  <sphereGeometry args={[0.072, 10, 8]} />
                  <meshStandardMaterial color={skin} roughness={0.6} />
                </mesh>
              </group>
            ))}

            {/* Rosy glowing cheeks */}
            <mesh ref={blushLRef} position={[-0.17, -0.07, 0.25]} rotation={[0, -0.45, 0]} scale={[1.3, 0.65, 1]}>
              <circleGeometry args={[0.048, 12]} />
              <meshBasicMaterial color="#ff6fa5" transparent opacity={0.38} />
            </mesh>
            <mesh ref={blushRRef} position={[0.17, -0.07, 0.25]} rotation={[0, 0.45, 0]} scale={[1.3, 0.65, 1]}>
              <circleGeometry args={[0.048, 12]} />
              <meshBasicMaterial color="#ff6fa5" transparent opacity={0.38} />
            </mesh>

            {/* Cute smile / kissy mouth */}
            <mesh ref={mouthRef} position={[0, -0.115, 0.285]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.042, 0.012, 8, 16, Math.PI]} />
              <meshBasicMaterial color="#c94b7d" />
            </mesh>

            {/* Hairstyles */}
            <group>
              {/* Hair crown cap */}
              <mesh position={[0, 0.09, -0.02]}>
                <sphereGeometry args={[0.325, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
                <meshStandardMaterial color={hair} roughness={0.55} />
              </mesh>
              {/* Front bangs */}
              <mesh position={[0, 0.16, 0.23]} rotation={[0.35, 0, 0]}>
                <boxGeometry args={[0.42, 0.12, 0.14]} />
                <meshStandardMaterial color={hair} roughness={0.55} />
              </mesh>

              {profile.hairStyle === 'long' && (
                <>
                  <mesh position={[0, -0.22, -0.19]} castShadow>
                    <capsuleGeometry args={[0.24, 0.56, 10, 14]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                  <mesh position={[-0.24, -0.12, 0.05]}>
                    <capsuleGeometry args={[0.085, 0.36, 8, 10]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                  <mesh position={[0.24, -0.12, 0.05]}>
                    <capsuleGeometry args={[0.085, 0.36, 8, 10]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                </>
              )}

              {profile.hairStyle === 'bob' && (
                <>
                  <mesh position={[0, -0.06, -0.14]}>
                    <boxGeometry args={[0.56, 0.34, 0.28]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                </>
              )}

              {profile.hairStyle === 'ponytail' && (
                <group position={[0, 0.22, -0.28]} rotation={[-0.45, 0, 0]}>
                  <mesh position={[0, -0.18, -0.12]}>
                    <capsuleGeometry args={[0.12, 0.42, 8, 12]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                  <mesh position={[0, 0, 0]}>
                    <torusGeometry args={[0.09, 0.025, 8, 14]} />
                    <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.5} />
                  </mesh>
                </group>
              )}

              {profile.hairStyle === 'buns' && (
                <>
                  <mesh position={[-0.24, 0.28, -0.06]}>
                    <sphereGeometry args={[0.135, 14, 12]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                  <mesh position={[0.24, 0.28, -0.06]}>
                    <sphereGeometry args={[0.135, 14, 12]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                </>
              )}

              {profile.hairStyle === 'quiff' && (
                <mesh position={[0, 0.28, 0.14]} rotation={[-0.35, 0, 0]}>
                  <capsuleGeometry args={[0.13, 0.22, 8, 12]} />
                  <meshStandardMaterial color={hair} roughness={0.5} />
                </mesh>
              )}

              {profile.hairStyle === 'fringe' && (
                <>
                  <mesh position={[-0.18, 0.12, 0.23]} rotation={[0.3, 0, -0.25]}>
                    <boxGeometry args={[0.18, 0.18, 0.08]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                  <mesh position={[0.18, 0.12, 0.23]} rotation={[0.3, 0, 0.25]}>
                    <boxGeometry args={[0.18, 0.18, 0.08]} />
                    <meshStandardMaterial color={hair} roughness={0.55} />
                  </mesh>
                </>
              )}
            </group>

            {/* Customizable Accessories */}
            {profile.accessory === 'halo' && (
              <mesh position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.24, 0.025, 10, 28]} />
                <meshStandardMaterial color="#fff8cc" emissive="#ffd166" emissiveIntensity={2.5} />
              </mesh>
            )}
            {profile.accessory === 'catears' && (
              <>
                <mesh position={[-0.2, 0.34, 0.02]} rotation={[0, 0, 0.25]}>
                  <coneGeometry args={[0.1, 0.2, 4]} />
                  <meshStandardMaterial color={hair} emissive="#ff6fa5" emissiveIntensity={0.25} />
                </mesh>
                <mesh position={[0.2, 0.34, 0.02]} rotation={[0, 0, -0.25]}>
                  <coneGeometry args={[0.1, 0.2, 4]} />
                  <meshStandardMaterial color={hair} emissive="#ff6fa5" emissiveIntensity={0.25} />
                </mesh>
              </>
            )}
            {profile.accessory === 'flowercrown' && (
              <group position={[0, 0.27, 0.04]}>
                {[-0.22, -0.11, 0, 0.11, 0.22].map((fx, i) => (
                  <mesh key={i} position={[fx, 0.02 - Math.abs(fx) * 0.1, 0.22 - Math.abs(fx) * 0.25]}>
                    <sphereGeometry args={[0.055, 8, 8]} />
                    <meshStandardMaterial
                      color={i % 2 === 0 ? '#ff6fa5' : '#ffd166'}
                      emissive={i % 2 === 0 ? '#ff4d6d' : '#facc15'}
                      emissiveIntensity={0.85}
                    />
                  </mesh>
                ))}
              </group>
            )}
            {profile.accessory === 'heartglasses' && (
              <group position={[0, 0.02, 0.32]}>
                <mesh position={[-0.11, 0, 0]}>
                  <torusGeometry args={[0.075, 0.016, 8, 16]} />
                  <meshStandardMaterial color="#ff4d6d" emissive="#ff4d6d" emissiveIntensity={1.2} />
                </mesh>
                <mesh position={[0.11, 0, 0]}>
                  <torusGeometry args={[0.075, 0.016, 8, 16]} />
                  <meshStandardMaterial color="#ff4d6d" emissive="#ff4d6d" emissiveIntensity={1.2} />
                </mesh>
                <mesh position={[0, 0, 0]}>
                  <boxGeometry args={[0.08, 0.02, 0.02]} />
                  <meshStandardMaterial color="#ff4d6d" />
                </mesh>
              </group>
            )}
            {profile.accessory === 'bow' && (
              <group position={[0.18, 0.3, 0.06]} rotation={[0, 0.3, -0.3]}>
                <mesh position={[-0.08, 0, 0]}>
                  <sphereGeometry args={[0.075, 10, 8]} />
                  <meshStandardMaterial color="#ff4d6d" emissive="#ff4d6d" emissiveIntensity={0.45} />
                </mesh>
                <mesh position={[0.08, 0, 0]}>
                  <sphereGeometry args={[0.075, 10, 8]} />
                  <meshStandardMaterial color="#ff4d6d" emissive="#ff4d6d" emissiveIntensity={0.45} />
                </mesh>
              </group>
            )}
            {profile.accessory === 'partyhat' && (
              <group position={[0, 0.42, 0]} rotation={[0, 0, -0.1]}>
                <mesh>
                  <coneGeometry args={[0.16, 0.38, 14]} />
                  <meshStandardMaterial color="#ffd166" emissive="#c084fc" emissiveIntensity={0.6} />
                </mesh>
                <mesh position={[0, 0.21, 0]}>
                  <sphereGeometry args={[0.05, 8, 8]} />
                  <meshStandardMaterial color="#ff4d6d" emissive="#ff4d6d" emissiveIntensity={1.8} />
                </mesh>
              </group>
            )}
            {profile.accessory === 'crown' && (
              <mesh position={[0, 0.36, 0]}>
                <cylinderGeometry args={[0.18, 0.14, 0.16, 6]} />
                <meshStandardMaterial color="#ffd166" metalness={0.85} roughness={0.18} emissive="#f59e0b" emissiveIntensity={0.55} />
              </mesh>
            )}
          </group>
        </group>
      </group>

      {/* Floating hearts emitter during couple interactions */}
      <group ref={heartBurstRef} visible={false}>
        {[0, 1, 2, 3].map((idx) => (
          <mesh key={idx}>
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial color={idx % 2 === 0 ? '#ff4d6d' : '#ff99c2'} />
          </mesh>
        ))}
      </group>

      {/* Crisp CanvasTexture Nameplate */}
      {showNameTag && (
        <sprite position={[0, 2.52, 0]} scale={[1.65, 0.41, 1]}>
          <spriteMaterial map={nameTex} transparent depthWrite={false} />
        </sprite>
      )}
    </group>
  );
}
