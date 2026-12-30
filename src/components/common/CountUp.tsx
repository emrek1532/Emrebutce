import React, { useEffect, useRef, useState } from 'react';

// Rakam, önceki değerinden yenisine sayarak gelir; hareket istemeyen kullanıcıda doğrudan yazılır
export const CountUp: React.FC<{ value: number; format: (v: number) => string }> = ({ value, format }) => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [shown, setShown] = useState(still ? value : 0);
  const last = useRef(shown);
  useEffect(() => {
    const from = last.current;
    if (still || from === value) {
      last.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / 700));
      last.current = t === 1 ? value : from + (value - from) * (1 - (1 - t) ** 3);
      setShown(last.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, still]);
  return <>{format(shown)}</>;
};
