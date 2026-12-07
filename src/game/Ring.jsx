import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';

const COLOR_ACTIVE = new THREE.Color('#0D9488');
const COLOR_HIT = new THREE.Color('#2DD4BF');
const COLOR_MISS = new THREE.Color('#EF4444');

/**
 * Pooled 3D torus target ring driven from a read-only pool slot
 * inside useFrame for zero per-frame React overhead.
 */
const Ring = ({ poolRef, index }) => {
  const groupRef = useRef(null);
  const torusMatRef = useRef(null);
  const haloMatRef = useRef(null);
  const animRef = useRef({ scale: 1, opacity: 1 });

  useFrame((_, rawDelta) => {
    const group = groupRef.current;
    const torusMat = torusMatRef.current;
    const haloMat = haloMatRef.current;
    const slot = poolRef.current?.[index];

    if (!group || !torusMat || !haloMat || !slot) return;

    if (!slot.inUse) {
      group.visible = false;
      animRef.current.scale = 1;
      animRef.current.opacity = 1;
      return;
    }

    const dt = Math.min(0.05, rawDelta);
    const anim = animRef.current;

    if (slot.status === 'hit') {
      anim.scale = Math.min(1.65, anim.scale + dt * 2.8);
      anim.opacity = Math.max(0, anim.opacity - dt * 2.6);
      torusMat.color.copy(COLOR_HIT);
      torusMat.emissive.copy(COLOR_HIT);
      torusMat.emissiveIntensity = 1.6;
    } else if (slot.status === 'missed') {
      anim.opacity = Math.max(0, anim.opacity - dt * 2.2);
      torusMat.color.copy(COLOR_MISS);
      torusMat.emissive.copy(COLOR_MISS);
      torusMat.emissiveIntensity = 0.9;
    } else {
      anim.scale = 1;
      anim.opacity = 1;
      torusMat.color.copy(COLOR_ACTIVE);
      torusMat.emissive.copy(COLOR_ACTIVE);
      torusMat.emissiveIntensity = 0.65;
    }

    if (anim.opacity <= 0.01) {
      group.visible = false;
      return;
    }

    group.visible = true;
    group.position.set(slot.x, slot.y, slot.z);
    group.scale.setScalar(anim.scale);
    torusMat.opacity = anim.opacity;
    haloMat.opacity = anim.opacity * 0.16;
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh>
        <torusGeometry args={[1.05, 0.075, 16, 48]} />
        <meshStandardMaterial
          ref={torusMatRef}
          color="#0D9488"
          emissive="#0D9488"
          emissiveIntensity={0.65}
          roughness={0.25}
          metalness={0.45}
          transparent
          opacity={1}
        />
      </mesh>
      <mesh>
        <ringGeometry args={[0.92, 1.02, 36]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color="#14B8A6"
          side={THREE.DoubleSide}
          transparent
          opacity={0.16}
        />
      </mesh>
    </group>
  );
};

export default Ring;
