import { useCallback, useEffect, useRef, useState } from 'react';
import { OneEuroFilter } from '../utils/oneEuroFilter';
import { UPPER_LIMB_SAFETY } from './upperLimbLevels';

const HUD_THROTTLE_MS = 50; // ~20fps UI updates
const ZERO = {
  abduction: 0,
  flexion: 0,
  elbowFlexion: 0,
  elbowAngle: 180,
  velocity: 0,
  visibilityOk: false,
};

const POSE_INDICES = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24 },
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function visibilityOf(point) {
  return typeof point?.visibility === 'number' ? point.visibility : 1;
}

function angleBetween2D(ax, ay, bx, by) {
  const mag = Math.hypot(ax, ay) * Math.hypot(bx, by);
  if (mag < 1e-8) return 0;
  const cosTheta = clamp((ax * bx + ay * by) / mag, -1, 1);
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

function angleBetween3D(a, b) {
  const mag =
    Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z);
  if (mag < 1e-8) return 0;
  const cosTheta = clamp((a.x * b.x + a.y * b.y + a.z * b.z) / mag, -1, 1);
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

function createInitialStats() {
  return {
    abduction: { min: 0, max: 0 },
    flexion: { min: 0, max: 0 },
    elbowFlexion: { min: 0, max: 0 },
  };
}

/**
 * Extracts shoulder / elbow metrics from MediaPipe Pose landmarks.
 * Every angle passes through an independent One Euro Filter, then has the
 * neutral calibration offset removed before HUD / ROM accumulation.
 */
export function useArmMetrics({ arm = 'right' } = {}) {
  const filtersRef = useRef({
    abduction: new OneEuroFilter({ minCutoff: 1.2, beta: 0.03, dCutoff: 1.0 }),
    flexion: new OneEuroFilter({ minCutoff: 1.2, beta: 0.03, dCutoff: 1.0 }),
    elbowAngle: new OneEuroFilter({ minCutoff: 1.4, beta: 0.025, dCutoff: 1.0 }),
    velocity: new OneEuroFilter({ minCutoff: 1.5, beta: 0.02, dCutoff: 1.0 }),
  });
  const offsetsRef = useRef({ abduction: 0, flexion: 0, elbowAngle: 180 });
  const latestRawRef = useRef(null);
  const lastTimeRef = useRef(null);
  const prevAbductionRef = useRef(0);
  const statsRef = useRef(createInitialStats());
  const liveRef = useRef({ ...ZERO });
  const lastHudUpdateRef = useRef(0);
  const lastVisibilityRef = useRef(false);

  const [isCalibrated, setIsCalibrated] = useState(false);
  const [hud, setHud] = useState({
    ...ZERO,
    min: createInitialStats(),
    max: createInitialStats(),
  });

  const resetFilters = useCallback(() => {
    Object.values(filtersRef.current).forEach((filter) => filter.reset());
    lastTimeRef.current = null;
    prevAbductionRef.current = 0;
  }, []);

  useEffect(() => {
    // Arm side changed: previous calibration and samples are no longer valid.
    offsetsRef.current = { abduction: 0, flexion: 0, elbowAngle: 180 };
    statsRef.current = createInitialStats();
    latestRawRef.current = null;
    liveRef.current = { ...ZERO };
    resetFilters();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsCalibrated(false);
    setHud({ ...ZERO, min: createInitialStats(), max: createInitialStats() });
  }, [arm, resetFilters]);

  const resetStats = useCallback(() => {
    statsRef.current = createInitialStats();
    setHud((prev) => ({
      ...prev,
      min: createInitialStats(),
      max: createInitialStats(),
    }));
  }, []);

  const clearCalibration = useCallback(() => {
    offsetsRef.current = { abduction: 0, flexion: 0, elbowAngle: 180 };
    statsRef.current = createInitialStats();
    setIsCalibrated(false);
    setHud((prev) => ({
      ...prev,
      min: createInitialStats(),
      max: createInitialStats(),
    }));
  }, []);

  const calibrate = useCallback(() => {
    const raw = latestRawRef.current;
    if (!raw) return false;
    offsetsRef.current = { ...raw };
    statsRef.current = createInitialStats();
    setIsCalibrated(true);
    setHud({
      abduction: 0,
      flexion: 0,
      elbowFlexion: 0,
      elbowAngle: raw.elbowAngle,
      velocity: 0,
      visibilityOk: liveRef.current.visibilityOk,
      min: createInitialStats(),
      max: createInitialStats(),
    });
    return true;
  }, []);

  const updateStats = useCallback((values) => {
    const stats = statsRef.current;
    for (const key of ['abduction', 'flexion', 'elbowFlexion']) {
      const value = values[key];
      if (!Number.isFinite(value)) continue;
      if (value < stats[key].min) stats[key].min = value;
      if (value > stats[key].max) stats[key].max = value;
    }
  }, []);

  const processFrame = useCallback(
    ({ landmarks, worldLandmarks, timestampMs }) => {
      const indices = POSE_INDICES[arm] || POSE_INDICES.right;

      if (!landmarks || landmarks.length < 33) {
        liveRef.current = {
          ...liveRef.current,
          velocity: 0,
          visibilityOk: false,
        };
        if (lastVisibilityRef.current || timestampMs - lastHudUpdateRef.current >= HUD_THROTTLE_MS) {
          lastVisibilityRef.current = false;
          lastHudUpdateRef.current = timestampMs;
          setHud((prev) => ({ ...prev, velocity: 0, visibilityOk: false }));
        }
        return;
      }

      const shoulder = landmarks[indices.shoulder];
      const elbow = landmarks[indices.elbow];
      const wrist = landmarks[indices.wrist];
      const hip = landmarks[indices.hip];

      const minVisibility = Math.min(
        visibilityOf(shoulder),
        visibilityOf(elbow),
        visibilityOf(wrist),
        visibilityOf(hip)
      );
      const visibilityOk = Boolean(shoulder && elbow && wrist && hip) &&
        minVisibility >= UPPER_LIMB_SAFETY.minVisibility;

      if (!visibilityOk) {
        latestRawRef.current = null;
        liveRef.current = {
          ...liveRef.current,
          velocity: 0,
          visibilityOk: false,
        };
        if (
          lastVisibilityRef.current ||
          timestampMs - lastHudUpdateRef.current >= HUD_THROTTLE_MS
        ) {
          lastVisibilityRef.current = false;
          lastHudUpdateRef.current = timestampMs;
          setHud((prev) => ({ ...prev, velocity: 0, visibilityOk: false }));
        }
        return;
      }

      const tSec = timestampMs / 1000;
      const dt =
        lastTimeRef.current === null
          ? 0
          : Math.max(0.001, Math.min(0.25, tSec - lastTimeRef.current));
      lastTimeRef.current = tSec;

      // 1. Shoulder abduction in the frontal plane (normalized landmarks).
      //    Trunk line = shoulder -> hip, upper arm = shoulder -> elbow.
      const trunkX = hip.x - shoulder.x;
      const trunkY = hip.y - shoulder.y;
      const armX = elbow.x - shoulder.x;
      const armY = elbow.y - shoulder.y;
      const rawAbduction = angleBetween2D(armX, armY, trunkX, trunkY);

      // 2. Shoulder flexion (sagittal plane, world landmarks — lower accuracy).
      const wShoulder = worldLandmarks?.[indices.shoulder];
      const wElbow = worldLandmarks?.[indices.elbow];
      const wWrist = worldLandmarks?.[indices.wrist];
      const wHip = worldLandmarks?.[indices.hip];

      let rawFlexion = latestRawRef.current?.flexion ?? 0;
      let rawElbowAngle;

      if (wShoulder && wElbow && wHip) {
        const wTrunk = {
          x: 0,
          y: wHip.y - wShoulder.y,
          z: wHip.z - wShoulder.z,
        };
        const wArm = {
          x: 0,
          y: wElbow.y - wShoulder.y,
          z: wElbow.z - wShoulder.z,
        };
        rawFlexion = angleBetween3D(wArm, wTrunk);
      }

      // 3. Elbow flexion: shoulder-elbow-wrist (180° = straight arm).
      if (wShoulder && wElbow && wWrist) {
        const upper = {
          x: wShoulder.x - wElbow.x,
          y: wShoulder.y - wElbow.y,
          z: wShoulder.z - wElbow.z,
        };
        const fore = {
          x: wWrist.x - wElbow.x,
          y: wWrist.y - wElbow.y,
          z: wWrist.z - wElbow.z,
        };
        rawElbowAngle = angleBetween3D(upper, fore);
      } else {
        rawElbowAngle = angleBetween2D(
          shoulder.x - elbow.x,
          shoulder.y - elbow.y,
          wrist.x - elbow.x,
          wrist.y - elbow.y
        );
      }

      const filters = filtersRef.current;
      const filteredAbduction = filters.abduction.filter(rawAbduction, tSec);
      const filteredFlexion = filters.flexion.filter(rawFlexion, tSec);
      const filteredElbowAngle = filters.elbowAngle.filter(rawElbowAngle, tSec);

      latestRawRef.current = {
        abduction: filteredAbduction,
        flexion: filteredFlexion,
        elbowAngle: filteredElbowAngle,
      };

      const offsets = offsetsRef.current;
      const abduction = clamp(filteredAbduction - offsets.abduction, -40, 190);
      const flexion = clamp(filteredFlexion - offsets.flexion, -40, 190);
      const elbowFlexion = clamp(offsets.elbowAngle - filteredElbowAngle, -30, 175);

      const rawVelocity =
        dt > 0 ? (abduction - prevAbductionRef.current) / dt : 0;
      prevAbductionRef.current = abduction;
      const velocity = filters.velocity.filter(rawVelocity, tSec);

      const calibrated = { abduction, flexion, elbowFlexion };

      liveRef.current = {
        ...calibrated,
        elbowAngle: filteredElbowAngle,
        velocity,
        visibilityOk: true,
        timestampMs,
      };

      updateStats(calibrated);

      if (timestampMs - lastHudUpdateRef.current < HUD_THROTTLE_MS) {
        lastVisibilityRef.current = true;
        return;
      }
      lastHudUpdateRef.current = timestampMs;
      lastVisibilityRef.current = true;

      const stats = statsRef.current;
      setHud({
        ...calibrated,
        elbowAngle: filteredElbowAngle,
        velocity,
        visibilityOk: true,
        min: {
          abduction: stats.abduction.min,
          flexion: stats.flexion.min,
          elbowFlexion: stats.elbowFlexion.min,
        },
        max: {
          abduction: stats.abduction.max,
          flexion: stats.flexion.max,
          elbowFlexion: stats.elbowFlexion.max,
        },
      });
    },
    [arm, updateStats]
  );

  return {
    abduction: hud.abduction,
    flexion: hud.flexion,
    elbowFlexion: hud.elbowFlexion,
    elbowAngle: hud.elbowAngle,
    velocity: hud.velocity,
    visibilityOk: hud.visibilityOk,
    min: hud.min,
    max: hud.max,
    isCalibrated,
    liveRef,
    calibrate,
    clearCalibration,
    resetStats,
    processFrame,
  };
}
