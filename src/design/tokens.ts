/**
 * White & Gold design tokens (docs/23-white-gold-design-tokens.md).
 * The same palette is mirrored in `src/styles/tokens.css`; a test keeps them
 * in sync and verifies WCAG AA contrast for every text pair we use.
 */
export const palette = {
  ivory: '#FFFDF7',
  white: '#FFFFFF',
  gold: '#D4A017',
  goldBright: '#F2C94C',
  goldTint: '#FBF3D9',
  goldInk: '#6B4E00',
  goldStrong: '#8A6508',
  charcoal: '#2B2620',
  charcoalSoft: '#5B5147',
  success: '#2E9E5B',
  successInk: '#1E6B3D',
  danger: '#D64545',
  dangerInk: '#B83232',
  espresso: '#171310',
  espressoSurface: '#221D18',
  espressoRaised: '#2C251F',
  cream: '#F5EBDA',
  creamMuted: '#C9B99F',
  darkBorder: '#3A2F24',
  darkSuccess: '#6FD39A',
  darkDanger: '#FF8A8A',
  border: '#EADFC0',
  primaryHover: '#F7D566',
  jewelRose: '#C2417A',
  jewelBlue: '#2F7FB8',
  jewelViolet: '#6B5BD2',
  jewelTeal: '#0F8B8D',
  jewelAmber: '#D97706',
  codeString: '#B7E4C7',
  codeType: '#A8C7FA',
  codeRose: '#E58B7A',
  sunken: '#F6EFE0',
  inkFaint: '#6F6455',
  warning: '#B26A00',
  warningInk: '#7A4A00',
  warningBg: '#FDF1D6',
  darkWarning: '#F5B94A',
  darkWarningBg: '#3A2B12',
  darkInkFaint: '#A89A86',
  blockSay: '#0072B2',
  blockAsk: '#CC79A7',
  blockRemember: '#E69F00',
  blockIf: '#009E73',
  blockRepeat: '#56B4E9',
  blockMath: '#D55E00',
  blockGame: '#999933',
  blockComment: '#4D4D4D',
} as const;

/** v6 spacing scale: 4/8/12/16/24/32/48 only. */
export const spacing = {
  half: '4px',
  1: '8px',
  '1-5': '12px',
  2: '16px',
  3: '24px',
  4: '32px',
  5: '48px',
  6: '48px',
  7: '48px',
  8: '48px',
} as const;

/** v6 typography scale: 12/14/16/20/28/40 (rem-based for 200% text scaling). */
export const typography = {
  xs: '0.75rem',
  sm: '0.875rem',
  md: '1rem',
  lg: '1.25rem',
  xl: '1.75rem',
  '2xl': '1.75rem',
  '3xl': '2.5rem',
  display: '2.5rem',
} as const;

/** One radius family (12/16/20/28 + pill), blocks rounder than inputs, panels roundest. */
export const radius = {
  small: '12px',
  input: '16px',
  card: '20px',
  block: '20px',
  panel: '28px',
  pill: '999px',
} as const;

/** Exactly three elevations: resting, floating panel, dragged block. */
export const elevation = {
  resting: '0 8px 22px rgba(139, 101, 8, 0.1), 0 1px 3px rgba(139, 101, 8, 0.08)',
  panel: '0 22px 60px rgba(139, 101, 8, 0.18)',
  drag: '0 26px 46px rgba(139, 101, 8, 0.24), 0 4px 12px rgba(139, 101, 8, 0.16)',
} as const;

/** 8 colour-blind-checked block category colours (Okabe-Ito family). */
export const blockCategories = {
  say: palette.blockSay,
  ask: palette.blockAsk,
  remember: palette.blockRemember,
  if: palette.blockIf,
  repeat: palette.blockRepeat,
  math: palette.blockMath,
  game: palette.blockGame,
  comment: palette.blockComment,
} as const;

/** Predictable icon sizes instead of one-off pixel numbers. */
export const iconSizes = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 22,
  xl: 30,
} as const;

export const focusRing = {
  width: '3px',
  offset: '2px',
} as const;

export const motion = {
  micro: '120ms cubic-bezier(0.2, 0.8, 0.2, 1)',
  standard: '200ms cubic-bezier(0.22, 1, 0.36, 1)',
  expressive: '320ms cubic-bezier(0.22, 1, 0.36, 1)',
  celebrate: '720ms cubic-bezier(0.22, 1, 0.36, 1)',
  nudge: '1.3s ease-in-out',
  idle: '4s linear',
  shimmer: '1.2s ease-in-out',
  spring: '220ms cubic-bezier(0.34, 1.56, 0.64, 1)',
  springSoft: '320ms cubic-bezier(0.22, 1, 0.36, 1)',
  quick: '120ms cubic-bezier(0.2, 0.8, 0.2, 1)',
  enter: '200ms cubic-bezier(0.22, 1, 0.36, 1)',
} as const;

export const densityModes = {
  comfortable: { controlHeight: '44px', cardRadius: '20px' },
  compact: { controlHeight: '36px', cardRadius: '14px' },
} as const;

export type IconSize = (typeof iconSizes)[keyof typeof iconSizes];

export interface ContrastPair {
  name: string;
  foreground: string;
  background: string;
  minimum: number;
}

export const contrastPairs: ContrastPair[] = [
  { name: 'ink faint on white', foreground: palette.inkFaint, background: palette.white, minimum: 4.5 },
  { name: 'ink faint on gold tint', foreground: palette.inkFaint, background: palette.goldTint, minimum: 4.5 },
  { name: 'ink faint on sunken', foreground: palette.inkFaint, background: palette.sunken, minimum: 4.5 },
  { name: 'warning ink on white', foreground: palette.warningInk, background: palette.white, minimum: 4.5 },
  { name: 'warning ink on warning bg', foreground: palette.warningInk, background: palette.warningBg, minimum: 4.5 },
  { name: 'dark warning on dark surface', foreground: palette.darkWarning, background: palette.espressoSurface, minimum: 4.5 },
  { name: 'dark warning on dark raised', foreground: palette.darkWarning, background: palette.espressoRaised, minimum: 4.5 },
  { name: 'dark warning on warning bg', foreground: palette.darkWarning, background: palette.darkWarningBg, minimum: 4.5 },
  { name: 'dark ink faint on dark surface', foreground: palette.darkInkFaint, background: palette.espressoSurface, minimum: 4.5 },
  { name: 'dark ink faint on dark raised', foreground: palette.darkInkFaint, background: palette.espressoRaised, minimum: 4.5 },
  { name: 'charcoal on sunken', foreground: palette.charcoal, background: palette.sunken, minimum: 4.5 },
  { name: 'charcoal on ivory', foreground: palette.charcoal, background: palette.ivory, minimum: 4.5 },
  { name: 'charcoal on white', foreground: palette.charcoal, background: palette.white, minimum: 4.5 },
  { name: 'charcoal on gold tint', foreground: palette.charcoal, background: palette.goldTint, minimum: 4.5 },
  { name: 'charcoal on bright gold button', foreground: palette.charcoal, background: palette.goldBright, minimum: 4.5 },
  { name: 'charcoal on hover gold button', foreground: palette.charcoal, background: palette.primaryHover, minimum: 4.5 },
  { name: 'gold ink on ivory', foreground: palette.goldInk, background: palette.ivory, minimum: 4.5 },
  { name: 'gold ink on white', foreground: palette.goldInk, background: palette.white, minimum: 4.5 },
  { name: 'gold ink on gold tint', foreground: palette.goldInk, background: palette.goldTint, minimum: 4.5 },
  { name: 'muted text on white', foreground: palette.charcoalSoft, background: palette.white, minimum: 4.5 },
  { name: 'muted text on ivory', foreground: palette.charcoalSoft, background: palette.ivory, minimum: 4.5 },
  { name: 'success ink on white', foreground: palette.successInk, background: palette.white, minimum: 4.5 },
  { name: 'success ink on gold tint', foreground: palette.successInk, background: palette.goldTint, minimum: 4.5 },
  { name: 'danger ink on white', foreground: palette.dangerInk, background: palette.white, minimum: 4.5 },
  { name: 'danger ink on gold tint', foreground: palette.dangerInk, background: palette.goldTint, minimum: 4.5 },
  { name: 'white on gold strong', foreground: palette.white, background: palette.goldStrong, minimum: 4.5 },
  { name: 'dark body on espresso', foreground: palette.cream, background: palette.espresso, minimum: 4.5 },
  { name: 'dark body on dark surface', foreground: palette.cream, background: palette.espressoSurface, minimum: 4.5 },
  { name: 'dark muted on dark surface', foreground: palette.creamMuted, background: palette.espressoSurface, minimum: 4.5 },
  { name: 'dark muted on raised surface', foreground: palette.creamMuted, background: palette.espressoRaised, minimum: 4.5 },
  { name: 'dark accent on surface', foreground: palette.goldBright, background: palette.espressoSurface, minimum: 4.5 },
  { name: 'dark accent on raised surface', foreground: palette.goldBright, background: palette.espressoRaised, minimum: 4.5 },
  { name: 'dark success on surface', foreground: palette.darkSuccess, background: palette.espressoSurface, minimum: 4.5 },
  { name: 'dark danger on raised surface', foreground: palette.darkDanger, background: palette.espressoRaised, minimum: 4.5 },
];
