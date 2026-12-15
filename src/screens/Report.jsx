import FingerResults from '../hand/FingerResults';
import gsap from 'gsap';
import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatAngle } from '../utils/angleMath';
import { computeSessionSummary } from '../utils/report';

/**
 * Post-exercise clinical ROM summary report supporting both Neck & Cervical
 * and Hand & Wrist sessions with GSAP score count-up, Recharts chart, and PDF print.
 */
const Report = ({ session, onPlayAgain, onOpenHistory, onHome }) => {
  const rootRef = useRef(null);
  const scoreRef = useRef(null);

  const targetScore = session?.stats?.score ?? 0;
  const isHand = session?.module === 'hand';
  const isUpper = session?.module === 'upperlimb';

  useLayoutEffect(() => {
    if (!session || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    const ctx = gsap.context(() => {
      gsap.from('[data-report-card]', {
        y: 14,
        opacity: 0,
        duration: 0.48,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, [session]);

  useEffect(() => {
    const el = scoreRef.current;
    if (!el || !session) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = String(targetScore);
      return undefined;
    }

    const counter = { val: 0 };
    const ctx = gsap.context(() => {
      gsap.to(counter, {
        val: targetScore,
        duration: 0.85,
        ease: 'power3.out',
        onUpdate: () => {
          el.textContent = String(Math.round(counter.val));
        },
      });
    }, rootRef);

    return () => ctx.revert();
  }, [session, targetScore]);

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink p-6 text-paper">
        <div className="clinical-panel max-w-md rounded-2xl p-6 text-center">
          <h2 className="font-display text-xl font-semibold">No session data</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Complete an exercise session to generate your ROM report.
          </p>
          <button
            type="button"
            onClick={onHome}
            className="mt-5 min-h-[44px] cursor-pointer rounded-xl bg-teal px-5 text-sm font-semibold text-paper hover:bg-teal-bright"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  if (session.handMode === 'fingerTrace') {
    return (
      <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-5 p-6 text-paper">
        <h1 className="text-2xl font-bold">Finger Trace summary</h1>
        <p>{session.stats.totalReps} catches · {session.stats.accuracy}% accuracy · {targetScore} points</p>
        <section className="clinical-panel overflow-x-auto rounded-2xl p-4">
          <FingerResults rows={session.stats.fingers} />
        </section>
        <nav className="flex flex-wrap gap-4">
          <button className="rounded-xl border border-white/20 px-4 py-2" onClick={onPlayAgain}>Play again</button>
          <button className="rounded-xl border border-white/20 px-4 py-2" onClick={onOpenHistory}>History</button>
          <button className="rounded-xl border border-white/20 px-4 py-2" onClick={onHome}>Home</button>
          <button className="rounded-xl border border-white/20 px-4 py-2" onClick={() => window.print()}>Print report</button>
        </nav>
      </main>
    );
  }

  const summary = computeSessionSummary(session);
  const { rom, stats, level, samples = [] } = session;

  const chartData =
    samples.length > 240
      ? samples.filter((_, i) => i % Math.ceil(samples.length / 240) === 0)
      : samples;

  const romRows = isUpper
    ? [
        {
          label: 'Shoulder Abduction (side raise · most reliable)',
          min: formatAngle(rom?.min?.abduction ?? 0, 1),
          max: formatAngle(rom?.max?.abduction ?? 0, 1),
          span: `${((rom?.max?.abduction ?? 0) - (rom?.min?.abduction ?? 0)).toFixed(1)}°`,
        },
        {
          label: 'Shoulder Flexion (forward raise · lower accuracy)',
          min: formatAngle(rom?.min?.flexion ?? 0, 1),
          max: formatAngle(rom?.max?.flexion ?? 0, 1),
          span: `${((rom?.max?.flexion ?? 0) - (rom?.min?.flexion ?? 0)).toFixed(1)}°`,
        },
        {
          label: 'Elbow Flexion (0° straight · calibrated)',
          min: formatAngle(rom?.min?.elbowFlexion ?? 0, 1),
          max: formatAngle(rom?.max?.elbowFlexion ?? 0, 1),
          span: `${((rom?.max?.elbowFlexion ?? 0) - (rom?.min?.elbowFlexion ?? 0)).toFixed(1)}°`,
        },
      ]
    : isHand
    ? [
        {
          label: 'Wrist Radial / Ulnar Deviation',
          min: formatAngle(rom?.wrist?.min ?? rom?.min?.yaw ?? 0, 1),
          max: formatAngle(rom?.wrist?.max ?? rom?.max?.yaw ?? 0, 1),
          span: `${(
            (rom?.wrist?.max ?? rom?.max?.yaw ?? 0) -
            (rom?.wrist?.min ?? rom?.min?.yaw ?? 0)
          ).toFixed(1)}°`,
        },
        {
          label: 'Normalized Pinch Range (Palm Scale)',
          min: `${(rom?.pinch?.min ?? 0).toFixed(2)}×`,
          max: `${(rom?.pinch?.max ?? 0).toFixed(2)}×`,
          span: `${Math.max(0, (rom?.pinch?.max ?? 0) - (rom?.pinch?.min ?? 0)).toFixed(2)}×`,
        },
      ]
    : [
        {
          label: 'Pitch (Flexion / Extension)',
          min: formatAngle(rom?.min?.pitch ?? 0, 1),
          max: formatAngle(rom?.max?.pitch ?? 0, 1),
          span: `${((rom?.max?.pitch ?? 0) - (rom?.min?.pitch ?? 0)).toFixed(1)}°`,
        },
        {
          label: 'Yaw (Left / Right Rotation)',
          min: formatAngle(rom?.min?.yaw ?? 0, 1),
          max: formatAngle(rom?.max?.yaw ?? 0, 1),
          span: `${((rom?.max?.yaw ?? 0) - (rom?.min?.yaw ?? 0)).toFixed(1)}°`,
        },
        {
          label: 'Roll (Lateral Tilt)',
          min: formatAngle(rom?.min?.roll ?? 0, 1),
          max: formatAngle(rom?.max?.roll ?? 0, 1),
          span: `${((rom?.max?.roll ?? 0) - (rom?.min?.roll ?? 0)).toFixed(1)}°`,
        },
      ];

  return (
    <div ref={rootRef} className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div>
            <span className="font-mono-tabular text-[11px] tracking-[0.1em] text-teal-bright uppercase">
              FLEXION 3D ·{' '}
              {isHand
                ? 'Hand & Wrist Report'
                : isUpper
                  ? 'Shoulder & Elbow Report'
                  : 'Cervical Post-Session Report'}
            </span>
            <h1 className="print-dark-text font-display mt-1 text-2xl font-bold tracking-tight text-paper sm:text-3xl">
              {level?.name} ({level?.badge}) Summary
            </h1>
            <p className="mt-0.5 font-mono-tabular text-xs text-zinc-400">
              {new Date(session.date).toLocaleString()} ·{' '}
              {session.debugMode
                ? 'Debug Mouse Simulation'
                : isUpper
                  ? '33-Pt Pose Tracking'
                  : isHand
                    ? '21-Pt Hand Tracking'
                    : '468-Pt Camera Tracking'}
              {isUpper && session.arm
                ? ` · ${session.arm === 'left' ? 'Left arm' : 'Right arm'}`
                : ''}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] cursor-pointer rounded-xl border border-white/14 bg-surface px-4 font-mono-tabular text-xs font-medium text-paper transition-colors hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[44px] cursor-pointer rounded-xl border border-white/14 bg-surface px-4 font-mono-tabular text-xs font-medium text-zinc-200 transition-colors hover:border-teal/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              History
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-5 text-xs font-semibold text-paper transition-colors hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              Play again
            </button>
          </div>
        </header>

        <section
          data-report-card
          className={`clinical-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 ${
            summary.isGood ? 'border-emerald-500/35' : 'border-amber-500/35'
          }`}
        >
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`rounded-full border px-3 py-1 font-mono-tabular text-xs font-semibold uppercase ${
                  summary.isGood
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                }`}
              >
                {summary.verdict}
              </span>
              <h2 className="print-dark-text font-display text-lg font-semibold text-paper">
                {summary.headline}
              </h2>
            </div>
            <ul className="mt-2.5 space-y-1 text-xs text-zinc-300">
              {summary.notes.map((note) => (
                <li key={note}>• {note}</li>
              ))}
            </ul>
          </div>

          <div className="text-right font-mono-tabular">
            <span className="block text-[10px] tracking-[0.1em] text-zinc-400 uppercase">
              Session Score
            </span>
            <span ref={scoreRef} className="text-4xl font-bold text-teal-bright">
              {targetScore}
            </span>
          </div>
        </section>

        <section
          className={`grid grid-cols-2 gap-4 ${isUpper ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}
        >
          <div data-report-card className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[11px] text-zinc-400 uppercase">
              {isHand ? 'Accuracy' : isUpper ? 'Node Accuracy' : 'Ring Accuracy'}
            </span>
            <div className="font-mono-tabular mt-1 text-3xl font-semibold text-teal-bright">
              {stats?.accuracy ?? 0}%
            </div>
            <span className="font-mono-tabular text-xs text-zinc-400">
              {isHand
                ? `${stats?.ringsHit ?? 0} hits`
                : isUpper
                  ? `${stats?.nodesDone ?? 0} / ${level?.nodeCount ?? 0} nodes · ${stats?.nodesMissed ?? 0} missed`
                  : `${stats?.ringsHit ?? 0} hit / ${(stats?.ringsHit ?? 0) + (stats?.ringsMissed ?? 0)} total`}
            </span>
          </div>

          <div data-report-card className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[11px] text-zinc-400 uppercase">
              {isHand ? 'Pinch Reps' : isUpper ? 'Shoulder Reps' : 'Total Reps'}
            </span>
            <div className="font-mono-tabular mt-1 text-3xl font-semibold text-paper">
              {stats?.totalReps ?? 0}
            </div>
            <span className="font-mono-tabular text-xs text-zinc-400">
              {isHand
                ? 'Completed open → close → open'
                : isUpper
                  ? 'Neutral → target → neutral'
                  : `Left ${stats?.leftReps ?? 0} · Right ${stats?.rightReps ?? 0}`}
            </span>
          </div>

          <div data-report-card className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[11px] text-zinc-400 uppercase">
              Rep Consistency
            </span>
            <div className="font-display mt-1 text-xl font-semibold text-teal-bright">
              {summary.consistency.label}
            </div>
            <span className="font-mono-tabular text-xs text-zinc-400">
              σ = {summary.consistency.stdDev}s
            </span>
          </div>

          <div data-report-card className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[11px] text-zinc-400 uppercase">
              {isHand ? 'Peak Wrist Dev' : isUpper ? 'Pain Level' : 'Safety Alerts'}
            </span>
            <div
              className={`font-mono-tabular mt-1 text-3xl font-semibold ${
                isHand
                  ? 'text-teal-bright'
                  : isUpper
                    ? (session?.painLevel ?? stats?.painLevel ?? 0) >= 7
                      ? 'text-rose-400'
                      : (session?.painLevel ?? stats?.painLevel ?? 0) > 3
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    : (stats?.safetyAlerts ?? 0) > 0
                      ? 'text-rose-400'
                      : 'text-emerald-400'
              }`}
            >
              {isHand
                ? `${summary.maxRomYaw}°`
                : isUpper
                  ? `${session?.painLevel ?? stats?.painLevel ?? 0}/10`
                  : stats?.safetyAlerts ?? 0}
            </div>
            <span className="font-mono-tabular text-xs text-zinc-400">
              {isHand
                ? 'Max radial / ulnar tilt'
                : isUpper
                  ? 'Self-reported post-session check-in'
                  : '|Yaw|>70° · |Pitch|>50° · |Roll|>45°'}
            </span>
          </div>

          {isUpper && (
            <div data-report-card className="clinical-panel rounded-2xl p-4">
              <span className="font-mono-tabular text-[11px] text-zinc-400 uppercase">
                Safety Alerts
              </span>
              <div
                className={`font-mono-tabular mt-1 text-3xl font-semibold ${
                  (stats?.safetyAlerts ?? 0) > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {stats?.safetyAlerts ?? 0}
              </div>
              <span className="font-mono-tabular text-xs text-zinc-400">
                |Shoulder|&gt;160° or speed &gt;260°/s
              </span>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.6fr]">
          <section data-report-card className="clinical-panel flex flex-col gap-3 rounded-2xl p-5">
            <h3 className="print-dark-text font-display text-base font-semibold text-paper">
              Achieved Range of Motion (Min / Max)
            </h3>
            <div className="flex flex-col gap-2.5">
              {romRows.map((row) => (
                <div
                  key={row.label}
                  className="rounded-xl border border-white/8 bg-ink/80 p-3.5"
                >
                  <span className="text-xs font-medium text-zinc-300">{row.label}</span>
                  <div className="mt-2 flex items-center justify-between font-mono-tabular text-sm">
                    <span className="text-zinc-400">
                      MIN <strong className="text-paper">{row.min}</strong>
                    </span>
                    <span className="text-teal-bright">SPAN {row.span}</span>
                    <span className="text-zinc-400">
                      MAX <strong className="text-paper">{row.max}</strong>
                    </span>
                  </div>
                </div>
              ))}

              {isHand && rom?.curls && (
                <div className="rounded-xl border border-white/8 bg-ink/80 p-3.5">
                  <span className="text-xs font-medium text-zinc-300">
                    Peak Finger Flexion (%)
                  </span>
                  <div className="mt-2 grid grid-cols-5 gap-1.5 text-center font-mono-tabular text-[11px]">
                    {['thumb', 'index', 'middle', 'ring', 'pinky'].map((f) => (
                      <div key={f} className="rounded bg-white/5 px-1 py-1.5">
                        <span className="block text-[9px] text-zinc-400 uppercase">
                          {f.slice(0, 3)}
                        </span>
                        <strong className="text-teal-bright">
                          {Math.round(rom.curls[f]?.max ?? 0)}%
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section data-report-card className="clinical-panel flex flex-col gap-3 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="print-dark-text font-display text-base font-semibold text-paper">
                {isHand
                  ? 'Wrist & Pinch Kinematics (~10Hz)'
                  : isUpper
                    ? 'Upper-Limb Angle vs. Time (~10Hz)'
                    : 'Cervical Angle vs. Time (~10Hz)'}
              </h3>
              <span className="font-mono-tabular text-[11px] text-zinc-400">
                {samples.length} samples
              </span>
            </div>

            {chartData.length > 1 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="t"
                      stroke="#71717A"
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `${v}s`}
                    />
                    <YAxis stroke="#71717A" tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#121216',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line
                      type="monotone"
                      dataKey="yaw"
                      name={
                        isHand
                          ? 'Wrist Deviation (°)'
                          : isUpper
                            ? 'Shoulder Abduction (°)'
                            : 'Yaw (°)'
                      }
                      stroke="#14B8A6"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="pitch"
                      name={
                        isHand
                          ? 'Pinch Closure (%)'
                          : isUpper
                            ? 'Shoulder Flexion (°)'
                            : 'Pitch (°)'
                      }
                      stroke="#FFFFFF"
                      strokeWidth={1.75}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="roll"
                      name={
                        isHand
                          ? 'Index Curl (%)'
                          : isUpper
                            ? 'Elbow Flexion (°)'
                            : 'Roll (°)'
                      }
                      stroke="#F59E0B"
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-64 items-center justify-center rounded-xl border border-white/8 bg-ink/60 text-xs text-zinc-400">
                Play at least 1 second to record time-series kinematics data.
              </div>
            )}
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4 text-xs text-zinc-500">
          <p>Movement-tracking support tool, not a medical diagnosis.</p>
          <button
            type="button"
            onClick={onHome}
            className="no-print min-h-[44px] cursor-pointer rounded-lg border border-white/10 px-3 font-mono-tabular text-[11px] text-zinc-300 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            Back to Landing
          </button>
        </footer>
      </div>
    </div>
  );
};

export default Report;
