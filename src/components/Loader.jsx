/**
 * Branded MediaPipe AI Engine loading & retry overlay.
 */
const Loader = ({
  message = 'Loading AI engine...',
  subtext = 'Preparing 468-point facial landmark runtime',
  error = null,
  onRetry,
  onSwitchDebug,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-ink/92 p-6 text-center backdrop-blur-md"
    >
      {/* Branded horizon ring */}
      <div className="relative flex h-14 w-14 items-center justify-center">
        <span
          className={`absolute inset-0 rounded-full border-2 ${
            error
              ? 'border-rose-500/40'
              : 'animate-spin border-teal-bright/30 border-t-teal-bright'
          }`}
        />
        <span
          className={`h-3 w-3 rounded-full ${error ? 'bg-rose-400' : 'bg-teal-bright'}`}
        />
      </div>

      <span className="font-mono-tabular mt-4 text-[11px] tracking-[0.14em] text-teal-bright uppercase">
        FLEXION 3D · MediaPipe Vision
      </span>

      <h3 className="font-display mt-1 text-lg font-semibold text-paper">
        {error ? 'AI engine failed to load' : message}
      </h3>

      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-400">
        {error || subtext}
      </p>

      {error && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] cursor-pointer rounded-xl bg-teal px-5 text-sm font-semibold text-paper transition-colors hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              Retry AI Engine
            </button>
          )}
          {onSwitchDebug && (
            <button
              type="button"
              onClick={onSwitchDebug}
              className="min-h-[44px] cursor-pointer rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              Switch to Debug Mode
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default Loader;
