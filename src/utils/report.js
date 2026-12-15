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
  const consistency = getConsistencyRating(session?.stats?.repDurations ?? []);

  if (session?.module === 'upperlimb') {
    const safetyAlerts = session?.stats?.safetyAlerts ?? 0;
    const pain = session?.painLevel ?? session?.stats?.painLevel ?? 0;
    const rom = session?.rom ?? {};
    const maxAbduction = Math.max(
      Math.abs(rom?.min?.abduction ?? 0),
      Math.abs(rom?.max?.abduction ?? 0)
    );
    const minFlexion = rom?.min?.flexion ?? 0;
    const maxFlexion = rom?.max?.flexion ?? 0;
    const elbowMin = rom?.min?.elbowFlexion ?? 0;
    const elbowMax = rom?.max?.elbowFlexion ?? 0;

    const isGood = accuracy >= 65 && safetyAlerts <= 2 && pain <= 5 && totalReps >= 2;

    const notes = [
      `Node accuracy: ${accuracy}% across ${totalReps} controlled shoulder/elbow reps.`,
      `Shoulder abduction reached ${maxAbduction.toFixed(1)}° peak.`,
      `Shoulder flexion (lower accuracy) ranged ${minFlexion.toFixed(1)}° to ${maxFlexion.toFixed(1)}°; elbow flexion ${elbowMin.toFixed(1)}°–${elbowMax.toFixed(1)}°.`,
    ];

    if (pain > 0) {
      notes.push(`Reported pain ${pain}/10 — work within a comfortable range next session.`);
    } else {
      notes.push('Pain check-in reported 0/10.');
    }

    if (safetyAlerts > 0) {
      notes.push(
        `${safetyAlerts} safety pause${safetyAlerts > 1 ? 's' : ''} logged; move more slowly near end-range.`
      );
    } else {
      notes.push('No unsafe angle or speed excursions recorded.');
    }

    return {
      verdict: isGood ? 'Good' : 'Improve',
      isGood,
      headline: isGood
        ? 'Controlled upper-limb range within a safe, comfortable effort'
        : 'Continue smooth shoulder and elbow control at a comfortable range',
      consistency,
      maxRomYaw: Number(maxAbduction.toFixed(1)),
      notes,
    };
  }

  if (session?.module === 'hand') {
    const wristMin = session?.rom?.wrist?.min ?? session?.rom?.min?.yaw ?? 0;
    const wristMax = session?.rom?.wrist?.max ?? session?.rom?.max?.yaw ?? 0;
    const maxWrist = Math.max(Math.abs(wristMin), Math.abs(wristMax));
    const pinchMin = session?.rom?.pinch?.min ?? 0;
    const pinchMax = session?.rom?.pinch?.max ?? 0;
    const pinchSpan = Math.max(0, Number((pinchMax - pinchMin).toFixed(2)));
    const isGood = accuracy >= 60 && (totalReps >= 2 || maxWrist >= 15);

    const notes = [
      `Target / zone accuracy: ${accuracy}% across ${totalReps} completed pinch reps.`,
      `Wrist radial/ulnar deviation ranged from ${wristMin.toFixed(1)}° to ${wristMax.toFixed(1)}°.`,
      `Normalized pinch excursion span: ${pinchSpan.toFixed(2)}× palm scale.`,
    ];

    return {
      verdict: isGood ? 'Good' : 'Improve',
      isGood,
      headline: isGood
        ? 'Steady hand dexterity and controlled wrist deviation'
        : 'Continue steady pinch cycles and smooth wrist control',
      consistency,
      maxRomYaw: Number(maxWrist.toFixed(1)),
      pinchSpan,
      notes,
    };
  }

  const safetyAlerts = session?.stats?.safetyAlerts ?? 0;
  const maxYaw = Math.max(
    Math.abs(session?.rom?.min?.yaw ?? 0),
    Math.abs(session?.rom?.max?.yaw ?? 0)
  );
  const targetAngle = session?.level?.targetAngle ?? 20;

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
