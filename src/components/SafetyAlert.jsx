/**
 * Full-screen high-contrast safety warning when cervical angles exceed
 * safe clinical limits (|yaw| > 70, |pitch| > 50, |roll| > 45).
 */
const SafetyAlert = ({ isUnsafe, reasons = [] }) => {
  if (!isUnsafe) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed inset-0 z-50 flex items-center justify-center bg-rose-950/82 p-6 backdrop-blur-md"
    >
      <div className="max-w-lg rounded-[24px] border border-rose-400/50 bg-[#14070A]/95 p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-rose-400/50 bg-rose-500/20">
          <span className="h-3.5 w-3.5 animate-ping rounded-full bg-rose-400" />
        </div>

        <span className="font-mono-tabular text-xs font-semibold tracking-[0.14em] text-rose-300 uppercase">
          Cervical Safety Interlock · Spawning Paused
        </span>

        <h2 className="font-display mt-2 text-2xl font-bold tracking-tight text-paper sm:text-3xl">
          Move slowly - unsafe angle
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-rose-100/85">
          Ease your head smoothly back toward neutral posture. Ring spawning will
          resume automatically once all axes return inside safe limits.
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

export default SafetyAlert;
