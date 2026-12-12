import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import Glider from './Glider';
import { angleToWorldXY, getRingTargetAngles } from './levels';
import Ring from './Ring';

const RING_POOL_SIZE = 10;
const POOL_INDICES = Array.from({ length: RING_POOL_SIZE }, (_, i) => i);
const MAX_STAR_COUNT = 260;

function resetSlot(slot) {
  slot.inUse = false;
  slot.x = 0;
  slot.y = 0;
  slot.z = -48;
  slot.status = 'active';
  slot.scale = 1;
  slot.opacity = 1;
}

function createEmptySlot() {
  return {
    inUse: false,
    x: 0,
    y: 0,
    z: -48,
    status: 'active',
    scale: 1,
    opacity: 1,
  };
}

/**
 * Infinite scrolling clinical floor grid + starfield speed particles.
 */
const SpeedEnvironment = ({ speed, phaseRef, particleCount = MAX_STAR_COUNT }) => {
  const gridRef = useRef(null);
  const pointsRef = useRef(null);
  const activeStars = Math.max(40, Math.min(MAX_STAR_COUNT, particleCount));

  const starPositions = useMemo(() => {
    const arr = new Float32Array(activeStars * 3);
    for (let i = 0; i < activeStars; i += 1) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 19341.123;
      const s3 = Math.sin(i * 45.164) * 28419.913;
      const r1 = s1 - Math.floor(s1);
      const r2 = s2 - Math.floor(s2);
      const r3 = s3 - Math.floor(s3);

      arr[i * 3] = (r1 - 0.5) * 32;
      arr[i * 3 + 1] = (r2 - 0.35) * 16;
      arr[i * 3 + 2] = -r3 * 58 + 4;
    }
    return arr;
  }, [activeStars]);

  useEffect(() => {
    const points = pointsRef.current;
    const grid = gridRef.current;
    return () => {
      points?.geometry?.dispose();
      points?.material?.dispose();
      grid?.geometry?.dispose();
      if (Array.isArray(grid?.material)) {
        grid.material.forEach((m) => m.dispose());
      } else {
        grid?.material?.dispose();
      }
    };
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const activeSpeed = phaseRef.current === 'playing' ? speed : speed * 0.2;

    if (gridRef.current) {
      gridRef.current.position.z = (gridRef.current.position.z + activeSpeed * dt) % 2;
    }

    if (pointsRef.current) {
      const posAttr = pointsRef.current.geometry.attributes.position;
      const array = posAttr.array;
      for (let i = 0; i < activeStars; i += 1) {
        const idx = i * 3 + 2;
        array[idx] += activeSpeed * 1.15 * dt;
        if (array[idx] > 6) {
          array[idx] = -54;
        }
      }
      posAttr.needsUpdate = true;
    }
  });

  return (
    <>
      <gridHelper
        ref={gridRef}
        args={[90, 45, '#0D9488', '#18181D']}
        position={[0, -3.4, -20]}
      />
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={activeStars}
            array={starPositions}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#14B8A6"
          size={0.11}
          transparent
          opacity={0.55}
          sizeAttenuation
        />
      </points>
    </>
  );
};

/**
 * Manages ring pool spawning, movement, and glider-to-ring collision inside useFrame.
 */
const CorridorDirector = ({
  level,
  phaseRef,
  isUnsafeRef,
  anglesRef,
  onRingHit,
  onRingMiss,
}) => {
  const gliderPosRef = useRef({ x: 0, y: 0 });
  const spawnTimerRef = useRef(0);
  const spawnedCountRef = useRef(0);
  const prevPhaseRef = useRef('idle');
  const poolRef = useRef(Array.from({ length: RING_POOL_SIZE }, createEmptySlot));

  useFrame((_, rawDelta) => {
    const phase = phaseRef.current;
    const pool = poolRef.current;

    if (phase === 'countdown' && prevPhaseRef.current !== 'countdown') {
      spawnTimerRef.current = level.spawnInterval * 0.65;
      spawnedCountRef.current = 0;
      for (let i = 0; i < RING_POOL_SIZE; i += 1) {
        resetSlot(pool[i]);
      }
    }
    prevPhaseRef.current = phase;

    if (phase !== 'playing') return;

    const dt = Math.min(0.05, rawDelta);
    const isUnsafe = Boolean(isUnsafeRef.current);

    if (!isUnsafe) {
      spawnTimerRef.current += dt;
      if (spawnTimerRef.current >= level.spawnInterval) {
        spawnTimerRef.current = 0;
        const slot = pool.find((s) => !s.inUse);
        if (slot) {
          const idx = spawnedCountRef.current;
          spawnedCountRef.current += 1;
          const { targetYaw, targetPitch } = getRingTargetAngles(level, idx);
          const { x, y } = angleToWorldXY(targetYaw, targetPitch);

          slot.inUse = true;
          slot.x = x;
          slot.y = y;
          slot.z = -48;
          slot.status = 'active';
          slot.scale = 1;
          slot.opacity = 1;
        }
      }
    }

    const gx = gliderPosRef.current.x;
    const gy = gliderPosRef.current.y;

    for (let i = 0; i < RING_POOL_SIZE; i += 1) {
      const slot = pool[i];
      if (!slot.inUse) continue;

      slot.z += level.speed * dt;

      if (slot.status === 'active') {
        if (slot.z >= -0.65 && slot.z <= 0.65) {
          const dist = Math.hypot(gx - slot.x, gy - slot.y);
          if (dist <= 1.25) {
            slot.status = 'hit';
            onRingHit?.();
          }
        } else if (slot.z > 1.05) {
          slot.status = 'missed';
          onRingMiss?.();
        }
      }

      if (slot.z > 7 || (slot.status !== 'active' && slot.z > 5.5)) {
        slot.inUse = false;
      }
    }
  });

  return (
    <>
      <Glider anglesRef={anglesRef} gliderPosRef={gliderPosRef} />
      {POOL_INDICES.map((idx) => (
        <Ring key={idx} poolRef={poolRef} index={idx} />
      ))}
    </>
  );
};

/**
 * React Three Fiber 3D Horizon Glider stage.
 */
const GameScene = ({
  level,
  phaseRef,
  isUnsafeRef,
  anglesRef,
  onRingHit,
  onRingMiss,
  maxDpr = 2,
  particleCount = MAX_STAR_COUNT,
  frameloop = 'always',
}) => {
  return (
    <div className="h-full w-full bg-ink">
      <Canvas
        dpr={[1, maxDpr]}
        frameloop={frameloop}
        camera={{ position: [0, 1.35, 6.2], fov: 54, near: 0.1, far: 80 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#0A0A0A']} />
        <fog attach="fog" args={['#0A0A0A', 16, 52]} />

        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 8, 6]} intensity={1.4} color="#FFFFFF" />
        <pointLight position={[0, 1.5, 4]} intensity={1.8} color="#14B8A6" distance={18} />

        <SpeedEnvironment
          speed={level.speed}
          phaseRef={phaseRef}
          particleCount={particleCount}
        />

        <CorridorDirector
          level={level}
          phaseRef={phaseRef}
          isUnsafeRef={isUnsafeRef}
          anglesRef={anglesRef}
          onRingHit={onRingHit}
          onRingMiss={onRingMiss}
        />
      </Canvas>
    </div>
  );
};

export default GameScene;
