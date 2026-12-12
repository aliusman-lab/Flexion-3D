import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import GameHUD from '../components/GameHUD';
import SafetyAlert from '../components/SafetyAlert';
import GameScene from '../game/GameScene';
import { useDebugAngles } from '../hooks/useDebugAngles';
import { useFaceTracker } from '../hooks/useFaceTracker';
import { useGameEngine } from '../hooks/useGameEngine';
import { useHeadAngles } from '../hooks/useHeadAngles';
import { useRepCounter } from '../hooks/useRepCounter';
import { useWebcam } from '../hooks/useWebcam';
import { getDevicePerfProfile, useDocumentVisible } from '../utils/perf';
import {
  isSoundMuted,
  playRepDone,
  playRingHit,
  playSafetyAlert,
  setSoundMuted,
} from '../utils/sounds';

/**
 * Shared Exercise runtime driving Horizon Glider, SafetyAlert, RepCounter,
 * WebAudio cues, keyboard shortcuts, tab-visibility pausing, and GameHUD.
 */
const ExerciseSessionRunner = ({
  level,
  debugMode,
  demoMode,
  qaMetrics,
  anglesSource,
  anglesRef,
  videoRef,
  onCompleteSession,
}) => {
  const perf = useMemo(() => getDevicePerfProfile(), []);
  const isTabVisible = useDocumentVisible();
  const [muted, setMuted] = useState(() => isSoundMuted());

  const latestRomRef = useRef({
    min: { pitch: 0, yaw: 0, roll: 0 },
    max: { pitch: 0, yaw: 0, roll: 0 },
  });

  const latestRepsRef = useRef({
    leftReps: 0,
    rightReps: 0,
    totalReps: 0,
    repDurations: [],
  });

  useEffect(() => {
    latestRomRef.current = {
      min: { ...anglesSource.min },
      max: { ...anglesSource.max },
    };
  }, [anglesSource.max, anglesSource.min]);

  const handleEngineEnd = useCallback(
    (engineSummary) => {
      onCompleteSession({
        date: new Date().toISOString(),
        debugMode,
        level: {
          id: level.id,
          name: level.name,
          badge: level.badge,
          targetAngle: level.targetAngle,
          duration: level.duration,
        },
        rom: latestRomRef.current,
        stats: {
          ...engineSummary,
          leftReps: latestRepsRef.current.leftReps,
          rightReps: latestRepsRef.current.rightReps,
          totalReps: latestRepsRef.current.totalReps,
          repDurations: latestRepsRef.current.repDurations,
        },
        samples: engineSummary.samples,
      });
    },
    [debugMode, level, onCompleteSession]
  );

  const engine = useGameEngine({
    level,
    anglesRef,
    onSessionEnd: handleEngineEnd,
  });

  const repCounter = useRepCounter({
    yaw: anglesSource.yaw,
    targetAngle: level.targetAngle,
    active: engine.phase === 'playing' && !engine.isUnsafe && isTabVisible,
  });

  useEffect(() => {
    latestRepsRef.current = {
      leftReps: repCounter.leftReps,
      rightReps: repCounter.rightReps,
      totalReps: repCounter.totalReps,
      repDurations: repCounter.repDurations,
    };
  }, [
    repCounter.leftReps,
    repCounter.repDurations,
    repCounter.rightReps,
    repCounter.totalReps,
  ]);

  // WebAudio feedback cues
  useEffect(() => {
    if (engine.hitPulseTick > 0) playRingHit();
  }, [engine.hitPulseTick]);

  useEffect(() => {
    if (repCounter.repPulseTick > 0) playRepDone();
  }, [repCounter.repPulseTick]);

  useEffect(() => {
    if (engine.isUnsafe) playSafetyAlert();
  }, [engine.isUnsafe]);

  const { phase: enginePhase, togglePause, endSession } = engine;

  // Auto-pause active session when tab becomes hidden
  useEffect(() => {
    if (!isTabVisible && enginePhase === 'playing') {
      togglePause();
    }
  }, [enginePhase, isTabVisible, togglePause]);

  // Keyboard accessibility: Space = Pause/Resume, Esc = End
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (enginePhase === 'playing' || enginePhase === 'paused') {
          togglePause();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        endSession();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [endSession, enginePhase, togglePause]);

  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    anglesSource.resetStats();
    repCounter.resetReps();
    engine.startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStart = useCallback(() => {
    anglesSource.resetStats();
    repCounter.resetReps();
    engine.startSession();
  }, [anglesSource, engine, repCounter]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => setSoundMuted(!prev));
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-ink">
      <GameScene
        level={level}
        phaseRef={engine.phaseRef}
        isUnsafeRef={engine.isUnsafeRef}
        anglesRef={anglesRef}
        onRingHit={engine.recordRingHit}
        onRingMiss={engine.recordRingMiss}
        maxDpr={perf.maxDpr}
        particleCount={perf.particleCount}
        frameloop={isTabVisible ? 'always' : 'never'}
      />

      <GameHUD
        level={level}
        phase={engine.phase}
        countdown={engine.countdown}
        timeLeft={engine.timeLeft}
        score={engine.score}
        accuracy={engine.accuracy}
        ringsHit={engine.ringsHit}
        ringsMissed={engine.ringsMissed}
        totalReps={repCounter.totalReps}
        leftReps={repCounter.leftReps}
        rightReps={repCounter.rightReps}
        hitPulseTick={engine.hitPulseTick}
        repPulseTick={repCounter.repPulseTick}
        angles={{
          pitch: anglesSource.pitch,
          yaw: anglesSource.yaw,
          roll: anglesSource.roll,
        }}
        debugMode={debugMode}
        demoMode={demoMode}
        qaMetrics={qaMetrics}
        muted={muted}
        onToggleMute={handleToggleMute}
        videoRef={videoRef}
        onStart={handleStart}
        onTogglePause={engine.togglePause}
        onEnd={engine.endSession}
      />

      <SafetyAlert isUnsafe={engine.isUnsafe} reasons={engine.unsafeReasons} />
    </div>
  );
};

const StandaloneDebugExercise = ({ level, demoMode, onCompleteSession }) => {
  const debugAngles = useDebugAngles({ enabled: true });
  return (
    <ExerciseSessionRunner
      level={level}
      debugMode
      demoMode={demoMode}
      qaMetrics={null}
      anglesSource={debugAngles}
      anglesRef={debugAngles.anglesRef}
      videoRef={null}
      onCompleteSession={onCompleteSession}
    />
  );
};

const StandaloneWebcamExercise = ({ level, demoMode, onCompleteSession }) => {
  const { videoRef, status: cameraStatus } = useWebcam();
  const headAngles = useHeadAngles();
  const anglesRef = useRef({ pitch: 0, yaw: 0, roll: 0 });
  const isTabVisible = useDocumentVisible();

  useEffect(() => {
    anglesRef.current = {
      pitch: headAngles.pitch,
      yaw: headAngles.yaw,
      roll: headAngles.roll,
    };
  }, [headAngles.pitch, headAngles.roll, headAngles.yaw]);

  useFaceTracker({
    videoRef,
    cameraStatus: isTabVisible ? cameraStatus : 'paused',
    onFrame: headAngles.processFrame,
  });

  return (
    <ExerciseSessionRunner
      level={level}
      debugMode={false}
      demoMode={demoMode}
      qaMetrics={null}
      anglesSource={headAngles}
      anglesRef={anglesRef}
      videoRef={videoRef}
      onCompleteSession={onCompleteSession}
    />
  );
};

const Exercise = ({
  level,
  debugMode,
  demoMode = false,
  qaMetrics = null,
  sharedAnglesSource,
  sharedAnglesRef,
  sharedVideoRef,
  onCompleteSession,
}) => {
  if (sharedAnglesSource && sharedAnglesRef) {
    return (
      <ExerciseSessionRunner
        level={level}
        debugMode={debugMode}
        demoMode={demoMode}
        qaMetrics={qaMetrics}
        anglesSource={sharedAnglesSource}
        anglesRef={sharedAnglesRef}
        videoRef={sharedVideoRef}
        onCompleteSession={onCompleteSession}
      />
    );
  }

  if (debugMode) {
    return (
      <StandaloneDebugExercise
        level={level}
        demoMode={demoMode}
        onCompleteSession={onCompleteSession}
      />
    );
  }
  return (
    <StandaloneWebcamExercise
      level={level}
      demoMode={demoMode}
      onCompleteSession={onCompleteSession}
    />
  );
};

export default Exercise;
