import { Canvas, useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ARM_RIG, computeArmPose, targetWristPosition } from './armKinematics';
import { getLevelTargetAngle } from './upperLimbLevels';

const UP = new THREE.Vector3(0, 1, 0);
const NODE_TIMEOUT_SEC = 9;
const REACH_RADIUS = 0.58;
const ANGLE_TOLERANCE = 16;
const NODE_COLOR = '#14B8A6';

const tmpStart = new THREE.Vector3();
const tmpEnd = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

function placeBone(mesh, from, to) {
  if (!mesh) return;
  tmpStart.set(from.x, from.y, from.z);
  tmpEnd.set(to.x, to.y, to.z);
  tmpDir.subVectors(tmpEnd, tmpStart);
  const length = tmpDir.length();
  mesh.position.copy(tmpStart).add(tmpEnd).multiplyScalar(0.5);
  if (length > 1e-5) {
    tmpDir.normalize();
    mesh.quaternion.setFromUnitVectors(UP, tmpDir);
  }
  mesh.scale.set(1, Math.max(0.001, length), 1);
}

/**
 * Simplified 3D avatar arm that mirrors the patient's measured angles.
 * All transforms are written directly inside useFrame so React never re-renders.
 */
const ArmAvatar = ({ liveRef, arm }) => {
  const shoulderRef = useRef(null);
  const elbowRef = useRef(null);
  const wristRef = useRef(null);
  const upperBoneRef = useRef(null);
  const forearmBoneRef = useRef(null);

  useFrame(() => {
    const pose = computeArmPose(liveRef.current || {}, arm);

    shoulderRef.current?.position.set(pose.shoulder.x, pose.shoulder.y, pose.shoulder.z);
    elbowRef.current?.position.set(pose.elbow.x, pose.elbow.y, pose.elbow.z);
    wristRef.current?.position.set(pose.wrist.x, pose.wrist.y, pose.wrist.z);
    placeBone(upperBoneRef.current, pose.shoulder, pose.elbow);
    placeBone(forearmBoneRef.current, pose.elbow, pose.wrist);
  });

  return (
    <group>
      {/* Torso / shoulder-girdle hint */}
      <mesh position={[arm === 'left' ? 0.34 : -0.34, 1.02, -0.06]}>
        <boxGeometry args={[0.9, 1.2, 0.34]} />
        <meshStandardMaterial color="#141419" roughness={0.85} metalness={0.1} />
      </mesh>

      <mesh ref={shoulderRef}>
        <sphereGeometry args={[0.2, 24, 24]} />
        <meshStandardMaterial
          color="#0D9488"
          emissive="#0D9488"
          emissiveIntensity={0.55}
          roughness={0.35}
          metalness={0.2}
        />
      </mesh>

      <mesh ref={upperBoneRef}>
        <cylinderGeometry args={[0.115, 0.135, 1, 18]} />
        <meshStandardMaterial
          color="#0F766E"
          emissive="#0D9488"
          emissiveIntensity={0.28}
          roughness={0.45}
          metalness={0.25}
        />
      </mesh>

      <mesh ref={elbowRef}>
        <sphereGeometry args={[0.155, 20, 20]} />
        <meshStandardMaterial
          color="#14B8A6"
          emissive="#14B8A6"
          emissiveIntensity={0.5}
          roughness={0.35}
        />
      </mesh>

      <mesh ref={forearmBoneRef}>
        <cylinderGeometry args={[0.085, 0.115, 1, 18]} />
        <meshStandardMaterial
          color="#0D9488"
          emissive="#0D9488"
          emissiveIntensity={0.32}
          roughness={0.4}
          metalness={0.2}
        />
      </mesh>

      <mesh ref={wristRef}>
        <sphereGeometry args={[0.125, 20, 20]} />
        <meshStandardMaterial
          color="#FFFFFF"
          emissive="#14B8A6"
          emissiveIntensity={0.4}
          roughness={0.3}
        />
      </mesh>

    </group>
  );
};

const TherapyNode = ({ index, groupRef, coreRef, haloRef, progressRef }) => (
  <group
    ref={(el) => {
      groupRef.current[index] = el;
    }}
    visible={false}
  >
    <mesh ref={(el) => { coreRef.current[index] = el; }}>
      <sphereGeometry args={[0.2, 24, 24]} />
      <meshStandardMaterial
        color={NODE_COLOR}
        emissive={NODE_COLOR}
        emissiveIntensity={2.1}
        roughness={0.25}
        metalness={0.3}
        transparent
        opacity={1}
      />
    </mesh>

    <mesh scale={1.85} ref={(el) => { haloRef.current[index] = el; }}>
      <sphereGeometry args={[0.22, 20, 20]} />
      <meshBasicMaterial color={NODE_COLOR} transparent opacity={0.16} depthWrite={false} />
    </mesh>

    <mesh
      ref={(el) => { progressRef.current[index] = el; }}
      rotation={[Math.PI / 2, 0, 0]}
      scale={0.4}
    >
      <torusGeometry args={[0.34, 0.032, 8, 64]} />
      <meshBasicMaterial color="#FFFFFF" transparent opacity={0.35} />
    </mesh>
  </group>
);

const NodeField = ({
  level,
  arm,
  liveRef,
  phaseRef,
  isUnsafeRef,
  trackingOkRef,
  onNodeHit,
  onNodeMiss,
  onTargetChange,
}) => {
  const count = level.nodeCount;
  const groupRef = useRef([]);
  const coreRef = useRef([]);
  const haloRef = useRef([]);
  const progressRef = useRef([]);
  const tlRef = useRef([]);

  const slotsRef = useRef(null);
  if (slotsRef.current == null) {
    slotsRef.current = Array.from({ length: count }, () => ({
      active: false,
      target: 0,
      age: 0,
      progress: 0,
      x: 0,
      y: 0,
      z: 0,
    }));
  }
  const slots = slotsRef.current;

  const stateRef = useRef({ next: 0, current: -1, delay: 0.7, clock: 0 });

  useEffect(() => {
    const timelines = tlRef.current;
    return () => {
      timelines.forEach((tl) => tl?.kill());
      timelines.length = 0;
    };
  }, []);

  const burst = (index) => {
    const group = groupRef.current[index];
    const core = coreRef.current[index];
    const halo = haloRef.current[index];
    const progress = progressRef.current[index];
    if (!group) return;

    tlRef.current[index]?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        if (group) {
          group.visible = false;
          group.scale.setScalar(1);
        }
      },
    });
    tl.to(group.scale, {
      x: 2.1,
      y: 2.1,
      z: 2.1,
      duration: 0.34,
      ease: 'power2.out',
    });
    if (core?.material) tl.to(core.material, { opacity: 0, duration: 0.34 }, 0);
    if (halo?.material) tl.to(halo.material, { opacity: 0, duration: 0.34 }, 0);
    if (progress?.material) tl.to(progress.material, { opacity: 0, duration: 0.24 }, 0);
    tlRef.current[index] = tl;
  };

  const activate = (index) => {
    const slot = slots[index];
    const targetAngle = getLevelTargetAngle(level, index);
    const pos = targetWristPosition(level, targetAngle, arm);
    slot.active = true;
    slot.target = targetAngle;
    slot.age = 0;
    slot.progress = 0;
    slot.x = pos.x;
    slot.y = pos.y;
    slot.z = pos.z;

    const group = groupRef.current[index];
    const core = coreRef.current[index];
    const halo = haloRef.current[index];
    const progress = progressRef.current[index];
    tlRef.current[index]?.kill();
    if (group) {
      group.visible = true;
      group.position.set(pos.x, pos.y, pos.z);
      group.scale.setScalar(1);
    }
    if (core?.material) core.material.opacity = 1;
    if (halo?.material) halo.material.opacity = 0.16;
    if (progress?.material) progress.material.opacity = 0.35;
    if (progress) progress.scale.setScalar(0.4);
    onTargetChange?.(targetAngle);
  };

  const retire = (index) => {
    slots[index].active = false;
    const group = groupRef.current[index];
    if (group) group.visible = false;
  };

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const state = stateRef.current;
    const phase = phaseRef.current;
    const trackingOk = trackingOkRef.current !== false;
    const unsafe = Boolean(isUnsafeRef.current);
    const canAdvance = phase === 'playing' && trackingOk && !unsafe;
    state.clock += dt;

    if (canAdvance) {
      if (state.current === -1 && state.next < count) {
        state.delay -= dt;
        if (state.delay <= 0) {
          activate(state.next);
          state.current = state.next;
        }
      }

      const index = state.current;
      if (index >= 0) {
        const slot = slots[index];
        const live = liveRef.current || {};
        const pose = computeArmPose(live, arm);
        const dist = Math.hypot(
          pose.wrist.x - slot.x,
          pose.wrist.y - slot.y,
          pose.wrist.z - slot.z
        );
        const driving = level.mode === 'elbow' ? live.elbowFlexion ?? 0 : live.abduction ?? 0;
        const inTarget =
          dist <= REACH_RADIUS && Math.abs(driving - slot.target) <= ANGLE_TOLERANCE;

        slot.age += dt;
        if (inTarget) {
          slot.progress = Math.min(1, slot.progress + dt / Math.max(0.4, level.holdSec));
        } else {
          slot.progress = Math.max(0, slot.progress - dt * 1.4);
        }

        const progressMesh = progressRef.current[index];
        if (progressMesh) {
          progressMesh.scale.setScalar(0.4 + slot.progress * 0.95);
          if (progressMesh.material) {
            progressMesh.material.opacity = 0.3 + slot.progress * 0.65;
          }
        }

        if (slot.progress >= 1) {
          onNodeHit?.();
          burst(index);
          slot.active = false;
          state.current = -1;
          state.next = index + 1;
          state.delay = 0.55;
          onTargetChange?.(null);
        } else if (slot.age >= NODE_TIMEOUT_SEC) {
          onNodeMiss?.();
          retire(index);
          state.current = -1;
          state.next = index + 1;
          state.delay = 0.4;
          onTargetChange?.(null);
        }
      }
    }

    // Gentle idle bob / pulse for every visible node.
    for (let i = 0; i < count; i += 1) {
      const group = groupRef.current[i];
      if (!group || !group.visible) continue;
      const bob = Math.sin(state.clock * 2.1 + i) * 0.045;
      group.position.y = slots[i].y + bob;
      const core = coreRef.current[i];
      if (core) {
        const pulse = 1 + Math.sin(state.clock * 3.4 + i) * 0.07;
        core.scale.setScalar(pulse);
      }
    }
  });

  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <TherapyNode
          key={index}
          index={index}
          groupRef={groupRef}
          coreRef={coreRef}
          haloRef={haloRef}
          progressRef={progressRef}
        />
      ))}
    </>
  );
};

const ArmScene = ({
  level,
  arm,
  liveRef,
  phaseRef,
  isUnsafeRef,
  trackingOkRef,
  onNodeHit,
  onNodeMiss,
  onTargetChange,
  maxDpr = 2,
  frameloop = 'always',
}) => {
  return (
    <div className="h-full w-full bg-ink">
      <Canvas
        dpr={[1, maxDpr]}
        frameloop={frameloop}
        camera={{ position: [0, 1.2, 6.6], fov: 50, near: 0.1, far: 60 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#0A0A0A']} />
        <fog attach="fog" args={['#06201D', 9, 26]} />

        <ambientLight intensity={0.8} />
        <directionalLight position={[4, 8, 6]} intensity={1.35} color="#FFFFFF" />
        <pointLight position={[-2, 2.4, 3]} intensity={2.2} color={NODE_COLOR} distance={16} />
        <pointLight position={[2, 0.4, 2]} intensity={1.1} color="#FFFFFF" distance={12} />

        <gridHelper
          args={[26, 26, '#0D9488', '#16161B']}
          position={[0, ARM_RIG.shoulder.y - ARM_RIG.upperLength - ARM_RIG.forearmLength - 0.4, 0]}
        />

        <ArmAvatar liveRef={liveRef} arm={arm} />
        <NodeField
          key={`${level.id}-${arm}`}
          level={level}
          arm={arm}
          liveRef={liveRef}
          phaseRef={phaseRef}
          isUnsafeRef={isUnsafeRef}
          trackingOkRef={trackingOkRef}
          onNodeHit={onNodeHit}
          onNodeMiss={onNodeMiss}
          onTargetChange={onTargetChange}
        />
      </Canvas>
    </div>
  );
};

export default ArmScene;
