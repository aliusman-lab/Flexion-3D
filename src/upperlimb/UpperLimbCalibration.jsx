import { useCallback, useEffect } from 'react';
import Loader from '../components/Loader';
import PoseCamera from './PoseCamera';
import { getArmLabel } from './upperLimbLevels';

const AngleReadout = ({ label, value, hint, emphasis }) => (
  <div className="rounded-xl border border-white/8 bg-ink/80 p-3.5">
    <span className="font-mono-tabular block text-[10px] tracking-[0.08em] text-zinc-400 uppercase">
      {label}
    </span>
    <span
      className={`font-mono-tabular mt-1 block text-2xl font-semibold ${
        emphasis ? 'text-teal-bright' : 'text-white'
      }`}
    >
      {Math.round(value)}°
    </span>
    {hint && <span className="font-mono-tabular mt-0.5 block text-[10px] text-zinc-500">{hint}</span>}
  </div>
);

/**
 * Upper-limb neutral calibration: "Stand straight, arm relaxed by your side".
 * The calibrated zero-offset is kept alive through level select and exercise.
 */
const UpperLimbCalibration = ({
  arm,
  debugMode,
  metrics,
  camera,
  tracker,
  onBack,
  onContinue,
  onSwitchDebug,
}) => {
  const cameraReady = debugMode || camera.status === 'active';
  const trackerReady = debugMode || tracker.status === 'ready';
  const canCalibrate = debugMode || (trackerReady && metrics.visibilityOk);
  const canContinue = metrics.isCalibrated && cameraReady && trackerReady;

  const handleCalibrate = useCallback(() => {
    metrics.calibrate();
  }, [metrics]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'c' && canCalibrate) {
        e.preventDefault();
        handleCalibrate();
      } else if (key === 'r') {
        e.preventDefault();
        metrics.resetStats();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canCalibrate, handleCalibrate, metrics]);

  const trackerError =
    tracker.status === 'error' || tracker.status === 'missing-model' ? tracker.error : null;
  const cameraError = camera.error?.message || null;
  const isLoading = !debugMode && (camera.status === 'requesting' || tracker.status === 'loading');

  return (
    <div className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 sm:px-6 lg:px-8">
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
              <h1 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                Upper-Limb Calibration
              </h1>
              <p className="font-mono-tabular text-[11px] tracking-[0.08em] text-zinc-400 uppercase">
                {getArmLabel(arm)} · {debugMode ? 'Debug Mouse Simulation' : '33-Pt Pose Neutral Zeroing'}
              </p>
            </div>
          </div>

          <span
            className={`rounded-full border px-3 py-1.5 font-mono-tabular text-[11px] uppercase ${
              metrics.isCalibrated
                ? 'border-teal-bright/50 bg-teal/20 text-teal-bright'
                : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
            }`}
          >
            {metrics.isCalibrated ? 'Neutral zero captured' : 'Calibration required'}
          </span>
        </header>

        {!debugMode && (cameraError || trackerError) && (
          <section className="w-full">
            <Loader
              error={cameraError || trackerError}
              subtext={
                tracker.status === 'missing-model'
                  ? 'Add pose_landmarker_lite.task to public/models/ or load the lite pose model online.'
                  : 'Camera and MediaPipe Pose are required for the Upper-Limb module.'
              }
              onRetry={cameraError ? camera.retry : tracker.retry}
              onSwitchDebug={onSwitchDebug}
            />
            {tracker.status === 'missing-model' && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={tracker.useCdnModel}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-teal/45 bg-teal/15 px-4 text-sm font-semibold text-teal-bright transition-colors hover:bg-teal/25"
                >
                  Load Official Pose Model (Online)
                </button>
              </div>
            )}
          </section>
        )}

        <main className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
          <div className="flex flex-col gap-3">
            {debugMode ? (
              <div className="clinical-panel flex aspect-[4/3] w-full flex-col items-center justify-center rounded-[24px] p-8 text-center">
                <span className="rounded-full border border-teal/40 bg-teal/15 px-3 py-1 font-mono-tabular text-xs text-teal-bright uppercase">
                  Debug Mode Active
                </span>
                <h2 className="font-display mt-4 text-2xl font-semibold text-white">
                  Move the mouse to simulate arm angles
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
                  Vertical mouse position drives <strong>shoulder abduction</strong>; horizontal
                  position drives <strong>elbow flexion</strong>. Park the cursor at the bottom-left
                  (arm relaxed) and press <strong>Calibrate</strong>.
                </p>
              </div>
            ) : (
              <PoseCamera
                videoRef={camera.videoRef}
                landmarksRef={tracker.landmarksRef}
                arm={arm}
                poseDetected={tracker.poseDetected}
                label="Upper-body pose · live"
              />
            )}

            {!debugMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/8 bg-surface/70 px-4 py-2.5 font-mono-tabular text-[11px] text-zinc-400">
                <span>
                  {tracker.delegate} delegate · {tracker.fps} fps ·{' '}
                  {tracker.modelSource === 'cdn' ? 'CDN lite model' : 'local lite model'}
                </span>
                <span className={metrics.visibilityOk ? 'text-teal-bright' : 'text-amber-300'}>
                  {metrics.visibilityOk ? 'Shoulder · elbow · wrist visible' : 'Waiting for full upper body'}
                </span>
              </div>
            )}

            {isLoading && (
              <div className="rounded-2xl">
                <Loader
                  message="Loading pose engine…"
                  subtext="Preparing MediaPipe PoseLandmarker (lite, 33 landmarks)"
                />
              </div>
            )}

            {!debugMode && !metrics.visibilityOk && trackerReady && (
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
              >
                <strong className="font-mono-tabular text-[11px] tracking-[0.08em] uppercase">
                  Move back so your upper body and arm are visible
                </strong>
                <p className="mt-1 text-xs text-amber-100/80">
                  Stand 1.5–2 m from the camera with your whole arm (shoulder, elbow, wrist)
                  inside the frame and good front lighting.
                </p>
              </div>
            )}
          </div>

          <aside className="flex flex-col gap-4">
            <section className="clinical-panel rounded-2xl p-5">
              <span className="font-mono-tabular text-[11px] tracking-[0.1em] text-teal-bright uppercase">
                Step 2 of 3 · Neutral posture
              </span>
              <h2 className="font-display mt-1.5 text-xl font-semibold text-white">
                Stand straight, arm relaxed by your side
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                Face the camera, let the selected arm hang comfortably, then capture the
                neutral zero. Every angle in the exercise is measured relative to this pose.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <AngleReadout
                  label="Shoulder Abduction"
                  value={metrics.abduction}
                  hint={`Min ${Math.round(metrics.min.abduction)}° · Max ${Math.round(metrics.max.abduction)}°`}
                  emphasis
                />
                <AngleReadout
                  label="Shoulder Flexion"
                  value={metrics.flexion}
                  hint="Lower accuracy · world depth"
                />
                <AngleReadout
                  label="Elbow Flexion"
                  value={metrics.elbowFlexion}
                  hint={`Raw elbow ${Math.round(metrics.elbowAngle)}° (180° = straight)`}
                />
                <AngleReadout
                  label="Angular Velocity"
                  value={Math.abs(metrics.velocity)}
                  hint="°/s · safety monitor"
                />
              </div>

              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleCalibrate}
                  disabled={!canCalibrate}
                  className="min-h-[48px] cursor-pointer rounded-xl bg-teal px-5 text-sm font-semibold text-white transition-colors hover:bg-teal-bright disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                >
                  {metrics.isCalibrated ? 'Recalibrate Neutral Zero (C)' : 'Calibrate Neutral Zero (C)'}
                </button>
                <button
                  type="button"
                  onClick={metrics.resetStats}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-5 text-sm font-medium text-zinc-200 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                >
                  Reset Min / Max (R)
                </button>
              </div>

              {!metrics.isCalibrated && (
                <p className="mt-3 font-mono-tabular text-[11px] leading-relaxed text-amber-300">
                  Calibrate before continuing so target angles start from your true neutral.
                </p>
              )}
            </section>

            <button
              type="button"
              onClick={onContinue}
              disabled={!canContinue}
              className="ease-expo flex min-h-[52px] w-full cursor-pointer items-center justify-between rounded-2xl border border-teal-bright/50 bg-teal/20 px-5 text-sm font-semibold text-teal-bright transition-colors duration-200 hover:bg-teal hover:text-white disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-zinc-900 disabled:text-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              <span className="font-display text-base">Choose Therapy Level</span>
              <span className="font-mono-tabular text-xs">→</span>
            </button>
          </aside>
        </main>
      </div>
    </div>
  );
};

export default UpperLimbCalibration;
