import { useEffect, type CSSProperties } from 'react';

interface ConfettiProps {
  active: boolean;
  onDone: () => void;
  count?: number;
}

const COLORS = ['#D4A017', '#F2C94C', '#F7E08B', '#FBF3D9', '#F4B7A1'];

interface Piece {
  left: number;
  delay: number;
  duration: number;
  drift: number;
  rotate: number;
  size: number;
  color: string;
  round: boolean;
}

function buildPieces(count: number): Piece[] {
  return Array.from({ length: count }, (_, index) => ({
    left: (index * 37 + 11) % 100,
    delay: (index % 6) * 75,
    duration: 1050 + (index % 5) * 130,
    drift: ((index * 53) % 180) - 90,
    rotate: 240 + ((index * 47) % 540),
    size: 7 + (index % 4) * 2,
    color: COLORS[index % COLORS.length] as string,
    round: index % 3 === 0,
  }));
}

/** Golden celebration confetti. Decorative, non-blocking and motion-safe. */
export function Confetti({ active, onDone, count = 28 }: ConfettiProps) {
  useEffect(() => {
    if (!active) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      onDone();
      return;
    }
    const timer = window.setTimeout(onDone, 1650);
    return () => window.clearTimeout(timer);
  }, [active, onDone]);

  if (!active) return null;
  const pieces = buildPieces(count);

  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className={`confetti__piece ${piece.round ? 'confetti__piece--round' : ''}`}
          style={
            {
              '--x': `${piece.left}vw`,
              '--delay': `${piece.delay}ms`,
              '--duration': `${piece.duration}ms`,
              '--drift': `${piece.drift}px`,
              '--rotate': `${piece.rotate}deg`,
              '--size': `${piece.size}px`,
              '--confetti-color': piece.color,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
