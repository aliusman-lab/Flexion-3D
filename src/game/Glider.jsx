import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { angleToWorldXY } from './levels';

/**
 * Low-poly 3D aerodynamic glider steered via ref-backed cervical angles
 * (yaw -> X, pitch -> Y, roll -> banking) inside useFrame with zero React re-renders.
 */
const Glider = ({ anglesRef, gliderPosRef }) => {
  const groupRef = useRef(null);

  useFrame((state, rawDelta) => {
    const group = groupRef.current;
    if (!group) return;

    const dt = Math.min(0.05, rawDelta);
    const { pitch = 0, yaw = 0, roll = 0 } = anglesRef.current || {};
    const { x: targetX, y: targetY } = angleToWorldXY(yaw, pitch);

    const alpha = 1 - Math.exp(-9 * dt);
    group.position.x = THREE.MathUtils.lerp(group.position.x, targetX, alpha);
    group.position.y = THREE.MathUtils.lerp(group.position.y, targetY, alpha);

    // Subtle hover breathing when near neutral
    const hoverOffset = Math.sin(state.clock.elapsedTime * 2.4) * 0.04;
    const visualY = group.position.y + hoverOffset;
    group.position.y = visualY;

    // Bank from cervical roll + gentle aerodynamic turn banking from yaw
    const bankRad = THREE.MathUtils.degToRad(-(roll * 0.85 + yaw * 0.25));
    const pitchRad = THREE.MathUtils.degToRad(pitch * 0.45);
    const yawRad = THREE.MathUtils.degToRad(-yaw * 0.22);

    group.rotation.z = THREE.MathUtils.lerp(group.rotation.z, bankRad, alpha);
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, pitchRad, alpha);
    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, yawRad, alpha);

    if (gliderPosRef?.current) {
      gliderPosRef.current.x = group.position.x;
      gliderPosRef.current.y = group.position.y;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      {/* Main nose cone fuselage pointing along -Z */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow>
        <coneGeometry args={[0.22, 1.35, 12]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.28} metalness={0.35} />
      </mesh>

      {/* Swept delta main wing */}
      <mesh position={[0, -0.02, 0.12]} scale={[1.95, 0.05, 0.72]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#0D9488" roughness={0.32} metalness={0.4} />
      </mesh>

      {/* Wingtip accent fins */}
      <mesh position={[-0.96, 0.05, 0.2]} rotation={[0, 0, -0.25]}>
        <boxGeometry args={[0.04, 0.2, 0.45]} />
        <meshStandardMaterial
          color="#14B8A6"
          emissive="#0D9488"
          emissiveIntensity={0.6}
        />
      </mesh>
      <mesh position={[0.96, 0.05, 0.2]} rotation={[0, 0, 0.25]}>
        <boxGeometry args={[0.04, 0.2, 0.45]} />
        <meshStandardMaterial
          color="#14B8A6"
          emissive="#0D9488"
          emissiveIntensity={0.6}
        />
      </mesh>

      {/* Vertical tail stabilizer */}
      <mesh position={[0, 0.22, 0.46]} rotation={[-0.35, 0, 0]}>
        <boxGeometry args={[0.05, 0.36, 0.36]} />
        <meshStandardMaterial color="#E4E4E7" roughness={0.35} metalness={0.3} />
      </mesh>

      {/* Rear thruster glow */}
      <mesh position={[0, 0, 0.68]}>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshBasicMaterial color="#2DD4BF" />
      </mesh>
    </group>
  );
};

export default Glider;
