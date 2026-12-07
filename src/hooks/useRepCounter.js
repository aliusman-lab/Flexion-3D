import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Counts full cervical repetitions (neutral -> target side -> back to neutral)
 * with hysteresis thresholds to avoid jitter double-counting.
 */
export function useRepCounter({
  yaw = 0,
  targetAngle = 20,
  active = false,
}) {
  // Hysteresis bands: engage at >= 70% of target ROM, complete upon return within <= 25%
  const engageThreshold = Math.max(12, targetAngle * 0.7);
  const neutralThreshold = Math.max(5, targetAngle * 0.25);

  const fsmRef = useRef({
    stage: 'neutral', // 'neutral' | 'engaged-left' | 'engaged-right'
    repStartMs: 0,
  });

  const statsRef = useRef({
    leftReps: 0,
    rightReps: 0,
    totalReps: 0,
    repDurations: [],
  });

  const [reps, setReps] = useState({
    leftReps: 0,
    rightReps: 0,
    totalReps: 0,
    repDurations: [],
    repPulseTick: 0,
  });

  const resetReps = useCallback(() => {
    fsmRef.current = { stage: 'neutral', repStartMs: 0 };
    statsRef.current = {
      leftReps: 0,
      rightReps: 0,
      totalReps: 0,
      repDurations: [],
    };
    setReps({
      leftReps: 0,
      rightReps: 0,
      totalReps: 0,
      repDurations: [],
      repPulseTick: 0,
    });
  }, []);

  useEffect(() => {
    if (!active) return;

    const fsm = fsmRef.current;
    const nowMs = performance.now();

    if (fsm.stage === 'neutral') {
      if (yaw >= engageThreshold) {
        fsm.stage = 'engaged-right';
        fsm.repStartMs = nowMs;
      } else if (yaw <= -engageThreshold) {
        fsm.stage = 'engaged-left';
        fsm.repStartMs = nowMs;
      }
      return;
    }

    if (Math.abs(yaw) <= neutralThreshold) {
      const durationSec = Number(
        Math.max(0.25, (nowMs - fsm.repStartMs) / 1000).toFixed(2)
      );

      if (fsm.stage === 'engaged-right') {
        statsRef.current.rightReps += 1;
      } else if (fsm.stage === 'engaged-left') {
        statsRef.current.leftReps += 1;
      }

      statsRef.current.totalReps += 1;
      statsRef.current.repDurations = [
        ...statsRef.current.repDurations,
        durationSec,
      ];
      fsm.stage = 'neutral';
      fsm.repStartMs = 0;

      setReps((prev) => ({
        leftReps: statsRef.current.leftReps,
        rightReps: statsRef.current.rightReps,
        totalReps: statsRef.current.totalReps,
        repDurations: statsRef.current.repDurations,
        repPulseTick: prev.repPulseTick + 1,
      }));
    }
  }, [active, engageThreshold, neutralThreshold, yaw]);

  return {
    leftReps: reps.leftReps,
    rightReps: reps.rightReps,
    totalReps: reps.totalReps,
    repDurations: reps.repDurations,
    repPulseTick: reps.repPulseTick,
    resetReps,
  };
}
