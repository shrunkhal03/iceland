import { memo, useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { resolveQualityProfile } from '../utils/deviceQuality';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  clampToIsland,
  getCinemaWorldLayout,
  getCoupleBedWorldPose,
  getNearestLocation,
  getTerrainHeight,
  HIDDEN_HEART_SPOTS,
} from '../world/locations';
import type {
  ActiveCoupleAction,
  AnyActionType,
  AvatarProfile,
  CelebrationState,
  CinemaPose,
  CinemaState,
  CompanionMode,
  CoupleActionAnchor,
  FollowLinkState,
  GraphicsSettings,
  InteractionPreferences,
  MemoryPhoto,
  MiniGameState,
  PhotoMomentLighting,
  PhotoMomentPose,
  PlayerState,
  PlayerTransform,
} from '../types';
import { SkyAndAtmosphere } from './SkyAndAtmosphere';
import { OceanWater } from './OceanWater';
import { IslandTerrain } from './IslandTerrain';
import {
  BonfireArea,
  CoupleHouse,
  DanceFloor,
  NewYearStage,
  RomanticBeach,
} from './IslandLocationsA';
import {
  FerrisWheel,
  HeartGarden,
  LoveBridge,
  PhotoBooth,
  StarGazingHill,
} from './IslandLocationsB';
import { StylizedAvatar } from './Avatar';
import { CelebrationFX } from './CelebrationFX';
import { MemoriesGarden } from './MemoriesGarden';
import { PrivateCinema } from './PrivateCinema';
import { GiantCentralHeart, Golden2027Arch, GrandWelcomeGate } from './WelcomeWorld';

export interface SceneHandle {
  teleportTo: (x: number, z: number, ry?: number) => void;
  capturePhoto: (titleText?: string) => string | null;
  getMyTransform: () => PlayerTransform;
  getPartnerTransform: () => PlayerTransform | null;
}

interface IslandSceneProps {
  mode: 'menu' | 'play';
  mySeat: 0 | 1;
  myProfile: AvatarProfile;
  players: Array<PlayerState | null>;
  activeAction: ActiveCoupleAction | null;
  followLink: FollowLinkState;
  companionMode: CompanionMode;
  preferences: InteractionPreferences;
  memories: MemoryPhoto[];
  roomToken: string;
  unreadNotesCount: number;
  cinema: CinemaState;
  cinemaSeated: boolean;
  cinemaPose: CinemaPose;
  photoMomentActive: boolean;
  photoMomentPose: PhotoMomentPose;
  photoMomentLighting: PhotoMomentLighting;
  photoMomentZoom: number;
  celebration: CelebrationState;
  countdownTarget: number;
  serverOffsetMs: number;
  miniGame: MiniGameState | null;
  settings: GraphicsSettings;
  cameraMode: 'follow' | 'photobooth' | 'celebration' | 'cinema' | 'photomoment';
  joystickRef: MutableRefObject<{ x: number; y: number }>;
  jumpRequestRef: MutableRefObject<boolean>;
  sceneHandleRef: MutableRefObject<SceneHandle | null>;
  onMoveEmit: (t: PlayerTransform) => void;
  onCompanionMoveEmit: (t: PlayerTransform) => void;
  onHoldHandsMove: (anchor: CoupleActionAnchor) => void;
  onLocationChange: (locId: string, locName: string, locIcon: string) => void;
  onCollectHeart: (index: number) => void;
  onPartnerProximity: (near: boolean) => void;
  onOpenMemory: (photoId: string | null) => void;
  onOpenLoveNotes: () => void;
  onAiAutoHug: () => void;
  onVideoElementReady?: (el: HTMLVideoElement | null) => void;
  onVideoError?: (msg: string) => void;
  onOpenCinemaPanel?: () => void;
  onTapCentralHeart?: () => void;
  boyfriendName: string;
  girlfriendName: string;
}

function HiddenHearts({
  miniGame,
  onCollectHeart,
  myPosRef,
}: {
  miniGame: MiniGameState | null;
  onCollectHeart: (i: number) => void;
  myPosRef: MutableRefObject<THREE.Vector3>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const collectedLocalRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (miniGame?.type !== 'heart_hunt') {
      collectedLocalRef.current.clear();
    }
  }, [miniGame?.type, miniGame?.startedAt]);

  useFrame((state) => {
    if (miniGame?.type !== 'heart_hunt' || !groupRef.current) return;
    const t = state.clock.elapsedTime;
    const found = miniGame.foundHearts || [];
    groupRef.current.children.forEach((child, i) => {
      const spot = HIDDEN_HEART_SPOTS[i];
      if (!spot) return;
      const isFound = found.includes(i);
      child.visible = !isFound;
      if (!isFound) {
        child.position.y = getTerrainHeight(spot.x, spot.z) + 1.15 + Math.sin(t * 2.6 + i) * 0.25;
        child.rotation.y = t * 1.8 + i;
        const d = Math.hypot(myPosRef.current.x - spot.x, myPosRef.current.z - spot.z);
        if (d < 1.9 && !collectedLocalRef.current.has(i)) {
          collectedLocalRef.current.add(i);
          onCollectHeart(i);
        }
      }
    });
  });

  if (miniGame?.type !== 'heart_hunt') return null;

  return (
    <group ref={groupRef}>
      {HIDDEN_HEART_SPOTS.map((spot, i) => (
        <group key={i} position={[spot.x, getTerrainHeight(spot.x, spot.z) + 1.2, spot.z]}>
          <mesh>
            <octahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#ff99c2" emissive="#ff4d6d" emissiveIntensity={2.6} />
          </mesh>
          <pointLight color="#ff4d6d" intensity={4.5} distance={7} decay={2} />
        </group>
      ))}
    </group>
  );
}

function SceneInner({
  mode,
  mySeat,
  myProfile,
  players,
  activeAction,
  followLink,
  companionMode,
  preferences,
  memories,
  roomToken,
  unreadNotesCount,
  cinema,
  cinemaSeated,
  cinemaPose,
  photoMomentActive,
  photoMomentPose,
  photoMomentLighting,
  photoMomentZoom,
  celebration,
  countdownTarget,
  serverOffsetMs,
  miniGame,
  settings,
  cameraMode,
  joystickRef,
  jumpRequestRef,
  sceneHandleRef,
  onMoveEmit,
  onCompanionMoveEmit,
  onHoldHandsMove,
  onLocationChange,
  onCollectHeart,
  onPartnerProximity,
  onOpenMemory,
  onOpenLoveNotes,
  onAiAutoHug,
  onVideoElementReady,
  onVideoError,
  onOpenCinemaPanel,
  onTapCentralHeart,
  boyfriendName,
  girlfriendName,
}: IslandSceneProps) {
  const { camera, gl } = useThree();

  const myPosRef = useRef(new THREE.Vector3(mySeat === 0 ? -1.1 : 1.1, getTerrainHeight(0, 24.5), 24.5));
  const myRyRef = useRef(Math.PI);
  const myVelYRef = useRef(0);
  const myGroundedRef = useRef(true);
  const myAnimRef = useRef<'idle' | 'walk' | 'run' | 'jump' | 'sit'>('idle');

  const partnerPosRef = useRef(new THREE.Vector3(mySeat === 0 ? 1.1 : -1.1, getTerrainHeight(0, 24.5), 24.5));
  const partnerRyRef = useRef(Math.PI);
  const partnerTargetRef = useRef<PlayerTransform | null>(null);

  const myAvatarGroupRef = useRef<THREE.Group>(null);
  const partnerAvatarGroupRef = useRef<THREE.Group>(null);
  const claspRef = useRef<THREE.Mesh>(null);
  const pairAnchorRef = useRef<CoupleActionAnchor>({ x: 0, y: 0.9, z: 6.5, ry: Math.PI, moving: false, anim: 'idle' });
  const pairAnimRef = useRef<'idle' | 'walk' | 'run'>('idle');
  const lastPairEmitRef = useRef(0);
  const aiAnimRef = useRef<'idle' | 'walk' | 'run' | 'sit'>('idle');
  const aiActionRef = useRef<AnyActionType | null>(null);
  const aiActionTimerRef = useRef(0);
  const aiExploreIdxRef = useRef(0);
  const aiExploreWaitRef = useRef(0);
  const aiAffectionCooldownRef = useRef(26);
  const aiGreetedRef = useRef(false);
  const lastCompanionEmitRef = useRef(0);

  const camYawRef = useRef(0);
  const camPitchRef = useRef(0.32);
  const camDistRef = useRef(9.2);
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const lastEmitRef = useRef(0);
  const lastLocRef = useRef('');
  const lastProxRef = useRef(false);

  const partnerSeat: 0 | 1 = mySeat === 0 ? 1 : 0;
  const myPlayerState = players[mySeat];
  const partnerPlayerState = players[partnerSeat];

  // Sync incoming partner transform target for smooth interpolation
  useEffect(() => {
    if (partnerPlayerState?.pos) {
      partnerTargetRef.current = partnerPlayerState.pos;
    }
  }, [partnerPlayerState?.pos]);

  // Sync incoming Hold Hands anchor
  useEffect(() => {
    if (activeAction?.type === 'holdhands') {
      pairAnchorRef.current = { ...activeAction.anchor };
      pairAnimRef.current = activeAction.anchor.anim || 'idle';
    }
  }, [activeAction]);

  // Input listeners (keyboard + mouse drag orbit + scroll zoom + touch orbit)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (k === ' ') {
        e.preventDefault();
        jumpRequestRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    const dom = gl.domElement;
    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 0 || e.pointerType === 'touch') {
        dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      const sens = 0.0055 * (settings.cameraSensitivity || 1);
      camYawRef.current -= dx * sens;
      const invert = settings.invertY ? -1 : 1;
      camPitchRef.current = Math.max(0.08, Math.min(1.12, camPitchRef.current + dy * sens * invert));
    };
    const onPointerUp = () => {
      dragRef.current.active = false;
    };
    const onWheel = (e: WheelEvent) => {
      camDistRef.current = Math.max(3.6, Math.min(20, camDistRef.current + e.deltaY * 0.01));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl.domElement, jumpRequestRef, settings.cameraSensitivity, settings.invertY]);

  // Expose imperative handle (teleport + Photo Booth Polaroid PNG capture!)
  useEffect(() => {
    sceneHandleRef.current = {
      teleportTo: (x: number, z: number, ry?: number) => {
        const clamped = clampToIsland(x, z);
        const h = getTerrainHeight(clamped.x, clamped.z);
        myPosRef.current.set(clamped.x, h, clamped.z);
        if (ry !== undefined) myRyRef.current = ry;
        myVelYRef.current = 0;
        myGroundedRef.current = true;
        onMoveEmit({
          x: clamped.x,
          y: h,
          z: clamped.z,
          ry: myRyRef.current,
          anim: 'idle',
        });
      },
      getMyTransform: () => ({
        x: myPosRef.current.x,
        y: myPosRef.current.y,
        z: myPosRef.current.z,
        ry: myRyRef.current,
        anim: myAnimRef.current,
      }),
      getPartnerTransform: () =>
        partnerPlayerState
          ? {
              x: partnerPosRef.current.x,
              y: partnerPosRef.current.y,
              z: partnerPosRef.current.z,
              ry: partnerRyRef.current,
            }
          : null,
      capturePhoto: (titleText = 'MIDNIGHT ISLAND • 2027') => {
        try {
          const srcCanvas = gl.domElement;
          const out = document.createElement('canvas');
          const cw = 960;
          const ch = 720;
          out.width = cw;
          out.height = ch;
          const ctx = out.getContext('2d');
          if (!ctx) return null;

          // Polaroid dark velvet frame
          const frameGrad = ctx.createLinearGradient(0, 0, cw, ch);
          frameGrad.addColorStop(0, '#140c2e');
          frameGrad.addColorStop(1, '#26123d');
          ctx.fillStyle = frameGrad;
          ctx.fillRect(0, 0, cw, ch);

          // Draw live WebGL canvas cropped cleanly
          const pad = 28;
          const bottomSpace = 96;
          const dw = cw - pad * 2;
          const dh = ch - pad - bottomSpace;
          const srcRatio = srcCanvas.width / Math.max(1, srcCanvas.height);
          const dstRatio = dw / dh;
          let sx = 0,
            sy = 0,
            sw = srcCanvas.width,
            sh = srcCanvas.height;
          if (srcRatio > dstRatio) {
            sw = sh * dstRatio;
            sx = (srcCanvas.width - sw) / 2;
          } else {
            sh = sw / dstRatio;
            sy = (srcCanvas.height - sh) / 2;
          }
          ctx.drawImage(srcCanvas, sx, sy, sw, sh, pad, pad, dw, dh);

          // Glowing golden border around photo
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 4;
          ctx.strokeRect(pad, pad, dw, dh);

          // Romantic polaroid stamp
          ctx.textAlign = 'center';
          ctx.font = '700 30px "Playfair Display", serif';
          ctx.fillStyle = '#fff0f6';
          ctx.fillText(titleText, cw / 2, ch - 46);
          ctx.font = '500 18px Outfit, sans-serif';
          ctx.fillStyle = '#ffd166';
          ctx.fillText(
            `${myProfile.name}${partnerPlayerState ? ` ♥ ${partnerPlayerState.profile.name}` : ''}  •  ${new Date().toLocaleDateString()}`,
            cw / 2,
            ch - 18
          );
          return out.toDataURL('image/png');
        } catch {
          return null;
        }
      },
    };
  }, [gl.domElement, myProfile.name, onMoveEmit, partnerPlayerState, sceneHandleRef]);

  // Compute precise paired world positions for synchronized couple interactions
  const getPairedPose = (
    act: ActiveCoupleAction,
    elapsed: number,
    isInitiator: boolean
  ): { x: number; y: number; z: number; ry: number } => {
    const a = act.anchor;
    const fx = Math.sin(a.ry);
    const fz = Math.cos(a.ry);
    const rx = Math.cos(a.ry);
    const rz = -Math.sin(a.ry);
    const sign = isInitiator ? -1 : 1;

    switch (act.type) {
      case 'hug':
        return {
          x: a.x + fx * sign * 0.24,
          y: a.y,
          z: a.z + fz * sign * 0.24,
          ry: isInitiator ? a.ry : a.ry + Math.PI,
        };
      case 'kiss':
        return {
          x: a.x + fx * sign * 0.22,
          y: a.y,
          z: a.z + fz * sign * 0.22,
          ry: isInitiator ? a.ry : a.ry + Math.PI,
        };
      case 'dance':
        return {
          x: a.x + fx * sign * 0.56,
          y: a.y,
          z: a.z + fz * sign * 0.56,
          ry: isInitiator ? a.ry : a.ry + Math.PI,
        };
      case 'holdhands':
        return {
          x: a.x + rx * sign * 0.42,
          y: a.y,
          z: a.z + rz * sign * 0.42,
          ry: a.ry,
        };
      case 'cuddle':
        return {
          x: a.x + rx * sign * 0.23,
          y: a.y,
          z: a.z + rz * sign * 0.23,
          ry: a.ry,
        };
      case 'sleep': {
        const bed = getCoupleBedWorldPose();
        return {
          x: bed.x + bed.rightX * sign * 0.44,
          y: bed.y,
          z: bed.z + bed.rightZ * sign * 0.44,
          ry: bed.ry,
        };
      }
      case 'sit':
        return {
          x: a.x + rx * sign * 0.4,
          y: a.y,
          z: a.z + rz * sign * 0.4,
          ry: a.ry,
        };
      case 'spin': {
        const spinAngle = a.ry + elapsed * 3.1 + (isInitiator ? 0 : Math.PI);
        return {
          x: a.x + Math.sin(spinAngle) * 0.55,
          y: a.y,
          z: a.z + Math.cos(spinAngle) * 0.55,
          ry: spinAngle + Math.PI,
        };
      }
      case 'piggyback':
        return {
          x: a.x + (isInitiator ? 0 : -fx * 0.26),
          y: a.y + (isInitiator ? 0 : 0.62),
          z: a.z + (isInitiator ? 0 : -fz * 0.26),
          ry: a.ry,
        };
      case 'fireworks':
        return {
          x: a.x + rx * sign * 0.38,
          y: a.y,
          z: a.z + rz * sign * 0.38,
          ry: Math.PI, // Both face the giant 2027 stage & fireworks!
        };
    }
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const smooth = 1 - Math.exp(-10 * dt);

    // Cinematic orbiting camera on Main Menu
    if (mode === 'menu') {
      const orbitA = t * 0.095;
      const dist = 34;
      camera.position.set(
        Math.sin(orbitA) * dist,
        13.5 + Math.sin(t * 0.25) * 1.4,
        Math.cos(orbitA) * dist * 0.85
      );
      camera.lookAt(0, 3.6, -4);
      return;
    }

    // Helper to read local player's directional input (relative to camera)
    const keys = keysRef.current;
    let moveX = 0;
    let moveZ = 0;
    if (keys['w'] || keys['arrowup']) moveZ -= 1;
    if (keys['s'] || keys['arrowdown']) moveZ += 1;
    if (keys['a'] || keys['arrowleft']) moveX -= 1;
    if (keys['d'] || keys['arrowright']) moveX += 1;
    if (Math.abs(joystickRef.current.x) > 0.08 || Math.abs(joystickRef.current.y) > 0.08) {
      moveX += joystickRef.current.x;
      moveZ += joystickRef.current.y;
    }
    const inputLen = Math.hypot(moveX, moveZ);
    const isRunning = Boolean(keys['shift']);

    // Active coupled animation positions
    if (activeAction) {
      if (activeAction.type === 'holdhands') {
        // Hold Hands WALK TOGETHER: moving steers the shared pair anchor & notifies partner!
        if (inputLen > 0.05) {
          const nx = moveX / Math.max(1, inputLen);
          const nz = moveZ / Math.max(1, inputLen);
          const speed = isRunning ? 6.2 : 4.2;
          const sinY = Math.sin(camYawRef.current);
          const cosY = Math.cos(camYawRef.current);
          const vx = (nx * cosY + nz * sinY) * speed;
          const vz = (-nx * sinY + nz * cosY) * speed;
          const clamped = clampToIsland(pairAnchorRef.current.x + vx * dt, pairAnchorRef.current.z + vz * dt);
          const targetAngle = Math.atan2(vx, vz);
          let diff = targetAngle - pairAnchorRef.current.ry;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pairAnchorRef.current.x = clamped.x;
          pairAnchorRef.current.z = clamped.z;
          pairAnchorRef.current.y = getTerrainHeight(clamped.x, clamped.z);
          pairAnchorRef.current.ry += diff * Math.min(1, dt * 10);
          pairAnchorRef.current.moving = true;
          pairAnchorRef.current.anim = isRunning ? 'run' : 'walk';
          pairAnimRef.current = pairAnchorRef.current.anim;
          myAnimRef.current = pairAnchorRef.current.anim;

          const now = performance.now();
          if (now - lastPairEmitRef.current > 50) {
            lastPairEmitRef.current = now;
            onHoldHandsMove({ ...pairAnchorRef.current });
          }
        } else if (pairAnchorRef.current.moving) {
          // Stop together naturally the moment mover stops!
          pairAnchorRef.current.moving = false;
          pairAnchorRef.current.anim = 'idle';
          pairAnimRef.current = 'idle';
          myAnimRef.current = 'idle';
          onHoldHandsMove({ ...pairAnchorRef.current });
        } else {
          pairAnimRef.current = activeAction.anchor.anim || 'idle';
          myAnimRef.current = pairAnimRef.current;
        }

        const syncedAction: ActiveCoupleAction = { ...activeAction, anchor: pairAnchorRef.current };
        const myRoleInit = activeAction.initiatorSeat === mySeat;
        const myTarget = getPairedPose(syncedAction, 0, myRoleInit);
        myPosRef.current.x = THREE.MathUtils.lerp(myPosRef.current.x, myTarget.x, smooth);
        myPosRef.current.y = THREE.MathUtils.lerp(myPosRef.current.y, myTarget.y, smooth);
        myPosRef.current.z = THREE.MathUtils.lerp(myPosRef.current.z, myTarget.z, smooth);
        myRyRef.current = myTarget.ry;

        if (partnerPlayerState) {
          const pTarget = getPairedPose(syncedAction, 0, !myRoleInit);
          partnerPosRef.current.x = THREE.MathUtils.lerp(partnerPosRef.current.x, pTarget.x, smooth);
          partnerPosRef.current.y = THREE.MathUtils.lerp(partnerPosRef.current.y, pTarget.y, smooth);
          partnerPosRef.current.z = THREE.MathUtils.lerp(partnerPosRef.current.z, pTarget.z, smooth);
          partnerRyRef.current = pTarget.ry;
        }

        if (claspRef.current) {
          claspRef.current.visible = Boolean(partnerPlayerState);
          claspRef.current.position.set(
            pairAnchorRef.current.x,
            pairAnchorRef.current.y + 0.94,
            pairAnchorRef.current.z
          );
          claspRef.current.scale.setScalar(0.85 + Math.sin(t * 4.5) * 0.14);
        }
      } else {
        if (claspRef.current) claspRef.current.visible = false;
        const elapsed = Math.max(0, (Date.now() + serverOffsetMs - activeAction.startedAt) / 1000);
        const myRoleInit = activeAction.initiatorSeat === mySeat;
        const myTarget = getPairedPose(activeAction, elapsed, myRoleInit);
        myPosRef.current.x = THREE.MathUtils.lerp(myPosRef.current.x, myTarget.x, smooth);
        myPosRef.current.y = THREE.MathUtils.lerp(myPosRef.current.y, myTarget.y, smooth);
        myPosRef.current.z = THREE.MathUtils.lerp(myPosRef.current.z, myTarget.z, smooth);
        myRyRef.current = myTarget.ry;

        if (partnerPlayerState) {
          const pTarget = getPairedPose(activeAction, elapsed, !myRoleInit);
          partnerPosRef.current.x = THREE.MathUtils.lerp(partnerPosRef.current.x, pTarget.x, smooth);
          partnerPosRef.current.y = THREE.MathUtils.lerp(partnerPosRef.current.y, pTarget.y, smooth);
          partnerPosRef.current.z = THREE.MathUtils.lerp(partnerPosRef.current.z, pTarget.z, smooth);
          partnerRyRef.current = pTarget.ry;
        }
      }
    } else {
      if (claspRef.current) claspRef.current.visible = false;

      const autoHoldHands =
        !activeAction &&
        !partnerPlayerState?.online &&
        (companionMode === 'follow' || companionMode === 'walk') &&
        Boolean(preferences.allowHoldHands);

      // Interpolate remote partner transform smoothly (real player) OR keep hand-in-hand / alive AI Companion (offline!)
      if (partnerPlayerState?.online) {
        aiActionRef.current = null;
        aiGreetedRef.current = false;
        if (partnerTargetRef.current) {
          const pt = partnerTargetRef.current;
          partnerPosRef.current.x = THREE.MathUtils.lerp(partnerPosRef.current.x, pt.x, smooth);
          partnerPosRef.current.y = THREE.MathUtils.lerp(partnerPosRef.current.y, pt.y, smooth);
          partnerPosRef.current.z = THREE.MathUtils.lerp(partnerPosRef.current.z, pt.z, smooth);
          let diff = pt.ry - partnerRyRef.current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          partnerRyRef.current += diff * smooth;
        }
      } else if (autoHoldHands) {
        // Walk hand-in-hand side-by-side naturally whenever walking together!
        const rx = Math.cos(myRyRef.current);
        const rz = -Math.sin(myRyRef.current);
        const targetX = myPosRef.current.x + rx * (mySeat === 0 ? 0.84 : -0.84);
        const targetZ = myPosRef.current.z + rz * (mySeat === 0 ? 0.84 : -0.84);
        partnerPosRef.current.x = THREE.MathUtils.lerp(partnerPosRef.current.x, targetX, smooth);
        partnerPosRef.current.z = THREE.MathUtils.lerp(partnerPosRef.current.z, targetZ, smooth);
        partnerPosRef.current.y = THREE.MathUtils.lerp(
          partnerPosRef.current.y,
          getTerrainHeight(partnerPosRef.current.x, partnerPosRef.current.z),
          smooth
        );
        let diff = myRyRef.current - partnerRyRef.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        partnerRyRef.current += diff * smooth;
        aiAnimRef.current = myAnimRef.current === 'run' ? 'run' : myAnimRef.current === 'walk' ? 'walk' : 'idle';
        aiActionRef.current = 'holdhands';

        if (claspRef.current) {
          claspRef.current.visible = true;
          claspRef.current.position.set(
            (myPosRef.current.x + partnerPosRef.current.x) / 2,
            (myPosRef.current.y + partnerPosRef.current.y) / 2 + 0.94,
            (myPosRef.current.z + partnerPosRef.current.z) / 2
          );
          claspRef.current.scale.setScalar(0.85 + Math.sin(t * 4.5) * 0.14);
        }

        const nowC = performance.now();
        if (nowC - lastCompanionEmitRef.current > 500) {
          lastCompanionEmitRef.current = nowC;
          onCompanionMoveEmit({
            x: Number(partnerPosRef.current.x.toFixed(2)),
            y: Number(partnerPosRef.current.y.toFixed(2)),
            z: Number(partnerPosRef.current.z.toFixed(2)),
            ry: Number(partnerRyRef.current.toFixed(2)),
            anim: aiAnimRef.current,
          });
        }
      } else {
        // ===== AUTONOMOUS ALIVE OFFLINE AI COMPANION =====
        const spots = [
          { x: 0, z: 22 }, // Beach
          { x: 11, z: 17 }, // Memories Garden
          { x: 0, z: 2.5 }, // Dance Floor
          { x: -12, z: 16 }, // Bonfire
          { x: 15, z: 7 }, // Heart Garden
          { x: 0, z: -3.5 }, // Stage
        ];
        let targetX = partnerPosRef.current.x;
        let targetZ = partnerPosRef.current.z;
        let stopDist = 1.65;
        let desiredIdleAnim: 'idle' | 'sit' = 'idle';

        if (companionMode === 'follow') {
          targetX = myPosRef.current.x;
          targetZ = myPosRef.current.z;
          stopDist = 1.75;
        } else if (companionMode === 'walk') {
          const rx = Math.cos(myRyRef.current);
          const rz = -Math.sin(myRyRef.current);
          targetX = myPosRef.current.x + rx * 1.3;
          targetZ = myPosRef.current.z + rz * 1.3;
          stopDist = 0.55;
        } else if (companionMode === 'stay') {
          stopDist = 999;
        } else if (companionMode === 'explore') {
          const spot = spots[aiExploreIdxRef.current % spots.length];
          targetX = spot.x;
          targetZ = spot.z;
          stopDist = 1.4;
          const sd = Math.hypot(targetX - partnerPosRef.current.x, targetZ - partnerPosRef.current.z);
          if (sd <= stopDist + 0.3) {
            aiExploreWaitRef.current += dt;
            if (aiExploreWaitRef.current > 6) {
              aiExploreWaitRef.current = 0;
              aiExploreIdxRef.current = (aiExploreIdxRef.current + 1) % spots.length;
            }
          }
        } else if (companionMode === 'relax') {
          // Sit peacefully near the bonfire / beach spot
          targetX = -9.6;
          targetZ = 15.2;
          stopDist = 1.1;
          desiredIdleAnim = 'sit';
        }

        const dx = targetX - partnerPosRef.current.x;
        const dz = targetZ - partnerPosRef.current.z;
        const dist = Math.hypot(dx, dz);
        const distToMe = Math.hypot(myPosRef.current.x - partnerPosRef.current.x, myPosRef.current.z - partnerPosRef.current.z);

        // Update transient AI gesture timers (wave / spontaneous dance near dance floor)
        if (aiActionTimerRef.current > 0) {
          aiActionTimerRef.current -= dt;
          if (aiActionTimerRef.current <= 0) aiActionRef.current = null;
        }

        if (dist > stopDist && companionMode !== 'stay') {
          const speed = dist > 6.5 ? 6.8 : 4.2;
          const nx = dx / dist;
          const nz = dz / dist;
          const nextP = clampToIsland(partnerPosRef.current.x + nx * speed * dt, partnerPosRef.current.z + nz * speed * dt);
          partnerPosRef.current.x = nextP.x;
          partnerPosRef.current.z = nextP.z;
          partnerPosRef.current.y = THREE.MathUtils.lerp(partnerPosRef.current.y, getTerrainHeight(nextP.x, nextP.z), smooth);
          const ang = Math.atan2(nx, nz);
          let diff = ang - partnerRyRef.current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          partnerRyRef.current += diff * Math.min(1, dt * 8);
          aiAnimRef.current = dist > 6.5 ? 'run' : 'walk';
        } else {
          partnerPosRef.current.y = THREE.MathUtils.lerp(
            partnerPosRef.current.y,
            getTerrainHeight(partnerPosRef.current.x, partnerPosRef.current.z),
            smooth
          );
          aiAnimRef.current = desiredIdleAnim;
          // Look affectionately toward the online player when standing nearby
          if (distToMe < 9) {
            const lookAng = Math.atan2(
              myPosRef.current.x - partnerPosRef.current.x,
              myPosRef.current.z - partnerPosRef.current.z
            );
            let diff = lookAng - partnerRyRef.current;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            partnerRyRef.current += diff * Math.min(1, dt * 4);
          }

          // Auto wave greeting when player first enters near companion
          if (preferences.aiAutoGreet && !aiGreetedRef.current && distToMe < 6) {
            aiGreetedRef.current = true;
            aiActionRef.current = 'wave';
            aiActionTimerRef.current = 3.2;
          }

          // Occasional spontaneous dancing when standing on the Dance Floor
          const nearDanceFloor = Math.hypot(partnerPosRef.current.x, partnerPosRef.current.z - 2.5) < 4.5;
          if (!aiActionRef.current && nearDanceFloor && Math.random() < dt * 0.16) {
            aiActionRef.current = 'dance';
            aiActionTimerRef.current = 5.5;
          }

          // Occasional sweet autonomous hug when player stands close & preference enabled
          aiAffectionCooldownRef.current -= dt;
          if (
            preferences.aiAutoAffection &&
            preferences.allowHug &&
            !aiActionRef.current &&
            aiAffectionCooldownRef.current <= 0 &&
            distToMe < 3.4
          ) {
            aiAffectionCooldownRef.current = 38 + Math.random() * 25;
            onAiAutoHug();
          }
        }

        // Persist AI companion position ~2Hz so real partner spawns at EXACT spot on join!
        const nowC = performance.now();
        if (nowC - lastCompanionEmitRef.current > 500) {
          lastCompanionEmitRef.current = nowC;
          onCompanionMoveEmit({
            x: Number(partnerPosRef.current.x.toFixed(2)),
            y: Number(partnerPosRef.current.y.toFixed(2)),
            z: Number(partnerPosRef.current.z.toFixed(2)),
            ry: Number(partnerRyRef.current.toFixed(2)),
            anim: aiAnimRef.current,
          });
        }
      }

      const amFollowing =
        followLink.mode === 'follow' &&
        followLink.followerSeat === mySeat &&
        Boolean(partnerPlayerState?.online);

      let vx = 0;
      let vz = 0;
      let isMoving = false;
      let moveAnim: 'idle' | 'walk' | 'run' = 'idle';

      if (inputLen > 0.05) {
        const nx = moveX / Math.max(1, inputLen);
        const nz = moveZ / Math.max(1, inputLen);
        const speed = isRunning ? 8.6 : 5.4;
        const sinY = Math.sin(camYawRef.current);
        const cosY = Math.cos(camYawRef.current);
        vx = (nx * cosY + nz * sinY) * speed;
        vz = (-nx * sinY + nz * cosY) * speed;
        const nextPos = clampToIsland(myPosRef.current.x + vx * dt, myPosRef.current.z + vz * dt);
        myPosRef.current.x = nextPos.x;
        myPosRef.current.z = nextPos.z;
        const targetAngle = Math.atan2(vx, vz);
        let diff = targetAngle - myRyRef.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        myRyRef.current += diff * Math.min(1, dt * 12);
        isMoving = true;
        moveAnim = isRunning ? 'run' : 'walk';
      } else if (amFollowing) {
        // Automatic smooth Follow Partner steering!
        const dx = partnerPosRef.current.x - myPosRef.current.x;
        const dz = partnerPosRef.current.z - myPosRef.current.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.75) {
          const speed = dist > 5.5 ? 7.6 : 4.9;
          vx = (dx / dist) * speed;
          vz = (dz / dist) * speed;
          const nextPos = clampToIsland(myPosRef.current.x + vx * dt, myPosRef.current.z + vz * dt);
          myPosRef.current.x = nextPos.x;
          myPosRef.current.z = nextPos.z;
          const targetAngle = Math.atan2(vx, vz);
          let diff = targetAngle - myRyRef.current;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          myRyRef.current += diff * Math.min(1, dt * 10);
          isMoving = true;
          moveAnim = dist > 5.5 ? 'run' : 'walk';
        }
      }

      // Jump & gravity
      const groundH = getTerrainHeight(myPosRef.current.x, myPosRef.current.z);
      if (jumpRequestRef.current && myGroundedRef.current) {
        myVelYRef.current = 7.2;
        myGroundedRef.current = false;
      }
      jumpRequestRef.current = false;

      if (!myGroundedRef.current || myPosRef.current.y > groundH + 0.02) {
        myVelYRef.current -= 19.5 * dt;
        myPosRef.current.y += myVelYRef.current * dt;
        if (myPosRef.current.y <= groundH) {
          myPosRef.current.y = groundH;
          myVelYRef.current = 0;
          myGroundedRef.current = true;
        }
      } else {
        myPosRef.current.y = THREE.MathUtils.lerp(myPosRef.current.y, groundH, smooth);
      }

      if (!myGroundedRef.current) {
        myAnimRef.current = 'jump';
      } else if (isMoving) {
        myAnimRef.current = moveAnim;
      } else {
        myAnimRef.current = 'idle';
      }

      // Smoothly emit ONLY local player transform ~18Hz
      const now = performance.now();
      if (now - lastEmitRef.current > 55) {
        lastEmitRef.current = now;
        onMoveEmit({
          x: Number(myPosRef.current.x.toFixed(3)),
          y: Number(myPosRef.current.y.toFixed(3)),
          z: Number(myPosRef.current.z.toFixed(3)),
          ry: Number(myRyRef.current.toFixed(3)),
          vx,
          vz,
          anim: myAnimRef.current,
        });
      }
    }

    // Apply transforms directly to avatar wrapper groups (zero React re-renders!)
    if (myAvatarGroupRef.current) {
      myAvatarGroupRef.current.position.copy(myPosRef.current);
      myAvatarGroupRef.current.rotation.y = myRyRef.current;
    }
    if (partnerAvatarGroupRef.current && partnerPlayerState) {
      partnerAvatarGroupRef.current.position.copy(partnerPosRef.current);
      partnerAvatarGroupRef.current.rotation.y = partnerRyRef.current;
    }

    // Update current nearest location badge
    const loc = getNearestLocation(myPosRef.current.x, myPosRef.current.z);
    if (loc.id !== lastLocRef.current) {
      lastLocRef.current = loc.id;
      onLocationChange(loc.id, loc.name, loc.icon);
    }

    // Partner proximity indicator (works for BOTH real online partner AND offline AI companion!)
    const isNearPartner =
      Boolean(partnerPlayerState) &&
      Math.hypot(
        myPosRef.current.x - partnerPosRef.current.x,
        myPosRef.current.z - partnerPosRef.current.z
      ) < 4.9;
    if (isNearPartner !== lastProxRef.current) {
      lastProxRef.current = isNearPartner;
      onPartnerProximity(isNearPartner);
    }

    // Special Photo Moment framing override (both characters side-by-side in pose!)
    if (photoMomentActive) {
      const midX = myPosRef.current.x;
      const midY = getTerrainHeight(midX, myPosRef.current.z);
      const midZ = myPosRef.current.z;
      const sign = mySeat === 0 ? -1 : 1;
      const sep = photoMomentPose === 'hug' || photoMomentPose === 'kiss' ? 0.24 : photoMomentPose === 'holdhands' ? 0.42 : 0.48;
      myPosRef.current.set(midX + sign * sep, midY, midZ);
      myRyRef.current = photoMomentPose === 'hug' || photoMomentPose === 'kiss' ? (mySeat === 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
      partnerPosRef.current.set(midX - sign * sep, midY, midZ);
      partnerRyRef.current = photoMomentPose === 'hug' || photoMomentPose === 'kiss' ? (mySeat === 0 ? -Math.PI / 2 : Math.PI / 2) : 0;
      if (myAvatarGroupRef.current) {
        myAvatarGroupRef.current.position.copy(myPosRef.current);
        myAvatarGroupRef.current.rotation.y = myRyRef.current;
      }
      if (partnerAvatarGroupRef.current) {
        partnerAvatarGroupRef.current.position.copy(partnerPosRef.current);
        partnerAvatarGroupRef.current.rotation.y = partnerRyRef.current;
      }
      const look = new THREE.Vector3(midX, midY + 1.35, midZ);
      camera.position.lerp(new THREE.Vector3(midX, midY + 1.65, midZ + photoMomentZoom), 1 - Math.exp(-9 * dt));
      camera.lookAt(look);
      return;
    }

    // Special Private Cinema sofa seating override (never interrupts video playback!)
    if (cinemaSeated && cinemaPose !== 'stand') {
      const cLayout = getCinemaWorldLayout();
      const sign = mySeat === 0 ? -1 : 1;
      const gap = cinemaPose === 'cuddle' || cinemaPose === 'lean' ? 0.28 : 0.44;
      myPosRef.current.set(cLayout.sofaX + sign * gap, cLayout.sofaY + 0.08, cLayout.sofaZ - 0.05);
      myRyRef.current = cLayout.seatFacingRy;
      partnerPosRef.current.set(cLayout.sofaX - sign * gap, cLayout.sofaY + 0.08, cLayout.sofaZ - 0.05);
      partnerRyRef.current = cLayout.seatFacingRy;
      if (myAvatarGroupRef.current) {
        myAvatarGroupRef.current.position.copy(myPosRef.current);
        myAvatarGroupRef.current.rotation.y = myRyRef.current;
      }
      if (partnerAvatarGroupRef.current) {
        partnerAvatarGroupRef.current.position.copy(partnerPosRef.current);
        partnerAvatarGroupRef.current.rotation.y = partnerRyRef.current;
      }
      const look = new THREE.Vector3(cLayout.screenX, cLayout.screenY - 0.35, cLayout.screenZ);
      const desired = new THREE.Vector3(cLayout.sofaX + 0.2, cLayout.sofaY + 2.05, cLayout.sofaZ + 3.45);
      camera.position.lerp(desired, 1 - Math.exp(-7 * dt));
      camera.lookAt(look);
      return;
    }

    // Camera modes
    const lookTarget = new THREE.Vector3(myPosRef.current.x, myPosRef.current.y + 1.55, myPosRef.current.z);
    let desiredCam = new THREE.Vector3();

    if (activeAction?.type === 'sleep') {
      const bed = getCoupleBedWorldPose();
      lookTarget.set(bed.x, bed.y + 0.15, bed.z);
      desiredCam.set(bed.x + bed.rightX * 1.4 + 2.8, bed.y + 2.4, bed.z + bed.rightZ * 1.4 + 2.6);
    } else if (cameraMode === 'photobooth') {
      desiredCam.set(10.6, getTerrainHeight(12, -18) + 2.35, -12.6);
      lookTarget.set(12, getTerrainHeight(12, -18) + 1.65, -18);
    } else if (cameraMode === 'celebration') {
      const sway = Math.sin(t * 0.25) * 4.5;
      desiredCam.set(sway, 8.2, 9.5);
      lookTarget.set(0, 7.2, -12);
    } else {
      const d = activeAction ? Math.min(camDistRef.current, 6.2) : camDistRef.current;
      desiredCam.set(
        lookTarget.x + Math.sin(camYawRef.current) * Math.cos(camPitchRef.current) * d,
        lookTarget.y + Math.sin(camPitchRef.current) * d + 0.6,
        lookTarget.z + Math.cos(camYawRef.current) * Math.cos(camPitchRef.current) * d
      );
      const minTerrainY = getTerrainHeight(desiredCam.x, desiredCam.z) + 1.1;
      if (desiredCam.y < minTerrainY) desiredCam.y = minTerrainY;
    }

    camera.position.lerp(desiredCam, 1 - Math.exp(-8 * dt));
    camera.lookAt(lookTarget);
  });

  const nowServer = Date.now() + serverOffsetMs;
  const myActiveAction = activeAction
    ? activeAction.type
    : myPlayerState?.action && (myPlayerState.actionUntil || 0) > nowServer
    ? myPlayerState.action
    : null;
  const partnerActiveAction = activeAction
    ? activeAction.type
    : partnerPlayerState?.action && (partnerPlayerState.actionUntil || 0) > nowServer
    ? partnerPlayerState.action
    : null;

  const autoHoldHandsRender =
    !activeAction &&
    !partnerPlayerState?.online &&
    !photoMomentActive &&
    !cinemaSeated &&
    (companionMode === 'follow' || companionMode === 'walk') &&
    Boolean(preferences.allowHoldHands);

  const quality = useMemo(() => resolveQualityProfile(settings.quality), [settings.quality]);

  return (
    <>
      <fog attach="fog" args={['#140d33', 55, 195]} />

      {/* Cinematic moonlight + purple/pink/gold illumination */}
      <hemisphereLight args={['#a5b4fc', '#2e1042', 1.2]} />
      <directionalLight
        position={[-18, 36, -42]}
        intensity={2.2}
        color="#e9d5ff"
        castShadow={quality.shadows}
        shadow-mapSize={[quality.shadowMapSize, quality.shadowMapSize]}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[22, 16, 26]} intensity={0.85} color="#ffb3d1" />
      <ambientLight intensity={quality.shadows ? 0.32 : 0.42} color="#6366f1" />

      <SkyAndAtmosphere starCount={quality.starCount} particleCount={quality.fireflyCount} />
      <OceanWater segments={quality.oceanSegs} />
      <IslandTerrain segments={quality.terrainSegs} enableSecondaryLights={quality.enableSecondaryLights} />

      {/* All 10 Romantic Island Locations */}
      <NewYearStage
        countdownTarget={countdownTarget}
        serverOffsetMs={serverOffsetMs}
        celebrating={celebration.active}
      />
      <DanceFloor celebrating={celebration.active} />
      <RomanticBeach />
      <GrandWelcomeGate boyfriendName={boyfriendName} girlfriendName={girlfriendName} />
      <Golden2027Arch onReadLetter={onOpenLoveNotes} />
      <GiantCentralHeart onTapHeart={() => onTapCentralHeart?.()} />
      <CoupleHouse
        onOpenMemories={() => onOpenMemory(null)}
        onOpenLoveNotes={onOpenLoveNotes}
        onOpenCinema={onOpenCinemaPanel}
      />
      <BonfireArea />
      <HeartGarden />
      <MemoriesGarden
        memories={memories}
        roomToken={roomToken}
        unreadNotesCount={unreadNotesCount}
        onOpenMemory={onOpenMemory}
        onOpenLoveNotes={onOpenLoveNotes}
      />
      <PrivateCinema
        cinema={cinema}
        roomToken={roomToken}
        serverOffsetMs={serverOffsetMs}
        localVolume={settings.musicVolume}
        localMuted={settings.muted}
        onVideoElementReady={onVideoElementReady}
        onVideoError={onVideoError}
        onClickScreen={onOpenCinemaPanel}
      />
      {photoMomentActive && (
        <pointLight
          position={[myPosRef.current.x, myPosRef.current.y + 2.6, myPosRef.current.z + 2.4]}
          color={
            photoMomentLighting === 'golden'
              ? '#ffd166'
              : photoMomentLighting === 'neon'
              ? '#ff6fa5'
              : photoMomentLighting === 'starlight'
              ? '#818cf8'
              : '#e9d5ff'
          }
          intensity={14}
          distance={12}
        />
      )}
      <LoveBridge />
      <PhotoBooth />
      <FerrisWheel />
      <StarGazingHill />

      <CelebrationFX active={celebration.active} intense={activeAction?.type === 'fireworks'} />
      <HiddenHearts miniGame={miniGame} onCollectHeart={onCollectHeart} myPosRef={myPosRef} />

      {/* Subtle glowing hand-clasp highlight connecting joined hands */}
      <mesh ref={claspRef} visible={false}>
        <sphereGeometry args={[0.075, 10, 10]} />
        <meshBasicMaterial color="#ffe4b5" transparent opacity={0.85} blending={THREE.AdditiveBlending} />
      </mesh>

      {/* Local player avatar */}
      {mode === 'play' && (
        <group ref={myAvatarGroupRef}>
          <StylizedAvatar
            profile={myProfile}
            anim={
              photoMomentActive
                ? photoMomentPose === 'sit'
                  ? 'sit'
                  : 'idle'
                : cinemaSeated && cinemaPose !== 'stand'
                ? 'sit'
                : activeAction?.type === 'holdhands'
                ? pairAnimRef.current
                : myAnimRef.current
            }
            action={
              photoMomentActive
                ? photoMomentPose
                : cinemaSeated && cinemaPose !== 'stand'
                ? cinemaPose === 'lean'
                  ? 'cuddle'
                  : cinemaPose
                : autoHoldHandsRender
                ? 'holdhands'
                : myActiveAction
            }
            actionRole={
              activeAction
                ? activeAction.initiatorSeat === mySeat
                  ? 'initiator'
                  : 'responder'
                : mySeat === 0
                ? 'initiator'
                : 'responder'
            }
            online={true}
            showNameTag={!photoMomentActive}
          />
        </group>
      )}

      {/* Partner avatar — ALWAYS present (real player when online, alive AI companion when offline!) */}
      {mode === 'play' && partnerPlayerState && (
        <group ref={partnerAvatarGroupRef}>
          <StylizedAvatar
            profile={partnerPlayerState.profile}
            anim={
              photoMomentActive
                ? photoMomentPose === 'sit'
                  ? 'sit'
                  : 'idle'
                : cinemaSeated && cinemaPose !== 'stand'
                ? 'sit'
                : activeAction?.type === 'holdhands'
                ? pairAnimRef.current
                : partnerPlayerState.online
                ? partnerPlayerState.pos?.anim || 'idle'
                : aiAnimRef.current
            }
            action={
              photoMomentActive
                ? photoMomentPose
                : cinemaSeated && cinemaPose !== 'stand'
                ? cinemaPose === 'lean'
                  ? 'cuddle'
                  : cinemaPose
                : activeAction
                ? activeAction.type
                : !partnerPlayerState.online && aiActionRef.current
                ? aiActionRef.current
                : partnerActiveAction
            }
            actionRole={
              activeAction
                ? activeAction.initiatorSeat === partnerSeat
                  ? 'initiator'
                  : 'responder'
                : partnerSeat === 0
                ? 'initiator'
                : 'responder'
            }
            online={partnerPlayerState.online}
            isAiCompanion={!partnerPlayerState.online}
            showNameTag={!photoMomentActive}
          />
        </group>
      )}
    </>
  );
}

export const IslandCanvas = memo(function IslandCanvas(props: IslandSceneProps) {
  const quality = useMemo(() => resolveQualityProfile(props.settings.quality), [props.settings.quality]);

  return (
    <Canvas
      shadows={quality.shadows}
      dpr={quality.dpr}
      camera={{ fov: 50, near: 0.1, far: 360, position: [0, 12, 32] }}
      gl={{
        antialias: quality.tier !== 'low',
        preserveDrawingBuffer: true, // required for Photo Booth screenshot capture!
        powerPreference: quality.isMobile ? 'default' : 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      <SceneInner {...props} />
    </Canvas>
  );
});
