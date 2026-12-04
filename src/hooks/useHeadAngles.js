import { useCallback, useEffect, useRef, useState } from 'react';
import {
  evaluateOverallSafety,
  matrixToHeadAngles,
  normalizeAngle,
} from '../utils/angleMath';
import { HeadAngleFilter } from '../utils/oneEuroFilter';

const HUD_THROTTLE_MS = 33; // ~30fps UI updates
const ZERO = { pitch: 0, yaw: 0, roll: 0 };

function createInitialStats() {
  return {
    min: { ...ZERO },
    max: { ...ZERO },
  };
}

/**
 * Smooths raw facial transformation matrices via One Euro Filter,
 * applies pose calibration offset subtraction, tracks Min/Max ROM,
 * and throttles React HUD state updates to ~30fps.
 */
export function useHeadAngles({ mirrored = true } = {}) {
  const filterRef = useRef(new HeadAngleFilter({ minCutoff: 1.2, beta: 0.025, dCutoff: 1.0 }));
  const offsetRef = useRef({ ...ZERO });
  const latestFilteredRef = useRef({ ...ZERO });
  const statsRef = useRef(createInitialStats());
  const lastHudUpdateRef = useRef(0);

  const [hudState, setHudState] = useState({
    pitch: 0,
    yaw: 0,
    roll: 0,
    min: { ...ZERO },
    max: { ...ZERO },
    safety: { status: 'safe', flaggedAxes: [] },
  });
  const [isCalibrated, setIsCalibrated] = useState(false);

  useEffect(() => {
    filterRef.current.reset();
  }, [mirrored]);

  const resetStats = useCallback(() => {
    statsRef.current = createInitialStats();
    setHudState((prev) => ({
      ...prev,
      min: { ...ZERO },
      max: { ...ZERO },
    }));
  }, []);

  const clearCalibration = useCallback(() => {
    offsetRef.current = { ...ZERO };
    statsRef.current = createInitialStats();
    setIsCalibrated(false);
    setHudState((prev) => ({
      ...prev,
      min: { ...ZERO },
      max: { ...ZERO },
    }));
  }, []);

  const calibrate = useCallback(() => {
    const current = latestFilteredRef.current;
    offsetRef.current = { ...current };
    statsRef.current = createInitialStats();
    setIsCalibrated(true);

    setHudState({
      pitch: 0,
      yaw: 0,
      roll: 0,
      min: { ...ZERO },
      max: { ...ZERO },
      safety: { status: 'safe', flaggedAxes: [] },
    });
  }, []);

  const processFrame = useCallback(
    ({ matrix, timestampMs }) => {
      if (!matrix) return;

      const extracted = matrixToHeadAngles(matrix);
      if (!extracted) return;

      const raw = mirrored
        ? extracted
        : { pitch: extracted.pitch, yaw: -extracted.yaw, roll: -extracted.roll };

      const filtered = filterRef.current.filter(raw, timestampMs / 1000);
      latestFilteredRef.current = filtered;

      const offset = offsetRef.current;
      const pitch = normalizeAngle(filtered.pitch - offset.pitch);
      const yaw = normalizeAngle(filtered.yaw - offset.yaw);
      const roll = normalizeAngle(filtered.roll - offset.roll);

      const { min, max } = statsRef.current;
      if (Math.abs(pitch) <= 105) {
        if (pitch < min.pitch) min.pitch = pitch;
        if (pitch > max.pitch) max.pitch = pitch;
      }
      if (Math.abs(yaw) <= 105) {
        if (yaw < min.yaw) min.yaw = yaw;
        if (yaw > max.yaw) max.yaw = yaw;
      }
      if (Math.abs(roll) <= 105) {
        if (roll < min.roll) min.roll = roll;
        if (roll > max.roll) max.roll = roll;
      }

      if (timestampMs - lastHudUpdateRef.current < HUD_THROTTLE_MS) return;
      lastHudUpdateRef.current = timestampMs;

      const calibrated = { pitch, yaw, roll };
      setHudState({
        pitch,
        yaw,
        roll,
        min: { ...min },
        max: { ...max },
        safety: evaluateOverallSafety(calibrated),
      });
    },
    [mirrored]
  );

  return {
    pitch: hudState.pitch,
    yaw: hudState.yaw,
    roll: hudState.roll,
    min: hudState.min,
    max: hudState.max,
    safety: hudState.safety,
    isCalibrated,
    calibrate,
    clearCalibration,
    resetStats,
    processFrame,
  };
}
