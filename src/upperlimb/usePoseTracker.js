import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { useCallback, useEffect, useRef, useState } from 'react';

const WASM_CDN_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm';
const LOCAL_MODEL_PATH = '/models/pose_landmarker_lite.task';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

async function checkLocalModelAvailable() {
  try {
    const res = await fetch(LOCAL_MODEL_PATH, { method: 'HEAD', cache: 'no-store' });
    if (!res.ok) return false;
    const type = res.headers.get('content-type') || '';
    if (type.includes('text/html')) return false;
    return true;
  } catch {
    return false;
  }
}

async function initPoseLandmarker(vision, modelAssetPath) {
  const options = {
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputSegmentationMasks: false,
  };

  try {
    const poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { modelAssetPath, delegate: 'GPU' },
    });
    return { poseLandmarker, delegate: 'GPU' };
  } catch {
    const poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { modelAssetPath, delegate: 'CPU' },
    });
    return { poseLandmarker, delegate: 'CPU' };
  }
}

/**
 * Loads the MediaPipe PoseLandmarker (lite) and runs a single requestAnimationFrame
 * detection loop. Landmarks live in refs so the 3D scene can read them without
 * forcing React re-renders.
 */
export function usePoseTracker({ videoRef, cameraStatus, onFrame, enabled = true }) {
  const landmarkerRef = useRef(null);
  const landmarksRef = useRef(null);
  const worldLandmarksRef = useRef(null);
  const onFrameRef = useRef(onFrame);
  const lastVideoTimeRef = useRef(-1);
  const lastTimestampMsRef = useRef(0);

  const [status, setStatus] = useState(enabled ? 'loading' : 'idle');
  const [error, setError] = useState(null);
  const [delegate, setDelegate] = useState('GPU');
  const [modelSource, setModelSource] = useState('local');
  const [poseDetected, setPoseDetected] = useState(false);
  const [fps, setFps] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  const retry = useCallback(() => setReloadKey((key) => key + 1), []);

  const useCdnModel = useCallback(() => {
    setModelSource('cdn');
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStatus('idle');
      return undefined;
    }

    let cancelled = false;
    let instance = null;

    const load = async () => {
      setStatus('loading');
      setError(null);

      if (modelSource === 'local') {
        const hasModel = await checkLocalModelAvailable();
        if (cancelled) return;
        if (!hasModel) {
          setStatus('missing-model');
          setError(
            'Place pose_landmarker_lite.task in public/models/pose_landmarker_lite.task, or load the official MediaPipe lite model online.'
          );
          return;
        }
      }

      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN_URL);
        if (cancelled) return;

        const modelPath = modelSource === 'cdn' ? CDN_MODEL_URL : LOCAL_MODEL_PATH;
        const result = await initPoseLandmarker(vision, modelPath);
        if (cancelled) {
          result.poseLandmarker.close();
          return;
        }

        instance = result.poseLandmarker;
        landmarkerRef.current = instance;
        setDelegate(result.delegate);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setError(
          err?.message ||
            'Failed to load MediaPipe PoseLandmarker. Check network access for WASM/model assets.'
        );
      }
    };

    load();

    return () => {
      cancelled = true;
      if (instance) instance.close();
      if (landmarkerRef.current === instance) {
        landmarkerRef.current = null;
      }
    };
  }, [enabled, modelSource, reloadKey]);

  useEffect(() => {
    if (!enabled || status !== 'ready' || cameraStatus !== 'active') {
      landmarksRef.current = null;
      worldLandmarksRef.current = null;
      return undefined;
    }

    let active = true;
    let rafId = null;
    let frames = 0;
    let fpsStart = performance.now();
    let prevDetected = false;

    const loop = () => {
      if (!active) return;

      const video = videoRef.current;
      const landmarker = landmarkerRef.current;

      if (
        video &&
        landmarker &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        const videoTime = video.currentTime;
        if (videoTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = videoTime;

          let nowMs = performance.now();
          if (nowMs <= lastTimestampMsRef.current) {
            nowMs = lastTimestampMsRef.current + 0.1;
          }
          lastTimestampMsRef.current = nowMs;

          const detection = landmarker.detectForVideo(video, nowMs);
          const landmarks = detection?.landmarks?.[0] ?? null;
          const worldLandmarks = detection?.worldLandmarks?.[0] ?? null;
          const detected = Boolean(landmarks && landmarks.length >= 33);

          landmarksRef.current = landmarks;
          worldLandmarksRef.current = worldLandmarks;

          if (detected !== prevDetected) {
            prevDetected = detected;
            setPoseDetected(detected);
          }

          onFrameRef.current?.({ landmarks, worldLandmarks, timestampMs: nowMs });

          frames += 1;
          if (nowMs - fpsStart >= 500) {
            setFps(Math.round((frames * 1000) / (nowMs - fpsStart)));
            frames = 0;
            fpsStart = nowMs;
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [cameraStatus, enabled, status, videoRef]);

  return {
    status,
    isLoading: status === 'loading',
    error,
    delegate,
    modelSource,
    poseDetected,
    fps,
    landmarksRef,
    worldLandmarksRef,
    retry,
    useCdnModel,
  };
}
