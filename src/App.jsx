import { useCallback, useEffect, useRef, useState } from 'react';
import AngleHUD from './components/AngleHUD';
import CalibrateButton from './components/CalibrateButton';
import CameraView from './components/CameraView';
import PageTransition from './components/PageTransition';
import Toast from './components/Toast';
import { LEVEL_LIST, LEVELS } from './game/levels';
import { useDebugAngles } from './hooks/useDebugAngles';
import { useFaceTracker } from './hooks/useFaceTracker';
import { useHeadAngles } from './hooks/useHeadAngles';
import { useWebcam } from './hooks/useWebcam';
import Exercise from './screens/Exercise';
import HandExercise from './screens/HandExercise';
import History from './screens/History';
import Instructions from './screens/Instructions';
import Landing from './screens/Landing';
import Report from './screens/Report';
import ArmSelection from './upperlimb/ArmSelection';
import PainCheckIn from './upperlimb/PainCheckIn';
import UpperLimbFlow from './upperlimb/UpperLimbFlow';
import { matrixToHeadAngles } from './utils/angleMath';
import { useDocumentVisible } from './utils/perf';
import {
  clearAllSessions,
  loadSessions,
  saveSession,
} from './utils/sessionStorage';

function buildDemoSamples(maxYaw, maxPitch, durationSec = 24) {
  const samples = [];
  for (let i = 0; i <= durationSec * 10; i += 1) {
    const t = Number((i / 10).toFixed(1));
    const yaw = Number((Math.sin(t * 0.85) * maxYaw).toFixed(1));
    const pitch = Number((Math.sin(t * 1.1 + 0.4) * maxPitch).toFixed(1));
    const roll = Number((Math.sin(t * 0.5) * 8).toFixed(1));
    samples.push({ t, pitch, yaw, roll });
  }
  return samples;
}

function createDemoSessions() {
  const now = Date.now();
  const dayMs = 86400000;
  return [
    {
      id: 'demo-day-3',
      date: new Date(now - 3600000).toISOString(),
      debugMode: true,
      level: { id: 'full', name: 'Full ROM', badge: '±60°', targetAngle: 60, duration: 90 },
      rom: {
        min: { pitch: -28.4, yaw: -56.2, roll: -14.1 },
        max: { pitch: 31.2, yaw: 58.6, roll: 15.3 },
      },
      stats: {
        score: 1600,
        ringsHit: 16,
        ringsMissed: 2,
        accuracy: 89,
        safetyAlerts: 0,
        leftReps: 6,
        rightReps: 6,
        totalReps: 12,
        repDurations: [2.4, 2.5, 2.3, 2.6, 2.4, 2.5],
      },
      samples: buildDemoSamples(56, 30, 30),
    },
    {
      id: 'demo-day-2',
      date: new Date(now - dayMs).toISOString(),
      debugMode: true,
      level: { id: 'medium', name: 'Medium', badge: '±40°', targetAngle: 40, duration: 75 },
      rom: {
        min: { pitch: -21.0, yaw: -38.4, roll: -11.2 },
        max: { pitch: 22.8, yaw: 41.0, roll: 12.0 },
      },
      stats: {
        score: 1200,
        ringsHit: 12,
        ringsMissed: 3,
        accuracy: 80,
        safetyAlerts: 1,
        leftReps: 5,
        rightReps: 4,
        totalReps: 9,
        repDurations: [2.8, 3.1, 2.9, 3.0, 2.7],
      },
      samples: buildDemoSamples(40, 22, 24),
    },
    {
      id: 'demo-day-1',
      date: new Date(now - 2 * dayMs).toISOString(),
      debugMode: true,
      level: { id: 'easy', name: 'Easy', badge: '±20°', targetAngle: 20, duration: 60 },
      rom: {
        min: { pitch: -13.2, yaw: -19.8, roll: -7.5 },
        max: { pitch: 14.5, yaw: 21.4, roll: 8.1 },
      },
      stats: {
        score: 800,
        ringsHit: 8,
        ringsMissed: 4,
        accuracy: 67,
        safetyAlerts: 1,
        leftReps: 3,
        rightReps: 3,
        totalReps: 6,
        repDurations: [3.2, 3.7, 3.4, 3.9],
      },
      samples: buildDemoSamples(21, 14, 20),
    },
  ];
}

function getInitialDemoFlag() {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('demo') === '1';
}

function loadInitialSessions(isDemo) {
  const existing = loadSessions();
  if (!isDemo || existing.length > 0) return existing;

  const seeded = createDemoSessions();
  // Save oldest -> newest so newest appears first in History
  let result = [];
  for (let i = seeded.length - 1; i >= 0; i -= 1) {
    result = saveSession(seeded[i]);
  }
  return result;
}

/**
 * Calibration workspace layout shared by both Webcam and Debug modes.
 */
const CalibrationView = ({
  level,
  onSelectLevel,
  debugMode,
  demoMode,
  qaMetrics,
  anglesSource,
  webcamProps,
  trackerProps,
  onBack,
  onSwitchDebug,
  onStartExercise,
}) => {
  const [noFaceToast, setNoFaceToast] = useState(false);

  // 5-second no-face watchdog ("Please face the camera") with Debug mode switch offer
  useEffect(() => {
    const waitingForFace =
      !debugMode &&
      webcamProps?.status === 'active' &&
      trackerProps?.status === 'ready' &&
      !trackerProps?.faceDetected;

    if (!waitingForFace) {
      const resetTimer = window.setTimeout(() => setNoFaceToast(false), 0);
      return () => window.clearTimeout(resetTimer);
    }

    const timer = window.setTimeout(() => setNoFaceToast(true), 5000);
    return () => window.clearTimeout(timer);
  }, [debugMode, trackerProps?.faceDetected, trackerProps?.status, webcamProps?.status]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'c' && (debugMode || trackerProps?.faceDetected)) {
        e.preventDefault();
        anglesSource.calibrate();
      } else if (key === 'r') {
        e.preventDefault();
        anglesSource.resetStats();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [anglesSource, debugMode, trackerProps?.faceDetected]);

  return (
    <div className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-4 font-mono-tabular text-xs text-zinc-200 transition-colors hover:border-white/25 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              ← Back
            </button>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-paper sm:text-xl">
                Posture Calibration
              </h1>
              <p className="font-mono-tabular text-[11px] tracking-[0.08em] text-zinc-400 uppercase">
                {debugMode ? 'Debug Mouse Simulation' : '468-Pt Facial Neutral Zeroing'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {LEVEL_LIST.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onSelectLevel(lvl.id)}
                className={`min-h-[44px] cursor-pointer rounded-xl border px-3 font-mono-tabular text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                  lvl.id === level.id
                    ? 'border-teal-bright/60 bg-teal/20 text-teal-bright'
                    : 'border-white/10 bg-surface text-zinc-400 hover:text-paper'
                }`}
              >
                {lvl.name} {lvl.badge}
              </button>
            ))}
          </div>
        </header>

        <main className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="flex flex-col gap-3">
            {debugMode ? (
              <div className="clinical-panel flex aspect-[4/3] w-full flex-col items-center justify-center rounded-[24px] p-8 text-center">
                <span className="rounded-full border border-teal/40 bg-teal/15 px-3 py-1 font-mono-tabular text-xs text-teal-bright uppercase">
                  Debug Mode Active
                </span>
                <h2 className="font-display mt-4 text-2xl font-semibold text-paper">
                  Move mouse to simulate cervical angles
                </h2>
                <p className="mt-2 max-w-md text-sm text-zinc-400">
                  Horizontal movement controls <strong>Yaw</strong>, vertical controls{' '}
                  <strong>Pitch</strong>, and holding <strong>Shift + X</strong> simulates{' '}
                  <strong>Roll</strong>. Center your cursor and press{' '}
                  <strong>Calibrate</strong>, or launch straight into Horizon Glider.
                </p>
              </div>
            ) : (
              <CameraView
                videoRef={webcamProps.videoRef}
                landmarksRef={trackerProps.landmarksRef}
                matrixRef={trackerProps.matrixRef}
                cameraStatus={webcamProps.status}
                cameraError={webcamProps.error}
                trackerStatus={trackerProps.status}
                trackerError={trackerProps.error}
                isTrackerLoading={trackerProps.isLoading}
                delegate={trackerProps.delegate}
                modelSource={trackerProps.modelSource}
                faceDetected={trackerProps.faceDetected}
                fps={trackerProps.fps}
                mirrored
                showMesh
                safetyStatus={anglesSource.safety?.status}
                onRetryCamera={webcamProps.retry}
                onRetryTracker={trackerProps.retry}
                onUseCdnModel={trackerProps.useCdnModel}
                onSwitchDebug={onSwitchDebug}
              />
            )}

            {/* QA Dev Panel (only rendered in Debug or ?demo=1 mode) */}
            {(debugMode || demoMode) && qaMetrics && (
              <div className="clinical-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 font-mono-tabular text-[11px] text-zinc-300">
                <span className="text-teal-bright uppercase">
                  QA Dev · {qaMetrics.fps || 60} FPS · {qaMetrics.latencyMs.toFixed(1)}ms latency
                </span>
                <span className="text-zinc-400">
                  RAW P {qaMetrics.raw.pitch.toFixed(1)}° · Y {qaMetrics.raw.yaw.toFixed(1)}° · R{' '}
                  {qaMetrics.raw.roll.toFixed(1)}°
                </span>
                <span>
                  SMOOTH P {anglesSource.pitch.toFixed(1)}° · Y {anglesSource.yaw.toFixed(1)}° · R{' '}
                  {anglesSource.roll.toFixed(1)}°
                </span>
              </div>
            )}
          </div>

          <aside className="flex flex-col gap-4">
            <AngleHUD
              pitch={anglesSource.pitch}
              yaw={anglesSource.yaw}
              roll={anglesSource.roll}
              min={anglesSource.min}
              max={anglesSource.max}
              safety={anglesSource.safety || { status: 'safe', flaggedAxes: [] }}
              isCalibrated={anglesSource.isCalibrated}
              onResetStats={anglesSource.resetStats}
              onClearCalibration={anglesSource.clearCalibration || anglesSource.resetStats}
            />

            <CalibrateButton
              onCalibrate={anglesSource.calibrate}
              disabled={!debugMode && (!trackerProps?.faceDetected || trackerProps?.status !== 'ready')}
              isCalibrated={anglesSource.isCalibrated}
            />

            <button
              type="button"
              onClick={onStartExercise}
              className="ease-expo flex min-h-[52px] w-full cursor-pointer items-center justify-between rounded-[16px] border border-teal-bright/50 bg-teal/20 px-5 text-sm font-semibold text-teal-bright transition-colors duration-200 hover:bg-teal hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              <span className="font-display text-base">Launch Horizon Glider</span>
              <span className="font-mono-tabular text-xs">{level.name} · {level.duration}s →</span>
            </button>
          </aside>
        </main>
      </div>

      <Toast
        visible={noFaceToast}
        tone="warning"
        message="Please face the camera"
        actionLabel="Switch to Debug Mode"
        onAction={onSwitchDebug}
        onDismiss={() => setNoFaceToast(false)}
      />
    </div>
  );
};

/**
 * Keeps real webcam + calibrated zero-offset alive seamlessly from Calibration -> Exercise.
 */
const WebcamSessionCoordinator = ({
  screen,
  level,
  demoMode,
  onSelectLevel,
  onBackToInstructions,
  onSwitchDebug,
  onStartExercise,
  onCompleteSession,
}) => {
  const isTabVisible = useDocumentVisible();
  const { videoRef, status: cameraStatus, error: cameraError, retry: retryCamera } = useWebcam();
  const headAngles = useHeadAngles({ mirrored: true });
  const anglesRef = useRef({ pitch: 0, yaw: 0, roll: 0 });
  const rawAnglesRef = useRef({ pitch: 0, yaw: 0, roll: 0 });
  const latencyRef = useRef(0);
  const lastQaSyncRef = useRef(0);
  const [qaMetrics, setQaMetrics] = useState({
    fps: 0,
    latencyMs: 0,
    raw: { pitch: 0, yaw: 0, roll: 0 },
  });

  useEffect(() => {
    anglesRef.current = {
      pitch: headAngles.pitch,
      yaw: headAngles.yaw,
      roll: headAngles.roll,
    };
  }, [headAngles.pitch, headAngles.roll, headAngles.yaw]);

  useEffect(() => {
    if (videoRef.current && !videoRef.current.srcObject && cameraStatus === 'active') {
      retryCamera();
    }
  }, [cameraStatus, retryCamera, screen, videoRef]);

  const handleTrackerFrame = useCallback(
    (payload) => {
      const t0 = performance.now();
      if (payload?.matrix) {
        const extracted = matrixToHeadAngles(payload.matrix);
        if (extracted) rawAnglesRef.current = extracted;
      }
      headAngles.processFrame(payload);
      latencyRef.current = performance.now() - t0;
    },
    [headAngles]
  );

  const tracker = useFaceTracker({
    videoRef,
    cameraStatus: isTabVisible ? cameraStatus : 'paused',
    onFrame: handleTrackerFrame,
  });

  // Throttle QA dev panel metrics to ~10Hz when Demo Mode is active
  useEffect(() => {
    if (!demoMode) return undefined;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (now - lastQaSyncRef.current < 100) return;
      lastQaSyncRef.current = now;
      setQaMetrics({
        fps: tracker.fps,
        latencyMs: latencyRef.current,
        raw: { ...rawAnglesRef.current },
      });
    }, 120);
    return () => window.clearInterval(id);
  }, [demoMode, tracker.fps]);

  if (screen === 'exercise') {
    return (
      <Exercise
        level={level}
        debugMode={false}
        demoMode={demoMode}
        qaMetrics={demoMode ? qaMetrics : null}
        sharedAnglesSource={headAngles}
        sharedAnglesRef={anglesRef}
        sharedVideoRef={videoRef}
        onCompleteSession={onCompleteSession}
      />
    );
  }

  return (
    <CalibrationView
      level={level}
      onSelectLevel={onSelectLevel}
      debugMode={false}
      demoMode={demoMode}
      qaMetrics={demoMode ? qaMetrics : null}
      anglesSource={headAngles}
      webcamProps={{ videoRef, status: cameraStatus, error: cameraError, retry: retryCamera }}
      trackerProps={tracker}
      onBack={onBackToInstructions}
      onSwitchDebug={onSwitchDebug}
      onStartExercise={onStartExercise}
    />
  );
};

/**
 * Keeps debug mouse simulation + calibration alive seamlessly from Calibration -> Exercise.
 */
const DebugSessionCoordinator = ({
  screen,
  level,
  demoMode,
  onSelectLevel,
  onBackToInstructions,
  onStartExercise,
  onCompleteSession,
}) => {
  const debugAngles = useDebugAngles({ enabled: true });

  const qaMetrics = {
    fps: 60,
    latencyMs: 0.4,
    raw: {
      pitch: debugAngles.pitch,
      yaw: debugAngles.yaw,
      roll: debugAngles.roll,
    },
  };

  if (screen === 'exercise') {
    return (
      <Exercise
        level={level}
        debugMode
        demoMode={demoMode}
        qaMetrics={qaMetrics}
        sharedAnglesSource={debugAngles}
        sharedAnglesRef={debugAngles.anglesRef}
        sharedVideoRef={null}
        onCompleteSession={onCompleteSession}
      />
    );
  }

  return (
    <CalibrationView
      level={level}
      onSelectLevel={onSelectLevel}
      debugMode
      demoMode={demoMode}
      qaMetrics={qaMetrics}
      anglesSource={debugAngles}
      webcamProps={null}
      trackerProps={null}
      onBack={onBackToInstructions}
      onSwitchDebug={() => {}}
      onStartExercise={onStartExercise}
    />
  );
};

/**
 * Top-level state machine:
 * Landing -> Instructions -> Calibration -> Exercise -> Report -> History.
 */
const App = () => {
  const [demoMode] = useState(getInitialDemoFlag);
  const [screen, setScreen] = useState('landing');
  const [selectedModule, setSelectedModule] = useState('neck');
  const [selectedHandMode, setSelectedHandMode] = useState('pinch');
  const [selectedLevelId, setSelectedLevelId] = useState('easy');
  const [selectedArm, setSelectedArm] = useState('right');
  const [selectedUpperLevelId, setSelectedUpperLevelId] = useState('easy');
  const [pendingUpperSession, setPendingUpperSession] = useState(null);
  const [debugMode, setDebugMode] = useState(false);
  const [sessions, setSessions] = useState(() => loadInitialSessions(getInitialDemoFlag()));
  const [activeReport, setActiveReport] = useState(() =>
    getInitialDemoFlag() ? loadInitialSessions(true)[0] ?? null : null
  );

  const selectedLevel = LEVELS[selectedLevelId] || LEVELS.easy;

  const handleCompleteSession = useCallback((session) => {
    const updated = saveSession(session);
    setSessions(updated);
    setActiveReport(updated[0] || session);
    setScreen('report');
  }, []);

  const handleDeleteAll = useCallback(() => {
    setSessions(clearAllSessions());
    setActiveReport(null);
  }, []);

  const handleOpenSampleReport = useCallback(() => {
    const current = sessions[0] || createDemoSessions()[0];
    setActiveReport(current);
    setScreen('report');
  }, [sessions]);

  let content;

  if (screen === 'instructions') {
    content = (
      <Instructions
        module={selectedModule}
        debugMode={debugMode}
        level={selectedLevel}
        onBack={() => setScreen('landing')}
        onContinue={() => {
          if (selectedModule === 'hand') {
            setScreen('handExercise');
          } else if (selectedModule === 'shoulder') {
            setScreen('upperArm');
          } else {
            setScreen('calibration');
          }
        }}
      />
    );
  } else if (screen === 'handExercise') {
    content = (
      <HandExercise
        initialMode={selectedHandMode}
        debugMode={debugMode}
        demoMode={demoMode}
        onSwitchDebug={() => setDebugMode(true)}
        onCompleteSession={handleCompleteSession}
        onBack={() => setScreen('instructions')}
      />
    );
  } else if (screen === 'upperArm') {
    content = (
      <ArmSelection
        arm={selectedArm}
        debugMode={debugMode}
        onSelectArm={setSelectedArm}
        onBack={() => setScreen('instructions')}
        onContinue={() => setScreen('upperCalibration')}
      />
    );
  } else if (
    screen === 'upperCalibration' ||
    screen === 'upperLevel' ||
    screen === 'upperExercise'
  ) {
    content = (
      <UpperLimbFlow
        view={
          screen === 'upperCalibration'
            ? 'calibration'
            : screen === 'upperLevel'
              ? 'level'
              : 'exercise'
        }
        arm={selectedArm}
        levelId={selectedUpperLevelId}
        debugMode={debugMode}
        onSwitchDebug={() => setDebugMode(true)}
        onSelectLevel={setSelectedUpperLevelId}
        onBackToArm={() => setScreen('upperArm')}
        onBackToCalibration={() => setScreen('upperCalibration')}
        onContinueToLevels={() => setScreen('upperLevel')}
        onStartExercise={() => setScreen('upperExercise')}
        onSessionReady={(session) => {
          setPendingUpperSession(session);
          setScreen('upperPain');
        }}
        onExit={() => setScreen('upperLevel')}
      />
    );
  } else if (screen === 'upperPain') {
    content = (
      <PainCheckIn
        session={pendingUpperSession}
        onComplete={(session) => {
          setPendingUpperSession(null);
          handleCompleteSession(session);
        }}
        onHome={() => setScreen('landing')}
        onOpenHistory={() => setScreen('history')}
      />
    );
  } else if (screen === 'calibration' || screen === 'exercise') {
    content = debugMode ? (
      <DebugSessionCoordinator
        screen={screen}
        level={selectedLevel}
        demoMode={demoMode}
        onSelectLevel={setSelectedLevelId}
        onBackToInstructions={() => setScreen('instructions')}
        onStartExercise={() => setScreen('exercise')}
        onCompleteSession={handleCompleteSession}
      />
    ) : (
      <WebcamSessionCoordinator
        screen={screen}
        level={selectedLevel}
        demoMode={demoMode}
        onSelectLevel={setSelectedLevelId}
        onBackToInstructions={() => setScreen('instructions')}
        onSwitchDebug={() => setDebugMode(true)}
        onStartExercise={() => setScreen('exercise')}
        onCompleteSession={handleCompleteSession}
      />
    );
  } else if (screen === 'report') {
    content = (
      <Report
        session={activeReport}
        onPlayAgain={() => {
          if (activeReport?.module === 'hand') {
            setScreen('handExercise');
          } else if (activeReport?.module === 'upperlimb') {
            setSelectedArm(activeReport?.arm === 'left' ? 'left' : 'right');
            if (activeReport?.level?.id) {
              setSelectedUpperLevelId(
                activeReport.level.id === 'elbow' || activeReport.level.id === 'full' || activeReport.level.id === 'medium'
                  ? activeReport.level.id
                  : 'easy'
              );
            }
            setScreen('upperCalibration');
          } else {
            setScreen('exercise');
          }
        }}
        onOpenHistory={() => setScreen('history')}
        onHome={() => setScreen('landing')}
      />
    );
  } else if (screen === 'history') {
    content = (
      <History
        sessions={sessions}
        onDeleteAll={handleDeleteAll}
        onSelectReport={(session) => {
          setActiveReport(session);
          setScreen('report');
        }}
        onHome={() => setScreen('landing')}
      />
    );
  } else {
    content = (
      <Landing
        selectedModule={selectedModule}
        onSelectModule={setSelectedModule}
        selectedLevelId={selectedLevelId}
        onSelectLevel={setSelectedLevelId}
        selectedHandMode={selectedHandMode}
        onSelectHandMode={setSelectedHandMode}
        selectedUpperLevelId={selectedUpperLevelId}
        onSelectUpperLevel={setSelectedUpperLevelId}
        debugMode={debugMode}
        onToggleDebug={() => setDebugMode((v) => !v)}
        demoMode={demoMode}
        historyCount={sessions.length}
        onStart={() => setScreen('instructions')}
        onOpenHistory={() => setScreen('history')}
        onOpenSampleReport={handleOpenSampleReport}
      />
    );
  }

  return <PageTransition transitionKey={screen}>{content}</PageTransition>;
};

export default App;
