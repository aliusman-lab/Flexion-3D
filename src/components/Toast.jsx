/**
 * Dismissible floating clinical notification toast with optional action CTA.
 */
const Toast = ({
  visible,
  tone = 'warning',
  message,
  actionLabel,
  onAction,
  onDismiss,
}) => {
  if (!visible || !message) return null;

  const toneStyle =
    tone === 'danger'
      ? 'border-rose-500/45 bg-rose-950/90 text-rose-100'
      : tone === 'teal'
        ? 'border-teal-bright/45 bg-ink/95 text-teal-bright'
        : 'border-amber-500/45 bg-ink/95 text-amber-200';

  const dotColor =
    tone === 'danger'
      ? 'bg-rose-400'
      : tone === 'teal'
        ? 'bg-teal-bright'
        : 'bg-amber-400';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
    >
      <div
        className={`pointer-events-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur-md ${toneStyle}`}
      >
        <div className="flex items-center gap-2.5 text-xs font-medium sm:text-sm">
          <span className={`h-2.5 w-2.5 shrink-0 animate-pulse rounded-full ${dotColor}`} />
          <span>{message}</span>
        </div>

        <div className="flex items-center gap-2">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="min-h-[36px] cursor-pointer rounded-lg bg-teal px-3 text-xs font-semibold text-paper transition-colors hover:bg-teal-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
            >
              {actionLabel}
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="min-h-[36px] min-w-[36px] cursor-pointer rounded-lg border border-white/15 px-2.5 font-mono-tabular text-xs text-zinc-300 hover:bg-white/10"
            >
              ✕
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Toast;
