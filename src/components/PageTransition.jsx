import gsap from 'gsap';
import { useLayoutEffect, useRef } from 'react';

/**
 * GSAP fade + subtle vertical slide screen transition respecting prefers-reduced-motion.
 */
const PageTransition = ({ transitionKey, children }) => {
  const wrapperRef = useRef(null);

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.42,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        }
      );
    }, wrapperRef);

    return () => ctx.revert();
  }, [transitionKey]);

  return (
    <div ref={wrapperRef} className="w-full">
      {children}
    </div>
  );
};

export default PageTransition;
