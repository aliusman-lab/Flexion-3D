/**
 * One Euro Filter (Casiez et al., CHI 2012)
 * Adaptive low-pass filter that suppresses webcam jitter at rest
 * while minimizing lag during rapid head movements.
 */
class LowPassFilter {
  constructor() {
    this.initialized = false;
    this.rawPrev = 0;
    this.filteredPrev = 0;
  }

  filter(value, alpha) {
    if (!this.initialized) {
      this.initialized = true;
      this.rawPrev = value;
      this.filteredPrev = value;
      return value;
    }
    this.filteredPrev = alpha * value + (1 - alpha) * this.filteredPrev;
    this.rawPrev = value;
    return this.filteredPrev;
  }

  reset() {
    this.initialized = false;
    this.rawPrev = 0;
    this.filteredPrev = 0;
  }
}

function computeAlpha(dt, cutoff) {
  const r = 2 * Math.PI * cutoff * dt;
  return r / (r + 1);
}

export class OneEuroFilter {
  constructor({ minCutoff = 1.2, beta = 0.025, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xFilter = new LowPassFilter();
    this.dxFilter = new LowPassFilter();
    this.lastTimeSec = null;
  }

  filter(value, timestampSec) {
    if (!Number.isFinite(value)) return this.xFilter.filteredPrev;

    if (this.lastTimeSec === null || !Number.isFinite(timestampSec)) {
      this.lastTimeSec = timestampSec;
      this.dxFilter.filter(0, 1);
      return this.xFilter.filter(value, 1);
    }

    const dt = timestampSec - this.lastTimeSec;
    if (dt <= 0) return this.xFilter.filteredPrev;

    this.lastTimeSec = timestampSec;

    const dx = (value - this.xFilter.rawPrev) / dt;
    const edx = this.dxFilter.filter(dx, computeAlpha(dt, this.dCutoff));
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);

    return this.xFilter.filter(value, computeAlpha(dt, cutoff));
  }

  reset() {
    this.lastTimeSec = null;
    this.xFilter.reset();
    this.dxFilter.reset();
  }
}

export class HeadAngleFilter {
  constructor(options = {}) {
    this.pitch = new OneEuroFilter(options);
    this.yaw = new OneEuroFilter(options);
    this.roll = new OneEuroFilter(options);
  }

  filter({ pitch, yaw, roll }, timestampSec) {
    return {
      pitch: this.pitch.filter(pitch, timestampSec),
      yaw: this.yaw.filter(yaw, timestampSec),
      roll: this.roll.filter(roll, timestampSec),
    };
  }

  reset() {
    this.pitch.reset();
    this.yaw.reset();
    this.roll.reset();
  }
}

