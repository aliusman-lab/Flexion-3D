import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Counts shoulder/elbow repetitions (neutral -> target -> back to neutral)
 * with hysteresis bands so jitter near the thresholds never double-counts.
 */
export function useArmRepCounter({ angle = 0, targetAngle = 30, active = false }) {
  const engageThreshold = Math.max(10, targetAngle * 0.75);
  const neutralThreshold = Math.max(6, targetAngle * 0.2);

  const fsmRef = useRef({ stage: 'neutral', repStartMs: 0 });
  const statsRef = useRef({ totalReps: 0, repDurations: [] });

  const [reps, setReps] = useState({
    totalReps: 0,
    repDurations: [],
    repPulseTick: 0,
  });

  const resetReps = useCallback(() => {
    fsmRef.current = { stage: 'neutral', repStartMs: 0 };
    statsRef.current = { totalReps: 0, repDurations: [] };
    setReps({ totalReps: 0, repDurations: [], repPulseTick: 0 });
  }, []);

  useEffect(() => {
    if (!active) return;
    const fsm = fsmRef.current;
    const nowMs = performance.now();

    if (fsm.stage === 'neutral') {
      if (angle >= engageThreshold) {
        fsm.stage = 'engaged';
        fsm.repStartMs = nowMs;
      }
      return;
    }

    if (angle <= neutralThreshold) {
      const durationSec = Number(
        Math.max(0.25, (nowMs - fsm.repStartMs) / 1000).toFixed(2)
      );
      statsRef.current.totalReps += 1;
      statsRef.current.repDurations = [
        ...statsRef.current.repDurations,
        durationSec,
      ];
      fsm.stage = 'neutral';
      fsm.repStartMs = 0;

      setReps((prev) => ({
        totalReps: statsRef.current.totalReps,
        repDurations: statsRef.current.repDurations,
        repPulseTick: prev.repPulseTick + 1,
      }));
    }
  }, [active, angle, engageThreshold, neutralThreshold]);

  return {
    totalReps: reps.totalReps,
    repDurations: reps.repDurations,
    repPulseTick: reps.repPulseTick,
    resetReps,
  };
}
