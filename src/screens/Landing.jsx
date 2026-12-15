import gsap from 'gsap';
import { useLayoutEffect, useRef } from 'react';
import { LEVEL_LIST } from '../game/levels';
import { UPPER_LIMB_LEVEL_LIST } from '../upperlimb/upperLimbLevels';

const MODULES = [
  {
    id: 'neck',
    title: 'Neck & Cervical',
    subtitle: '468-pt facial landmark tracking · Horizon Glider',
    status: 'Active',
    active: true,
  },
  {
    id: 'hand',
    title: 'Hand & Wrist',
    subtitle: '21-pt hand skeleton · Pinch Catch & Wrist Balance',
    status: 'Active',
    active: true,
  },
  {
    id: 'shoulder',
    title: 'Shoulder & Elbow',
    subtitle: '33-pt upper-limb pose tracking · Spatial reach nodes',
    status: 'Active',
    active: true,
  },
];

const HAND_MODES = [
  {
    id: 'pinch',
    name: 'Pinch Catch',
    badge: 'Dexterity',
    description: 'Move index cursor onto glowing teal targets and pinch to catch.',
    duration: 60,
  },
  {
    id: 'balance',
    name: 'Wrist Balance',
    badge: '±30° Dev',
    description: 'Tilt wrist left/right (radial & ulnar deviation) to hold ball in zone.',
    duration: 60,
  },
];

/**
 * Upgraded FLEXION 3D landing hub supporting Neck & Cervical and Hand & Wrist modules.
 */
const Landing = ({
  selectedModule,
  onSelectModule,
  selectedLevelId,
  onSelectLevel,
  selectedHandMode,
  onSelectHandMode,
  selectedUpperLevelId,
  onSelectUpperLevel,
  debugMode,
  onToggleDebug,
  demoMode,
  historyCount,
  onStart,
  onOpenHistory,
  onOpenSampleReport,
}) => {
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const ctx = gsap.context(() => {
      gsap.from('[data-landing-stagger]', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.06,
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      });

      gsap.to('[data-ambient-orb]', {
        y: -14,
        scale: 1.05,
        duration: 4.5,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="swiss-grid-bg relative min-h-screen overflow-hidden bg-ink text-paper">
      <div
        data-ambient-orb
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(13,148,136,0.18)_0%,rgba(10,10,10,0)_70%)] blur-2xl"
      />
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-10 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <header
          data-landing-stagger
          className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal/45 bg-teal/15">
              <span className="h-2.5 w-2.5 rounded-full bg-teal-bright" />
            </div>
            <div>
              <span className="font-display block text-lg font-bold tracking-[-0.03em] text-paper">
                FLEXION <span className="text-teal-bright">3D</span>
              </span>
              <span className="font-mono-tabular block text-[10px] tracking-[0.08em] text-zinc-400 uppercase">
                Neuro-Rehabilitation Suite
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {demoMode && (
              <button
                type="button"
                onClick={onOpenSampleReport}
                className="ease-expo min-h-[44px] cursor-pointer rounded-xl border border-teal-bright/45 bg-teal/15 px-3.5 font-mono-tabular text-xs font-medium text-teal-bright transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
              >
                Sample Report (Demo)
              </button>
            )}

            <button
              type="button"
              onClick={onOpenHistory}
              className="ease-expo min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-4 font-mono-tabular text-xs font-medium text-zinc-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal/50 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              History ({historyCount})
            </button>
          </div>
        </header>

        <main className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.15fr_1fr]">
          <section data-landing-stagger className="flex flex-col gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-teal/35 bg-teal/12 px-3 py-1 font-mono-tabular text-[11px] font-medium tracking-[0.08em] text-teal-bright uppercase">
                  Touchless NUI · Browser-Native
                </span>
                {demoMode && (
                  <span className="inline-flex items-center rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono-tabular text-[11px] font-medium text-amber-200 uppercase">
                    Demo Mode (?demo=1)
                  </span>
                )}
              </div>

              <h1 className="font-display mt-4 text-3xl font-bold tracking-[-0.04em] text-paper sm:text-5xl">
                FLEXION <span className="text-teal-bright">3D</span>
              </h1>
              <p className="mt-2 font-display text-lg font-medium text-zinc-200 sm:text-xl">
                AI-Powered Touchless 3D Neuro-Rehabilitation &amp; Physiotherapy Suite
              </p>
              <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-zinc-400 sm:text-base">
                Choose a rehabilitation module below. Perform guided cervical mobility, hand
                &amp; wrist dexterity, or shoulder &amp; elbow range exercises and export
                clinical Range of Motion reports.
              </p>
            </div>

            {/* Rehab Modules Card Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {MODULES.map((mod) => {
                const isSelected = selectedModule === mod.id;
                if (!mod.active) {
                  return (
                    <div
                      key={mod.id}
                      aria-disabled="true"
                      className="cursor-not-allowed rounded-2xl border border-white/8 bg-surface/50 p-4 opacity-65"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="rounded-md border border-white/12 bg-white/5 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold text-zinc-400 uppercase">
                          {mod.status}
                        </span>
                        <span className="font-mono-tabular text-[10px] text-zinc-500 uppercase">
                          {mod.badge}
                        </span>
                      </div>
                      <h2 className="font-display mt-3 text-sm font-semibold text-paper">
                        {mod.title}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                        {mod.subtitle}
                      </p>
                    </div>
                  );
                }

                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => onSelectModule(mod.id)}
                    className={`ease-expo flex min-h-[44px] cursor-pointer flex-col rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                      isSelected
                        ? 'border-teal-bright/70 bg-teal/15'
                        : 'border-white/12 bg-surface/85 hover:border-teal/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase ${
                          isSelected
                            ? 'border-teal-bright/50 bg-teal/25 text-teal-bright'
                            : 'border-white/15 bg-white/5 text-zinc-300'
                        }`}
                      >
                        {isSelected ? 'Selected' : mod.status}
                      </span>
                    </div>
                    <h2 className="font-display mt-3 text-sm font-semibold text-paper">
                      {mod.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {mod.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Debug mode switch */}
            <div className="clinical-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
              <div className="max-w-md">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-semibold text-paper">
                    Debug mode
                  </span>
                  <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono-tabular text-[10px] text-zinc-400 uppercase">
                    Mouse Simulation
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  {selectedModule === 'hand'
                    ? 'Simulate hand cursor (move), pinch (click), and wrist tilt (mouse wheel).'
                    : selectedModule === 'shoulder'
                      ? 'Simulate shoulder abduction (mouse Y) and elbow flexion (mouse X) when no webcam is connected.'
                      : 'Simulate head pitch, yaw, and roll with your mouse when no webcam is connected.'}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={debugMode}
                aria-label="Toggle Debug mode"
                onClick={onToggleDebug}
                className={`ease-expo flex min-h-[44px] min-w-[112px] cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 font-mono-tabular text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                  debugMode
                    ? 'border-teal-bright/60 bg-teal/20 text-teal-bright'
                    : 'border-white/12 bg-ink text-zinc-400 hover:text-paper'
                }`}
              >
                <span>{debugMode ? 'ON' : 'OFF'}</span>
                <span
                  className={`h-3 w-3 rounded-full ${
                    debugMode ? 'bg-teal-bright' : 'bg-zinc-600'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Right: Module Configuration + Start CTA */}
          <section
            data-landing-stagger
            className="clinical-panel flex flex-col gap-4 rounded-[24px] p-4"
          >
            <div className="px-1 pt-1">
              <span className="font-mono-tabular text-[11px] tracking-[0.12em] text-zinc-400 uppercase">
                {selectedModule === 'hand'
                  ? 'Hand & Wrist · Exercise Mode'
                  : selectedModule === 'shoulder'
                    ? 'Shoulder & Elbow · Therapy Level'
                    : 'Neck Module · Target Corridor'}
              </span>
              <h2 className="font-display mt-1 text-xl font-semibold text-paper">
                {selectedModule === 'hand'
                  ? 'Select Hand Therapy Mode'
                  : selectedModule === 'shoulder'
                    ? 'Select Shoulder & Elbow Level'
                    : 'Select Difficulty Level'}
              </h2>
            </div>

            {selectedModule === 'hand' ? (
              <div className="flex flex-col gap-2.5">
                {HAND_MODES.map((mode) => {
                  const selected = mode.id === selectedHandMode;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onSelectHandMode(mode.id)}
                      className={`ease-expo flex min-h-[44px] cursor-pointer flex-col gap-1.5 rounded-[14px] border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                        selected
                          ? 'border-teal-bright/70 bg-teal/15'
                          : 'border-white/8 bg-ink/85 hover:border-white/20'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-display text-base font-semibold text-paper">
                          {mode.name}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono-tabular text-xs font-semibold ${
                            selected
                              ? 'border-teal-bright/50 bg-teal/25 text-teal-bright'
                              : 'border-white/10 bg-white/5 text-zinc-300'
                          }`}
                        >
                          {mode.badge}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-400">
                        {mode.description}
                      </p>
                      <div className="mt-1 font-mono-tabular text-[11px] text-zinc-500">
                        {mode.duration}s session · 21-pt skeleton tracking
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : selectedModule === 'shoulder' ? (
              <div className="flex flex-col gap-2.5">
                {UPPER_LIMB_LEVEL_LIST.map((lvl) => {
                  const selected = lvl.id === selectedUpperLevelId;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => onSelectUpperLevel(lvl.id)}
                      className={`ease-expo flex min-h-[44px] cursor-pointer flex-col gap-1.5 rounded-[14px] border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                        selected
                          ? 'border-teal-bright/70 bg-teal/15'
                          : 'border-white/8 bg-ink/85 hover:border-white/20'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-display text-base font-semibold text-paper">
                          {lvl.name}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono-tabular text-xs font-semibold ${
                            selected
                              ? 'border-teal-bright/50 bg-teal/25 text-teal-bright'
                              : 'border-white/10 bg-white/5 text-zinc-300'
                          }`}
                        >
                          {lvl.badge}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-[10px] tracking-[0.08em] text-teal-bright uppercase">
                        {lvl.mode === 'elbow' ? 'Elbow Flexion' : 'Shoulder Abduction'}
                      </span>
                      <p className="text-xs leading-relaxed text-zinc-400">
                        {lvl.description}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono-tabular text-[11px] text-zinc-500">
                        <span>{lvl.nodeCount} nodes</span>
                        <span>{lvl.holdSec}s hold</span>
                        <span>{lvl.duration}s timer</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {LEVEL_LIST.map((lvl) => {
                  const selected = lvl.id === selectedLevelId;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => onSelectLevel(lvl.id)}
                      className={`ease-expo flex min-h-[44px] cursor-pointer flex-col gap-1.5 rounded-[14px] border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
                        selected
                          ? 'border-teal-bright/70 bg-teal/15'
                          : 'border-white/8 bg-ink/85 hover:border-white/20'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-display text-base font-semibold text-paper">
                          {lvl.name}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono-tabular text-xs font-semibold ${
                            selected
                              ? 'border-teal-bright/50 bg-teal/25 text-teal-bright'
                              : 'border-white/10 bg-white/5 text-zinc-300'
                          }`}
                        >
                          {lvl.badge}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-400">
                        {lvl.description}
                      </p>
                      <div className="mt-1 flex items-center gap-4 font-mono-tabular text-[11px] text-zinc-500">
                        <span>{lvl.duration}s timer</span>
                        <span>{lvl.ringCount} rings</span>
                        <span>{lvl.speed}u/s</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={onStart}
              className="ease-expo mt-1 flex min-h-[52px] w-full cursor-pointer items-center justify-between rounded-[14px] bg-teal px-5 text-sm font-semibold text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal-bright active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              <span className="font-display text-base">
                {selectedModule === 'hand'
                  ? 'Start Hand & Wrist Session'
                  : selectedModule === 'shoulder'
                    ? 'Start Shoulder & Elbow Session'
                    : 'Start Cervical Session'}
              </span>
              <span className="font-mono-tabular text-xs text-paper/95">→</span>
            </button>
          </section>
        </main>
      </div>
    </div>
  );
};

export default Landing;
