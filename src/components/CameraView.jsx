import { FaceLandmarker } from '@mediapipe/tasks-vision';
import { useEffect, useRef } from 'react';
import Loader from './Loader';

function drawConnections(ctx, landmarks, connections, mapPoint, strokeStyle, lineWidth) {
  if (!connections?.length) return;
  ctx.beginPath();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;

  for (let i = 0; i < connections.length; i += 1) {
    const { start, end } = connections[i];
    const p1 = landmarks[start];
    const p2 = landmarks[end];
    if (!p1 || !p2) continue;
    const a = mapPoint(p1);
    const b = mapPoint(p2);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
}

function drawHeadTriad(ctx, origin, matrix, mirrored, axisLen = 48) {
  const data = matrix?.data;
  if (!data || data.length < 16) return;

  const mirrorSign = mirrored ? -1 : 1;
  const axes = [
    { label: 'X', dx: data[0] * mirrorSign, dy: -data[1], color: 'rgba(255, 255, 255, 0.78)' },
    { label: 'Y', dx: data[4] * mirrorSign, dy: -data[5], color: '#14B8A6' },
    { label: 'Z', dx: data[8] * mirrorSign, dy: -data[9], color: '#0D9488' },
  ];

  ctx.save();
  ctx.lineCap = 'round';
  ctx.font = '600 10px "JetBrains Mono", monospace';

  for (const axis of axes) {
    const endX = origin.x + axis.dx * axisLen;
    const endY = origin.y + axis.dy * axisLen;

    ctx.beginPath();
    ctx.strokeStyle = axis.color;
    ctx.lineWidth = 2;
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.beginPath();
    ctx.fillStyle = axis.color;
    ctx.arc(endX, endY, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillText(axis.label, endX + 5, endY + 3);
  }

  ctx.restore();
}

/**
 * Mirrored/unmirrored webcam viewport with concentric architectural frame
 * and ref-driven 60fps MediaPipe teal face mesh overlay.
 */
const CameraView = ({
  videoRef,
  landmarksRef,
  matrixRef,
  cameraStatus,
  cameraError,
  trackerStatus,
  trackerError,
  isTrackerLoading,
  delegate,
  modelSource,
  faceDetected,
  fps,
  mirrored,
  showMesh,
  safetyStatus,
  onRetryCamera,
  onRetryTracker,
  onUseCdnModel,
  onSwitchDebug,
}) => {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    let active = true;
    let rafId = null;

    const renderMesh = () => {
      if (!active) return;

      const canvas = canvasRef.current;
      const stage = stageRef.current;
      const video = videoRef.current;

      if (canvas && stage) {
        const rect = stage.getBoundingClientRect();
        const width = Math.max(1, Math.round(rect.width));
        const height = Math.max(1, Math.round(rect.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
          canvas.width = width * dpr;
          canvas.height = height * dpr;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);

          const landmarks = landmarksRef.current;
          const matrix = matrixRef.current;

          if (
            cameraStatus === 'active' &&
            trackerStatus === 'ready' &&
            landmarks &&
            video &&
            video.videoWidth > 0 &&
            video.videoHeight > 0
          ) {
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            const scale = Math.max(width / vw, height / vh);
            const renderedW = vw * scale;
            const renderedH = vh * scale;
            const offsetX = (width - renderedW) / 2;
            const offsetY = (height - renderedH) / 2;

            const mapPoint = (lm) => {
              const rawX = offsetX + lm.x * renderedW;
              return {
                x: mirrored ? width - rawX : rawX,
                y: offsetY + lm.y * renderedH,
              };
            };

            if (showMesh) {
              drawConnections(
                ctx,
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_TESSELATION,
                mapPoint,
                'rgba(13, 148, 136, 0.16)',
                0.75
              );

              drawConnections(
                ctx,
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_CONTOURS,
                mapPoint,
                'rgba(20, 184, 166, 0.55)',
                1.15
              );

              drawConnections(
                ctx,
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,
                mapPoint,
                safetyStatus === 'alert'
                  ? 'rgba(244, 63, 94, 0.85)'
                  : 'rgba(20, 184, 166, 0.88)',
                1.6
              );

              drawConnections(
                ctx,
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
                mapPoint,
                'rgba(255, 255, 255, 0.72)',
                1.1
              );

              drawConnections(
                ctx,
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
                mapPoint,
                'rgba(255, 255, 255, 0.72)',
                1.1
              );
            }

            if (landmarks[1] && matrix) {
              drawHeadTriad(ctx, mapPoint(landmarks[1]), matrix, mirrored, 48);
            }
          }
        }
      }

      rafId = requestAnimationFrame(renderMesh);
    };

    rafId = requestAnimationFrame(renderMesh);

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    cameraStatus,
    landmarksRef,
    matrixRef,
    mirrored,
    safetyStatus,
    showMesh,
    trackerStatus,
    videoRef,
  ]);

  const hasCameraError =
    cameraStatus === 'permission-denied' ||
    cameraStatus === 'no-camera' ||
    cameraStatus === 'in-use' ||
    cameraStatus === 'error';

  const hasTrackerError =
    !hasCameraError &&
    (trackerStatus === 'missing-model' || trackerStatus === 'error');

  const showNoFaceBadge =
    cameraStatus === 'active' && trackerStatus === 'ready' && !faceDetected;

  return (
    /* Concentric outer shell: outerRadius (24px) = innerRadius (16px) + padding (8px) */
    <div
      className={`clinical-panel ease-expo rounded-[24px] p-2 transition-colors duration-300 ${
        safetyStatus === 'alert'
          ? 'border-rose-500/50'
          : safetyStatus === 'caution'
            ? 'border-amber-500/40'
            : 'border-white/10'
      }`}
    >
      <div
        ref={stageRef}
        className="relative aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-ink"
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover"
          style={{ transform: mirrored ? 'scaleX(-1)' : 'none' }}
        />

        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Subtle editorial vignette + precision center hairlines */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_56%,rgba(10,10,10,0.64)_100%)]" />
        <div className="pointer-events-none absolute inset-4">
          <span className="absolute top-0 left-0 h-4 w-4 border-t border-l border-white/25" />
          <span className="absolute top-0 right-0 h-4 w-4 border-t border-r border-white/25" />
          <span className="absolute bottom-0 left-0 h-4 w-4 border-b border-l border-white/25" />
          <span className="absolute bottom-0 right-0 h-4 w-4 border-b border-r border-white/25" />
        </div>

        {/* Top viewfinder telemetry strip */}
        <div className="pointer-events-none absolute top-4 right-4 left-4 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-ink/85 px-3 py-1.5 backdrop-blur-md">
            <span
              className={`h-2 w-2 rounded-full ${
                hasCameraError || hasTrackerError
                  ? 'bg-rose-500'
                  : isTrackerLoading || cameraStatus === 'requesting'
                    ? 'animate-pulse bg-amber-400'
                    : faceDetected
                      ? 'bg-teal-bright'
                      : 'animate-pulse bg-amber-400'
              }`}
            />
            <span className="font-mono-tabular text-[11px] font-medium tracking-[0.08em] text-paper uppercase">
              {cameraStatus === 'requesting'
                ? 'Requesting Camera'
                : hasCameraError
                  ? 'Camera Offline'
                  : isTrackerLoading
                    ? 'Loading Model'
                    : hasTrackerError
                      ? 'Model Required'
                      : faceDetected
                        ? '468-Pt Mesh Locked'
                        : 'No Face Detected'}
            </span>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-ink/85 px-3 py-1.5 font-mono-tabular text-[11px] text-zinc-400 backdrop-blur-md">
            <span>
              {delegate} · {modelSource === 'cdn' ? 'CDN' : 'LOCAL'}
            </span>
            <span className="h-3 w-px bg-white/12" />
            <span className="text-teal-bright">{fps > 0 ? `${fps} FPS` : '-- FPS'}</span>
          </div>
        </div>

        {/* Prominent "No face detected" prompt */}
        {showNoFaceBadge && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center px-4">
            <div
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-2.5 rounded-full border border-amber-500/35 bg-ink/90 px-4 py-2 text-xs font-medium text-amber-200 backdrop-blur-md"
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />
              <span>No face detected — center your head in even lighting</span>
            </div>
          </div>
        )}

        {/* Model loading indicator */}
        {!hasCameraError && isTrackerLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink/75 p-4 backdrop-blur-sm">
            <Loader message="Loading AI engine..." />
          </div>
        )}

        {/* Camera permission / hardware recovery */}
        {hasCameraError && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink/92 p-6 backdrop-blur-md">
            <div className="clinical-panel max-w-md rounded-2xl p-6">
              <span className="font-mono-tabular text-[11px] tracking-[0.1em] text-rose-400 uppercase">
                {cameraStatus === 'permission-denied'
                  ? 'Permission Denied'
                  : cameraStatus === 'no-camera'
                    ? 'No Camera Found'
                    : 'Camera Unavailable'}
              </span>
              <h3 className="font-display mt-1.5 text-lg font-semibold text-paper">
                Enable front webcam to begin
              </h3>
              <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-zinc-400">
                {cameraError?.message}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onRetryCamera}
                  className="ease-expo min-h-[44px] cursor-pointer rounded-xl bg-teal px-5 text-sm font-semibold text-paper transition-colors duration-200 hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                >
                  Retry Camera
                </button>
                {onSwitchDebug && (
                  <button
                    type="button"
                    onClick={onSwitchDebug}
                    className="ease-expo min-h-[44px] cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-zinc-200 transition-colors duration-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                  >
                    Switch to Debug Mode
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Missing local model recovery with instant CDN option */}
        {hasTrackerError && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink/90 p-6 backdrop-blur-md">
            <div className="clinical-panel max-w-lg rounded-2xl p-6">
              <span className="font-mono-tabular text-[11px] tracking-[0.1em] text-amber-300 uppercase">
                {trackerStatus === 'missing-model' ? 'Missing Local Model' : 'Tracker Error'}
              </span>
              <h3 className="font-display mt-1.5 text-lg font-semibold text-paper">
                FaceLandmarker asset required
              </h3>
              <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-zinc-400">
                {trackerError}
              </p>
              {trackerStatus === 'missing-model' && (
                <div className="mt-3 rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 font-mono-tabular text-xs text-teal-bright">
                  public/models/face_landmarker.task
                </div>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onUseCdnModel}
                  className="ease-expo min-h-[44px] cursor-pointer rounded-xl bg-teal px-4 text-sm font-semibold text-paper transition-colors duration-200 hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                >
                  Load Official MediaPipe Model (Online)
                </button>
                <button
                  type="button"
                  onClick={onRetryTracker}
                  className="ease-expo min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-white/5 px-4 text-sm font-medium text-zinc-200 transition-colors duration-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                >
                  Recheck Local File
                </button>
                {onSwitchDebug && (
                  <button
                    type="button"
                    onClick={onSwitchDebug}
                    className="ease-expo min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-transparent px-4 text-sm font-medium text-zinc-300 transition-colors duration-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                  >
                    Use Debug Mode
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CameraView;
