import { useEffect, useRef } from 'react';

const DIM_LINKS = [
  [11, 12],
  [11, 23],
  [12, 24],
];
const ARM_LINKS = {
  left: [
    [11, 13],
    [13, 15],
    [15, 17],
  ],
  right: [
    [12, 14],
    [14, 16],
    [16, 18],
  ],
};
const ARM_JOINTS = {
  left: [11, 13, 15, 17],
  right: [12, 14, 16, 18],
};
const DIM_ARM_LINKS = {
  left: ARM_LINKS.right,
  right: ARM_LINKS.left,
};

/**
 * Mirrored webcam preview with a live teal pose-skeleton overlay.
 * The <video> element is owned by the parent hook via videoRef.
 */
const PoseCamera = ({
  videoRef,
  landmarksRef,
  arm = 'right',
  poseDetected = false,
  label = 'Live Pose',
  compact = false,
}) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    let rafId = null;

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      const el = canvasRef.current;
      if (!el) return;

      const parent = el.parentElement;
      const width = parent?.clientWidth || 0;
      const height = parent?.clientHeight || 0;
      if (!width || !height) return;

      if (el.width !== width || el.height !== height) {
        el.width = width;
        el.height = height;
      }

      const ctx = el.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const landmarks = landmarksRef?.current;
      if (!landmarks || landmarks.length < 33) return;

      const px = (i) => landmarks[i].x * width;
      const py = (i) => landmarks[i].y * height;
      const vis = (i) => landmarks[i]?.visibility ?? 1;

      const drawLink = (a, b, color, lineWidth) => {
        if (vis(a) < 0.3 || vis(b) < 0.3) return;
        ctx.beginPath();
        ctx.moveTo(px(a), py(a));
        ctx.lineTo(px(b), py(b));
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();
      };

      ctx.save();
      // Torso & non-selected arm in a faint teal
      DIM_LINKS.forEach(([a, b]) => drawLink(a, b, 'rgba(20,184,166,0.45)', 2));
      DIM_ARM_LINKS[arm].forEach(([a, b]) => drawLink(a, b, 'rgba(20,184,166,0.35)', 2));

      // Selected arm in bright teal
      ARM_LINKS[arm].forEach(([a, b]) => drawLink(a, b, '#14B8A6', compact ? 3 : 4));

      const joints = [...ARM_JOINTS[arm], 23, 24];
      joints.forEach((i) => {
        if (vis(i) < 0.3) return;
        const isArm = ARM_JOINTS[arm].includes(i);
        ctx.beginPath();
        ctx.arc(px(i), py(i), isArm ? (compact ? 3.5 : 5) : 2.5, 0, Math.PI * 2);
        ctx.fillStyle = isArm ? '#FFFFFF' : 'rgba(20,184,166,0.7)';
        ctx.fill();
        if (isArm) {
          ctx.strokeStyle = '#0D9488';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });
      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [arm, compact, landmarksRef]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-teal/35 bg-ink ${
        compact ? 'aspect-[4/3] w-full' : 'aspect-[4/3] w-full'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        aria-label="Mirrored camera preview"
        className="h-full w-full scale-x-[-1] object-cover"
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-x-[-1]"
      />

      {!compact && (
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="rounded-lg border border-teal/40 bg-ink/70 px-2.5 py-1 font-mono-tabular text-[10px] tracking-[0.08em] text-teal-bright uppercase backdrop-blur-sm">
            {label}
          </span>
          <span
            className={`rounded-lg border px-2.5 py-1 font-mono-tabular text-[10px] font-semibold uppercase backdrop-blur-sm ${
              poseDetected
                ? 'border-teal-bright/50 bg-teal/25 text-teal-bright'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-200'
            }`}
          >
            {poseDetected ? `${arm} arm locked` : 'Searching for pose'}
          </span>
        </div>
      )}
    </div>
  );
};

export default PoseCamera;
