import { useRef, useState, type MutableRefObject } from 'react';
import { HIDDEN_HEART_SPOTS, LOCATIONS } from '../world/locations';
import type { MiniGameState, PlayerState, PlayerTransform } from '../types';

interface MiniMapProps {
  myPos: PlayerTransform;
  partner: PlayerState | null;
  miniGame: MiniGameState | null;
  onTeleport: (x: number, z: number, ry?: number) => void;
}

export function MiniMap({ myPos, partner, miniGame, onTeleport }: MiniMapProps) {
  const size = typeof window !== 'undefined' && window.innerWidth <= 720 ? 108 : 138;
  const range = 33;
  const toXY = (x: number, z: number) => ({
    px: ((x + range) / (range * 2)) * size,
    py: ((z + range) / (range * 2)) * size,
  });

  const me = toXY(myPos.x, myPos.z);
  const them = partner ? toXY(partner.pos.x, partner.pos.z) : null;

  return (
    <div
      className="glass"
      style={{
        position: 'fixed',
        top: 'calc(54px + var(--safe-top))',
        left: 'calc(12px + var(--safe-left))',
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        zIndex: 32,
        background: 'radial-gradient(circle, rgba(32,20,76,0.88) 0%, rgba(12,18,52,0.88) 68%, rgba(14,72,110,0.84) 100%)',
        border: '1.5px solid rgba(255,209,102,0.42)',
      }}
      title="Tap any icon to teleport"
    >
      {/* Subtle island shoreline circle */}
      <div
        style={{
          position: 'absolute',
          inset: 16,
          borderRadius: '50%',
          border: '1px dashed rgba(103,232,249,0.38)',
          pointerEvents: 'none',
        }}
      />

      {/* All 10 island location dots */}
      {LOCATIONS.map((loc) => {
        const { px, py } = toXY(loc.x, loc.z);
        return (
          <button
            key={loc.id}
            onClick={() => onTeleport(loc.spawnX, loc.spawnZ, loc.spawnRy)}
            title={`Teleport to ${loc.name}`}
            style={{
              position: 'absolute',
              left: px - 8,
              top: py - 8,
              width: 16,
              height: 16,
              borderRadius: '50%',
              background: 'transparent',
              padding: 0,
              fontSize: 10,
              lineHeight: '16px',
              textAlign: 'center',
            }}
          >
            {loc.icon}
          </button>
        );
      })}

      {/* Hidden hearts during hunt */}
      {miniGame?.type === 'heart_hunt' &&
        HIDDEN_HEART_SPOTS.map((spot, idx) => {
          if ((miniGame.foundHearts || []).includes(idx)) return null;
          const { px, py } = toXY(spot.x, spot.z);
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: px - 3,
                top: py - 3,
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: '#ff4d6d',
                boxShadow: '0 0 8px #ff4d6d',
                pointerEvents: 'none',
              }}
            />
          );
        })}

      {/* Partner dot */}
      {them && partner?.online && (
        <div
          style={{
            position: 'absolute',
            left: them.px - 5,
            top: them.py - 5,
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: '#ff6fa5',
            border: '2px solid #fff',
            boxShadow: '0 0 10px #ff6fa5',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Local player arrow/dot */}
      <div
        style={{
          position: 'absolute',
          left: me.px - 5.5,
          top: me.py - 5.5,
          width: 11,
          height: 11,
          borderRadius: '50%',
          background: '#ffd166',
          border: '2px solid #120b2d',
          boxShadow: '0 0 10px #ffd166',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

export function MobileJoystick({
  joystickRef,
  onJump,
}: {
  joystickRef: MutableRefObject<{ x: number; y: number }>;
  onJump: () => void;
}) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeIdRef = useRef<number | null>(null);
  const maxR = 36;

  const updateKnob = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    joystickRef.current = { x: dx / maxR, y: dy / maxR };
  };

  return (
    <>
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          activeIdRef.current = e.pointerId;
          updateKnob(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activeIdRef.current !== e.pointerId) return;
          updateKnob(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activeIdRef.current !== e.pointerId) return;
          activeIdRef.current = null;
          setKnob({ x: 0, y: 0 });
          joystickRef.current = { x: 0, y: 0 };
        }}
        style={{
          position: 'fixed',
          left: 'calc(18px + var(--safe-left))',
          bottom: 'calc(24px + var(--safe-bottom))',
          width: 96,
          height: 96,
          borderRadius: '50%',
          background: 'rgba(18, 12, 46, 0.45)',
          border: '1.5px solid rgba(255, 255, 255, 0.25)',
          backdropFilter: 'blur(8px)',
          touchAction: 'none',
          zIndex: 35,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, rgba(255,111,165,0.85), rgba(168,85,247,0.85))',
            boxShadow: '0 0 16px rgba(255,111,165,0.55)',
            transform: `translate(${knob.x}px, ${knob.y}px)`,
            pointerEvents: 'none',
          }}
        />
      </div>

      {/* Compact mobile jump button */}
      <button
        onPointerDown={(e) => {
          e.stopPropagation();
          onJump();
        }}
        className="glass"
        style={{
          position: 'fixed',
          right: 'calc(18px + var(--safe-right))',
          bottom: 'calc(26px + var(--safe-bottom))',
          width: 54,
          height: 54,
          borderRadius: '50%',
          fontSize: 11.5,
          fontWeight: 700,
          zIndex: 35,
        }}
      >
        Jump
      </button>
    </>
  );
}
