import { HandLandmarker } from '@mediapipe/tasks-vision';
import gsap from 'gsap';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import FingerTrace from '../hand/FingerTrace';
import Loader from '../components/Loader';
import ROMArc from '../components/ROMArc';
import { useHandMetrics } from '../hooks/useHandMetrics';
import { useHandTracker } from '../hooks/useHandTracker';
import { useWebcam } from '../hooks/useWebcam';
import { useDocumentVisible } from '../utils/perf';
import {
  isSoundMuted,
  playRepDone,
  playRingHit,
  setSoundMuted,
} from '../utils/sounds';

const SESSION_DURATION_SEC = 60;
const TARGET_TIMEOUT_MS = 6000;

function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function nextTargetPosition(prevTarget = null) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const x = 0.18 + Math.random() * 0.64;
    const y = 0.24 + Math.random() * 0.52;
    if (!prevTarget || Math.hypot(x - prevTarget.x, y - prevTarget.y) >= 0.22) {
      return { x, y, radiusPx: 34, spawnedAt: performance.now() };
    }
  }
  return { x: 0.5, y: 0.45, radiusPx: 34, spawnedAt: performance.now() };
}

/**
 * Hand & Wrist 2D Canvas Exercise Screen (Pinch Catch & Wrist Balance modes)
 * supporting both MediaPipe HandLandmarker and Mouse Debug simulation.
 */
const HandExercise = ({
  initialMode = 'balance',
  debugMode,
  demoMode = false,
  onSwitchDebug,
  onSwitchTrace,
  onCompleteSession,
  onBack,
}) => {
  const isTabVisible = useDocumentVisible();
  const [handMode, setHandMode] = useState(initialMode); // 'pinch' | 'balance'
  const [phase, setPhase] = useState('idle'); // 'idle' | 'playing' | 'paused' | 'ended'
  const [timeLeft, setTimeLeft] = useState(SESSION_DURATION_SEC);
  const [score, setScore] = useState(0);
  const [caught, setCaught] = useState(0);
  const [missed, setMissed] = useState(0);
  const [balanceAccuracy, setBalanceAccuracy] = useState(0);
  const [hitPulseTick, setHitPulseTick] = useState(0);
  const [muted, setMuted] = useState(() => isSoundMuted());

  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const hudRef = useRef(null);
  const scoreBadgeRef = useRef(null);
  const repBadgeRef = useRef(null);

  const phaseRef = useRef('idle');
  const handModeRef = useRef(handMode);
  const targetRef = useRef({ x: 0.5, y: 0.45, radiusPx: 34, spawnedAt: 0 });
  const prevPinchingRef = useRef(false);
  const balanceZoneCenterRef = useRef(0);
  const balanceStatsRef = useRef({ inZone: 0, total: 0, lastAwardMs: 0 });
  const scoreStatsRef = useRef({ score: 0, caught: 0, missed: 0 });
  const samplesRef = useRef([]);
  const startMsRef = useRef(0);
  const endedRef = useRef(false);

  // Debug mouse simulation state
  const debugPointerRef = useRef({
    cursorX: 0.5,
    cursorY: 0.5,
    pinching: false,
    wristAngle: 0,
  });

  const {
    videoRef,
    status: cameraStatus,
    error: cameraError,
    retry: retryCamera,
  } = useWebcam({ autoStart: !debugMode });

  const metrics = useHandMetrics({
    mirrored: true,
    active: phase === 'playing' && isTabVisible,
  });

  const metricsRef = useRef(metrics);
  useEffect(() => {
    metricsRef.current = metrics;
  }, [metrics]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    handModeRef.current = handMode;
  }, [handMode]);

  const tracker = useHandTracker({
    videoRef,
    cameraStatus: !debugMode && isTabVisible ? cameraStatus : 'paused',
    onFrame: metrics.processHandFrame,
    enabled: !debugMode,
  });

  // Finish session and build Report payload with module = 'hand'
  const finishSession = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    setPhase('ended');
    phaseRef.current = 'ended';

    const m = metricsRef.current;
    const s = scoreStatsRef.current;
    const b = balanceStatsRef.current;

    let accuracy;
    if (handModeRef.current === 'balance') {
      accuracy = b.total > 0 ? Math.round((b.inZone / b.total) * 100) : 0;
    } else {
      const total = s.caught + s.missed;
      accuracy = total > 0 ? Math.round((s.caught / total) * 100) : 0;
    }

    onCompleteSession({
      module: 'hand',
      handMode: handModeRef.current,
      date: new Date().toISOString(),
      debugMode,
      level: {
        id: 'hand',
        name: 'Hand & Wrist',
        badge: handModeRef.current === 'pinch' ? 'Pinch Catch' : 'Wrist Balance',
        targetAngle: 30,
        duration: SESSION_DURATION_SEC,
      },
      rom: {
        min: {
          pitch: 0,
          yaw: m.bounds.wrist.min,
          roll: Number((m.bounds.pinch.min * 100).toFixed(0)),
        },
        max: {
          pitch: 100,
          yaw: m.bounds.wrist.max,
          roll: Number((m.bounds.pinch.max * 100).toFixed(0)),
        },
        pinch: m.bounds.pinch,
        wrist: m.bounds.wrist,
        curls: m.bounds.curls,
      },
      stats: {
        score: s.score,
        ringsHit: s.caught,
        ringsMissed: s.missed,
        accuracy,
        safetyAlerts: 0,
        leftReps: m.reps,
        rightReps: 0,
        totalReps: m.reps,
        repDurations: m.repDurations,
      },
      samples: samplesRef.current,
    });
  }, [debugMode, onCompleteSession]);

  const restartSession = useCallback(() => {
    endedRef.current = false;
    samplesRef.current = [];
    startMsRef.current = performance.now();
    scoreStatsRef.current = { score: 0, caught: 0, missed: 0 };
    balanceStatsRef.current = { inZone: 0, total: 0, lastAwardMs: 0 };
    targetRef.current = nextTargetPosition(null);
    metrics.resetMetrics();
    setScore(0);
    setCaught(0);
    setMissed(0);
    setBalanceAccuracy(0);
    setTimeLeft(SESSION_DURATION_SEC);
    setPhase('playing');
    phaseRef.current = 'playing';
  }, [metrics]);

  const togglePause = useCallback(() => {
    setPhase((prev) => {
      if (prev === 'idle') {
        restartSession();
        return 'playing';
      }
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
  }, [restartSession]);

  // Initialize session start clock on mount
  useEffect(() => {
    startMsRef.current = performance.now();
  }, []);

  // 60s countdown timer
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          finishSession();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [finishSession, phase]);

  // Auto-pause if tab hidden
  useEffect(() => {
    if (!isTabVisible && phase === 'playing') {
      const id = window.setTimeout(() => togglePause(), 0);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [isTabVisible, phase, togglePause]);

  // Keyboard shortcuts: Space = pause/resume, Esc = end
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        togglePause();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finishSession();
      } else if (debugMode && e.key === 'ArrowLeft') {
        debugPointerRef.current.wristAngle = Math.max(-45, debugPointerRef.current.wristAngle - 5);
      } else if (debugMode && e.key === 'ArrowRight') {
        debugPointerRef.current.wristAngle = Math.min(45, debugPointerRef.current.wristAngle + 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [debugMode, finishSession, togglePause]);

  // Debug mode mouse/wheel/touch simulation loop
  useEffect(() => {
    if (!debugMode) return undefined;

    const stage = stageRef.current;
    const onPointerMove = (e) => {
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const x = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const y = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / Math.max(1, rect.height)));
      debugPointerRef.current.cursorX = x;
      debugPointerRef.current.cursorY = y;
    };
    let releaseTimer = null;
    let pointerDown = false;
    let minReleaseAt = 0;

    const onPointerDown = (e) => {
      if (e.target instanceof HTMLElement && e.target.closest('button')) return;
      if (releaseTimer) {
        window.clearTimeout(releaseTimer);
        releaseTimer = null;
      }
      pointerDown = true;
      minReleaseAt = performance.now() + 200;
      debugPointerRef.current.pinching = true;
    };
    const onPointerUp = () => {
      if (!pointerDown) return;
      pointerDown = false;
      const remaining = minReleaseAt - performance.now();
      if (remaining > 0) {
        releaseTimer = window.setTimeout(() => {
          debugPointerRef.current.pinching = false;
        }, remaining);
      } else {
        debugPointerRef.current.pinching = false;
      }
    };
    const onWheel = (e) => {
      e.preventDefault();
      debugPointerRef.current.wristAngle = Math.max(
        -45,
        Math.min(45, debugPointerRef.current.wristAngle + Math.sign(e.deltaY) * 4)
      );
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('wheel', onWheel, { passive: false });

    let active = true;
    let rafId = null;
    const tick = (nowMs) => {
      if (!active) return;
      metrics.processDebugPointer({
        ...debugPointerRef.current,
        timestampMs: nowMs,
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (releaseTimer) window.clearTimeout(releaseTimer);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [debugMode, metrics]);

  // ~10Hz sample recorder + Wrist Balance evaluator
  useEffect(() => {
    if (phase !== 'playing') return undefined;

    const id = window.setInterval(() => {
      const now = performance.now();
      const live = metrics.liveRef.current;
      const elapsed = Number(((now - startMsRef.current) / 1000).toFixed(1));
      const pinchPct = Number(
        Math.max(0, Math.min(100, (1 - live.pinchDistance) * 100)).toFixed(1)
      );

      samplesRef.current.push({
        t: elapsed,
        yaw: Number(live.wristAngle.toFixed(1)),
        pitch: pinchPct,
        roll: Number(live.fingerCurl.index.toFixed(1)),
      });

      if (handModeRef.current === 'balance') {
        const zoneCenter = Math.sin(elapsed * 0.45) * 18;
        balanceZoneCenterRef.current = zoneCenter;
        const inZone = Math.abs(live.wristAngle - zoneCenter) <= 12;
        balanceStatsRef.current.total += 1;
        if (inZone) {
          balanceStatsRef.current.inZone += 1;
          if (now - balanceStatsRef.current.lastAwardMs >= 600) {
            balanceStatsRef.current.lastAwardMs = now;
            scoreStatsRef.current.score += 25;
            scoreStatsRef.current.caught += 1;
            setScore(scoreStatsRef.current.score);
            setCaught(scoreStatsRef.current.caught);
            setHitPulseTick((t) => t + 1);
          }
        }
        setBalanceAccuracy(
          Math.round((balanceStatsRef.current.inZone / balanceStatsRef.current.total) * 100)
        );
      }
    }, 100);

    return () => window.clearInterval(id);
  }, [metrics.liveRef, phase]);

  // Audio & GSAP pulse feedback
  useEffect(() => {
    if (hitPulseTick > 0) playRingHit();
  }, [hitPulseTick]);

  useEffect(() => {
    if (metrics.repPulseTick > 0) playRepDone();
  }, [metrics.repPulseTick]);

  useLayoutEffect(() => {
    if (!hitPulseTick || !scoreBadgeRef.current) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        scoreBadgeRef.current,
        { scale: 1.08, borderColor: 'rgba(45, 212, 191, 0.85)' },
        { scale: 1, borderColor: 'rgba(255, 255, 255, 0.08)', duration: 0.35, ease: 'power3.out' }
      );
    }, hudRef);
    return () => ctx.revert();
  }, [hitPulseTick]);

  useLayoutEffect(() => {
    if (!metrics.repPulseTick || !repBadgeRef.current) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        repBadgeRef.current,
        { scale: 1.1, borderColor: 'rgba(20, 184, 166, 0.9)' },
        { scale: 1, borderColor: 'rgba(255, 255, 255, 0.08)', duration: 0.4, ease: 'expo.out' }
      );
    }, hudRef);
    return () => ctx.revert();
  }, [metrics.repPulseTick]);

  // 2D Canvas rAF overlay: draws hand skeleton + Pinch Catch targets / Wrist Balance bar
  useEffect(() => {
    let active = true;
    let rafId = null;

    const draw = () => {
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

          const live = metrics.liveRef.current;
          const now = performance.now();

          // Draw MediaPipe hand skeleton in teal when webcam is active
          const landmarks = tracker.landmarksRef.current;
          if (!debugMode && landmarks && video && video.videoWidth > 0 && video.videoHeight > 0) {
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            const scale = Math.max(width / vw, height / vh);
            const rw = vw * scale;
            const rh = vh * scale;
            const ox = (width - rw) / 2;
            const oy = (height - rh) / 2;

            const toPx = (lm) => ({
              x: width - (ox + lm.x * rw),
              y: oy + lm.y * rh,
            });

            ctx.beginPath();
            ctx.strokeStyle = 'rgba(20, 184, 166, 0.85)';
            ctx.lineWidth = 2.2;
            for (const conn of HandLandmarker.HAND_CONNECTIONS) {
              const a = toPx(landmarks[conn.start]);
              const b = toPx(landmarks[conn.end]);
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
            }
            ctx.stroke();

            for (let i = 0; i < landmarks.length; i += 1) {
              const pt = toPx(landmarks[i]);
              ctx.beginPath();
              ctx.fillStyle = i === 4 || i === 8 ? '#FFFFFF' : '#14B8A6';
              ctx.arc(pt.x, pt.y, i === 4 || i === 8 ? 5 : 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Mode 1: Pinch Catch Target & Cursor
          if (handModeRef.current === 'pinch') {
            const tgt = targetRef.current;
            const tx = tgt.x * width;
            const ty = tgt.y * height;
            const pulse = 1 + Math.sin(now * 0.006) * 0.1;

            ctx.beginPath();
            ctx.strokeStyle = 'rgba(20, 184, 166, 0.35)';
            ctx.lineWidth = 2;
            ctx.arc(tx, ty, tgt.radiusPx * 1.32 * pulse, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.fillStyle = 'rgba(13, 148, 136, 0.28)';
            ctx.strokeStyle = '#14B8A6';
            ctx.lineWidth = 2.5;
            ctx.arc(tx, ty, tgt.radiusPx, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Hand cursor (index tip or debug mouse)
            const cx = live.cursorX * width;
            const cy = live.cursorY * height;
            ctx.beginPath();
            ctx.strokeStyle = live.isPinching ? '#2DD4BF' : '#FFFFFF';
            ctx.lineWidth = live.isPinching ? 3.5 : 2;
            ctx.arc(cx, cy, live.isPinching ? 12 : 18, 0, Math.PI * 2);
            ctx.stroke();

            // Catch detection when playing
            if (phaseRef.current === 'playing') {
              const distToTarget = Math.hypot(cx - tx, cy - ty);
              const justPinched = live.isPinching && !prevPinchingRef.current;
              const pinchInside = live.isPinching && distToTarget <= tgt.radiusPx + 18;

              if (pinchInside && (justPinched || live.pinchDistance <= 0.34)) {
                scoreStatsRef.current.score += 100;
                scoreStatsRef.current.caught += 1;
                setScore(scoreStatsRef.current.score);
                setCaught(scoreStatsRef.current.caught);
                setHitPulseTick((t) => t + 1);

                targetRef.current = nextTargetPosition(tgt);
              } else if (now - tgt.spawnedAt > TARGET_TIMEOUT_MS) {
                scoreStatsRef.current.missed += 1;
                setMissed(scoreStatsRef.current.missed);
                targetRef.current = nextTargetPosition(tgt);
              }
            }
            prevPinchingRef.current = live.isPinching;
          } else {
            // Mode 2: Wrist Balance Bar & Teal Safe Zone
            const trackW = Math.min(460, width * 0.78);
            const trackX = (width - trackW) / 2;
            const trackY = height * 0.52;
            const angleToX = (deg) => trackX + ((deg + 45) / 90) * trackW;

            const zoneCenter = balanceZoneCenterRef.current;
            const zoneLeft = angleToX(Math.max(-45, zoneCenter - 12));
            const zoneRight = angleToX(Math.min(45, zoneCenter + 12));
            const ballX = angleToX(Math.max(-45, Math.min(45, live.wristAngle)));
            const inZone = Math.abs(live.wristAngle - zoneCenter) <= 12;

            // Track
            ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
            ctx.beginPath();
            ctx.roundRect(trackX, trackY - 8, trackW, 16, 8);
            ctx.fill();

            // Teal target zone
            ctx.fillStyle = 'rgba(13, 148, 136, 0.45)';
            ctx.strokeStyle = '#14B8A6';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(zoneLeft, trackY - 12, zoneRight - zoneLeft, 24, 10);
            ctx.fill();
            ctx.stroke();

            // Balance ball
            ctx.beginPath();
            ctx.fillStyle = inZone ? '#2DD4BF' : '#FFFFFF';
            ctx.arc(ballX, trackY, 15, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [debugMode, metrics.liveRef, tracker.landmarksRef, videoRef]);

  const accuracyPct =
    handMode === 'balance'
      ? balanceAccuracy
      : caught + missed > 0
        ? Math.round((caught / (caught + missed)) * 100)
        : 0;

  const pinchNormalizedPct = Math.max(0, Math.min(100, (1 - metrics.pinchDistance) * 100));
  const hasCameraError =
    !debugMode &&
    (cameraStatus === 'permission-denied' ||
      cameraStatus === 'no-camera' ||
      cameraStatus === 'in-use' ||
      cameraStatus === 'error');
  const hasModelError =
    !debugMode && !hasCameraError && (tracker.status === 'missing-model' || tracker.status === 'error');

  return (
    <div ref={hudRef} className="relative flex h-screen w-screen flex-col overflow-hidden bg-ink text-paper">
      {/* Main 2D stage */}
      <div ref={stageRef} className="relative flex-1 overflow-hidden bg-ink">
        {!debugMode && (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full -scale-x-100 object-cover opacity-55"
          />
        )}

        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Subtle grid when in Debug mode */}
        {debugMode && <div className="swiss-grid-bg pointer-events-none absolute inset-0 opacity-75" />}

        {/* Top HUD bar */}
        <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-wrap items-start justify-between gap-2.5 sm:top-5 sm:right-5 sm:left-5">
          <div className="pointer-events-auto clinical-panel flex flex-wrap items-center gap-2.5 rounded-2xl px-3.5 py-2 sm:px-4">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[40px] cursor-pointer rounded-xl border border-white/12 bg-white/5 px-3 font-mono-tabular text-xs text-zinc-200 hover:text-paper"
            >
              ←
            </button>
            <div>
              <span className="font-mono-tabular block text-[10px] text-zinc-400 uppercase">
                Hand &amp; Wrist · {formatTimer(timeLeft)}
              </span>
              <div className="mt-0.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onSwitchTrace}
                  className={`min-h-[32px] cursor-pointer rounded-lg px-2.5 font-mono-tabular text-[11px] ${
                    handMode === 'pinch'
                      ? 'bg-teal text-paper'
                      : 'bg-white/5 text-zinc-400 hover:text-paper'
                  }`}
                >
                  Finger Trace
                </button>
                <button
                  type="button"
                  onClick={() => setHandMode('balance')}
                  className={`min-h-[32px] cursor-pointer rounded-lg px-2.5 font-mono-tabular text-[11px] ${
                    handMode === 'balance'
                      ? 'bg-teal text-paper'
                      : 'bg-white/5 text-zinc-400 hover:text-paper'
                  }`}
                >
                  Wrist Balance
                </button>
              </div>
            </div>

            <span className="h-7 w-px bg-white/10" />

            <div className="flex items-center gap-1.5">
              {phase === 'idle' ? (
                <button
                  type="button"
                  onClick={restartSession}
                  className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-4 text-xs font-semibold text-paper hover:bg-teal-bright"
                >
                  Start
                </button>
              ) : (
                <button
                  type="button"
                  onClick={togglePause}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-semibold text-paper hover:bg-white/15"
                >
                  {phase === 'paused' ? 'Resume' : 'Pause'}
                </button>
              )}
              <button
                type="button"
                onClick={finishSession}
                className="min-h-[44px] cursor-pointer rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/22"
              >
                End
              </button>
              <button
                type="button"
                onClick={() => setMuted((prev) => setSoundMuted(!prev))}
                className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-white/5 px-2.5 font-mono-tabular text-[11px] text-zinc-200"
              >
                {muted ? 'Muted' : 'Sound'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div ref={scoreBadgeRef} className="clinical-panel rounded-2xl px-4 py-2 text-right">
              <span className="font-mono-tabular block text-[10px] text-zinc-400 uppercase">
                Score · Accuracy
              </span>
              <div className="font-mono-tabular mt-0.5 flex items-baseline justify-end gap-2">
                <span className="text-xl font-semibold text-paper">{score}</span>
                <span className="text-xs text-teal-bright">{accuracyPct}%</span>
              </div>
            </div>

            <div ref={repBadgeRef} className="clinical-panel rounded-2xl px-4 py-2 text-right">
              <span className="font-mono-tabular block text-[10px] text-zinc-400 uppercase">
                Pinch Reps
              </span>
              <span className="font-mono-tabular mt-0.5 block text-xl font-semibold text-teal-bright">
                {metrics.reps}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom HUD: Pinch gauge, Wrist angle arc, Finger curl strip */}
        <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-20 flex flex-wrap items-end justify-between gap-2.5 sm:right-5 sm:bottom-5 sm:left-5">
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="origin-bottom-left scale-90 sm:scale-100">
              <ROMArc
                angle={metrics.wristAngle}
                targetAngle={30}
                label="Wrist Deviation"
              />
            </div>

            <div className="clinical-panel w-56 rounded-2xl p-3.5">
              <div className="flex items-center justify-between font-mono-tabular text-[10px] text-zinc-400 uppercase">
                <span>Pinch Gauge</span>
                <span className={metrics.isPinching ? 'text-teal-bright' : 'text-zinc-300'}>
                  {metrics.isPinching ? 'PINCHED' : 'OPEN'}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-teal-bright transition-all duration-75"
                  style={{ width: `${pinchNormalizedPct}%` }}
                />
              </div>
              <div className="mt-2.5 grid grid-cols-5 gap-1.5 text-center font-mono-tabular text-[9px] text-zinc-400">
                {['thumb', 'index', 'middle', 'ring', 'pinky'].map((f) => (
                  <div key={f} className="rounded bg-ink/80 px-1 py-1">
                    <span className="block uppercase">{f.slice(0, 3)}</span>
                    <strong className="text-teal-bright">
                      {Math.round(metrics.fingerCurl[f])}%
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            {(debugMode || demoMode) && (
              <div className="clinical-panel rounded-xl px-3 py-2 text-right font-mono-tabular text-[10px] text-zinc-300">
                <span className="text-teal-bright uppercase">
                  {debugMode ? 'Debug Mouse' : 'Demo QA'} ·{' '}
                  {debugMode ? '60 FPS' : `${tracker.fps || 30} FPS`}
                </span>
                <div className="text-zinc-400">
                  {debugMode
                    ? 'Move = Cursor · Click = Pinch · Wheel/Arrows = Wrist'
                    : `Hand ${tracker.handDetected ? 'Locked' : 'Searching'} · Wrist ${metrics.wristAngle.toFixed(1)}°`}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Idle / Paused center prompt */}
        {phase === 'idle' && (
          <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center p-4">
            <div className="clinical-panel flex max-w-sm flex-col items-center gap-3 rounded-2xl p-6 text-center">
              <span className="font-mono-tabular text-[11px] tracking-[0.12em] text-teal-bright uppercase">
                {handMode === 'pinch' ? 'Pinch Catch · 60s' : 'Wrist Balance · 60s'}
              </span>
              <h2 className="font-display text-xl font-semibold text-paper">
                {handMode === 'pinch'
                  ? 'Catch glowing teal targets'
                  : 'Balance inside the teal zone'}
              </h2>
              <p className="text-xs leading-relaxed text-zinc-400">
                {debugMode
                  ? 'Move mouse to steer, click to pinch, scroll wheel to tilt wrist.'
                  : 'Hold your palm facing the camera and press Start when ready.'}
              </p>
              <button
                type="button"
                onClick={restartSession}
                className="min-h-[48px] w-full cursor-pointer rounded-xl bg-teal px-5 text-sm font-semibold text-paper transition-colors hover:bg-teal-bright"
              >
                Start 60s Session
              </button>
            </div>
          </div>
        )}

        {phase === 'paused' && (
          <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs">
            <div className="clinical-panel flex flex-col items-center gap-3 rounded-2xl px-7 py-5 text-center">
              <span className="font-mono-tabular text-xs tracking-[0.12em] text-amber-300 uppercase">
                Session Paused
              </span>
              <button
                type="button"
                onClick={togglePause}
                className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-6 text-sm font-semibold text-paper hover:bg-teal-bright"
              >
                Resume
              </button>
            </div>
          </div>
        )}

        {/* Loader / Errors */}
        {!debugMode && !hasCameraError && tracker.isLoading && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-sm">
            <Loader
              message="Loading AI engine..."
              subtext="Initializing 21-point MediaPipe HandLandmarker"
            />
          </div>
        )}

        {hasCameraError && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-ink/90 p-6 backdrop-blur-md">
            <div className="clinical-panel max-w-md rounded-2xl p-6">
              <h3 className="font-display text-lg font-semibold text-paper">
                Webcam required for live hand tracking
              </h3>
              <p className="mt-2 text-sm text-zinc-400">{cameraError?.message}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={retryCamera}
                  className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-4 text-sm font-semibold text-paper hover:bg-teal-bright"
                >
                  Retry Camera
                </button>
                <button
                  type="button"
                  onClick={onSwitchDebug}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-zinc-200 hover:bg-white/10"
                >
                  Switch to Debug Mode
                </button>
              </div>
            </div>
          </div>
        )}

        {hasModelError && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-ink/90 p-6 backdrop-blur-md">
            <div className="clinical-panel max-w-lg rounded-2xl p-6">
              <h3 className="font-display text-lg font-semibold text-paper">
                HandLandmarker model required
              </h3>
              <p className="mt-2 text-sm text-zinc-400">{tracker.error}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={tracker.useCdnModel}
                  className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-4 text-sm font-semibold text-paper hover:bg-teal-bright"
                >
                  Load Official Hand Model (Online)
                </button>
                <button
                  type="button"
                  onClick={tracker.retry}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 text-sm text-zinc-200 hover:bg-white/10"
                >
                  Recheck Local File
                </button>
                <button
                  type="button"
                  onClick={onSwitchDebug}
                  className="min-h-[44px] cursor-pointer rounded-xl border border-white/15 px-4 text-sm text-zinc-300 hover:bg-white/10"
                >
                  Debug Mode
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

function HandExerciseRoute(props) {
  const [showTrace, setShowTrace] = useState(props.initialMode !== 'balance');
  return showTrace
    ? <FingerTrace {...props} />
    : <HandExercise {...props} onSwitchTrace={() => setShowTrace(true)} />;
}

export default HandExerciseRoute;
