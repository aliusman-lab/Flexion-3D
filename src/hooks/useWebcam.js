import { useCallback, useEffect, useRef, useState } from 'react';

function getFriendlyWebcamError(err) {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      code: 'permission-denied',
      message:
        'Camera permission was denied. Allow webcam access in your browser site settings and click Retry Camera.',
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      code: 'no-camera',
      message:
        'No front camera was detected. Connect a webcam and click Retry Camera.',
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      code: 'in-use',
      message:
        'Your webcam is currently locked by another app. Close it and click Retry Camera.',
    };
  }
  return {
    code: 'error',
    message:
      'Could not start the webcam. Verify hardware connection and browser permissions.',
  };
}

/**
 * Manages front-facing 640x480 webcam stream and clinical error states.
 */
export function useWebcam({ autoStart = true } = {}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [status, setStatus] = useState(autoStart ? 'requesting' : 'idle');
  const [error, setError] = useState(null);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setError({
        code: 'unsupported',
        message: 'Camera capture is not supported in this browser.',
      });
      return;
    }

    setStatus('requesting');
    setError(null);
    stopTracks();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });

      streamRef.current = stream;
      const video = videoRef.current;

      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      video.srcObject = stream;

      await new Promise((resolve, reject) => {
        if (video.readyState >= 1) {
          resolve();
          return;
        }
        const onMeta = () => {
          video.removeEventListener('error', onErr);
          resolve();
        };
        const onErr = (e) => {
          video.removeEventListener('loadedmetadata', onMeta);
          reject(e);
        };
        video.addEventListener('loadedmetadata', onMeta, { once: true });
        video.addEventListener('error', onErr, { once: true });
      });

      await video.play();
      setStatus('active');
    } catch (err) {
      stopTracks();
      const mapped = getFriendlyWebcamError(err);
      setStatus(mapped.code);
      setError(mapped);
    }
  }, [stopTracks]);

  useEffect(() => {
    if (!autoStart) {
      stopTracks();
      return undefined;
    }

    let cancelled = false;
    const boot = async () => {
      if (!cancelled) await startCamera();
    };
    boot();

    return () => {
      cancelled = true;
      stopTracks();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  return {
    videoRef,
    status,
    error,
    retry: startCamera,
    stop: stopTracks,
  };
}

