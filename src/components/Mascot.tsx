import { useId } from 'react';

export type MascotMood = 'idle' | 'happy' | 'thinking' | 'dance';

interface MascotProps {
  mood?: MascotMood;
  label: string;
  size?: number;
  animated?: boolean;
  className?: string;
}

export function Mascot({
  mood = 'idle',
  label,
  size = 132,
  animated = true,
  className = '',
}: MascotProps) {
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const bgId = `mascot-bg-${id}`;
  const furId = `mascot-fur-${id}`;

  return (
    <svg
      className={`mascot mascot--${mood} ${animated ? 'mascot--animated' : ''} ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role="img"
      aria-label={label}
    >
      <defs>
        <radialGradient id={bgId} cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor="#FFFDF7" />
          <stop offset="65%" stopColor="#FBF3D9" />
          <stop offset="100%" stopColor="#F7E4A8" />
        </radialGradient>
        <linearGradient id={furId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F8D879" />
          <stop offset="100%" stopColor="#E9B949" />
        </linearGradient>
      </defs>

      <circle
        cx="100"
        cy="100"
        r="90"
        fill={`url(#${bgId})`}
        stroke="#F2C94C"
        strokeWidth="3"
      />

      <g className="mascot-glyphs" aria-hidden="true">
        <text x="24" y="64" className="mascot-glyph">
          {'{'}
        </text>
        <text x="152" y="66" className="mascot-glyph">
          {'}'}
        </text>
        <text x="152" y="166" className="mascot-glyph">
          ;
        </text>
      </g>

      <g className="mascot-body">
        <path
          d="M53 76 L63 25 Q64 21 67 24 L97 54 Z"
          fill="#FFF8E9"
          stroke="#D4A017"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M65 63 L69 38 L85 54 Z" fill="#F4B7A1" />
        <path
          d="M147 76 L137 25 Q136 21 133 24 L103 54 Z"
          fill="#FFF8E9"
          stroke="#D4A017"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M135 63 L131 38 L115 54 Z" fill="#F4B7A1" />

        <ellipse
          cx="100"
          cy="106"
          rx="62"
          ry="54"
          fill={`url(#${furId})`}
          stroke="#D4A017"
          strokeWidth="3"
        />
        <ellipse cx="57" cy="123" rx="12" ry="8" fill="#F19C89" opacity="0.55" />
        <ellipse cx="143" cy="123" rx="12" ry="8" fill="#F19C89" opacity="0.55" />
        <ellipse cx="100" cy="126" rx="37" ry="29" fill="#FFFDF7" />

        <g className="mascot-eyes">
          {mood === 'happy' || mood === 'dance' ? (
            <>
              <path
                d="M62 101 Q74 87 86 101"
                fill="none"
                stroke="#2B2620"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <path
                d="M114 101 Q126 87 138 101"
                fill="none"
                stroke="#2B2620"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <circle cx="74" cy="98" r="6.5" fill="#2B2620" />
              <circle cx="71.5" cy="95.5" r="2.2" fill="#FFFFFF" />
              <circle cx="126" cy="98" r="6.5" fill="#2B2620" />
              <circle cx="123.5" cy="95.5" r="2.2" fill="#FFFFFF" />
            </>
          )}
        </g>

        {mood === 'thinking' && (
          <path
            d="M116 83 Q126 78 136 84"
            fill="none"
            stroke="#2B2620"
            strokeWidth="3"
            strokeLinecap="round"
          />
        )}

        <path
          d="M91 113 Q100 107 109 113 Q104 121 100 122 Q96 121 91 113 Z"
          fill="#3A2A1C"
        />
        <path
          d={
            mood === 'happy' || mood === 'dance'
              ? 'M86 129 Q100 143 114 129'
              : mood === 'thinking'
                ? 'M93 131 Q100 134 107 131'
                : 'M90 130 Q100 137 110 130'
          }
          fill="none"
          stroke="#3A2A1C"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </g>

      <g className="mascot-sparkles" aria-hidden="true">
        <circle cx="34" cy="106" r="4" fill="#F2C94C" />
        <path
          d="M168 100 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z"
          fill="#F2C94C"
        />
        <circle cx="150" cy="34" r="3" fill="#F2C94C" />
        <circle cx="44" cy="162" r="2.5" fill="#F2C94C" />
      </g>
    </svg>
  );
}
