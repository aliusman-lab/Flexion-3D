import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { useCallback, useEffect, useRef, useState } from 'react';

const WASM_CDN_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm';
const LOCAL_MODEL_PATH = '/models/face_landmarker.task';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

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

async function initFaceLandmarker(vision, modelAssetPath) {
  const sharedOptions = {
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFacialTransformationMatrixes: true,
    outputFaceBlendshapes: false,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  };

  try {
    const landmarker = await FaceLandmarker.createFromOptions(vision, {
      ...sharedOptions,
      baseOptions: { modelAssetPath, delegate: 'GPU' },
    });
    return { landmarker, delegate: 'GPU' };
  } catch {
    const landmarker = await FaceLandmarker.createFromOptions(vision, {
      ...sharedOptions,
      baseOptions: { modelAssetPath, delegate: 'CPU' },
    });
    return { landmarker, delegate: 'CPU' };
  }
}

/**
 * Loads MediaPipe FaceLandmarker and runs the requestAnimationFrame detection loop.
 * Landmarks & matrices are stored in refs to avoid per-frame React re-renders.
 */
export function useFaceTracker({ videoRef, cameraStatus, onFrame }) {
  const landmarkerRef = useRef(null);
  const landmarksRef = useRef(null);
  const matrixRef = useRef(null);
  const onFrameRef = useRef(onFrame);
  const lastVideoTimeRef = useRef(-1);
  const lastTimestampMsRef = useRef(0);

  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [delegate, setDelegate] = useState('GPU');
  const [modelSource, setModelSource] = useState('local');
  const [faceDetected, setFaceDetected] = useState(false);
  const [fps, setFps] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  const retry = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  const useCdnModel = useCallback(() => {
    setModelSource('cdn');
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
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
            'Place face_landmarker.task in public/models/face_landmarker.task, or load the official MediaPipe model online.'
          );
          return;
        }
      }

      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN_URL);
        if (cancelled) return;

        const modelPath = modelSource === 'cdn' ? CDN_MODEL_URL : LOCAL_MODEL_PATH;
        const result = await initFaceLandmarker(vision, modelPath);
        if (cancelled) {
          result.landmarker.close();
          return;
        }

        instance = result.landmarker;
        landmarkerRef.current = instance;
        setDelegate(result.delegate);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setError(
          err?.message ||
            'Failed to load MediaPipe FaceLandmarker. Check network access for WASM/model assets.'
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
  }, [modelSource, reloadKey]);

  useEffect(() => {
    if (status !== 'ready' || cameraStatus !== 'active') {
      landmarksRef.current = null;
      matrixRef.current = null;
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
          const landmarks = detection?.faceLandmarks?.[0] ?? null;
          const matrix = detection?.facialTransformationMatrixes?.[0] ?? null;
          const detected = Boolean(landmarks && matrix);

          landmarksRef.current = landmarks;
          matrixRef.current = matrix;

          if (detected !== prevDetected) {
            prevDetected = detected;
            setFaceDetected(detected);
          }

          onFrameRef.current?.({ landmarks, matrix, timestampMs: nowMs });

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
  }, [cameraStatus, status, videoRef]);

  return {
    status,
    isLoading: status === 'loading',
    error,
    delegate,
    modelSource,
    faceDetected,
    fps,
    landmarksRef,
    matrixRef,
    retry,
    useCdnModel,
  };
}
