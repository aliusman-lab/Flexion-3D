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
 * Post-exercise clinical ROM summary report with GSAP score count-up,
 * Recharts angle-vs-time chart, rep consistency scoring, and PDF print styling.
 */
const Report = ({ session, onPlayAgain, onOpenHistory, onHome }) => {
  const rootRef = useRef(null);
  const scoreRef = useRef(null);

  const targetScore = session?.stats?.score ?? 0;

  // GSAP entrance stagger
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

  // GSAP score count-up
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
            Complete an exercise session to generate your cervical ROM report.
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

  const summary = computeSessionSummary(session);
  const { rom, stats, level, samples = [] } = session;

  const chartData =
    samples.length > 240
      ? samples.filter((_, i) => i % Math.ceil(samples.length / 240) === 0)
      : samples;

  const romRows = [
    { label: 'Pitch (Flexion / Extension)', min: rom?.min?.pitch ?? 0, max: rom?.max?.pitch ?? 0 },
    { label: 'Yaw (Left / Right Rotation)', min: rom?.min?.yaw ?? 0, max: rom?.max?.yaw ?? 0 },
    { label: 'Roll (Lateral Tilt)', min: rom?.min?.roll ?? 0, max: rom?.max?.roll ?? 0 },
  ];

  return (
    <div ref={rootRef} className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div>
            <span className="font-mono-tabular text-[11px] tracking-[0.1em] text-teal-bright uppercase">
              FLEXION 3D · Post-Session Report
            </span>
            <h1 className="print-dark-text font-display mt-1 text-2xl font-bold tracking-tight text-paper sm:text-3xl">
              {level?.name} ({level?.badge}) Summary
            </h1>
            <p className="mt-0.5 font-mono-tabular text-xs text-zinc-400">
              {new Date(session.date).toLocaleString()} ·{' '}
              {session.debugMode ? 'Debug Mouse Simulation' : '468-Pt Camera Tracking'}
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

        {/* Verdict Summary Banner */}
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

        {/* Key Clinical KPI Row */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div data-report-card className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[11px] text-zinc-400 uppercase">
              Ring Accuracy
            </span>
            <div className="font-mono-tabular mt-1 text-3xl font-semibold text-teal-bright">
              {stats?.accuracy ?? 0}%
            </div>
            <span className="font-mono-tabular text-xs text-zinc-400">
              {stats?.ringsHit ?? 0} hit / {(stats?.ringsHit ?? 0) + (stats?.ringsMissed ?? 0)} total
            </span>
          </div>

          <div data-report-card className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[11px] text-zinc-400 uppercase">
              Total Reps
            </span>
            <div className="font-mono-tabular mt-1 text-3xl font-semibold text-paper">
              {stats?.totalReps ?? 0}
            </div>
            <span className="font-mono-tabular text-xs text-zinc-400">
              Left {stats?.leftReps ?? 0} · Right {stats?.rightReps ?? 0}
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
              |Yaw|&gt;70° · |Pitch|&gt;50° · |Roll|&gt;45°
            </span>
          </div>
        </section>

        {/* Min/Max ROM + Angle vs Time Chart */}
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
                      MIN <strong className="text-paper">{formatAngle(row.min, 1)}</strong>
                    </span>
                    <span className="text-teal-bright">
                      SPAN {(row.max - row.min).toFixed(1)}°
                    </span>
                    <span className="text-zinc-400">
                      MAX <strong className="text-paper">{formatAngle(row.max, 1)}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section data-report-card className="clinical-panel flex flex-col gap-3 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="print-dark-text font-display text-base font-semibold text-paper">
                Cervical Angle vs. Time (~10Hz)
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
                    <YAxis
                      stroke="#71717A"
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v) => `${v}°`}
                    />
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
                      name="Yaw (°)"
                      stroke="#14B8A6"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="pitch"
                      name="Pitch (°)"
                      stroke="#FFFFFF"
                      strokeWidth={1.75}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="roll"
                      name="Roll (°)"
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
                Play at least 1 second in Exercise mode to record angle time-series data.
              </div>
            )}
          </section>
        </div>

        {/* Footer disclaimer */}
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
