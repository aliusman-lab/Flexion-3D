import { useCallback, useEffect, useRef, useState } from 'react';

const HUD_THROTTLE_MS = 50; // ~20fps HUD updates
const ZERO = {
  abduction: 0,
  flexion: 0,
  elbowFlexion: 0,
  elbowAngle: 180,
  velocity: 0,
  visibilityOk: true,
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function createInitialStats() {
  return {
    abduction: { min: 0, max: 0 },
    flexion: { min: 0, max: 0 },
    elbowFlexion: { min: 0, max: 0 },
  };
}

/**
 * Mouse-driven upper-limb simulator with the exact same interface as
 * useArmMetrics(): mouse Y -> shoulder abduction, mouse X -> elbow flexion.
 */
export function useDebugArm({ enabled = true, arm = 'right' } = {}) {
  const targetRef = useRef({ abduction: 0, elbowFlexion: 0 });
  const smoothedRef = useRef({ abduction: 0, elbowFlexion: 0 });
  const offsetRef = useRef({ abduction: 0, elbowFlexion: 0 });
  const statsRef = useRef(createInitialStats());
  const liveRef = useRef({ ...ZERO });
  const prevAbductionRef = useRef(0);
  const lastTimeRef = useRef(null);
  const lastHudMsRef = useRef(0);

  const [isCalibrated, setIsCalibrated] = useState(false);
  const [hud, setHud] = useState({
    ...ZERO,
    min: createInitialStats(),
    max: createInitialStats(),
  });

  useEffect(() => {
    // Switching arms invalidates the previous neutral offset.
    offsetRef.current = { abduction: 0, elbowFlexion: 0 };
    smoothedRef.current = { abduction: 0, elbowFlexion: 0 };
    targetRef.current = { abduction: 0, elbowFlexion: 0 };
    statsRef.current = createInitialStats();
    liveRef.current = { ...ZERO };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsCalibrated(false);
    setHud({ ...ZERO, min: createInitialStats(), max: createInitialStats() });
  }, [arm]);

  const resetStats = useCallback(() => {
    statsRef.current = createInitialStats();
    setHud((prev) => ({
      ...prev,
      min: createInitialStats(),
      max: createInitialStats(),
    }));
  }, []);

  const calibrate = useCallback(() => {
    offsetRef.current = { ...smoothedRef.current };
    statsRef.current = createInitialStats();
    setIsCalibrated(true);
    setHud({
      abduction: 0,
      flexion: 0,
      elbowFlexion: 0,
      elbowAngle: 180,
      velocity: 0,
      visibilityOk: true,
      min: createInitialStats(),
      max: createInitialStats(),
    });
    return true;
  }, []);

  const clearCalibration = useCallback(() => {
    offsetRef.current = { abduction: 0, elbowFlexion: 0 };
    statsRef.current = createInitialStats();
    setIsCalibrated(false);
    setHud((prev) => ({
      ...prev,
      min: createInitialStats(),
      max: createInitialStats(),
    }));
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const updateFromPointer = (clientX, clientY) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = clamp(clientX / w, 0, 1);
      const ny = clamp(1 - clientY / h, 0, 1);
      targetRef.current.abduction = ny * 170;
      targetRef.current.elbowFlexion = nx * 140;
    };

    const onMouseMove = (e) => updateFromPointer(e.clientX, e.clientY);
    const onTouchMove = (e) => {
      const touch = e.touches?.[0];
      if (touch) updateFromPointer(touch.clientX, touch.clientY);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });

    let active = true;
    let rafId = null;
    let prevMs = performance.now();

    const tick = (nowMs) => {
      if (!active) return;

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;
      const alpha = 1 - Math.exp(-14 * dt);
      const smoothed = smoothedRef.current;
      const target = targetRef.current;

      smoothed.abduction += (target.abduction - smoothed.abduction) * alpha;
      smoothed.elbowFlexion += (target.elbowFlexion - smoothed.elbowFlexion) * alpha;

      const offset = offsetRef.current;
      const abduction = clamp(smoothed.abduction - offset.abduction, -40, 190);
      const elbowFlexion = clamp(smoothed.elbowFlexion - offset.elbowFlexion, -30, 175);
      const timeSec = nowMs / 1000;
      const elapsed = lastTimeRef.current === null ? 0 : Math.max(0.001, timeSec - lastTimeRef.current);
      lastTimeRef.current = timeSec;
      const velocity = (abduction - prevAbductionRef.current) / elapsed;
      prevAbductionRef.current = abduction;

      const calibrated = { abduction, flexion: 0, elbowFlexion };
      liveRef.current = {
        ...calibrated,
        elbowAngle: 180 - elbowFlexion,
        velocity,
        visibilityOk: true,
        timestampMs: nowMs,
      };

      const stats = statsRef.current;
      for (const key of ['abduction', 'elbowFlexion']) {
        const value = calibrated[key];
        if (value < stats[key].min) stats[key].min = value;
        if (value > stats[key].max) stats[key].max = value;
      }

      if (nowMs - lastHudMsRef.current >= HUD_THROTTLE_MS) {
        lastHudMsRef.current = nowMs;
        setHud({
          ...calibrated,
          elbowAngle: 180 - elbowFlexion,
          velocity,
          visibilityOk: true,
          min: {
            abduction: stats.abduction.min,
            flexion: 0,
            elbowFlexion: stats.elbowFlexion.min,
          },
          max: {
            abduction: stats.abduction.max,
            flexion: 0,
            elbowFlexion: stats.elbowFlexion.max,
          },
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
    };
  }, [enabled]);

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
  };
}
