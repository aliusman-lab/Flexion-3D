import { useEffect } from 'react';
import { useWebcam } from '../hooks/useWebcam';
import { useDocumentVisible } from '../utils/perf';
import { UPPER_LIMB_LEVELS } from './upperLimbLevels';
import { useArmMetrics } from './useArmMetrics';
import { useDebugArm } from './useDebugArm';
import { usePoseTracker } from './usePoseTracker';
import UpperLimbCalibration from './UpperLimbCalibration';
import UpperLimbExercise from './UpperLimbExercise';
import UpperLimbLevelSelect from './UpperLimbLevelSelect';

/**
 * Owns the webcam, PoseLandmarker, calibrated metrics and (in debug mode) the
 * mouse simulator for the whole Upper-Limb flow, so calibration survives the
 * transition from Calibration -> Level Select -> Exercise.
 */
const UpperLimbFlow = ({
  view,
  arm,
  levelId,
  debugMode,
  onSwitchDebug,
  onSelectLevel,
  onBackToArm,
  onBackToCalibration,
  onContinueToLevels,
  onStartExercise,
  onSessionReady,
  onExit,
}) => {
  const isTabVisible = useDocumentVisible();
  const {
    videoRef,
    status: cameraStatus,
    error: cameraError,
    retry: retryCamera,
  } = useWebcam({ autoStart: !debugMode });

  const cameraMetrics = useArmMetrics({ arm });
  const debugMetrics = useDebugArm({ enabled: debugMode, arm });
  const metrics = debugMode ? debugMetrics : cameraMetrics;

  const tracker = usePoseTracker({
    videoRef,
    cameraStatus: debugMode ? 'idle' : isTabVisible ? cameraStatus : 'paused',
    onFrame: cameraMetrics.processFrame,
    enabled: !debugMode,
  });

  // The preview <video> remounts between screens; re-attach the stream if needed.
  useEffect(() => {
    if (debugMode) return;
    if (cameraStatus === 'active' && videoRef.current && !videoRef.current.srcObject) {
      retryCamera();
    }
  }, [cameraStatus, debugMode, retryCamera, videoRef, view]);

  const level = UPPER_LIMB_LEVELS[levelId] || UPPER_LIMB_LEVELS.easy;

  if (view === 'exercise') {
    return (
      <UpperLimbExercise
        level={level}
        arm={arm}
        debugMode={debugMode}
        metrics={metrics}
        videoRef={videoRef}
        landmarksRef={tracker.landmarksRef}
        poseDetected={tracker.poseDetected}
        onSessionReady={onSessionReady}
        onExit={onExit}
      />
    );
  }

  if (view === 'level') {
    return (
      <UpperLimbLevelSelect
        arm={arm}
        levelId={level.id}
        onSelectLevel={onSelectLevel}
        onBack={onBackToCalibration}
        onStart={onStartExercise}
        debugMode={debugMode}
      />
    );
  }

  return (
    <UpperLimbCalibration
      arm={arm}
      debugMode={debugMode}
      metrics={metrics}
      camera={{
        videoRef,
        status: cameraStatus,
        error: cameraError,
        retry: retryCamera,
      }}
      tracker={tracker}
      onBack={onBackToArm}
      onContinue={onContinueToLevels}
      onSwitchDebug={onSwitchDebug}
    />
  );
};

export default UpperLimbFlow;
