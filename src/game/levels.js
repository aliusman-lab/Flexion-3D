export const LEVELS = {
  easy: {
    id: 'easy',
    name: 'Easy',
    badge: '±20°',
    description: 'Gentle cervical warm-up within comfortable mid-range flexion and rotation.',
    targetAngle: 20,
    yawRange: 20,
    pitchRange: 14,
    ringCount: 12,
    speed: 14,
    spawnInterval: 2.6,
    duration: 60,
  },
  medium: {
    id: 'medium',
    name: 'Medium',
    badge: '±40°',
    description: 'Moderate active mobility targeting progressive lateral and vertical excursion.',
    targetAngle: 40,
    yawRange: 40,
    pitchRange: 24,
    ringCount: 16,
    speed: 18,
    spawnInterval: 2.1,
    duration: 75,
  },
  full: {
    id: 'full',
    name: 'Full ROM',
    badge: '±60°',
    description: 'Advanced full-range cervical glide across wide yaw and pitch corridors.',
    targetAngle: 60,
    yawRange: 60,
    pitchRange: 34,
    ringCount: 20,
    speed: 22,
    spawnInterval: 1.75,
    duration: 90,
  },
};

export const LEVEL_LIST = [LEVELS.easy, LEVELS.medium, LEVELS.full];

export const SAFETY_LIMITS = {
  yaw: 70,
  pitch: 50,
  roll: 45,
};

/**
 * Shared angle-to-3D corridor mapping so Glider position and Ring spawn
 * coordinates align 1:1.
 */
export function angleToWorldXY(yaw, pitch) {
  const clampedYaw = Math.max(-72, Math.min(72, yaw));
  const clampedPitch = Math.max(-52, Math.min(52, pitch));
  return {
    x: (clampedYaw / 60) * 5.2,
    y: (clampedPitch / 45) * 2.8,
  };
}

/**
 * Generates deterministic-yet-balanced ring target angles for a level so each
 * session exercises both left/right yaw and flexion/extension pitch evenly.
 */
export function getRingTargetAngles(level, index) {
  const yawCycle = [1, -1, 0.75, -0.75, 0.95, -0.95, 0.5, -0.5];
  const pitchCycle = [0.6, -0.5, 0.85, -0.75, 0.3, -0.85, 0.95, -0.35];

  const yawSign = yawCycle[index % yawCycle.length];
  const pitchSign = pitchCycle[(index * 3 + 1) % pitchCycle.length];

  return {
    targetYaw: Number((yawSign * level.yawRange).toFixed(1)),
    targetPitch: Number((pitchSign * level.pitchRange).toFixed(1)),
  };
}
