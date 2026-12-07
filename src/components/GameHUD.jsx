import gsap from 'gsap';
import { useEffect, useLayoutEffect, useRef } from 'react';
import ROMArc from './ROMArc';

function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Floating clinical HUD overlay rendered over the 3D Horizon Glider canvas.
 */
const GameHUD = ({
  level,
  phase,
  countdown,
  timeLeft,
  score,
  accuracy,
  ringsHit,
  ringsMissed,
  totalReps,
  leftReps,
  rightReps,
  hitPulseTick,
  repPulseTick,
  angles,
  debugMode,
  demoMode,
  qaMetrics,
  muted,
  onToggleMute,
  videoRef,
  onStart,
  onTogglePause,
  onEnd,
}) => {
  const hudRef = useRef(null);
  const scoreBadgeRef = useRef(null);
  const repBadgeRef = useRef(null);

  // HUD entrance stagger on mount
  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-hud-item]', {
        y: -10,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, hudRef);
    return () => ctx.revert();
  }, []);

  // GSAP pulse animation on ring hit
  useEffect(() => {
    if (!hitPulseTick || !scoreBadgeRef.current) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        scoreBadgeRef.current,
        { scale: 1.08, borderColor: 'rgba(45, 212, 191, 0.85)' },
        {
          scale: 1,
          borderColor: 'rgba(255, 255, 255, 0.08)',
          duration: 0.35,
          ease: 'power3.out',
        }
      );
    }, hudRef);

    return () => ctx.revert();
  }, [hitPulseTick]);

  // GSAP pulse animation on completed cervical rep
  useEffect(() => {
    if (!repPulseTick || !repBadgeRef.current) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        repBadgeRef.current,
        { scale: 1.1, borderColor: 'rgba(20, 184, 166, 0.9)' },
        {
          scale: 1,
          borderColor: 'rgba(255, 255, 255, 0.08)',
          duration: 0.4,
          ease: 'expo.out',
        }
      );
    }, hudRef);

    return () => ctx.revert();
  }, [repPulseTick]);

  const totalRings = ringsHit + ringsMissed;

  return (
    <div
      ref={hudRef}
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-5"
    >
      {/* Top telemetry & session controls */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
        <div
          data-hud-item
          className="pointer-events-auto flex flex-wrap items-center gap-2"
        >
          <div className="clinical-panel flex flex-wrap items-center gap-2.5 rounded-2xl px-3.5 py-2 sm:gap-3 sm:px-4 sm:py-2.5">
            <div>
              <span className="font-mono-tabular block text-[10px] tracking-[0.1em] text-zinc-400 uppercase">
                {level.name} ({level.badge})
              </span>
              <span className="font-mono-tabular text-lg font-semibold text-teal-bright sm:text-xl">
                {formatTimer(timeLeft)}
              </span>
            </div>
            <span className="h-7 w-px bg-white/10" />
            <div className="flex items-center gap-1.5 sm:gap-2">
              {phase === 'idle' && (
                <button
                  type="button"
                  onClick={onStart}
                  className="ease-expo min-h-[44px] cursor-pointer rounded-xl bg-teal px-3.5 text-xs font-semibold text-paper transition-colors duration-200 hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                >
                  Start
                </button>
              )}
              {(phase === 'playing' || phase === 'paused') && (
                <button
                  type="button"
                  onClick={onTogglePause}
                  aria-label={phase === 'paused' ? 'Resume session (Space)' : 'Pause session (Space)'}
                  title="Spacebar to pause/resume"
                  className="ease-expo min-h-[44px] cursor-pointer rounded-xl border border-white/15 bg-white/8 px-3.5 text-xs font-semibold text-paper transition-colors duration-200 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
                >
                  {phase === 'paused' ? 'Resume' : 'Pause'}
                </button>
              )}
              <button
                type="button"
                onClick={onEnd}
                aria-label="End session and view report (Esc)"
                title="Esc to end session"
                className="ease-expo min-h-[44px] cursor-pointer rounded-xl border border-rose-500/35 bg-rose-500/12 px-3.5 text-xs font-semibold text-rose-200 transition-colors duration-200 hover:bg-rose-500/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
              >
                End
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-pressed={muted}
                aria-label={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
                className="ease-expo min-h-[44px] min-w-[44px] cursor-pointer rounded-xl border border-white/12 bg-white/5 px-2.5 font-mono-tabular text-[11px] font-medium text-zinc-200 transition-colors duration-200 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
              >
                {muted ? 'Muted' : 'Sound'}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Score, Accuracy, Reps */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div
            data-hud-item
            ref={scoreBadgeRef}
            className="clinical-panel rounded-2xl px-3.5 py-2 text-right sm:px-4 sm:py-2.5"
          >
            <span className="font-mono-tabular block text-[10px] tracking-[0.1em] text-zinc-400 uppercase">
              Score · Accuracy
            </span>
            <div className="font-mono-tabular mt-0.5 flex items-baseline justify-end gap-2">
              <span className="text-lg font-semibold text-paper sm:text-xl">{score}</span>
              <span className="text-xs text-teal-bright">
                {accuracy}% ({ringsHit}/{totalRings})
              </span>
            </div>
          </div>

          <div
            data-hud-item
            ref={repBadgeRef}
            className="clinical-panel rounded-2xl px-3.5 py-2 text-right sm:px-4 sm:py-2.5"
          >
            <span className="font-mono-tabular block text-[10px] tracking-[0.1em] text-zinc-400 uppercase">
              Cervical Reps
            </span>
            <div className="font-mono-tabular mt-0.5 flex items-baseline justify-end gap-2">
              <span className="text-lg font-semibold text-teal-bright sm:text-xl">{totalReps}</span>
              <span className="text-[11px] text-zinc-400">
                L {leftReps} · R {rightReps}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Center 3-2-1 Countdown or Paused Banner */}
      {phase === 'countdown' && (
        <div className="flex flex-col items-center justify-center text-center">
          <span className="font-mono-tabular text-xs tracking-[0.16em] text-teal-bright uppercase">
            Hold Neutral Posture
          </span>
          <div className="font-display mt-2 text-6xl font-bold tracking-tight text-paper sm:text-8xl">
            {countdown}
          </div>
        </div>
      )}

      {phase === 'paused' && (
        <div className="pointer-events-auto mx-auto flex flex-col items-center gap-3 rounded-2xl border border-white/12 bg-ink/90 px-7 py-5 text-center backdrop-blur-md">
          <span className="font-mono-tabular text-xs tracking-[0.12em] text-amber-300 uppercase">
            Session Paused
          </span>
          <p className="text-sm text-zinc-300">
            Rest comfortably, then press Space or Resume when ready.
          </p>
          <button
            type="button"
            onClick={onTogglePause}
            className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-6 text-sm font-semibold text-paper hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            Resume Flight
          </button>
        </div>
      )}

      {/* Bottom row: Live ROM Arc left, Dev Panel + Corner PiP / Debug right */}
      <div className="flex flex-wrap items-end justify-between gap-2.5">
        <div data-hud-item className="origin-bottom-left scale-90 sm:scale-100">
          <ROMArc
            angle={angles.yaw}
            targetAngle={level.targetAngle}
            label="Axial Yaw ROM"
          />
        </div>

        <div data-hud-item className="flex flex-col items-end gap-2">
          {(debugMode || demoMode) && qaMetrics && (
            <div className="clinical-panel rounded-xl px-3 py-2 text-right font-mono-tabular text-[10px] text-zinc-300">
              <div className="text-teal-bright uppercase">
                QA · {qaMetrics.fps || 60} FPS · {qaMetrics.latencyMs.toFixed(1)}ms
              </div>
              <div className="mt-0.5 text-zinc-400">
                RAW P {qaMetrics.raw.pitch.toFixed(1)}° · Y {qaMetrics.raw.yaw.toFixed(1)}° · R{' '}
                {qaMetrics.raw.roll.toFixed(1)}°
              </div>
              <div>
                SMOOTH P {angles.pitch.toFixed(1)}° · Y {angles.yaw.toFixed(1)}° · R{' '}
                {angles.roll.toFixed(1)}°
              </div>
            </div>
          )}

          {debugMode ? (
            <div className="clinical-panel rounded-2xl px-3.5 py-2.5 text-right">
              <span className="font-mono-tabular block text-[10px] tracking-[0.1em] text-teal-bright uppercase">
                Debug Mouse · Space Pause · Esc End
              </span>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-300">
                Yaw {angles.yaw.toFixed(0)}° · Pitch {angles.pitch.toFixed(0)}° · Shift+X Roll{' '}
                {angles.roll.toFixed(0)}°
              </p>
            </div>
          ) : (
            <div className="clinical-panel hidden overflow-hidden rounded-2xl p-1.5 sm:block">
              <div className="relative h-20 w-28 overflow-hidden rounded-xl bg-ink md:h-24 md:w-36">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="h-full w-full -scale-x-100 object-cover"
                />
                <span className="font-mono-tabular absolute bottom-1.5 left-1.5 rounded bg-ink/80 px-1.5 py-0.5 text-[9px] text-teal-bright">
                  CAM LIVE
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GameHUD;
