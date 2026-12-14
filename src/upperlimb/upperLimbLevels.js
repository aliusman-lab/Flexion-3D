/**
 * Shoulder & Elbow (Upper-Limb) therapy levels.
 * `mode` selects which calibrated angle drives the therapy nodes.
 */
export const UPPER_LIMB_LEVELS = {
  easy: {
    id: 'easy',
    name: 'Easy',
    badge: '≤ 60°',
    mode: 'abduction',
    description:
      'Gentle side-raise (abduction) targets to rebuild comfortable shoulder range.',
    targetAngles: [30, 40, 50, 60, 45],
    nodeCount: 8,
    holdSec: 1,
    duration: 60,
    maxAngle: 60,
    repTarget: 42,
  },
  medium: {
    id: 'medium',
    name: 'Medium',
    badge: '≤ 100°',
    mode: 'abduction',
    description:
      'Progressive abduction working toward shoulder height with controlled pacing.',
    targetAngles: [55, 70, 85, 100, 75],
    nodeCount: 12,
    holdSec: 1.2,
    duration: 75,
    maxAngle: 100,
    repTarget: 70,
  },
  full: {
    id: 'full',
    name: 'Full ROM',
    badge: '≤ 150°',
    mode: 'abduction',
    description:
      'Advanced overhead abduction across the full comfortable shoulder range.',
    targetAngles: [90, 110, 130, 150, 120],
    nodeCount: 16,
    holdSec: 1.5,
    duration: 90,
    maxAngle: 150,
    repTarget: 105,
  },
  elbow: {
    id: 'elbow',
    name: 'Elbow Flexion',
    badge: '0–140°',
    mode: 'elbow',
    description:
      'Bend the elbow to bring the wrist to nodes floating close to the shoulder.',
    targetAngles: [60, 80, 100, 120, 135],
    nodeCount: 10,
    holdSec: 1.2,
    duration: 60,
    maxAngle: 140,
    repTarget: 90,
  },
};

export const UPPER_LIMB_LEVEL_LIST = [
  UPPER_LIMB_LEVELS.easy,
  UPPER_LIMB_LEVELS.medium,
  UPPER_LIMB_LEVELS.full,
  UPPER_LIMB_LEVELS.elbow,
];

export const UPPER_LIMB_SAFETY = {
  maxShoulderAngle: 160,
  maxAngularVelocity: 260, // degrees / second
  minVisibility: 0.5,
};

export function getLevelTargetAngle(level, index) {
  const list = level?.targetAngles?.length ? level.targetAngles : [30];
  return list[index % list.length];
}

export function getArmLabel(arm) {
  return arm === 'left' ? 'Left arm' : 'Right arm';
}

export function getDrivingAngle(level, live) {
  if (!live) return 0;
  return level?.mode === 'elbow' ? live.elbowFlexion ?? 0 : live.abduction ?? 0;
}

export function getAngleLabel(level) {
  return level?.mode === 'elbow' ? 'Elbow Flexion' : 'Shoulder Abduction';
}
