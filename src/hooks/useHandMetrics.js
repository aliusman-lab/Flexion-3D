import { useCallback, useRef, useState } from 'react';
import { OneEuroFilter } from '../utils/oneEuroFilter';

const HUD_THROTTLE_MS = 45; // ~22fps UI updates
const PINCH_CLOSE_THRESHOLD = 0.36;
const PINCH_OPEN_THRESHOLD = 0.52;

const ZERO_CURLS = {
  thumb: 0,
  index: 0,
  middle: 0,
  ring: 0,
  pinky: 0,
};

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Joint flexion angle in degrees at vertex B (0° = straight, 180° = folded).
 */
function jointCurlPercent(a, b, c) {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (mag < 1e-6) return 0;

  const cosTheta = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / mag));
  const angleDeg = (Math.acos(cosTheta) * 180) / Math.PI;
  // Straight finger ~170-180°, curled fist ~35-55°
  const curl = ((170 - angleDeg) / 120) * 100;
  return Math.max(0, Math.min(100, curl));
}

/**
 * Extracts and smooths (via One Euro Filter) normalized pinch distance,
 * hysteresis pinch state, wrist radial/ulnar deviation using landmarks 0,5,9,17,
 * finger flexion percentages, and pinch repetitions (open -> close -> open).
 */
export function useHandMetrics({ mirrored = true, active = true } = {}) {
  const pinchFilterRef = useRef(new OneEuroFilter({ minCutoff: 1.4, beta: 0.03, dCutoff: 1.0 }));
  const wristFilterRef = useRef(new OneEuroFilter({ minCutoff: 1.2, beta: 0.025, dCutoff: 1.0 }));
  const curlFiltersRef = useRef({
    thumb: new OneEuroFilter({ minCutoff: 1.4, beta: 0.02 }),
    index: new OneEuroFilter({ minCutoff: 1.4, beta: 0.02 }),
    middle: new OneEuroFilter({ minCutoff: 1.4, beta: 0.02 }),
    ring: new OneEuroFilter({ minCutoff: 1.4, beta: 0.02 }),
    pinky: new OneEuroFilter({ minCutoff: 1.4, beta: 0.02 }),
  });

  const pinchStateRef = useRef({
    isPinching: false,
    pinchStartMs: 0,
    reps: 0,
    repDurations: [],
    repPulseTick: 0,
  });

  const boundsRef = useRef({
    pinch: { min: Infinity, max: -Infinity },
    wrist: { min: Infinity, max: -Infinity },
    curls: {
      thumb: { min: Infinity, max: -Infinity },
      index: { min: Infinity, max: -Infinity },
      middle: { min: Infinity, max: -Infinity },
      ring: { min: Infinity, max: -Infinity },
      pinky: { min: Infinity, max: -Infinity },
    },
  });

  const liveRef = useRef({
    cursorX: 0.5,
    cursorY: 0.5,
    pinchDistance: 0.85,
    isPinching: false,
    wristAngle: 0,
    fingerCurl: { ...ZERO_CURLS },
  });

  const lastHudUpdateRef = useRef(0);

  const [hud, setHud] = useState({
    pinchDistance: 0.85,
    isPinching: false,
    wristAngle: 0,
    fingerCurl: { ...ZERO_CURLS },
    reps: 0,
    repDurations: [],
    repPulseTick: 0,
    bounds: {
      pinch: { min: 0.85, max: 0.85 },
      wrist: { min: 0, max: 0 },
      curls: {
        thumb: { min: 0, max: 0 },
        index: { min: 0, max: 0 },
        middle: { min: 0, max: 0 },
        ring: { min: 0, max: 0 },
        pinky: { min: 0, max: 0 },
      },
    },
  });

  const resetMetrics = useCallback(() => {
    pinchFilterRef.current.reset();
    wristFilterRef.current.reset();
    Object.values(curlFiltersRef.current).forEach((f) => f.reset());

    pinchStateRef.current = {
      isPinching: false,
      pinchStartMs: 0,
      reps: 0,
      repDurations: [],
      repPulseTick: 0,
    };

    boundsRef.current = {
      pinch: { min: Infinity, max: -Infinity },
      wrist: { min: Infinity, max: -Infinity },
      curls: {
        thumb: { min: Infinity, max: -Infinity },
        index: { min: Infinity, max: -Infinity },
        middle: { min: Infinity, max: -Infinity },
        ring: { min: Infinity, max: -Infinity },
        pinky: { min: Infinity, max: -Infinity },
      },
    };

    setHud((prev) => ({
      ...prev,
      reps: 0,
      repDurations: [],
      repPulseTick: 0,
      bounds: {
        pinch: { min: 0, max: 0 },
        wrist: { min: 0, max: 0 },
        curls: {
          thumb: { min: 0, max: 0 },
          index: { min: 0, max: 0 },
          middle: { min: 0, max: 0 },
          ring: { min: 0, max: 0 },
          pinky: { min: 0, max: 0 },
        },
      },
    }));
  }, []);

  const updateSharedMetrics = useCallback(
    ({ cursorX, cursorY, pinchDistance, wristAngle, curls, timestampMs }) => {
      const pState = pinchStateRef.current;

      // Hysteresis pinch cycle: open -> close -> open = 1 completed rep
      if (!pState.isPinching && pinchDistance <= PINCH_CLOSE_THRESHOLD) {
        pState.isPinching = true;
        if (active) {
          pState.pinchStartMs = timestampMs;
        }
      } else if (pState.isPinching && pinchDistance >= PINCH_OPEN_THRESHOLD) {
        pState.isPinching = false;
        if (active && pState.pinchStartMs > 0) {
          const durSec = Number(
            Math.max(0.2, (timestampMs - pState.pinchStartMs) / 1000).toFixed(2)
          );
          pState.reps += 1;
          pState.repDurations = [...pState.repDurations, durSec];
          pState.repPulseTick += 1;
          pState.pinchStartMs = 0;
        }
      }

      liveRef.current = {
        cursorX,
        cursorY,
        pinchDistance,
        isPinching: pState.isPinching,
        wristAngle,
        fingerCurl: curls,
      };

      const b = boundsRef.current;
      if (active) {
        if (pinchDistance < b.pinch.min) b.pinch.min = pinchDistance;
        if (pinchDistance > b.pinch.max) b.pinch.max = pinchDistance;
        if (wristAngle < b.wrist.min) b.wrist.min = wristAngle;
        if (wristAngle > b.wrist.max) b.wrist.max = wristAngle;

        for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
          const val = curls[finger];
          if (val < b.curls[finger].min) b.curls[finger].min = val;
          if (val > b.curls[finger].max) b.curls[finger].max = val;
        }
      }

      if (timestampMs - lastHudUpdateRef.current < HUD_THROTTLE_MS) return;
      lastHudUpdateRef.current = timestampMs;

      const safeBound = (entry, fallback) => ({
        min: Number.isFinite(entry.min) ? entry.min : fallback,
        max: Number.isFinite(entry.max) ? entry.max : fallback,
      });

      setHud({
        pinchDistance,
        isPinching: pState.isPinching,
        wristAngle,
        fingerCurl: { ...curls },
        reps: pState.reps,
        repDurations: pState.repDurations,
        repPulseTick: pState.repPulseTick,
        bounds: {
          pinch: safeBound(b.pinch, pinchDistance),
          wrist: safeBound(b.wrist, wristAngle),
          curls: {
            thumb: safeBound(b.curls.thumb, curls.thumb),
            index: safeBound(b.curls.index, curls.index),
            middle: safeBound(b.curls.middle, curls.middle),
            ring: safeBound(b.curls.ring, curls.ring),
            pinky: safeBound(b.curls.pinky, curls.pinky),
          },
        },
      });
    },
    [active]
  );

  const processHandFrame = useCallback(
    ({ landmarks, timestampMs }) => {
      if (!landmarks || landmarks.length < 21) return;

      const tSec = timestampMs / 1000;
      const wrist = landmarks[0];
      const indexMcp = landmarks[5];
      const middleMcp = landmarks[9];
      const pinkyMcp = landmarks[17];

      // 1. Pinch distance (4 -> 8) normalized by palm size (0 -> 9)
      const palmSize = Math.max(0.05, dist2D(wrist, middleMcp));
      const rawPinch = dist2D(landmarks[4], landmarks[8]) / palmSize;
      const pinchDistance = pinchFilterRef.current.filter(rawPinch, tSec);

      // 2. Wrist radial/ulnar deviation using landmarks 0, 5, 9, 17
      const midKnuckleX = (indexMcp.x + middleMcp.x + pinkyMcp.x) / 3;
      const midKnuckleY = (indexMcp.y + middleMcp.y + pinkyMcp.y) / 3;
      const dxRaw = midKnuckleX - wrist.x;
      const dx = mirrored ? -dxRaw : dxRaw;
      const dy = wrist.y - midKnuckleY;
      const rawWristAngle = (Math.atan2(dx, Math.max(0.02, dy)) * 180) / Math.PI;
      const wristAngle = Math.max(
        -55,
        Math.min(55, wristFilterRef.current.filter(rawWristAngle, tSec))
      );

      // 3. Finger flexion % (curl) for all 5 fingers
      const cf = curlFiltersRef.current;
      const curls = {
        thumb: cf.thumb.filter(jointCurlPercent(landmarks[1], landmarks[2], landmarks[4]), tSec),
        index: cf.index.filter(jointCurlPercent(landmarks[5], landmarks[6], landmarks[8]), tSec),
        middle: cf.middle.filter(jointCurlPercent(landmarks[9], landmarks[10], landmarks[12]), tSec),
        ring: cf.ring.filter(jointCurlPercent(landmarks[13], landmarks[14], landmarks[16]), tSec),
        pinky: cf.pinky.filter(jointCurlPercent(landmarks[17], landmarks[18], landmarks[20]), tSec),
      };

      const indexTip = landmarks[8];
      const cursorX = mirrored ? 1 - indexTip.x : indexTip.x;
      const cursorY = indexTip.y;

      updateSharedMetrics({
        cursorX,
        cursorY,
        pinchDistance,
        wristAngle,
        curls,
        timestampMs,
      });
    },
    [mirrored, updateSharedMetrics]
  );

  /**
   * Debug mode adapter: simulates hand metrics directly from mouse cursor, click, and wheel.
   */
  const processDebugPointer = useCallback(
    ({ cursorX, cursorY, pinching, wristAngle, timestampMs }) => {
      const tSec = timestampMs / 1000;
      const targetPinch = pinching ? 0.22 : 0.85;
      const pinchDistance = pinchFilterRef.current.filter(targetPinch, tSec);
      const smoothedWrist = wristFilterRef.current.filter(wristAngle, tSec);

      const targetCurl = pinching ? 82 : 12;
      const cf = curlFiltersRef.current;
      const curls = {
        thumb: cf.thumb.filter(targetCurl, tSec),
        index: cf.index.filter(targetCurl, tSec),
        middle: cf.middle.filter(pinching ? 42 : 10, tSec),
        ring: cf.ring.filter(pinching ? 35 : 8, tSec),
        pinky: cf.pinky.filter(pinching ? 30 : 8, tSec),
      };

      updateSharedMetrics({
        cursorX,
        cursorY,
        pinchDistance,
        wristAngle: smoothedWrist,
        curls,
        timestampMs,
      });
    },
    [updateSharedMetrics]
  );

  return {
    ...hud,
    liveRef,
    resetMetrics,
    processHandFrame,
    processDebugPointer,
  };
}
