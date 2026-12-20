import React, { useMemo } from 'react';

interface Flake {
  left: string;
  size: string;
  duration: string;
  delay: string;
  opacity: number;
  char: string;
}

export const SnowOverlay: React.FC = () => {
  const flakes = useMemo<Flake[]>(() => {
    const items: Flake[] = [];
    for (let i = 0; i < 18; i++) {
      const seed = (i * 37) % 100;
      items.push({
        left: `${(i * 5.7 + (seed % 7)) % 98}%`,
        size: `${9 + (i % 4) * 3}px`,
        duration: `${10 + (i % 6) * 2.4}s`,
        delay: `-${(i * 1.7) % 12}s`,
        opacity: 0.35 + (i % 4) * 0.14,
        char: i % 3 === 0 ? '❄' : '•',
      });
    }
    return items;
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
      {flakes.map((flake, idx) => (
        <span
          key={idx}
          className="snowflake select-none"
          style={{
            left: flake.left,
            fontSize: flake.size,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            opacity: flake.opacity,
          }}
        >
          {flake.char}
        </span>
      ))}
    </div>
  );
};
