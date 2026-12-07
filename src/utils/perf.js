import { useEffect, useState } from 'react';

/**
 * Computes conservative rendering parameters for mobile and low-core devices.
 */
export function getDevicePerfProfile() {
  if (typeof window === 'undefined') {
    return { isMobile: false, isLowEnd: false, maxDpr: 2, particleCount: 260 };
  }

  const isMobile =
    window.innerWidth < 768 ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  const isLowEnd = isMobile || cores <= 4 || memory <= 4;

  return {
    isMobile,
    isLowEnd,
    maxDpr: isMobile ? 1.5 : 2,
    particleCount: isLowEnd ? 110 : 260,
  };
}

/**
 * Tracks whether the browser tab is currently visible so 3D rendering and
 * tracking loops pause when the user switches tabs.
 */
export function useDocumentVisible() {
  const [visible, setVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );

  useEffect(() => {
    const onVisibilityChange = () => {
      setVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return visible;
}
