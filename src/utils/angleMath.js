import * as THREE from 'three';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export const CERVICAL_ROM_LIMITS = {
  pitch: {
    label: 'Pitch',
    clinical: 'Flexion / Extension',
    negDir: 'Flexion',
    posDir: 'Extension',
    caution: 38,
    alert: 48,
    scaleMax: 60,
  },
  yaw: {
    label: 'Yaw',
    clinical: 'Axial Rotation',
    negDir: 'Left',
    posDir: 'Right',
    caution: 52,
    alert: 65,
    scaleMax: 80,
  },
  roll: {
    label: 'Roll',
    clinical: 'Lateral Tilt',
    negDir: 'Left Tilt',
    posDir: 'Right Tilt',
    caution: 30,
    alert: 40,
    scaleMax: 50,
  },
};

export function normalizeAngle(deg) {
  const d = ((((deg + 180) % 360) + 360) % 360) - 180;
  return d === -180 ? 180 : d;
}

/**
 * Converts MediaPipe's column-major 4x4 facial transformation matrix
 * into intuitive head Euler angles (degrees) for a mirrored front camera:
 * - look up    => +pitch | nod down   => -pitch
 * - look right => +yaw   | look left  => -yaw
 * - tilt right => +roll  | tilt left  => -roll
 */
export function matrixToHeadAngles(matrix) {
  const data = matrix?.data ?? matrix;
  if (!data || data.length < 16) return null;

  _mat4.fromArray(data);
  _mat4.decompose(_pos, _quat, _scale);

  if (!Number.isFinite(_quat.x) || _quat.lengthSq() < 1e-6) {
    return null;
  }

  _quat.normalize();
  _euler.setFromQuaternion(_quat, 'YXZ');

  return {
    pitch: normalizeAngle(-THREE.MathUtils.radToDeg(_euler.x)),
    yaw: normalizeAngle(-THREE.MathUtils.radToDeg(_euler.y)),
    roll: normalizeAngle(THREE.MathUtils.radToDeg(_euler.z)),
  };
}

export function evaluateAxisSafety(axis, value) {
  const limits = CERVICAL_ROM_LIMITS[axis];
  const absVal = Math.abs(value);
  if (absVal >= limits.alert) return 'alert';
  if (absVal >= limits.caution) return 'caution';
  return 'safe';
}

export function evaluateOverallSafety(angles) {
  let status = 'safe';
  const flaggedAxes = [];

  for (const axis of ['pitch', 'yaw', 'roll']) {
    const level = evaluateAxisSafety(axis, angles[axis]);
    if (level === 'alert') {
      status = 'alert';
      flaggedAxes.push(CERVICAL_ROM_LIMITS[axis].label);
    } else if (level === 'caution') {
      if (status !== 'alert') status = 'caution';
      flaggedAxes.push(CERVICAL_ROM_LIMITS[axis].label);
    }
  }

  return { status, flaggedAxes };
}

export function formatAngle(value, decimals = 1) {
  const safe = Number.isFinite(value) ? value : 0;
  const fixed = Math.abs(safe).toFixed(decimals);
  if (Number(fixed) === 0) return `0.${'0'.repeat(decimals)}°`;
  return `${safe >= 0 ? '+' : '-'}${fixed}°`;
}

