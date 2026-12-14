/**
 * Forward kinematics for the simplified 3D therapy avatar.
 * Coordinates are in scene units: +X is the patient's right side,
 * -Y is down, +Z is toward the camera.
 */
export const ARM_RIG = {
  shoulder: { x: 0, y: 1.35, z: 0 },
  upperLength: 1.15,
  forearmLength: 1.05,
  nodeRadius: 0.36,
};

const DEG = Math.PI / 180;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Computes shoulder / elbow / wrist positions for the selected arm.
 * Abduction and flexion are applied to the upper arm; elbow flexion bends the
 * forearm inward toward the shoulder in the frontal plane.
 */
export function computeArmPose(
  { abduction = 0, flexion = 0, elbowFlexion = 0 } = {},
  arm = 'right'
) {
  const sideSign = arm === 'left' ? -1 : 1;
  const abdRad = clamp(abduction, 0, 185) * DEG;
  const flexRad = clamp(flexion, -25, 95) * DEG;
  const elbowRad = clamp(elbowFlexion, 0, 175) * DEG;

  const shoulder = {
    x: ARM_RIG.shoulder.x,
    y: ARM_RIG.shoulder.y,
    z: ARM_RIG.shoulder.z,
  };

  const upper = {
    x: Math.sin(abdRad) * Math.cos(flexRad),
    y: -Math.cos(abdRad) * Math.cos(flexRad),
    z: Math.sin(flexRad),
  };

  const elbow = {
    x: shoulder.x + upper.x * ARM_RIG.upperLength,
    y: shoulder.y + upper.y * ARM_RIG.upperLength,
    z: shoulder.z + upper.z * ARM_RIG.upperLength,
  };

  const forearmAngle = abdRad - elbowRad;
  const forearm = {
    x: Math.sin(forearmAngle) * Math.cos(flexRad * 0.35),
    y: -Math.cos(forearmAngle) * Math.cos(flexRad * 0.35),
    z: Math.sin(flexRad * 0.35),
  };

  const wrist = {
    x: elbow.x + forearm.x * ARM_RIG.forearmLength,
    y: elbow.y + forearm.y * ARM_RIG.forearmLength,
    z: elbow.z + forearm.z * ARM_RIG.forearmLength,
  };

  return {
    sideSign,
    shoulder: { ...shoulder, x: shoulder.x * sideSign },
    elbow: { ...elbow, x: elbow.x * sideSign },
    wrist: { ...wrist, x: wrist.x * sideSign },
    upper,
    forearm,
  };
}

/**
 * Target wrist position for a therapy node. Abduction nodes use a straight
 * arm; elbow nodes keep the upper arm down and flex the elbow toward the body.
 */
export function targetWristPosition(level, targetAngle, arm = 'right') {
  const angles =
    level?.mode === 'elbow'
      ? { abduction: 0, flexion: 0, elbowFlexion: targetAngle }
      : { abduction: targetAngle, flexion: 0, elbowFlexion: 0 };
  const pose = computeArmPose(angles, arm);
  return { x: pose.wrist.x, y: pose.wrist.y, z: pose.wrist.z };
}
