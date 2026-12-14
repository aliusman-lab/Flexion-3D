import FingerResults from './FingerResults';
import gsap from 'gsap';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useWebcam } from '../hooks/useWebcam';
import { useHandTracker } from '../hooks/useHandTracker';
import { OneEuroFilter } from '../utils/oneEuroFilter';
import { isSoundMuted, setSoundMuted, playRingHit } from '../utils/sounds';

const fingers = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const center = { x: 50, y: 50 };
const arms = Array.from({ length: 8 }, (_, i) => ({
  x: Math.cos(i * Math.PI / 4), y: Math.sin(i * Math.PI / 4),
}));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const along = (arm, length) => ({ x: 50 + arm.x * length, y: 50 + arm.y * length });
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function constrain(point) {
  const x = point.x - 50;
  const y = point.y - 50;
  let nearest = center;
  for (const arm of arms) {
    const axis = along(arm, clamp(x * arm.x + y * arm.y, 0, 42));
    if (distance(axis, point) < distance(nearest, point)) nearest = axis;
  }
  const gap = distance(nearest, point);
  if (gap <= 5) return point;
  return {
    x: nearest.x + (point.x - nearest.x) * 5 / gap,
    y: nearest.y + (point.y - nearest.y) * 5 / gap,
  };
}

function spawn(previous) {
  const candidates = arms.map((arm, index) => ({
    ...along(arm, 30 + Math.random() * 12), arm: index,
  }));
  candidates.push({ ...center, arm: -1 });
  const available = candidates.filter((point) =>
    !previous || (point.arm !== previous.arm && distance(point, previous) >= 31));
  const selection = available[Math.floor(Math.random() * available.length)];
  const point = {
    ...constrain({ x: selection.x + Math.random() * 6 - 3, y: selection.y + Math.random() * 6 - 3 }),
    arm: selection.arm,
  };
  return { point, age: 0, hold: 0, away: 0, traveled: 0, assisted: false };
}

function measure(landmarks, aspect) {
  const vector = (a, b) => [
    (a.x - b.x) * aspect, a.y - b.y, (a.z - b.z) * aspect,
  ];
  const palm = Math.hypot(...vector(landmarks[9], landmarks[0]));
  if (palm < 0.01) return null;
  return fingers.map((_, index) => {
    const offset = index * 4;
    const tip = landmarks[offset + 4];
    const base = landmarks[offset + 1];
    const joint = landmarks[offset + 2];
    const [x, y] = vector(tip, base);
    const a = vector(base, joint);
    const b = vector(tip, joint);
    const cosine = a.reduce((sum, value, i) => sum + value * b[i], 0) /
      Math.max(0.00001, Math.hypot(...a) * Math.hypot(...b));
    return {
      x: -x / palm, y: y / palm,
      curl: clamp((170 - Math.acos(clamp(cosine, -1, 1)) * 180 / Math.PI) / 1.2, 0, 100),
    };
  });
}

const button = 'min-h-11 rounded-xl border border-white/20 px-4 text-sm hover:border-teal-bright disabled:opacity-40';
const average = (values) => values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

export default function FingerTrace({
  debugMode, onSwitchDebug, onBack, onCompleteSession, maxCatches = 10, maxSeconds = 30,
}) {
  const [phase, setPhase] = useState('neutral');
  const [finger, setFinger] = useState(0);
  const [muted, setMuted] = useState(isSoundMuted);
  const [view, setView] = useState({});
  const game = useRef(null);
  const latest = useRef(null);
  const neutral = useRef(null);
  const pointer = useRef(null);
  const [results, setResults] = useState([]);
  const previousTarget = useRef(null);
  const burst = useRef(null);
  const animation = useRef(null);
  const { videoRef, status, error, retry } = useWebcam({ autoStart: !debugMode && phase !== 'results' });
  const onFrame = useCallback(({ landmarks, timestampMs }) => {
    const aspect = videoRef.current.videoWidth / videoRef.current.videoHeight;
    const values = landmarks && measure(landmarks, aspect);
    latest.current = values && { values, timestampMs };
  }, [videoRef]);
  const tracker = useHandTracker({ videoRef, cameraStatus: status, onFrame, enabled: !debugMode });

  useEffect(() => () => animation.current?.kill(), []);

  function prepare(index) {
    game.current = {
      index, elapsed: 0, ranges: arms.map(() => 0), time: [], paths: [], trail: [],
      shown: 0, misses: 0, assisted: 0, min: null, max: null, reach: null,
      filters: [new OneEuroFilter({ beta: 0.3 }), new OneEuroFilter({ beta: 0.3 })],
    };
    pointer.current = null;
    setView({});
    setFinger(index);
    setPhase('ready');
  }

  function nextTarget(state) {
    state.target = spawn(previousTarget.current);
    previousTarget.current = state.target.point;
    state.shown += 1;
  }

  function begin(state) {
    state.elapsed = 0;
    nextTarget(state);
    setView({ target: state.target.point, seconds: maxSeconds, catches: 0 });
    setPhase('playing');
  }

  function advance(state) {
    if (state.target) state.misses += 1;
    const catches = state.time.length;
    const summary = {
      finger: fingers[state.index], catches, targets: state.shown, misses: state.misses,
      assisted: state.assisted, accuracy: state.shown ? catches * 100 / state.shown : null,
      averageCatchTime: average(state.time), pathEfficiency: average(state.paths),
      maxReach: state.reach, curlMin: state.min, curlMax: state.max, catchTimes: state.time,
    };
    setResults((current) => [...current, summary]);
    if (state.index === 4) setPhase('results');
    else prepare(state.index + 1);
  }

  useEffect(() => {
    if (phase !== 'range' && phase !== 'playing') return undefined;
    const state = game.current;
    let frame;
    let last = performance.now();

    function tick(now) {
      const dt = Math.min(100, now - last);
      last = now;
      const detected = latest.current;
      const sample = detected && now - detected.timestampMs < 250 ? detected.values[finger] : null;
      const origin = neutral.current?.[finger];
      const offset = !debugMode && sample && origin && {
        x: sample.x - origin.x, y: sample.y - origin.y,
      };
      if (document.hidden) {
        if (state.target) state.target.hold = 0;
      } else if (phase === 'range') {
        if (offset) {
          state.elapsed += dt;
          arms.forEach((arm, i) => {
            state.ranges[i] = Math.max(state.ranges[i], offset.x * arm.x + offset.y * arm.y);
          });
          setView({ seconds: Math.ceil((5000 - state.elapsed) / 1000) });
          if (state.elapsed >= 5000) {
            begin(state);
            return;
          }
        }
      } else {
        state.elapsed += dt;
        const target = state.target;
        target.age += dt;
        if (target.age >= 5000 && !target.assisted) {
          target.assisted = true;
          state.assisted += 1;
        }

        let point = debugMode ? pointer.current : null;
        if (offset) {
          const x = state.filters[0].filter(offset.x, now / 1000);
          const y = state.filters[1].filter(offset.y, now / 1000);
          const direction = (Math.round(Math.atan2(y, x) * 4 / Math.PI) + 8) % 8;
          const gain = 42 / Math.max(0.015, state.ranges[direction]);
          point = { x: 50 + x * gain, y: 50 + y * gain };
          state.reach = Math.max(state.reach ?? 0, Math.hypot(offset.x, offset.y));
          state.min = Math.min(state.min ?? sample.curl, sample.curl);
          state.max = Math.max(state.max ?? sample.curl, sample.curl);
        }

        if (point) {
          const cursor = constrain(point);
          const gap = distance(cursor, target.point);
          target.start ??= cursor;
          if (state.cursor) {
            const step = distance(state.cursor, cursor);
            const change = gap - distance(state.cursor, target.point);
            target.traveled += step;
            if (change > 0.02) target.away += dt;
            if (change < -0.02) target.away = 0;
            if (step > 0.2) state.trail = [...state.trail.slice(-12), cursor];
          } else {
            state.trail = [cursor];
          }
          state.cursor = cursor;
          target.hold = gap <= (target.assisted ? 15.6 : 13) ? target.hold + dt : 0;
        } else {
          state.cursor = null;
          state.trail = [];
          target.hold = 0;
          target.away = 0;
          state.filters.forEach((filter) => filter.reset());
        }

        if (target.hold >= 300) {
          state.time.push(target.age / 1000);
          if (target.traveled) {
            state.paths.push(clamp(distance(target.start, state.cursor) / target.traveled, 0, 1));
          }
          if (!muted) playRingHit();
          if (burst.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            animation.current?.kill();
            burst.current.setAttribute('cx', target.point.x);
            burst.current.setAttribute('cy', target.point.y);
            animation.current = gsap.fromTo(burst.current, { attr: { r: 4 }, opacity: 1 },
              { attr: { r: 22 }, opacity: 0, duration: 0.4 });
          }
          state.target = null;
        } else if (target.age >= 8000) {
          state.misses += 1;
          state.target = null;
        }

        if (state.time.length >= maxCatches || state.elapsed >= maxSeconds * 1000) {
          advance(state);
          return;
        }
        if (!state.target) nextTarget(state);
        setView({
          cursor: state.cursor, trail: state.trail, target: state.target.point,
          hold: state.target.hold, away: state.target.away > 1000,
          assisted: state.target.assisted, seconds: Math.ceil(maxSeconds - state.elapsed / 1000),
          catches: state.time.length,
        });
      }
      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Session functions close over the active phase and settings listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, finger, debugMode, muted, maxCatches, maxSeconds]);

  function capture() {
    const detected = latest.current;
    if (!debugMode && (!detected || performance.now() - detected.timestampMs >= 250)) return;
    neutral.current = detected?.values;
    prepare(0);
  }

  function move(event) {
    if (!debugMode) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointer.current = {
      x: 100 * (event.clientX - rect.left) / rect.width,
      y: 100 * (event.clientY - rect.top) / rect.height,
    };
  }

  function save() {
    const summaries = results;
    const catches = summaries.reduce((sum, row) => sum + row.catches, 0);
    const targets = summaries.reduce((sum, row) => sum + row.targets, 0);
    onCompleteSession({
      module: 'hand', handMode: 'fingerTrace', debugMode,
      level: { id: 'hand', name: 'Finger Trace', badge: 'Dexterity', duration: maxSeconds * 5 },
      rom: { min: {}, max: {} }, samples: [],
      stats: {
        fingers: summaries, score: catches * 100, ringsHit: catches, ringsMissed: targets - catches,
        accuracy: targets ? Math.round(100 * catches / targets) : 0,
        totalReps: catches, repDurations: summaries.flatMap((row) => row.catchTimes), safetyAlerts: 0,
      },
    });
  }

  const { cursor, target, trail } = view;
  const tint = view.away ? '#fbbf24' : '#2dd4bf';
  const points = (results.reduce((sum, row) => sum + row.catches, 0) + (view.catches ?? 0)) * 100;
  const fingerPaths = ['M22 45 9 34', 'M24 31 23 10', 'M33 29 33 5', 'M42 30 43 10', 'M50 34 53 20'];

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-5 px-4 py-6 text-paper">
      <header className="flex flex-wrap items-center gap-3">
        <button className={button} onClick={onBack}>← Back</button>
        <h1 className="grow text-2xl font-bold">Finger Trace</h1>
        <button className={button} onClick={() => {
          setSoundMuted(!muted);
          setMuted(!muted);
        }}>{muted ? 'Unmute' : 'Mute'}</button>
      </header>
      {phase === 'results' ? (
        <section className="clinical-panel overflow-x-auto rounded-2xl p-4">
          <h2 className="mb-4 text-xl font-bold">Finger results</h2>
          <FingerResults rows={results} />
          <button className={button + ' mt-4'} onClick={save}>Save session</button>
        </section>
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-[1fr_17rem]">
          <section className="clinical-panel rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Now: {fingers[finger].toUpperCase()} finger ({finger + 1}/5)</h2>
              <svg viewBox="0 0 64 66" className="h-14 w-14" aria-hidden="true">
                <path d="M23 31Q37 24 51 34L49 50Q47 60 39 62H31Q22 56 22 45Z" fill="#36434a" />
                {fingerPaths.map((path, i) => <path key={path} d={path} fill="none"
                  stroke={i === finger ? '#2dd4bf' : '#64748b'} strokeWidth="7" strokeLinecap="round" />)}
              </svg>
            </div>
            <svg viewBox="0 0 100 100" aria-label="Finger trace play area"
              className="mx-auto block aspect-square w-full max-w-[29rem] touch-none"
              onPointerMove={move} onPointerDown={move} onPointerLeave={() => { pointer.current = null; }}>
              {arms.map((arm, index) => (
                <line key={index} x1="50" y1="50" x2={along(arm, 42).x} y2={along(arm, 42).y}
                  stroke="#253c42" strokeWidth="10" strokeLinecap="round" />
              ))}
              {phase === 'playing' && target && <>
                {cursor && <>
                  <line x1={cursor.x} y1={cursor.y} x2={target.x} y2={target.y} stroke="#2dd4bf"
                    strokeWidth=".65" strokeDasharray="1.5 1.5" opacity={Math.min(0.55, distance(cursor, target) / 48)} />
                  <polyline points={trail?.map((p) => p.x + ',' + p.y).join(' ')}
                    stroke={tint} strokeWidth=".65" opacity=".55" fill="none" />
                </>}
                <circle cx={target.x} cy={target.y} r={view.assisted ? 15.6 : 13}
                  stroke="#2dd4bf" strokeWidth=".4" fill="#2dd4bf" fillOpacity=".08" opacity=".55" />
                <circle cx={target.x} cy={target.y} r="4" fill="#2dd4bf" className="motion-safe:animate-pulse"
                  style={{ filter: 'drop-shadow(0 0 3px #2dd4bf)' }} />
                {cursor && <>
                  <circle cx={cursor.x} cy={cursor.y} r="2.5" stroke="white" strokeWidth=".55" fill="none" />
                  <circle cx={cursor.x} cy={cursor.y} r="3.4" stroke={tint} strokeWidth=".55"
                    fill="none" pathLength="300" strokeDasharray={Math.max(15, view.hold) + ' 300'} />
                </>}
              </>}
              <circle ref={burst} r="0" stroke="#99f6e4" strokeWidth="1" opacity="0" fill="none" />
            </svg>
          </section>
          <aside className="clinical-panel flex flex-col gap-4 rounded-2xl p-4">
            {!debugMode ? <>
              <video ref={videoRef} autoPlay muted playsInline className="w-full -scale-x-100 rounded-xl bg-black" />
              {status !== 'active' && <p>{error?.message || 'Waiting for camera…'}</p>}
              {error && <button className={button} onClick={retry}>Retry camera</button>}
              {tracker.error && <p>{tracker.error.message ?? tracker.error}</p>}
              {!tracker.handDetected && status === 'active' && <p>Place your hand in view.</p>}
              <button className={button} onClick={() => {
                setResults([]);
                setPhase('neutral');
                setFinger(0);
                onSwitchDebug();
              }}>Switch to Debug</button>
            </> : <p>Debug mode · Move the pointer and hold it over the ball.</p>}
            {phase === 'neutral' && <>
              {!debugMode && <p>Hold your hand open and relaxed, palm facing the camera.</p>}
              <button className={button} disabled={!debugMode && !tracker.handDetected} onClick={capture}>
                {debugMode ? 'Start Debug session' : 'Capture neutral position'}
              </button>
            </>}
            {phase === 'ready' && <>
              {!debugMode && <p>Move this finger as far as comfortable in all directions.</p>}
              <button className={button} onClick={() => {
                if (debugMode) begin(game.current);
                else {
                  setView({ seconds: 5 });
                  setPhase('range');
                }
              }}>{debugMode ? 'Start finger' : 'Start 5-second range calibration'}</button>
            </>}
            {phase === 'range' && <p>Move this finger as far as comfortable in all directions · {view.seconds} s</p>}
            {phase === 'playing' && <>
              <p>{view.catches}/{maxCatches} catches · {view.seconds} s · {points} points</p>
              {view.assisted && <p>Assisted target</p>}
            </>}
            {phase !== 'neutral' && <button className={button} onClick={() => advance(game.current)}>Skip finger</button>}
          </aside>
        </div>
      )}
    </main>
  );
}
