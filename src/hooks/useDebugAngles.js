import { useCallback, useEffect, useRef, useState } from 'react';

const HUD_THROTTLE_MS = 50; // ~20fps HUD state updates
const ZERO = { pitch: 0, yaw: 0, roll: 0 };

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function createInitialBounds() {
  return {
    min: { ...ZERO },
    max: { ...ZERO },
  };
}

/**
 * Mouse-driven cervical angle simulator matching useHeadAngles()'s exact interface.
 * - Mouse X -> Yaw (-75° to +75°)
 * - Mouse Y -> Pitch (+58° up to -58° down)
 * - Shift + Mouse X -> Roll (-52° to +52°)
 */
export function useDebugAngles({ enabled = true } = {}) {
  const targetRawRef = useRef({ ...ZERO });
  const smoothedRawRef = useRef({ ...ZERO });
  const offsetRef = useRef({ ...ZERO });
  const boundsRef = useRef(createInitialBounds());
  const anglesRef = useRef({ ...ZERO });
  const shiftHeldRef = useRef(false);
  const lastHudMsRef = useRef(0);

  const [hud, setHud] = useState({
    pitch: 0,
    yaw: 0,
    roll: 0,
    min: { ...ZERO },
    max: { ...ZERO },
  });
  const [isCalibrated, setIsCalibrated] = useState(false);

  const resetStats = useCallback(() => {
    boundsRef.current = createInitialBounds();
    setHud((prev) => ({
      ...prev,
      min: { ...ZERO },
      max: { ...ZERO },
    }));
  }, []);

  const calibrate = useCallback(() => {
    offsetRef.current = { ...smoothedRawRef.current };
    boundsRef.current = createInitialBounds();
    anglesRef.current = { ...ZERO };
    setIsCalibrated(true);
    setHud({
      pitch: 0,
      yaw: 0,
      roll: 0,
      min: { ...ZERO },
      max: { ...ZERO },
    });
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const updateFromPointer = (clientX, clientY, shiftKey) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = clamp((clientX / w) * 2 - 1, -1, 1);
      const ny = clamp(1 - (clientY / h) * 2, -1, 1);

      shiftHeldRef.current = shiftKey;
      targetRawRef.current.pitch = ny * 58;

      if (shiftKey) {
        targetRawRef.current.roll = nx * 52;
      } else {
        targetRawRef.current.yaw = nx * 75;
        targetRawRef.current.roll = 0;
      }
    };

    const onMouseMove = (e) => updateFromPointer(e.clientX, e.clientY, e.shiftKey);
    const onTouchMove = (e) => {
      const touch = e.touches?.[0];
      if (touch) updateFromPointer(touch.clientX, touch.clientY, false);
    };
    const onKeyUp = (e) => {
      if (e.key === 'Shift') {
        shiftHeldRef.current = false;
        targetRawRef.current.roll = 0;
      }
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('keyup', onKeyUp);

    let active = true;
    let rafId = null;
    let prevMs = performance.now();

    const tick = (nowMs) => {
      if (!active) return;

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;

      // Frame-rate independent exponential smoothing for jitter-free mouse steering
      const alpha = 1 - Math.exp(-14 * dt);
      const raw = smoothedRawRef.current;
      const target = targetRawRef.current;

      raw.pitch += (target.pitch - raw.pitch) * alpha;
      raw.yaw += (target.yaw - raw.yaw) * alpha;
      raw.roll += (target.roll - raw.roll) * alpha;

      const offset = offsetRef.current;
      const pitch = raw.pitch - offset.pitch;
      const yaw = raw.yaw - offset.yaw;
      const roll = raw.roll - offset.roll;

      anglesRef.current = { pitch, yaw, roll };

      const { min, max } = boundsRef.current;
      if (pitch < min.pitch) min.pitch = pitch;
      if (pitch > max.pitch) max.pitch = pitch;
      if (yaw < min.yaw) min.yaw = yaw;
      if (yaw > max.yaw) max.yaw = yaw;
      if (roll < min.roll) min.roll = roll;
      if (roll > max.roll) max.roll = roll;

      if (nowMs - lastHudMsRef.current >= HUD_THROTTLE_MS) {
        lastHudMsRef.current = nowMs;
        setHud({
          pitch,
          yaw,
          roll,
          min: { ...min },
          max: { ...max },
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enabled]);

  return {
    pitch: hud.pitch,
    yaw: hud.yaw,
    roll: hud.roll,
    min: hud.min,
    max: hud.max,
    isCalibrated,
    anglesRef,
    calibrate,
    resetStats,
  };
}
