import {
  CERVICAL_ROM_LIMITS,
  evaluateAxisSafety,
  formatAngle,
} from '../utils/angleMath';

const AXES = ['pitch', 'yaw', 'roll'];

function getDirectionLabel(axis, value) {
  if (Math.abs(value) < 1.5) return 'NEUTRAL';
  const limits = CERVICAL_ROM_LIMITS[axis];
  return value > 0 ? limits.posDir.toUpperCase() : limits.negDir.toUpperCase();
}

/**
 * Live SVG cervical attitude horizon driven by calibrated Pitch, Yaw, and Roll.
 */
const AttitudeReticle = ({ pitch, yaw, roll, safetyStatus }) => {
  const clampedPitch = Math.max(-45, Math.min(45, pitch));
  const clampedYaw = Math.max(-60, Math.min(60, yaw));
  const clampedRoll = Math.max(-45, Math.min(45, roll));

  const pitchShift = -(clampedPitch / 45) * 18;
  const yawShift = (clampedYaw / 60) * 18;

  const lineStroke =
    safetyStatus === 'alert'
      ? '#FB7185'
      : safetyStatus === 'caution'
        ? '#FBBF24'
        : '#14B8A6';

  return (
    <div
      className="relative h-16 w-16 shrink-0 rounded-full border border-white/12 bg-ink"
      aria-label="Live cervical attitude horizon"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <clipPath id="attitude-clip">
            <circle cx="50" cy="50" r="42" />
          </clipPath>
        </defs>
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1"
        />
        <line x1="50" y1="4" x2="50" y2="10" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
        <line x1="4" y1="50" x2="10" y2="50" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <line x1="90" y1="50" x2="96" y2="50" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />

        <g clipPath="url(#attitude-clip)">
          <g
            transform={`translate(${yawShift.toFixed(1)}, ${pitchShift.toFixed(1)}) rotate(${clampedRoll.toFixed(1)}, 50, 50)`}
          >
            <rect x="-10" y="50" width="120" height="70" fill="rgba(13, 148, 136, 0.1)" />
            <line
              x1="-10"
              y1="50"
              x2="110"
              y2="50"
              stroke={lineStroke}
              strokeWidth="1.75"
            />
            <line
              x1="34"
              y1="36"
              x2="66"
              y2="36"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1"
            />
            <line
              x1="34"
              y1="64"
              x2="66"
              y2="64"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1"
            />
          </g>
        </g>

        <circle cx="50" cy="50" r="2.8" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
        <line x1="38" y1="50" x2="45" y2="50" stroke="#FFFFFF" strokeWidth="1.4" />
        <line x1="55" y1="50" x2="62" y2="50" stroke="#FFFFFF" strokeWidth="1.4" />
      </svg>
    </div>
  );
};

/**
 * Dark clinical telemetry HUD displaying smoothed Pitch/Yaw/Roll angles
 * in large teal monospace numerals with Min/Max Range of Motion below each.
 */
const AngleHUD = ({
  pitch,
  yaw,
  roll,
  min,
  max,
  safety,
  isCalibrated,
  onResetStats,
  onClearCalibration,
}) => {
  const values = { pitch, yaw, roll };

  return (
    /* Concentric outer shell: outerRadius (24px) = innerRadius (12px) + padding (12px) */
    <section
      aria-label="Head orientation telemetry"
      className="clinical-panel flex flex-col gap-3 rounded-[24px] p-3"
    >
      {/* Header + live attitude horizon */}
      <div className="flex items-center justify-between gap-3 px-2 pt-1 pb-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular text-[11px] tracking-[0.12em] text-zinc-400 uppercase">
              Cervical ROM
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono-tabular text-[10px] ${
                isCalibrated
                  ? 'border-teal/40 bg-teal/15 text-teal-bright'
                  : 'border-white/10 bg-white/5 text-zinc-400'
              }`}
            >
              {isCalibrated ? 'CALIBRATED 0°' : 'RAW POSE'}
            </span>
          </div>
          <h2 className="font-display mt-1 text-lg font-semibold tracking-tight text-paper">
            Head Orientation
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onResetStats}
              title="Reset Min/Max Range of Motion (Shortcut: R)"
              className="ease-expo min-h-[36px] cursor-pointer rounded-lg border border-white/10 bg-white/5 px-3 font-mono-tabular text-[11px] font-medium text-zinc-300 transition-colors duration-200 hover:border-white/20 hover:bg-white/10 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              Reset Min/Max
            </button>
            {isCalibrated && (
              <button
                type="button"
                onClick={onClearCalibration}
                title="Clear neutral offset (Shortcut: Esc)"
                className="ease-expo min-h-[36px] cursor-pointer rounded-lg border border-white/10 bg-transparent px-3 font-mono-tabular text-[11px] font-medium text-zinc-400 transition-colors duration-200 hover:border-white/20 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
              >
                Zero Raw
              </button>
            )}
          </div>
        </div>

        <AttitudeReticle
          pitch={pitch}
          yaw={yaw}
          roll={roll}
          safetyStatus={safety?.status}
        />
      </div>

      {/* Real-time unsafe angle alert */}
      {safety?.status !== 'safe' && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-[12px] border px-3.5 py-2.5 text-xs ${
            safety.status === 'alert'
              ? 'border-rose-500/40 bg-rose-500/12 text-rose-200'
              : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
          }`}
        >
          <span className="font-mono-tabular font-semibold uppercase">
            {safety.status === 'alert' ? 'Unsafe Cervical Angle' : 'End-Range Caution'}:
          </span>{' '}
          {safety.flaggedAxes.join(' & ')} — ease smoothly back toward neutral.
        </div>
      )}

      {/* Three axis telemetry modules (inner radius 12px) */}
      <div className="flex flex-col gap-2.5">
        {AXES.map((axis) => {
          const limits = CERVICAL_ROM_LIMITS[axis];
          const val = values[axis] ?? 0;
          const axisMin = min?.[axis] ?? 0;
          const axisMax = max?.[axis] ?? 0;
          const axisSafety = evaluateAxisSafety(axis, val);
          const dir = getDirectionLabel(axis, val);

          const scale = limits.scaleMax;
          const toPct = (deg) =>
            Math.max(0, Math.min(100, ((deg + scale) / (2 * scale)) * 100));
          const needlePct = toPct(val);
          const minPct = toPct(axisMin);
          const maxPct = toPct(axisMax);
          const span = Math.max(0, axisMax - axisMin);

          const angleColor =
            axisSafety === 'alert'
              ? 'text-rose-400'
              : axisSafety === 'caution'
                ? 'text-amber-300'
                : 'text-teal-bright';

          return (
            <div
              key={axis}
              className="rounded-[12px] border border-white/8 bg-ink/90 p-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-sm font-semibold text-paper">
                    {limits.label}
                  </span>
                  <span className="text-xs text-zinc-500">{limits.clinical}</span>
                </div>
                <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono-tabular text-[10px] tracking-wider text-zinc-300">
                  {dir}
                </span>
              </div>

              <div className="mt-1.5 flex items-baseline justify-between gap-3">
                <span
                  className={`font-mono-tabular text-4xl font-semibold tracking-tight ${angleColor}`}
                >
                  {formatAngle(val, 1)}
                </span>
                <span className="font-mono-tabular text-[11px] text-zinc-500">
                  LIMIT ±{limits.alert}°
                </span>
              </div>

              {/* Bi-directional ROM span gauge */}
              <div className="relative mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  className="absolute inset-y-0 bg-teal/35"
                  style={{
                    left: `${minPct}%`,
                    width: `${Math.max(1.5, maxPct - minPct)}%`,
                  }}
                />
                <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/30" />
                <div
                  className={`absolute inset-y-0 w-1.5 -translate-x-1/2 rounded-full ${
                    axisSafety === 'alert'
                      ? 'bg-rose-400'
                      : axisSafety === 'caution'
                        ? 'bg-amber-400'
                        : 'bg-teal-bright'
                  }`}
                  style={{ left: `${needlePct}%` }}
                />
              </div>

              {/* Min / Span / Max below each angle */}
              <div className="mt-2.5 flex items-center justify-between font-mono-tabular text-xs text-zinc-400">
                <span>
                  MIN <strong className="font-medium text-paper">{formatAngle(axisMin, 1)}</strong>
                </span>
                <span className="text-zinc-500">
                  SPAN <strong className="font-medium text-teal-bright">{span.toFixed(1)}°</strong>
                </span>
                <span>
                  MAX <strong className="font-medium text-paper">{formatAngle(axisMax, 1)}</strong>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default AngleHUD;
