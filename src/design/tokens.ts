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
} as const;

export interface ContrastPair {
  name: string;
  foreground: string;
  background: string;
  minimum: number;
}

export const contrastPairs: ContrastPair[] = [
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
