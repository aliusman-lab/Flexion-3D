/**
 * Tactile neutral-pose calibration button ("Look straight & Calibrate")
 * adhering to Fitts's Law (>= 52px target) and Doherty instant feedback.
 */
const CalibrateButton = ({ onCalibrate, disabled, isCalibrated }) => {
  return (
    <button
      type="button"
      onClick={onCalibrate}
      disabled={disabled}
      className="ease-expo group relative flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-[16px] bg-teal px-5 py-3 text-left text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition-all duration-200 hover:bg-teal-bright active:scale-[0.985] disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 disabled:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-bright"
    >
      <div className="flex items-center gap-3">
        <span
          className={`h-2.5 w-2.5 rounded-full transition-transform duration-200 group-hover:scale-110 ${
            disabled
              ? 'bg-zinc-600'
              : isCalibrated
                ? 'bg-paper'
                : 'animate-pulse bg-paper'
          }`}
        />
        <span className="font-display text-sm font-semibold tracking-tight sm:text-base">
          Look straight &amp; Calibrate
        </span>
      </div>

      <span className="rounded-md border border-white/25 bg-black/20 px-2.5 py-1 font-mono-tabular text-[11px] font-medium text-paper/95">
        {disabled ? 'NO FACE' : 'KEY C'}
      </span>
    </button>
  );
};

export default CalibrateButton;
