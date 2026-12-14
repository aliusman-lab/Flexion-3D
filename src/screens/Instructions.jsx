import gsap from 'gsap';
import { useLayoutEffect, useRef, useState } from 'react';

const NECK_STEPS = [
  {
    number: '01',
    title: 'Sit 50cm from the camera',
    detail:
      'Position your laptop or phone at eye level roughly an arm’s length away with neutral upright posture.',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="h-10 w-10 text-teal-bright">
        <rect x="6" y="10" width="22" height="16" rx="3" stroke="currentColor" strokeWidth="1.75" />
        <path d="M13 30H21" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        <circle cx="38" cy="18" r="4.5" stroke="#FFFFFF" strokeWidth="1.75" />
        <path
          d="M31 33C31 28.5 34.1 25.5 38 25.5C41.9 25.5 45 28.5 45 33"
          stroke="#FFFFFF"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path d="M28 18H32" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2" />
      </svg>
    ),
  },
  {
    number: '02',
    title: 'Good front lighting, face fully visible',
    detail:
      'Avoid strong backlighting behind you so MediaPipe can lock all 468 facial landmarks cleanly.',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="h-10 w-10 text-teal-bright">
        <circle cx="24" cy="24" r="9" stroke="#FFFFFF" strokeWidth="1.75" />
        <path
          d="M24 6V10M24 38V42M6 24H10M38 24H42M11.3 11.3L14.1 14.1M33.9 33.9L36.7 36.7M36.7 11.3L33.9 14.1M14.1 33.9L11.3 36.7"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    number: '03',
    title: 'Move slowly, stop if you feel pain',
    detail:
      'Perform smooth, controlled neck rotations. Never force end-range movement if you experience discomfort.',
    icon: (
      <svg viewBox="0 0 48 48" fill="none" className="h-10 w-10 text-teal-bright">
        <path
          d="M24 41C33.389 41 41 33.389 41 24C41 14.611 33.389 7 24 7C14.611 7 7 14.611 7 24C7 33.389 14.611 41 24 41Z"
          stroke="currentColor"
          strokeWidth="1.75"
        />
        <path
          d="M24 15V25M24 31.5H24.02"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
];

const HAND_STEPS = [
  {
    number: '01',
    title: 'Hold palm 50cm facing the camera',
    detail:
      'Keep your open palm facing the front camera so all 21 hand landmarks stay clearly inside the frame.',
    icon: NECK_STEPS[0].icon,
  },
  {
    number: '02',
    title: 'Good front lighting, hand clearly visible',
    detail:
      'Use an uncluttered background and even front lighting so pinch and radial/ulnar tilt stay stable.',
    icon: NECK_STEPS[1].icon,
  },
  {
    number: '03',
    title: 'Move slowly, stop if you feel pain',
    detail:
      'Pinch gently and tilt your wrist smoothly side-to-side without straining joints.',
    icon: NECK_STEPS[2].icon,
  },
];

const SHOULDER_STEPS = [
  {
    number: '01',
    title: 'Stand 1.5–2 m from the camera',
    detail:
      'Step back so your whole upper body and both arms stay inside the frame. Face the camera with a relaxed, upright posture.',
    icon: NECK_STEPS[0].icon,
  },
  {
    number: '02',
    title: 'Plain background, good front light',
    detail:
      'Use an uncluttered wall and even lighting. Keep both shoulders visible so the 33-point pose model can track your arm reliably.',
    icon: NECK_STEPS[1].icon,
  },
  {
    number: '03',
    title: 'Move slowly, stop if you feel pain',
    detail:
      'Raise the selected arm smoothly and hold only within a comfortable range. Front-raise (flexion) angles are less accurate than side-raise because a single camera cannot measure depth precisely.',
    icon: NECK_STEPS[2].icon,
  },
];

/**
 * Pre-session patient safety & setup checklist for Neck, Hand & Wrist, and
 * Shoulder & Elbow modules.
 */
const Instructions = ({ module = 'neck', debugMode, level, onBack, onContinue }) => {
  const [understood, setUnderstood] = useState(false);
  const rootRef = useRef(null);
  const isHand = module === 'hand';
  const isShoulder = module === 'shoulder';
  const steps = isHand ? HAND_STEPS : isShoulder ? SHOULDER_STEPS : NECK_STEPS;

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('[data-step-card]', {
        y: 16,
        opacity: 0,
        duration: 0.5,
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

      <div className="relative z-10 mx-auto flex max-w-4xl flex-col gap-7 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] cursor-pointer rounded-xl border border-white/12 bg-surface px-4 font-mono-tabular text-xs text-zinc-200 transition-colors hover:border-white/25 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            ← Back
          </button>

          <span className="rounded-full border border-teal/40 bg-teal/15 px-3 py-1.5 font-mono-tabular text-[11px] text-teal-bright uppercase">
            {isHand
              ? 'Hand & Wrist'
              : isShoulder
                ? 'Shoulder & Elbow'
                : `${level.name} (${level.badge})`}{' '}
            · {debugMode ? 'Debug Mode' : 'Camera Setup'}
          </span>
        </header>

        <div>
          <span className="font-mono-tabular text-[11px] tracking-[0.12em] text-teal-bright uppercase">
            Pre-Session Safety Checklist
          </span>
          <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-paper sm:text-4xl">
            Prepare your therapy space
          </h1>
          <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-zinc-400">
            {isHand
              ? 'Review these setup steps before starting your Hand & Wrist exercise.'
              : isShoulder
                ? 'Review these setup steps before selecting your arm and calibrating your neutral pose.'
                : 'Review these three setup steps before calibrating your neutral cervical posture.'}
          </p>
        </div>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <article
              key={step.number}
              data-step-card
              className="clinical-panel flex flex-col gap-4 rounded-2xl p-5"
            >
              <div className="flex items-center justify-between">
                {step.icon}
                <span className="font-mono-tabular text-xs font-semibold text-zinc-500">
                  STEP {step.number}
                </span>
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-paper">
                  {step.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {step.detail}
                </p>
              </div>
            </article>
          ))}
        </section>

        {isHand && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-200">
            <strong className="font-mono-tabular uppercase">Tracking Note:</strong> Wrist
            flexion/extension (bending forward or backward toward the camera) is{' '}
            <strong>not tracked</strong> due to monocular camera depth limitations. This module
            tracks pinch distance, finger curl, and left/right wrist radial/ulnar deviation.
          </div>
        )}

        {isShoulder && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-200">
            <strong className="font-mono-tabular uppercase">Tracking Note:</strong> Side-raise
            (shoulder abduction) is the most reliable angle. Forward-raise (shoulder flexion) is
            labeled <strong>lower accuracy</strong> because a single front camera cannot measure
            depth precisely. Move slowly and stay within a pain-free range.
          </div>
        )}

        <section className="clinical-panel flex flex-col gap-5 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 select-none">
            <input
              type="checkbox"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
              className="h-5 w-5 cursor-pointer rounded border-white/25 bg-ink accent-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            />
            <span className="text-sm font-medium text-paper">
              I understand — proceed safely within comfortable range
            </span>
          </label>

          <button
            type="button"
            disabled={!understood}
            onClick={onContinue}
            className="ease-expo min-h-[48px] shrink-0 cursor-pointer rounded-xl bg-teal px-6 text-sm font-semibold text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:bg-teal-bright active:scale-[0.985] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 disabled:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
          >
            {isHand
              ? 'Start Hand Exercise →'
              : isShoulder
                ? 'Continue to Arm Selection →'
                : 'Continue to Calibration →'}
          </button>
        </section>
      </div>
    </div>
  );
};

export default Instructions;
