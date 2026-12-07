export function computeStdDev(values) {
  if (!values || values.length < 2) return 0;
  const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function getConsistencyRating(repDurationsSec) {
  if (!repDurationsSec || repDurationsSec.length < 2) {
    return {
      stdDev: 0,
      label: 'Insufficient Data',
      detail: 'Complete at least 2 full reps to score pacing consistency.',
    };
  }

  const stdDev = computeStdDev(repDurationsSec);
  if (stdDev <= 0.75) {
    return {
      stdDev: Number(stdDev.toFixed(2)),
      label: 'High Consistency',
      detail: 'Smooth, controlled cadence across cervical repetitions.',
    };
  }
  if (stdDev <= 1.5) {
    return {
      stdDev: Number(stdDev.toFixed(2)),
      label: 'Steady',
      detail: 'Balanced movement tempo with minor pacing variance.',
    };
  }
  return {
    stdDev: Number(stdDev.toFixed(2)),
    label: 'Variable Pacing',
    detail: 'Try keeping a steady breath-paced rhythm between targets.',
  };
}

export function computeSessionSummary(session) {
  const accuracy = session?.stats?.accuracy ?? 0;
  const totalReps = session?.stats?.totalReps ?? 0;
  const safetyAlerts = session?.stats?.safetyAlerts ?? 0;
  const maxYaw = Math.max(
    Math.abs(session?.rom?.min?.yaw ?? 0),
    Math.abs(session?.rom?.max?.yaw ?? 0)
  );
  const targetAngle = session?.level?.targetAngle ?? 20;

  const consistency = getConsistencyRating(session?.stats?.repDurations ?? []);
  const romReached = maxYaw >= targetAngle * 0.75;
  const isGood = accuracy >= 65 && safetyAlerts <= 2 && (totalReps >= 2 || romReached);

  const notes = [];
  if (accuracy >= 75) {
    notes.push(`Strong target precision (${accuracy}% ring accuracy).`);
  } else {
    notes.push(`Aim for smoother mid-line tracking to raise accuracy from ${accuracy}%.`);
  }

  if (romReached) {
    notes.push(`Achieved ${maxYaw.toFixed(1)}° peak yaw against the ±${targetAngle}° target.`);
  } else {
    notes.push(`Peak yaw reached ${maxYaw.toFixed(1)}° — gently work toward ±${targetAngle}°.`);
  }

  if (safetyAlerts > 0) {
    notes.push(`${safetyAlerts} unsafe-angle pause${safetyAlerts > 1 ? 's' : ''} logged; slow down near end-range.`);
  } else {
    notes.push('Zero unsafe-angle excursions recorded.');
  }

  return {
    verdict: isGood ? 'Good' : 'Improve',
    isGood,
    headline: isGood
      ? 'Controlled cervical mobility within safe range'
      : 'Continue pacing slowly to build controlled range',
    consistency,
    maxRomYaw: Number(maxYaw.toFixed(1)),
    notes,
  };
}
