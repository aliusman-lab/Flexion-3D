import gsap from 'gsap';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import AngleHUD from './components/AngleHUD';
import CalibrateButton from './components/CalibrateButton';
import CameraView from './components/CameraView';
import { useFaceTracker } from './hooks/useFaceTracker';
import { useHeadAngles } from './hooks/useHeadAngles';
import { useWebcam } from './hooks/useWebcam';

const App = () => {
  const rootRef = useRef(null);
  const [mirrored, setMirrored] = useState(true);
  const [showMesh, setShowMesh] = useState(true);
  const [showHelp, setShowHelp] = useState(false);

  const {
    videoRef,
    status: cameraStatus,
    error: cameraError,
    retry: retryCamera,
  } = useWebcam();

  const {
    pitch,
    yaw,
    roll,
    min,
    max,
    safety,
    isCalibrated,
    calibrate,
    clearCalibration,
    resetStats,
    processFrame,
  } = useHeadAngles({ mirrored });

  const {
    status: trackerStatus,
    isLoading: isTrackerLoading,
    error: trackerError,
    delegate,
    modelSource,
    faceDetected,
    fps,
    landmarksRef,
    matrixRef,
    retry: retryTracker,
    useCdnModel,
  } = useFaceTracker({
    videoRef,
    cameraStatus,
    onFrame: processFrame,
  });

  // Power-user & clinical accessibility keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'c' && faceDetected && trackerStatus === 'ready') {
        e.preventDefault();
        calibrate();
      } else if (key === 'r') {
        e.preventDefault();
        resetStats();
      } else if (key === 'm') {
        e.preventDefault();
        setShowMesh((prev) => !prev);
      } else if (key === 'v') {
        e.preventDefault();
        setMirrored((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (showHelp) {
          setShowHelp(false);
        } else if (isCalibrated) {
          clearCalibration();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    calibrate,
    clearCalibration,
    faceDetected,
    isCalibrated,
    resetStats,
    showHelp,
    trackerStatus,
  ]);

  // Scoped GSAP entrance animation respecting prefers-reduced-motion
  useLayoutEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('[data-stagger]', {
        y: 16,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Minimal editorial top bar (5 items max per Hick's Law) */}
        <header
          data-stagger
          className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal/40 bg-teal/15">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-bright" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold tracking-[-0.03em] text-paper sm:text-xl">
                FLEXION <span className="text-teal-bright">3D</span>
              </h1>
              <p className="font-mono-tabular text-[11px] tracking-[0.08em] text-zinc-400 uppercase">
                Cervical Mobility · Touchless Rehab
              </p>
            </div>
          </div>

          <nav aria-label="Workspace controls" className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 font-mono-tabular text-[11px] ${
                faceDetected
                  ? 'border-teal/40 bg-teal/15 text-teal-bright'
                  : 'border-white/10 bg-surface text-zinc-400'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  faceDetected ? 'bg-teal-bright' : 'bg-zinc-500'
                }`}
              />
              {faceDetected ? 'TRACKING LIVE' : 'STANDBY'}
            </span>

            <button
              type="button"
              onClick={() => setShowMesh((v) => !v)}
              aria-pressed={showMesh}
              title="Toggle 468-pt teal face mesh (Key M)"
              className={`ease-expo min-h-[44px] cursor-pointer rounded-xl border px-3.5 font-mono-tabular text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                showMesh
                  ? 'border-teal/40 bg-teal/15 text-teal-bright'
                  : 'border-white/10 bg-surface text-zinc-400 hover:text-paper'
              }`}
            >
              Mesh {showMesh ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              onClick={() => setMirrored((v) => !v)}
              aria-pressed={mirrored}
              title="Toggle selfie mirror view (Key V)"
              className={`ease-expo min-h-[44px] cursor-pointer rounded-xl border px-3.5 font-mono-tabular text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                mirrored
                  ? 'border-white/15 bg-surface text-paper'
                  : 'border-white/10 bg-ink text-zinc-400 hover:text-paper'
              }`}
            >
              Mirror {mirrored ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              aria-expanded={showHelp}
              title="Clinical protocol & keyboard shortcuts"
              className="ease-expo min-h-[44px] min-w-[44px] cursor-pointer rounded-xl border border-white/10 bg-surface px-3 font-mono-tabular text-xs font-semibold text-zinc-300 transition-colors duration-200 hover:border-white/20 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              ?
            </button>
          </nav>
        </header>

        {/* Contextual help drawer (NN/g #10: progressive disclosure, never bloats main canvas) */}
        {showHelp && (
          <section
            aria-label="Clinical protocol and shortcuts"
            className="clinical-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4 text-xs text-zinc-300"
          >
            <div className="max-w-[65ch] space-y-1">
              <p className="font-display text-sm font-semibold text-paper">
                Protocol &amp; Safe Cervical ROM
              </p>
              <p className="text-zinc-400">
                1. Center your face · 2. Look straight ahead and press{' '}
                <strong className="text-paper">Calibrate</strong> to zero angles · 3. Move smoothly
                within safe ranges (Pitch ±48°, Yaw ±65°, Roll ±40°).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px] text-zinc-400">
              <span className="rounded-lg border border-white/10 bg-ink px-2.5 py-1">C Calibrate</span>
              <span className="rounded-lg border border-white/10 bg-ink px-2.5 py-1">R Reset ROM</span>
              <span className="rounded-lg border border-white/10 bg-ink px-2.5 py-1">M Mesh</span>
              <span className="rounded-lg border border-white/10 bg-ink px-2.5 py-1">V Mirror</span>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="min-h-[36px] cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 text-paper hover:bg-white/10"
              >
                Close (Esc)
              </button>
            </div>
          </section>
        )}

        {/* Asymmetric Swiss-grid layout: Camera left, HUD + Calibrate right, stacked on mobile */}
        <main className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.38fr_1fr]">
          <div data-stagger className="flex flex-col gap-3">
            <CameraView
              videoRef={videoRef}
              landmarksRef={landmarksRef}
              matrixRef={matrixRef}
              cameraStatus={cameraStatus}
              cameraError={cameraError}
              trackerStatus={trackerStatus}
              trackerError={trackerError}
              isTrackerLoading={isTrackerLoading}
              delegate={delegate}
              modelSource={modelSource}
              faceDetected={faceDetected}
              fps={fps}
              mirrored={mirrored}
              showMesh={showMesh}
              safetyStatus={safety.status}
              onRetryCamera={retryCamera}
              onRetryTracker={retryTracker}
              onUseCdnModel={useCdnModel}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/8 bg-surface/80 px-4 py-3 text-xs text-zinc-400">
              <span>
                Look straight ahead and press <strong className="font-medium text-paper">Calibrate</strong> to set neutral 0°.
              </span>
              <span className="font-mono-tabular text-[11px] text-zinc-500">
                C Calibrate · R Reset · M Mesh · V Mirror
              </span>
            </div>
          </div>

          <aside data-stagger className="flex flex-col gap-4">
            <AngleHUD
              pitch={pitch}
              yaw={yaw}
              roll={roll}
              min={min}
              max={max}
              safety={safety}
              isCalibrated={isCalibrated}
              onResetStats={resetStats}
              onClearCalibration={clearCalibration}
            />

            <CalibrateButton
              onCalibrate={calibrate}
              disabled={!faceDetected || trackerStatus !== 'ready'}
              isCalibrated={isCalibrated}
            />
          </aside>
        </main>
      </div>
    </div>
  );
};

export default App;
