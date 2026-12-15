import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import PoseCamera from './PoseCamera';
import { getAngleLabel, getArmLabel } from './upperLimbLevels';

function formatTime(seconds) {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function polar(cx, cy, r, value, max) {
  const clamped = Math.max(0, Math.min(max, value));
  const theta = Math.PI - (clamped / max) * Math.PI;
  return {
    x: cx + r * Math.cos(theta),
    y: cy - r * Math.sin(theta),
  };
}

const AngleArc = ({ current, target, max, label, note }) => {
  const cx = 110;
  const cy = 110;
  const r = 86;
  const pct = Math.max(0, Math.min(100, (current / max) * 100));
  const needle = polar(cx, cy, r - 14, current, max);
  const targetPt = polar(cx, cy, r + 9, target, max);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 220 136" className="w-full max-w-[280px]" role="img" aria-label={`${label}: ${Math.round(current)} degrees, target ${Math.round(target)} degrees`}>
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="#14B8A6"
          strokeWidth="12"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={`${pct} 100`}
        />
        <line
          x1={cx}
          y1={cy}
          x2={needle.x}
          y2={needle.y}
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="6" fill="#FFFFFF" />
        <line
          x1={targetPt.x}
          y1={targetPt.y}
          x2={targetPt.x}
          y2={targetPt.y}
          stroke="#F59E0B"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <circle cx={targetPt.x} cy={targetPt.y} r="4.5" fill="#F59E0B" />
        <text x={cx} y={cy - 34} textAnchor="middle" fill="#FFFFFF" fontSize="30" fontWeight="700" fontFamily="JetBrains Mono, monospace">
          {Math.round(current)}°
        </text>
        <text x={cx} y={cy - 14} textAnchor="middle" fill="#A1A1AA" fontSize="11" fontFamily="JetBrains Mono, monospace">
          TARGET {Math.round(target)}°
        </text>
        <text x={cx - r} y={cy + 22} textAnchor="middle" fill="#71717A" fontSize="10" fontFamily="JetBrains Mono, monospace">
          0°
        </text>
        <text x={cx + r} y={cy + 22} textAnchor="middle" fill="#71717A" fontSize="10" fontFamily="JetBrains Mono, monospace">
          {max}°
        </text>
      </svg>
      <div className="text-center">
        <span className="font-mono-tabular text-[11px] tracking-[0.1em] text-teal-bright uppercase">
          {label}
        </span>
        {note && (
          <p className="mt-0.5 font-mono-tabular text-[10px] text-amber-300/90">{note}</p>
        )}
      </div>
    </div>
  );
};

const SafetyOverlay = ({ isUnsafe, reasons }) => {
  if (!isUnsafe) return null;
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed inset-0 z-50 flex items-center justify-center bg-rose-950/85 p-6 backdrop-blur-md"
    >
      <div className="max-w-lg rounded-[24px] border border-rose-400/50 bg-[#14070A]/95 p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-rose-400/50 bg-rose-500/20">
          <span className="h-3.5 w-3.5 animate-ping rounded-full bg-rose-400" />
        </div>
        <span className="font-mono-tabular text-xs font-semibold tracking-[0.14em] text-rose-200 uppercase">
          Upper-Limb Safety Interlock · Nodes Paused
        </span>
        <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Move slowly - stop if you feel pain
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-rose-100/85">
          Lower your arm smoothly toward a comfortable position. Nodes will resume
          automatically once the movement is back inside safe limits.
        </p>
        {reasons.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {reasons.map((item) => (
              <span
                key={item}
                className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1 font-mono-tabular text-xs text-rose-200"
              >
                {item}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const StatCard = ({ label, value, hint, tone = 'paper' }) => (
  <div className="rounded-xl border border-white/8 bg-ink/70 px-3 py-2.5">
    <span className="font-mono-tabular block text-[10px] tracking-[0.08em] text-zinc-400 uppercase">
      {label}
    </span>
    <span
      className={`font-mono-tabular mt-0.5 block text-xl leading-tight font-semibold ${
        tone === 'teal' ? 'text-teal-bright' : tone === 'rose' ? 'text-rose-400' : 'text-white'
      }`}
    >
      {value}
    </span>
    {hint && <span className="font-mono-tabular mt-0.5 block text-[10px] text-zinc-500">{hint}</span>}
  </div>
);

/**
 * Dark immersive exercise HUD: live angle arc, metrics, reps/accuracy/score,
 * timer, Start/Pause/End controls, mute and a mirrored pose preview.
 */
const UpperLimbHUD = ({
  level,
  arm,
  debugMode,
  metrics,
  engine,
  totalReps,
  muted,
  onToggleMute,
  onStart,
  onTogglePause,
  onEnd,
  onExit,
  activeTarget,
  videoRef,
  landmarksRef,
  poseDetected,
}) => {
  const scoreRef = useRef(null);
  const repRef = useRef(null);

  const isElbowMode = level.mode === 'elbow';
  const driving = isElbowMode ? metrics.elbowFlexion : metrics.abduction;
  const fallbackTarget = level.targetAngles?.[0] ?? 30;
  const target = activeTarget ?? fallbackTarget;
  const arcMax = Math.max(level.maxAngle, 60);

  useEffect(() => {
    if (engine.hitPulseTick <= 0 || !scoreRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tween = gsap.fromTo(
      scoreRef.current,
      { scale: 1.28, color: '#FFFFFF' },
      { scale: 1, color: '#14B8A6', duration: 0.45, ease: 'back.out(2)' }
    );
    return () => tween.kill();
  }, [engine.hitPulseTick]);

  useEffect(() => {
    if (totalReps <= 0 || !repRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tween = gsap.fromTo(
      repRef.current,
      { scale: 1.25 },
      { scale: 1, duration: 0.35, ease: 'back.out(2)' }
    );
    return () => tween.kill();
  }, [totalReps]);

  const isActive = engine.phase === 'playing' || engine.phase === 'paused';
  const showTrackingLoss =
    !debugMode &&
    engine.phase === 'playing' &&
    !engine.isUnsafe &&
    (!engine.trackingOk || poseDetected === false);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between gap-3 p-3 sm:p-4 lg:p-5">
      {/* Top bar */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/8 bg-ink/75 px-3 py-2.5 backdrop-blur-md sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-3 font-mono-tabular text-xs text-zinc-200 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            ← Exit
          </button>
          <div className="min-w-0">
            <h1 className="font-display truncate text-sm font-bold tracking-tight text-white sm:text-base">
              Shoulder &amp; Elbow · {level.name}
            </h1>
            <p className="font-mono-tabular truncate text-[10px] tracking-[0.08em] text-zinc-400 uppercase">
              {getArmLabel(arm)} · {level.badge} · {debugMode ? 'Debug Mouse' : 'Pose Tracking'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl border border-teal/35 bg-teal/10 px-3 py-2 font-mono-tabular text-sm font-semibold text-teal-bright">
            {formatTime(engine.timeLeft)}
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio cues' : 'Mute audio cues'}
            aria-pressed={muted}
            className="min-h-[44px] min-w-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-3 font-mono-tabular text-xs text-zinc-200 transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            {muted ? '🔇 Muted' : '🔊 Sound'}
          </button>
        </div>
      </header>

      {/* Middle: tracking-loss banner */}
      {showTrackingLoss && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto mx-auto w-full max-w-lg rounded-2xl border border-amber-400/45 bg-amber-950/80 px-4 py-3 text-center backdrop-blur-md"
        >
          <span className="font-mono-tabular text-[11px] font-semibold tracking-[0.1em] text-amber-200 uppercase">
            Session paused · Pose lost
          </span>
          <p className="mt-1 text-sm font-medium text-amber-100">
            Move back so your upper body and arm are visible
          </p>
        </div>
      )}

      {/* Countdown / idle / paused overlays */}
      {engine.phase === 'countdown' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center rounded-[28px] border border-teal/35 bg-ink/75 px-10 py-8 backdrop-blur-md">
            <span className="font-mono-tabular text-[11px] tracking-[0.14em] text-teal-bright uppercase">
              Get ready · {getAngleLabel(level)}
            </span>
            <span className="font-display mt-2 text-7xl font-bold text-white tabular-nums">
              {engine.countdown > 0 ? engine.countdown : 'GO'}
            </span>
          </div>
        </div>
      )}

      {engine.phase === 'idle' && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-[24px] border border-teal/35 bg-ink/90 p-6 text-center shadow-2xl">
            <span className="font-mono-tabular text-[11px] tracking-[0.14em] text-teal-bright uppercase">
              {getArmLabel(arm)} · {getAngleLabel(level)}
            </span>
            <h2 className="font-display mt-2 text-2xl font-bold text-white">
              Reach the glowing nodes
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">
              {isElbowMode
                ? 'Bend your elbow smoothly to bring your wrist to each teal node and hold for '
                : 'Raise your arm smoothly to bring your wrist to each teal node and hold for '}
              <strong className="text-teal-bright">{level.holdSec}s</strong>. Complete{' '}
              {level.nodeCount} nodes within {level.duration}s.
            </p>
            {debugMode && (
              <p className="mt-2 font-mono-tabular text-[11px] text-zinc-400">
                Debug: mouse Y = shoulder abduction · mouse X = elbow flexion
              </p>
            )}
            <button
              type="button"
              onClick={onStart}
              className="mt-5 min-h-[52px] w-full cursor-pointer rounded-xl bg-teal px-6 font-display text-base font-semibold text-white transition-colors hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              Start Exercise
            </button>
          </div>
        </div>
      )}

      {engine.phase === 'paused' && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-[24px] border border-white/12 bg-ink/90 p-6 text-center">
            <span className="font-mono-tabular text-[11px] tracking-[0.14em] text-zinc-400 uppercase">
              Session paused
            </span>
            <h2 className="font-display mt-2 text-2xl font-bold text-white">
              Take a comfortable breath
            </h2>
            <button
              type="button"
              onClick={onTogglePause}
              className="mt-5 min-h-[52px] w-full cursor-pointer rounded-xl bg-teal px-6 font-display text-base font-semibold text-white transition-colors hover:bg-teal-bright"
            >
              Resume Exercise
            </button>
          </div>
        </div>
      )}

      {engine.phase === 'ended' && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-ink/70 p-4">
          <div className="rounded-2xl border border-teal/35 bg-ink/90 px-6 py-4 text-center">
            <span className="font-mono-tabular text-xs tracking-[0.12em] text-teal-bright uppercase">
              Session complete · Preparing pain check-in
            </span>
          </div>
        </div>
      )}

      {/* Bottom panels */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        {/* Left: arc + live angles */}
        <section className="pointer-events-auto w-full max-w-sm rounded-2xl border border-white/8 bg-ink/78 p-3 backdrop-blur-md sm:p-4">
          <AngleArc
            current={driving}
            target={target}
            max={arcMax}
            label={getAngleLabel(level)}
            note={
              isElbowMode
                ? '180° = straight arm · calibrated flexion shown'
                : 'Frontal-plane abduction · most reliable angle'
            }
          />
          <div className="mt-3 grid grid-cols-3 gap-1.5 font-mono-tabular text-center text-[10px]">
            <div className="rounded-lg border border-white/8 bg-white/[0.03] px-1.5 py-1.5">
              <span className="block text-[9px] text-zinc-500 uppercase">Abduction</span>
              <strong className="text-white">{Math.round(metrics.abduction)}°</strong>
            </div>
            <div className="rounded-lg border border-white/8 bg-white/[0.03] px-1.5 py-1.5">
              <span className="block text-[9px] text-zinc-500 uppercase">Flexion*</span>
              <strong className="text-white">{Math.round(metrics.flexion)}°</strong>
            </div>
            <div className="rounded-lg border border-white/8 bg-white/[0.03] px-1.5 py-1.5">
              <span className="block text-[9px] text-zinc-500 uppercase">Elbow</span>
              <strong className="text-white">{Math.round(metrics.elbowFlexion)}°</strong>
            </div>
          </div>
          <p className="mt-1.5 font-mono-tabular text-[9px] text-amber-300/80">
            * Shoulder flexion is lower accuracy (camera depth limits).
          </p>
        </section>

        {/* Right: stats + controls + preview */}
        <section className="pointer-events-auto flex w-full max-w-md flex-col gap-3 lg:items-end">
          <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[420px]">
            <div ref={repRef}>
              <StatCard label="Reps" value={totalReps} hint="Neutral → target → neutral" />
            </div>
            <StatCard
              label="Accuracy"
              value={`${engine.accuracy}%`}
              hint={`${engine.nodesDone}/${level.nodeCount} nodes`}
              tone="teal"
            />
            <div ref={scoreRef}>
              <StatCard label="Score" value={engine.score} hint={`${engine.nodesMissed} missed`} tone="teal" />
            </div>
            <StatCard
              label="Safety Alerts"
              value={engine.safetyAlerts}
              hint="Angle / speed"
              tone={engine.safetyAlerts > 0 ? 'rose' : 'paper'}
            />
          </div>

          <div className="flex w-full flex-wrap items-stretch gap-2 lg:w-[420px]">
            {!isActive && engine.phase !== 'countdown' && engine.phase !== 'ended' && (
              <button
                type="button"
                onClick={onStart}
                className="min-h-[48px] flex-1 cursor-pointer rounded-xl bg-teal px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
              >
                Start
              </button>
            )}
            {isActive && (
              <button
                type="button"
                onClick={onTogglePause}
                className="min-h-[48px] flex-1 cursor-pointer rounded-xl border border-teal-bright/50 bg-teal/20 px-4 text-sm font-semibold text-teal-bright transition-colors hover:bg-teal/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
              >
                {engine.phase === 'paused' ? 'Resume' : 'Pause'}
              </button>
            )}
            <button
              type="button"
              onClick={onEnd}
              disabled={!isActive && engine.phase !== 'countdown'}
              className="min-h-[48px] flex-1 cursor-pointer rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-500/30 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
            >
              End
            </button>
          </div>

          {!debugMode && videoRef ? (
            <div className="w-full max-w-[210px] self-end overflow-hidden">
              <PoseCamera
                videoRef={videoRef}
                landmarksRef={landmarksRef}
                arm={arm}
                poseDetected={poseDetected}
                compact
              />
            </div>
          ) : (
            <div className="w-full max-w-[210px] self-end rounded-2xl border border-teal/30 bg-ink/70 px-3 py-2 text-center font-mono-tabular text-[10px] text-teal-bright">
              DEBUG SIMULATION · MOUSE Y = ABD · X = ELBOW
            </div>
          )}
        </section>
      </div>

      <SafetyOverlay isUnsafe={engine.isUnsafe} reasons={engine.unsafeReasons} />
    </div>
  );
};

export default UpperLimbHUD;
