const STORAGE_KEY = 'flexion3d_sessions_v1';
const MAX_STORED_SESSIONS = 40;
const MAX_SAMPLES_PER_SESSION = 900;

export function loadSessions() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSession(session) {
  if (!session) return [];
  const existing = loadSessions();
  const compactSamples = Array.isArray(session.samples)
    ? session.samples.slice(0, MAX_SAMPLES_PER_SESSION)
    : [];

  const entry = {
    ...session,
    id: session.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: session.date || new Date().toISOString(),
    samples: compactSamples,
  };

  const next = [entry, ...existing].slice(0, MAX_STORED_SESSIONS);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Fallback if storage quota is tight or storage is disabled
    try {
      const trimmed = next.map((item, idx) =>
        idx === 0 ? item : { ...item, samples: [] }
      );
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify([{ ...entry, samples: [] }])
        );
      } catch {
        // Storage disabled (e.g., private browsing); fail gracefully
      }
    }
  }
  return next;
}

export function clearAllSessions() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  return [];
}
