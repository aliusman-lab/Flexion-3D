import { useCallback, useEffect, useRef, useState } from 'react';
import { UPPER_LIMB_SAFETY } from './upperLimbLevels';

const SAMPLE_INTERVAL_MS = 100; // ~10Hz telemetry for the Report chart
const POINTS_PER_NODE = 100;

/**
 * Coordinates countdown, session timer, node hit/miss scoring, safety
 * interlocks (angle + angular velocity), tracking-loss pausing and ~10Hz
 * angle telemetry for the Upper-Limb module.
 */
export function useUpperLimbEngine({ level, liveRef, onSessionEnd }) {
  const [phase, setPhase] = useState('idle'); // idle | countdown | playing | paused | ended
  const [countdown, setCountdown] = useState(3);
  const [timeLeft, setTimeLeft] = useState(level.duration);
  const [score, setScore] = useState(0);
  const [nodesDone, setNodesDone] = useState(0);
  const [nodesMissed, setNodesMissed] = useState(0);
  const [safetyAlerts, setSafetyAlerts] = useState(0);
  const [isUnsafe, setIsUnsafe] = useState(false);
  const [unsafeReasons, setUnsafeReasons] = useState([]);
  const [trackingOk, setTrackingOk] = useState(true);
  const [hitPulseTick, setHitPulseTick] = useState(0);

  const phaseRef = useRef('idle');
  const isUnsafeRef = useRef(false);
  const trackingOkRef = useRef(true);
  const samplesRef = useRef([]);
  const sessionStartMsRef = useRef(0);
  const metricsRef = useRef({ score: 0, nodesDone: 0, nodesMissed: 0, safetyAlerts: 0 });
  const endTriggeredRef = useRef(false);
  const reasonsKeyRef = useRef('');

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const finishSession = useCallback(() => {
    if (endTriggeredRef.current) return;
    if (phaseRef.current === 'idle' || phaseRef.current === 'ended') return;
    endTriggeredRef.current = true;
    setPhase('ended');
    phaseRef.current = 'ended';

    const {
      score: s,
      nodesDone: done,
      nodesMissed: missedRecorded,
      safetyAlerts: alerts,
    } = metricsRef.current;
    const total = level.nodeCount;
    const missed = Math.max(missedRecorded, Math.min(total - done, total));
    const accuracy = total > 0 ? Math.round((done / total) * 100) : 0;

    onSessionEnd?.({
      score: s,
      nodesDone: done,
      nodesMissed: missed,
      accuracy,
      safetyAlerts: alerts,
      samples: samplesRef.current,
    });
  }, [level.nodeCount, onSessionEnd]);

  const startSession = useCallback(() => {
    endTriggeredRef.current = false;
    samplesRef.current = [];
    metricsRef.current = { score: 0, nodesDone: 0, nodesMissed: 0, safetyAlerts: 0 };
    isUnsafeRef.current = false;
    trackingOkRef.current = true;
    reasonsKeyRef.current = '';
    setScore(0);
    setNodesDone(0);
    setNodesMissed(0);
    setSafetyAlerts(0);
    setIsUnsafe(false);
    setUnsafeReasons([]);
    setTrackingOk(true);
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

  const recordNodeHit = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    metricsRef.current.nodesDone += 1;
    metricsRef.current.score += POINTS_PER_NODE;
    setNodesDone(metricsRef.current.nodesDone);
    setScore(metricsRef.current.score);
    setHitPulseTick((tick) => tick + 1);
  }, []);

  const recordNodeMiss = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    metricsRef.current.nodesMissed = Math.min(
      level.nodeCount,
      metricsRef.current.nodesMissed + 1
    );
    setNodesMissed(metricsRef.current.nodesMissed);
  }, [level.nodeCount]);

  // 3-2-1 countdown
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

  // Session timer (pauses while paused or when tracking is lost)
  useEffect(() => {
    if (phase !== 'playing' || !trackingOk) return undefined;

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
  }, [finishSession, phase, trackingOk]);

  // 10Hz safety monitor + telemetry sampler
  useEffect(() => {
    if (phase !== 'playing') {
      isUnsafeRef.current = false;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsUnsafe(false);
      setUnsafeReasons([]);
      reasonsKeyRef.current = '';
      return undefined;
    }

    const sampler = window.setInterval(() => {
      const live = liveRef.current || {};
      const reasons = [];

      if (Math.abs(live.abduction ?? 0) > UPPER_LIMB_SAFETY.maxShoulderAngle) {
        reasons.push(
          `Shoulder ${Math.round(live.abduction)}° (> ${UPPER_LIMB_SAFETY.maxShoulderAngle}°)`
        );
      }
      if (Math.abs(live.velocity ?? 0) > UPPER_LIMB_SAFETY.maxAngularVelocity) {
        reasons.push(
          `Speed ${Math.round(Math.abs(live.velocity))}°/s (move slower)`
        );
      }
      if (
        level.mode === 'elbow' &&
        Math.abs(live.elbowFlexion ?? 0) > UPPER_LIMB_SAFETY.maxShoulderAngle
      ) {
        reasons.push(
          `Elbow ${Math.round(live.elbowFlexion)}° (> ${UPPER_LIMB_SAFETY.maxShoulderAngle}°)`
        );
      }

      const unsafeNow = reasons.length > 0;
      if (unsafeNow && !isUnsafeRef.current) {
        metricsRef.current.safetyAlerts += 1;
        setSafetyAlerts(metricsRef.current.safetyAlerts);
      }
      if (unsafeNow !== isUnsafeRef.current) {
        isUnsafeRef.current = unsafeNow;
        setIsUnsafe(unsafeNow);
      }

      const reasonsKey = reasons.join('|');
      if (reasonsKey !== reasonsKeyRef.current) {
        reasonsKeyRef.current = reasonsKey;
        setUnsafeReasons(reasons);
      }

      const ok = live.visibilityOk !== false;
      if (ok !== trackingOkRef.current) {
        trackingOkRef.current = ok;
        setTrackingOk(ok);
      }

      if (ok) {
        const elapsedSec = Number(
          ((performance.now() - sessionStartMsRef.current) / 1000).toFixed(1)
        );
        const abduction = Number((live.abduction ?? 0).toFixed(1));
        const flexion = Number((live.flexion ?? 0).toFixed(1));
        const elbow = Number((live.elbowFlexion ?? 0).toFixed(1));
        samplesRef.current.push({
          t: elapsedSec,
          abduction,
          flexion,
          elbow,
          // Aliases keep the generic chart/history fallbacks readable.
          yaw: abduction,
          pitch: flexion,
          roll: elbow,
        });
      }
    }, SAMPLE_INTERVAL_MS);

    return () => window.clearInterval(sampler);
  }, [level.mode, liveRef, phase]);

  const totalNodes = level.nodeCount;
  return {
    phase,
    phaseRef,
    countdown,
    timeLeft,
    score,
    nodesDone,
    nodesMissed,
    accuracy: totalNodes > 0 ? Math.round((nodesDone / totalNodes) * 100) : 0,
    safetyAlerts,
    isUnsafe,
    isUnsafeRef,
    unsafeReasons,
    trackingOk,
    trackingOkRef,
    hitPulseTick,
    startSession,
    togglePause,
    endSession,
    recordNodeHit,
    recordNodeMiss,
  };
}
