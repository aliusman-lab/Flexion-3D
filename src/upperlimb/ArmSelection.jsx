import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { getAngleLabel } from './upperLimbLevels';

const ArmCard = ({ side, selected, onSelect }) => {
  const isLeft = side === 'left';
  const label = isLeft ? 'Left arm' : 'Right arm';
  return (
    <button
      type="button"
      onClick={() => onSelect(side)}
      aria-pressed={selected}
      className={`ease-expo flex min-h-[44px] cursor-pointer flex-col gap-3 rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright ${
        selected
          ? 'border-teal-bright/70 bg-teal/15'
          : 'border-white/10 bg-surface/80 hover:border-teal/45'
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span className="font-display text-lg font-semibold text-white">{label}</span>
        <span
          className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase ${
            selected
              ? 'border-teal-bright/50 bg-teal/25 text-teal-bright'
              : 'border-white/12 bg-white/5 text-zinc-300'
          }`}
        >
          {selected ? 'Selected' : 'Choose'}
        </span>
      </div>

      <svg viewBox="0 0 120 80" className="h-20 w-full" aria-hidden="true">
        <circle cx="60" cy="20" r="7" fill="none" stroke="#3F3F46" strokeWidth="2" />
        <path d="M60 27V48" stroke="#3F3F46" strokeWidth="3" strokeLinecap="round" />
        <path d="M60 33H42M60 33H78" stroke="#3F3F46" strokeWidth="2" strokeLinecap="round" />
        {isLeft ? (
          <>
            <path d="M42 33L26 48L18 40" stroke="#14B8A6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="42" cy="33" r="4" fill="#14B8A6" />
            <circle cx="26" cy="48" r="4" fill="#14B8A6" />
            <circle cx="18" cy="40" r="4.5" fill="#FFFFFF" />
            <path d="M42 33L26 48" stroke="#14B8A6" strokeWidth="4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M78 33L94 48L102 40" stroke="#14B8A6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="78" cy="33" r="4" fill="#14B8A6" />
            <circle cx="94" cy="48" r="4" fill="#14B8A6" />
            <circle cx="102" cy="40" r="4.5" fill="#FFFFFF" />
            <path d="M78 33L94 48" stroke="#14B8A6" strokeWidth="4" strokeLinecap="round" />
          </>
        )}
        <path d={`M${isLeft ? 48 : 72} 48V64`} stroke="#3F3F46" strokeWidth="2" strokeLinecap="round" />
      </svg>

      <p className="text-xs leading-relaxed text-zinc-400">
        Track shoulder abduction, elbow flexion and the mirrored 3D avatar. The live
        camera preview is flipped like a mirror, so movement direction feels natural.
      </p>
    </button>
  );
};

/**
 * Arm selection step for the Shoulder & Elbow module.
 */
const ArmSelection = ({ arm = 'right', onSelectArm, onBack, onContinue, debugMode }) => {
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-arm-card]', {
        y: 16,
        opacity: 0,
        duration: 0.45,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="swiss-grid-bg relative min-h-screen bg-ink text-paper">
      <div className="grain-overlay fixed inset-0 z-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex max-w-5xl flex-col gap-7 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-4 font-mono-tabular text-xs text-zinc-200 transition-colors hover:border-white/25 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            ← Back
          </button>
          <span className="rounded-full border border-teal/40 bg-teal/15 px-3 py-1.5 font-mono-tabular text-[11px] text-teal-bright uppercase">
            Shoulder &amp; Elbow · {debugMode ? 'Debug Mode' : 'Pose Tracking'}
          </span>
        </header>

        <div>
          <span className="font-mono-tabular text-[11px] tracking-[0.12em] text-teal-bright uppercase">
            Upper-Limb Setup · Step 1 of 3
          </span>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Which arm are we treating?
          </h1>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-zinc-400">
            Select the arm you will exercise. Only this arm drives the 3D therapy avatar;
            the other side stays visible for stable pose tracking. You can change arms
            between sessions.
          </p>
        </div>

        <section data-arm-card className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ArmCard side="left" selected={arm === 'left'} onSelect={onSelectArm} />
          <ArmCard side="right" selected={arm === 'right'} onSelect={onSelectArm} />
        </section>

        <section className="clinical-panel flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-md">
            <span className="font-display text-sm font-semibold text-white">
              Selected: {arm === 'left' ? 'Left arm' : 'Right arm'}
            </span>
            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
              Next you will stand 1.5–2 m from the camera and calibrate with your arm relaxed
              by your side. {getAngleLabel({ mode: 'abduction' })} is tracked in the frontal plane.
            </p>
          </div>
          <button
            type="button"
            onClick={onContinue}
            className="ease-expo min-h-[48px] shrink-0 cursor-pointer rounded-xl bg-teal px-6 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:bg-teal-bright active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            Continue to Calibration →
          </button>
        </section>
      </div>
    </div>
  );
};

export default ArmSelection;
