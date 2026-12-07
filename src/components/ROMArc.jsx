/**
 * SVG semicircle gauge showing live cervical Yaw angle vs level target corridor.
 */
const ROMArc = ({ angle = 0, targetAngle = 20, label = 'YAW ROM' }) => {
  const maxGauge = 75;
  const clamped = Math.max(-maxGauge, Math.min(maxGauge, angle));

  // Map [-75° .. +75°] to semicircle angle [-180° .. 0°] (left to right across top)
  const toRad = (deg) => ((deg / maxGauge) * 80 - 90) * (Math.PI / 180);
  const cx = 100;
  const cy = 96;
  const r = 74;

  const arcPoint = (deg, radius = r) => {
    const rad = toRad(deg);
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  const targetLeft = arcPoint(-targetAngle);
  const targetRight = arcPoint(targetAngle);
  const needleTip = arcPoint(clamped, r - 6);
  const absAngle = Math.abs(angle);
  const withinTarget = absAngle >= targetAngle * 0.7;

  return (
    <div className="clinical-panel flex flex-col items-center rounded-2xl px-4 py-3">
      <div className="flex w-full items-center justify-between font-mono-tabular text-[10px] tracking-[0.1em] text-zinc-400 uppercase">
        <span>{label}</span>
        <span className="text-teal-bright">TARGET ±{targetAngle}°</span>
      </div>

      <svg viewBox="0 0 200 108" className="mt-1 h-24 w-44 overflow-visible">
        {/* Base semicircular track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Target ROM safe arc */}
        <path
          d={`M ${targetLeft.x.toFixed(1)} ${targetLeft.y.toFixed(1)} A ${r} ${r} 0 0 1 ${targetRight.x.toFixed(1)} ${targetRight.y.toFixed(1)}`}
          fill="none"
          stroke="rgba(13, 148, 136, 0.45)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Center 0° neutral tick */}
        <line
          x1={cx}
          y1={cy - r - 6}
          x2={cx}
          y2={cy - r + 6}
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="1.5"
        />

        {/* Target boundary markers */}
        <circle cx={targetLeft.x} cy={targetLeft.y} r="3" fill="#14B8A6" />
        <circle cx={targetRight.x} cy={targetRight.y} r="3" fill="#14B8A6" />

        {/* Live angle needle */}
        <line
          x1={cx}
          y1={cy}
          x2={needleTip.x}
          y2={needleTip.y}
          stroke={withinTarget ? '#2DD4BF' : '#FFFFFF'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="4.5" fill="#14B8A6" />

        {/* Live digital angle */}
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="16"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {angle >= 0 ? `+${angle.toFixed(1)}°` : `${angle.toFixed(1)}°`}
        </text>
      </svg>
    </div>
  );
};

export default ROMArc;
