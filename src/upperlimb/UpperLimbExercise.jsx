import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDevicePerfProfile, useDocumentVisible } from '../utils/perf';
import {
  isSoundMuted,
  playRepDone,
  playRingHit,
  playSafetyAlert,
  setSoundMuted,
} from '../utils/sounds';
import ArmScene from './ArmScene';
import UpperLimbHUD from './UpperLimbHUD';
import { getLevelTargetAngle } from './upperLimbLevels';
import { useArmRepCounter } from './useArmRepCounter';
import { useUpperLimbEngine } from './useUpperLimbEngine';

/**
 * Dark immersive Upper-Limb exercise runtime: 3D avatar, therapy nodes,
 * safety interlock, rep counting, audio cues, tab-visibility pausing and HUD.
 */
const UpperLimbExercise = ({
  level,
  arm,
  debugMode,
  metrics,
  videoRef,
  landmarksRef,
  poseDetected,
  onSessionReady,
  onExit,
}) => {
  const perf = useMemo(() => getDevicePerfProfile(), []);
  const isTabVisible = useDocumentVisible();
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [activeTarget, setActiveTarget] = useState(null);

  const latestRomRef = useRef({
    min: { abduction: 0, flexion: 0, elbowFlexion: 0 },
    max: { abduction: 0, flexion: 0, elbowFlexion: 0 },
  });
  const latestRepsRef = useRef({ totalReps: 0, repDurations: [] });

  useEffect(() => {
    latestRomRef.current = {
      min: { ...metrics.min },
      max: { ...metrics.max },
    };
  }, [metrics.max, metrics.min]);

  const handleEngineEnd = useCallback(
    (engineSummary) => {
      onSessionReady?.({
        date: new Date().toISOString(),
        module: 'upperlimb',
        debugMode,
        arm,
        level: {
          id: level.id,
          name: level.name,
          badge: level.badge,
          mode: level.mode,
          duration: level.duration,
          nodeCount: level.nodeCount,
          holdSec: level.holdSec,
          maxAngle: level.maxAngle,
          targetAngles: level.targetAngles,
        },
        rom: {
          min: { ...latestRomRef.current.min },
          max: { ...latestRomRef.current.max },
        },
        stats: {
          ...engineSummary,
          totalReps: latestRepsRef.current.totalReps,
          repDurations: latestRepsRef.current.repDurations,
          painLevel: 0,
        },
        samples: engineSummary.samples,
      });
    },
    [arm, debugMode, level, onSessionReady]
  );

  const engine = useUpperLimbEngine({
    level,
    liveRef: metrics.liveRef,
    onSessionEnd: handleEngineEnd,
  });

  const drivingAngle = level.mode === 'elbow' ? metrics.elbowFlexion : metrics.abduction;
  const repTarget = activeTarget ?? getLevelTargetAngle(level, 0);

  const repCounter = useArmRepCounter({
    angle: drivingAngle,
    targetAngle: repTarget,
    active:
      engine.phase === 'playing' &&
      !engine.isUnsafe &&
      engine.trackingOk &&
      isTabVisible,
  });

  useEffect(() => {
    latestRepsRef.current = {
      totalReps: repCounter.totalReps,
      repDurations: repCounter.repDurations,
    };
  }, [repCounter.repDurations, repCounter.totalReps]);

  // Audio cues
  useEffect(() => {
    if (engine.hitPulseTick > 0) playRingHit();
  }, [engine.hitPulseTick]);

  useEffect(() => {
    if (repCounter.repPulseTick > 0) playRepDone();
  }, [repCounter.repPulseTick]);

  useEffect(() => {
    if (engine.isUnsafe) playSafetyAlert();
  }, [engine.isUnsafe]);

  const { phase: enginePhase, togglePause, endSession, startSession } = engine;

  // Stop the clock + rendering when the tab is hidden.
  useEffect(() => {
    if (!isTabVisible && enginePhase === 'playing') {
      togglePause();
    }
  }, [enginePhase, isTabVisible, togglePause]);

  // Finish as soon as every queued node has been hit or timed out.
  useEffect(() => {
    if (enginePhase !== 'playing') return;
    if (engine.nodesDone + engine.nodesMissed >= level.nodeCount) {
      endSession();
    }
  }, [endSession, engine.nodesDone, engine.nodesMissed, enginePhase, level.nodeCount]);

  // Space = Pause/Resume, Esc = End (only while a session exists).
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (enginePhase === 'playing' || enginePhase === 'paused') togglePause();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (enginePhase === 'playing' || enginePhase === 'paused' || enginePhase === 'countdown') {
          endSession();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [endSession, enginePhase, togglePause]);

  const handleStart = useCallback(() => {
    metrics.resetStats();
    repCounter.resetReps();
    setActiveTarget(getLevelTargetAngle(level, 0));
    startSession();
  }, [level, metrics, repCounter, startSession]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => setSoundMuted(!prev));
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-ink">
      <div className="absolute inset-0">
        <ArmScene
          level={level}
          arm={arm}
          liveRef={metrics.liveRef}
          phaseRef={engine.phaseRef}
          isUnsafeRef={engine.isUnsafeRef}
          trackingOkRef={engine.trackingOkRef}
          onNodeHit={engine.recordNodeHit}
          onNodeMiss={engine.recordNodeMiss}
          onTargetChange={setActiveTarget}
          maxDpr={perf.maxDpr}
          frameloop={isTabVisible ? 'always' : 'never'}
        />
      </div>

      <UpperLimbHUD
        level={level}
        arm={arm}
        debugMode={debugMode}
        metrics={metrics}
        engine={engine}
        totalReps={repCounter.totalReps}
        muted={muted}
        onToggleMute={handleToggleMute}
        onStart={handleStart}
        onTogglePause={togglePause}
        onEnd={endSession}
        onExit={onExit}
        activeTarget={activeTarget}
        videoRef={videoRef}
        landmarksRef={landmarksRef}
        poseDetected={poseDetected}
      />
    </div>
  );
};

export default UpperLimbExercise;
