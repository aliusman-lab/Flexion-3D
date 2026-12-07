import { useCallback, useEffect, useRef, useState } from 'react';
import { SAFETY_LIMITS } from '../game/levels';

const SAMPLE_INTERVAL_MS = 100; // ~10Hz time-series recording for Report chart

function getSafetyViolation(angles) {
  const reasons = [];
  if (Math.abs(angles.yaw) > SAFETY_LIMITS.yaw) {
    reasons.push(`Yaw ${angles.yaw.toFixed(0)}° (> ±${SAFETY_LIMITS.yaw}°)`);
  }
  if (Math.abs(angles.pitch) > SAFETY_LIMITS.pitch) {
    reasons.push(`Pitch ${angles.pitch.toFixed(0)}° (> ±${SAFETY_LIMITS.pitch}°)`);
  }
  if (Math.abs(angles.roll) > SAFETY_LIMITS.roll) {
    reasons.push(`Roll ${angles.roll.toFixed(0)}° (> ±${SAFETY_LIMITS.roll}°)`);
  }
  return reasons;
}

/**
 * Coordinates Exercise countdown, session timer, ring hit/miss scoring,
 * safety-angle pausing, and ~10Hz angle telemetry recording.
 */
export function useGameEngine({ level, anglesRef, onSessionEnd }) {
  const [phase, setPhase] = useState('idle'); // 'idle' | 'countdown' | 'playing' | 'paused' | 'ended'
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(level.duration);
  const [score, setScore] = useState(0);
  const [ringsHit, setRingsHit] = useState(0);
  const [ringsMissed, setRingsMissed] = useState(0);
  const [safetyAlerts, setSafetyAlerts] = useState(0);
  const [isUnsafe, setIsUnsafe] = useState(false);
  const [unsafeReasons, setUnsafeReasons] = useState([]);
  const [hitPulseTick, setHitPulseTick] = useState(0);

  const phaseRef = useRef('idle');
  const isUnsafeRef = useRef(false);
  const samplesRef = useRef([]);
  const sessionStartMsRef = useRef(0);
  const metricsRef = useRef({
    score: 0,
    ringsHit: 0,
    ringsMissed: 0,
    safetyAlerts: 0,
  });
  const endTriggeredRef = useRef(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const finishSession = useCallback(() => {
    if (endTriggeredRef.current) return;
    endTriggeredRef.current = true;
    setPhase('ended');
    phaseRef.current = 'ended';

    const { score: s, ringsHit: hit, ringsMissed: miss, safetyAlerts: alerts } =
      metricsRef.current;
    const total = hit + miss;
    const accuracy = total > 0 ? Math.round((hit / total) * 100) : 0;

    onSessionEnd?.({
      score: s,
      ringsHit: hit,
      ringsMissed: miss,
      accuracy,
      safetyAlerts: alerts,
      samples: samplesRef.current,
    });
  }, [onSessionEnd]);

  const startSession = useCallback(() => {
    endTriggeredRef.current = false;
    samplesRef.current = [];
    metricsRef.current = {
      score: 0,
      ringsHit: 0,
      ringsMissed: 0,
      safetyAlerts: 0,
    };
    isUnsafeRef.current = false;
    setScore(0);
    setRingsHit(0);
    setRingsMissed(0);
    setSafetyAlerts(0);
    setIsUnsafe(false);
    setUnsafeReasons([]);
    setTimeLeft(level.duration);
    setCountdown(3);
    setPhase('countdown');
    phaseRef.current = 'countdown';
  }, [level.duration]);

  const togglePause = useCallback(() => {
    setPhase((prev) => {
      if (prev === 'playing') {
        phaseRef.current = 'paused';
        return 'paused';
      }
      if (prev === 'paused') {
        phaseRef.current = 'playing';
        return 'playing';
      }
      return prev;
    });
  }, []);

  const endSession = useCallback(() => {
    finishSession();
  }, [finishSession]);

  const recordRingHit = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    metricsRef.current.ringsHit += 1;
    metricsRef.current.score += 100;
    setRingsHit(metricsRef.current.ringsHit);
    setScore(metricsRef.current.score);
    setHitPulseTick((t) => t + 1);
  }, []);

  const recordRingMiss = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    metricsRef.current.ringsMissed += 1;
    setRingsMissed(metricsRef.current.ringsMissed);
  }, []);

  // 3-2-1 countdown timer
  useEffect(() => {
    if (phase !== 'countdown') return undefined;

    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          sessionStartMsRef.current = performance.now();
          setPhase('playing');
          phaseRef.current = 'playing';
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase]);

  // Active session timer (pauses cleanly when paused)
  useEffect(() => {
    if (phase !== 'playing') return undefined;

    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          finishSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [finishSession, phase]);

  // 10Hz safety monitor + telemetry sampler during active play
  useEffect(() => {
    if (phase !== 'playing') {
      isUnsafeRef.current = false;
      return undefined;
    }

    const sampler = window.setInterval(() => {
      const current = anglesRef.current || { pitch: 0, yaw: 0, roll: 0 };
      const reasons = getSafetyViolation(current);
      const unsafeNow = reasons.length > 0;

      if (unsafeNow && !isUnsafeRef.current) {
        metricsRef.current.safetyAlerts += 1;
        setSafetyAlerts(metricsRef.current.safetyAlerts);
      }

      if (unsafeNow !== isUnsafeRef.current) {
        isUnsafeRef.current = unsafeNow;
        setIsUnsafe(unsafeNow);
      }
      setUnsafeReasons(unsafeNow ? reasons : []);

      const elapsedSec = Number(
        ((performance.now() - sessionStartMsRef.current) / 1000).toFixed(1)
      );
      samplesRef.current.push({
        t: elapsedSec,
        pitch: Number(current.pitch.toFixed(1)),
        yaw: Number(current.yaw.toFixed(1)),
        roll: Number(current.roll.toFixed(1)),
      });
    }, SAMPLE_INTERVAL_MS);

    return () => window.clearInterval(sampler);
  }, [anglesRef, phase]);

  const totalResolved = ringsHit + ringsMissed;
  const accuracy =
    totalResolved > 0 ? Math.round((ringsHit / totalResolved) * 100) : 0;

  return {
    phase,
    phaseRef,
    countdown,
    timeLeft,
    score,
    ringsHit,
    ringsMissed,
    accuracy,
    safetyAlerts,
    isUnsafe,
    isUnsafeRef,
    unsafeReasons,
    hitPulseTick,
    startSession,
    togglePause,
    endSession,
    recordRingHit,
    recordRingMiss,
  };
}
