import { useState } from 'react';

const PAIN_LABELS = [
  'No pain',
  'Very mild',
  'Mild',
  'Mild',
  'Uncomfortable',
  'Moderate',
  'Moderate',
  'Distracting',
  'Severe',
  'Very severe',
  'Worst imaginable',
];

function painTone(level) {
  if (level === 0) return 'text-emerald-400';
  if (level <= 3) return 'text-teal-bright';
  if (level <= 6) return 'text-amber-300';
  return 'text-rose-400';
}

/**
 * Post-exercise pain check-in (0–10) saved with the Upper-Limb session.
 */
const PainCheckIn = ({ session, onComplete, onHome, onOpenHistory }) => {
  const [pain, setPain] = useState(session?.painLevel ?? 0);

  const stats = session?.stats ?? {};
  const level = session?.level;

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink p-6 text-paper">
        <div className="clinical-panel max-w-md rounded-2xl p-6 text-center">
          <h2 className="font-display text-xl font-semibold">No session data</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Complete an upper-limb exercise to record a pain check-in.
          </p>
          <button
            type="button"
            onClick={onHome}
            className="mt-5 min-h-[44px] cursor-pointer rounded-xl bg-teal px-5 text-sm font-semibold text-white hover:bg-teal-bright"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const handleSave = () => {
    onComplete({
      ...session,
      painLevel: pain,
      stats: { ...stats, painLevel: pain },
    });
  };

  return (
    <div className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div>
            <span className="font-mono-tabular text-[11px] tracking-[0.1em] text-teal-bright uppercase">
              Shoulder &amp; Elbow · Post-Session Check-In
            </span>
            <h1 className="font-display mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              How did that feel?
            </h1>
          </div>
          <span className="rounded-full border border-teal/40 bg-teal/15 px-3 py-1.5 font-mono-tabular text-[11px] text-teal-bright uppercase">
            {level?.name} · {session.arm === 'left' ? 'Left arm' : 'Right arm'}
          </span>
        </header>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[10px] text-zinc-400 uppercase">Score</span>
            <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
              {stats.score ?? 0}
            </div>
          </div>
          <div className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[10px] text-zinc-400 uppercase">Accuracy</span>
            <div className="font-mono-tabular mt-1 text-2xl font-semibold text-teal-bright">
              {stats.accuracy ?? 0}%
            </div>
          </div>
          <div className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[10px] text-zinc-400 uppercase">Reps</span>
            <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
              {stats.totalReps ?? 0}
            </div>
          </div>
          <div className="clinical-panel rounded-2xl p-4">
            <span className="font-mono-tabular text-[10px] text-zinc-400 uppercase">Safety</span>
            <div
              className={`font-mono-tabular mt-1 text-2xl font-semibold ${
                (stats.safetyAlerts ?? 0) > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {stats.safetyAlerts ?? 0}
            </div>
          </div>
        </section>

        <section className="clinical-panel rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-sm font-semibold text-white">
              Pain level during the exercise
            </span>
            <span className={`font-mono-tabular text-2xl font-bold ${painTone(pain)}`}>
              {pain}/10
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-zinc-400">
            Move the slider to the highest discomfort you felt while exercising. This is stored
            with your session report for your clinician.
          </p>

          <input
            type="range"
            min="0"
            max="10"
            step="1"
            value={pain}
            onChange={(e) => setPain(Number(e.target.value))}
            aria-label="Pain level from 0 to 10"
            className="mt-5 h-3 w-full cursor-pointer accent-teal"
          />
          <div className="mt-1 flex justify-between font-mono-tabular text-[10px] text-zinc-500">
            <span>0 · No pain</span>
            <span>5 · Moderate</span>
            <span>10 · Worst imaginable</span>
          </div>

          <div className="mt-4 rounded-xl border border-white/8 bg-ink/80 px-4 py-3 text-sm">
            <span className="font-mono-tabular text-[10px] tracking-[0.08em] text-zinc-400 uppercase">
              Reported
            </span>
            <p className={`font-display mt-0.5 text-lg font-semibold ${painTone(pain)}`}>
              {PAIN_LABELS[pain]}
            </p>
            {pain >= 7 && (
              <p className="mt-1 text-xs leading-relaxed text-rose-200">
                High pain reported. Stop the exercise if pain persists and consult a clinician.
              </p>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onHome}
              className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-4 font-mono-tabular text-xs text-zinc-200 transition-colors hover:border-white/25 hover:text-white"
            >
              Discard session
            </button>
            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-4 font-mono-tabular text-xs text-zinc-200 transition-colors hover:border-white/25 hover:text-white"
              >
                History
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="ease-expo min-h-[52px] cursor-pointer rounded-xl bg-teal px-6 font-display text-base font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:bg-teal-bright active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            Save &amp; View Report →
          </button>
        </section>

        <p className="text-center font-mono-tabular text-[10px] text-zinc-500">
          Movement-tracking support tool, not a medical diagnosis.
        </p>
      </div>
    </div>
  );
};

export default PainCheckIn;
