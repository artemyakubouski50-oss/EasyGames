import React, { useMemo } from 'react';

interface Mote {
  left: string;
  size: string;
  duration: string;
  delay: string;
  opacity: number;
}

export const SnowOverlay: React.FC = () => {
  const motes = useMemo<Mote[]>(() => {
    const items: Mote[] = [];
    for (let i = 0; i < 10; i++) {
      const seed = (i * 41) % 100;
      items.push({
        left: `${(i * 9.8 + (seed % 5)) % 96}%`,
        size: `${4 + (i % 3) * 2}px`,
        duration: `${13 + (i % 5) * 2.6}s`,
        delay: `-${(i * 2.1) % 14}s`,
        opacity: 0.28 + (i % 3) * 0.12,
      });
    }
    return items;
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
      {motes.map((mote, idx) => (
        <span
          key={idx}
          className="ambient-mote"
          style={{
            left: mote.left,
            width: mote.size,
            height: mote.size,
            animationDuration: mote.duration,
            animationDelay: mote.delay,
            opacity: mote.opacity,
          }}
        />
      ))}
    </div>
  );
};
