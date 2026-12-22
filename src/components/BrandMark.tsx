import { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/** Shared white-and-gold fox mark used by the header, splash and About screen. */
export function BrandMark({ size = 38, className }: BrandMarkProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bg = `brand-bg-${id}`;
  const shine = `brand-shine-${id}`;
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      width={size}
      height={size}
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--gold-bright)" />
          <stop offset="1" stopColor="var(--gold)" />
        </linearGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--white)" stopOpacity="0.75" />
          <stop offset="1" stopColor="var(--white)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="14" fill={`url(#${bg})`} />
      <rect x="5" y="5" width="38" height="18" rx="10" fill={`url(#${shine})`} />
      <path d="M13 20 17 8l9 8Z" fill="var(--ivory)" />
      <path d="M35 20 31 8l-9 8Z" fill="var(--ivory)" />
      <path d="M17 13.5 18 9.5l4 3.7Z" fill="var(--code-rose)" />
      <path d="M31 13.5 30 9.5l-4 3.7Z" fill="var(--code-rose)" />
      <ellipse cx="24" cy="27" rx="14" ry="12" fill="var(--gold-bright)" />
      <ellipse cx="24" cy="31" rx="8" ry="6" fill="var(--ivory)" />
      <circle cx="19" cy="25" r="1.8" fill="var(--charcoal)" />
      <circle cx="29" cy="25" r="1.8" fill="var(--charcoal)" />
      <circle cx="19.6" cy="24.4" r="0.55" fill="var(--white)" />
      <circle cx="29.6" cy="24.4" r="0.55" fill="var(--white)" />
      <path
        d="M22 31q2 2 4 0"
        stroke="var(--charcoal)"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="m9 30 1.1 2.5L12.6 34l-2.5 1.1L9 37.6 7.9 35.1 5.4 34l2.5-1.5Z"
        fill="var(--ivory)"
        opacity="0.9"
      />
      <path
        d="m39 9 .8 1.8 1.8.8-1.8.8L39 14.2l-.8-1.8-1.8-.8 1.8-.8Z"
        fill="var(--ivory)"
        opacity="0.9"
      />
    </svg>
  );
}
