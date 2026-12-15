import { useState } from 'react';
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
import { computeSessionSummary } from '../utils/report';

/**
 * Session history log with Recharts ROM progress chart across sessions
 * and safe confirmation-guarded Delete All.
 */
const History = ({ sessions, onDeleteAll, onSelectReport, onHome }) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Oldest -> newest for longitudinal progress chart (cervical/hand only;
  // shoulder sessions get their dedicated chart below).
  const progressData = [...sessions]
    .filter((s) => s?.module !== 'upperlimb')
    .reverse()
    .map((s, idx) => {
      const maxYaw = Math.max(
        Math.abs(s?.rom?.min?.yaw ?? 0),
        Math.abs(s?.rom?.max?.yaw ?? 0)
      );
      const maxPitch = Math.max(
        Math.abs(s?.rom?.min?.pitch ?? 0),
        Math.abs(s?.rom?.max?.pitch ?? 0)
      );
      return {
        label: `#${idx + 1}`,
        maxYaw: Number(maxYaw.toFixed(1)),
        maxPitch: Number(maxPitch.toFixed(1)),
        accuracy: s?.stats?.accuracy ?? 0,
      };
    });

  // Dedicated shoulder-abduction progression (kept separate so neck/hand
  // sessions cannot distort the upper-limb trend).
  const upperProgress = [...sessions]
    .filter((s) => s?.module === 'upperlimb')
    .reverse()
    .map((s, idx) => {
      const maxShoulder = Math.max(
        Math.abs(s?.rom?.min?.abduction ?? 0),
        Math.abs(s?.rom?.max?.abduction ?? 0)
      );
      return {
        label: `U#${idx + 1}`,
        maxShoulder: Number(maxShoulder.toFixed(1)),
        accuracy: s?.stats?.accuracy ?? 0,
        pain: s?.painLevel ?? s?.stats?.painLevel ?? 0,
      };
    });

  return (
    <div className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div>
            <span className="font-mono-tabular text-[11px] tracking-[0.1em] text-teal-bright uppercase">
              FLEXION 3D · Longitudinal Progress
            </span>
            <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-paper sm:text-3xl">
              Session History ({sessions.length})
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {sessions.length > 0 && !confirmDelete && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] cursor-pointer rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 font-mono-tabular text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
              >
                Delete All
              </button>
            )}

            {confirmDelete && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-1.5">
                <span className="text-xs text-rose-200">Clear all sessions?</span>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteAll();
                    setConfirmDelete(false);
                  }}
                  className="min-h-[36px] cursor-pointer rounded-lg bg-rose-600 px-3 text-xs font-semibold text-paper hover:bg-rose-500"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[36px] cursor-pointer rounded-lg border border-white/15 px-3 text-xs text-zinc-200 hover:bg-white/10"
                >
                  Cancel
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onHome}
              className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-5 text-xs font-semibold text-paper transition-colors hover:bg-teal-bright"
            >
              New Session
            </button>
          </div>
        </header>

        {/* Cross-session Max ROM progress chart */}
        {progressData.length > 0 && (
          <section className="clinical-panel rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-paper">
                Max ROM Progression Across Sessions
              </h2>
              <span className="font-mono-tabular text-xs text-zinc-400">
                Degrees (°) &amp; Accuracy (%)
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={progressData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#71717A" tick={{ fontSize: 11 }} />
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
                    dataKey="maxYaw"
                    name="Max Yaw ROM (°)"
                    stroke="#14B8A6"
                    strokeWidth={2.2}
                    dot={{ r: 3.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="maxPitch"
                    name="Max Pitch ROM (°)"
                    stroke="#FFFFFF"
                    strokeWidth={1.8}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="accuracy"
                    name="Accuracy (%)"
                    stroke="#F59E0B"
                    strokeWidth={1.5}
                    dot={{ r: 2.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Dedicated Shoulder & Elbow max-ROM progression */}
        {upperProgress.length > 0 && (
          <section className="clinical-panel rounded-2xl p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <svg viewBox="0 0 24 24" className="h-5 w-5 text-teal-bright" fill="none" aria-hidden="true">
                  <circle cx="12" cy="4.5" r="2.2" stroke="currentColor" strokeWidth="1.7" />
                  <path d="M12 7v6M12 9l5 3M12 9l-5 3M12 13l-4 6M12 13l4 6M17 12l3 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
                <h2 className="font-display text-base font-semibold text-paper">
                  Shoulder &amp; Elbow · Max ROM Progression
                </h2>
              </div>
              <span className="font-mono-tabular text-xs text-zinc-400">
                Max shoulder abduction (°) &amp; node accuracy (%)
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={upperProgress} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
                  <XAxis dataKey="label" stroke="#71717A" tick={{ fontSize: 11 }} />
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
                    dataKey="maxShoulder"
                    name="Max Shoulder ROM (°)"
                    stroke="#14B8A6"
                    strokeWidth={2.2}
                    dot={{ r: 3.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="accuracy"
                    name="Node Accuracy (%)"
                    stroke="#F59E0B"
                    strokeWidth={1.5}
                    dot={{ r: 2.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Session cards */}
        {sessions.length === 0 ? (
          <section className="clinical-panel rounded-2xl p-10 text-center">
            <h2 className="font-display text-lg font-semibold text-paper">
              No saved sessions yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
              Complete a Horizon Glider exercise session (using webcam or Debug mode) to
              record your cervical Range of Motion history.
            </p>
            <button
              type="button"
              onClick={onHome}
              className="mt-5 min-h-[44px] cursor-pointer rounded-xl bg-teal px-5 text-sm font-semibold text-paper hover:bg-teal-bright"
            >
              Go to Landing
            </button>
          </section>
        ) : (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {sessions.map((session) => {
              const summary = computeSessionSummary(session);
              return (
                <article
                  key={session.id}
                  className="clinical-panel flex flex-col justify-between gap-4 rounded-2xl p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-semibold text-paper">
                          {session.module === 'upperlimb' && (
                            <svg viewBox="0 0 24 24" className="mr-1.5 inline h-4 w-4 text-teal-bright" fill="none" aria-hidden="true">
                              <circle cx="12" cy="4.5" r="2.2" stroke="currentColor" strokeWidth="1.7" />
                              <path d="M12 7v6M12 9l5 3M12 9l-5 3M12 13l-4 6M12 13l4 6M17 12l3 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                            </svg>
                          )}
                          {session.level?.name} ({session.level?.badge})
                        </span>
                        <span className="rounded-md border border-white/12 bg-white/5 px-2 py-0.5 font-mono-tabular text-[10px] text-zinc-300 uppercase">
                          {session.module === 'hand'
                            ? 'Hand'
                            : session.module === 'upperlimb'
                              ? 'Shoulder'
                              : 'Neck'}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase ${
                            summary.isGood
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {summary.verdict}
                        </span>
                      </div>
                      <p className="mt-1 font-mono-tabular text-[11px] text-zinc-400">
                        {new Date(session.date).toLocaleString()} ·{' '}
                        {session.debugMode ? 'Debug' : 'Webcam'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectReport(session)}
                      className="min-h-[38px] cursor-pointer rounded-lg border border-white/12 bg-white/5 px-3 font-mono-tabular text-[11px] text-teal-bright hover:border-teal/50 hover:bg-teal/15"
                    >
                      View Report
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2 border-t border-white/8 pt-3 font-mono-tabular text-xs">
                    <div>
                      <span className="block text-[10px] text-zinc-500 uppercase">Score</span>
                      <strong className="text-paper">{session.stats?.score ?? 0}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-zinc-500 uppercase">Accuracy</span>
                      <strong className="text-teal-bright">{session.stats?.accuracy ?? 0}%</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-zinc-500 uppercase">Reps</span>
                      <strong className="text-paper">{session.stats?.totalReps ?? 0}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-zinc-500 uppercase">
                        {session.module === 'hand'
                          ? 'Max Wrist'
                          : session.module === 'upperlimb'
                            ? 'Max Shoulder'
                            : 'Max Yaw'}
                      </span>
                      <strong className="text-paper">{summary.maxRomYaw}°</strong>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
};

export default History;
