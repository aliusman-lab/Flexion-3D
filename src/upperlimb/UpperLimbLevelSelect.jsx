import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  UPPER_LIMB_LEVEL_LIST,
  getAngleLabel,
  getArmLabel,
} from './upperLimbLevels';

/**
 * Level selection step (after calibration) for the Upper-Limb module.
 */
const UpperLimbLevelSelect = ({
  arm,
  levelId,
  onSelectLevel,
  onBack,
  onStart,
  debugMode,
}) => {
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-level-card]', {
        y: 14,
        opacity: 0,
        duration: 0.42,
        stagger: 0.06,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-4 font-mono-tabular text-xs text-zinc-200 transition-colors hover:border-white/25 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            ← Back to Calibration
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-teal/40 bg-teal/15 px-3 py-1.5 font-mono-tabular text-[11px] text-teal-bright uppercase">
              {getArmLabel(arm)} · Neutral zero active
            </span>
            <span className="rounded-full border border-white/12 bg-surface px-3 py-1.5 font-mono-tabular text-[11px] text-zinc-300 uppercase">
              {debugMode ? 'Debug' : 'Pose'}
            </span>
          </div>
        </header>

        <div>
          <span className="font-mono-tabular text-[11px] tracking-[0.12em] text-teal-bright uppercase">
            Step 3 of 3 · Therapy Level
          </span>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Select shoulder &amp; elbow intensity
          </h1>
          <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-zinc-400">
            Abduction levels raise the arm sideways toward glowing therapy nodes. Elbow
            Flexion keeps the arm low and bends the elbow toward nodes near the shoulder.
            Start comfortably and progress only within a pain-free range.
          </p>
        </div>

        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {UPPER_LIMB_LEVEL_LIST.map((lvl) => {
            const selected = lvl.id === levelId;
            return (
              <button
                key={lvl.id}
                type="button"
                data-level-card
                onClick={() => onSelectLevel(lvl.id)}
                aria-pressed={selected}
                className={`ease-expo flex cursor-pointer flex-col gap-2 rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                  selected
                    ? 'border-teal-bright/70 bg-teal/15'
                    : 'border-white/10 bg-surface/80 hover:border-teal/45'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-lg font-semibold text-white">
                    {lvl.name}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[11px] font-semibold ${
                      selected
                        ? 'border-teal-bright/50 bg-teal/25 text-teal-bright'
                        : 'border-white/12 bg-white/5 text-zinc-300'
                    }`}
                  >
                    {lvl.badge}
                  </span>
                </div>

                <span className="font-mono-tabular text-[10px] tracking-[0.08em] text-teal-bright uppercase">
                  {getAngleLabel(lvl)} · {lvl.mode === 'elbow' ? 'bend elbow' : 'side raise'}
                </span>

                <p className="text-xs leading-relaxed text-zinc-400">{lvl.description}</p>

                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular text-[11px] text-zinc-500">
                  <span>{lvl.nodeCount} nodes</span>
                  <span>{lvl.holdSec}s hold</span>
                  <span>{lvl.duration}s timer</span>
                  <span>targets {lvl.targetAngles.join('° / ')}°</span>
                </div>
              </button>
            );
          })}
        </section>

        <section className="clinical-panel flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <span className="font-display text-sm font-semibold text-white">
              Safety first
            </span>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              The session pauses nodes and warns you if shoulder angle exceeds 160° or movement
              speed becomes unsafe. Front-raise angles are less accurate than side-raise because
              a single camera cannot measure depth precisely.
            </p>
          </div>
          <button
            type="button"
            onClick={onStart}
            className="ease-expo min-h-[52px] shrink-0 cursor-pointer rounded-xl bg-teal px-6 font-display text-base font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:bg-teal-bright active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            Start Upper-Limb Exercise →
          </button>
        </section>
      </div>
    </div>
  );
};

export default UpperLimbLevelSelect;
