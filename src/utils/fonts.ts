import { FontFamilyId } from '../types/folio';

export interface FolioFontSpec {
  id: FontFamilyId;
  label: string;
  category: 'handwriting' | 'editorial';
  cssFamily: string;
  styleNote: string;
  sampleLine: string;
}

export const FOLIO_FONTS: FolioFontSpec[] = [
  {
    id: 'caveat',
    label: 'Caveat',
    category: 'handwriting',
    cssFamily: "'Caveat', cursive",
    styleNote: 'Natural felt-tip margin handwriting',
    sampleLine: 'Quick marginalia & expressive lecture observations.',
  },
  {
    id: 'kalam',
    label: 'Kalam',
    category: 'handwriting',
    cssFamily: "'Kalam', cursive",
    styleNote: 'Crisp ballpoint notebook script',
    sampleLine: 'Structured derivation notes with clear legibility.',
  },
  {
    id: 'patrick-hand',
    label: 'Patrick Hand',
    category: 'handwriting',
    cssFamily: "'Patrick Hand', cursive",
    styleNote: 'Neat student print lettering',
    sampleLine: 'Flashcard definitions, outlines & daily summaries.',
  },
  {
    id: 'architects-daughter',
    label: 'Architects Daughter',
    category: 'handwriting',
    cssFamily: "'Architects Daughter', cursive",
    styleNote: 'Architectural drafting & diagram print',
    sampleLine: 'SECTION A-A · STRUCTURAL CROSS-SECTION CALLOUT.',
  },
  {
    id: 'shadows-into-light',
    label: 'Shadows Into Light',
    category: 'handwriting',
    cssFamily: "'Shadows Into Light', cursive",
    styleNote: 'Airy pencil & studio sketchbook hand',
    sampleLine: 'Light graphite annotations & open concept sketches.',
  },
  {
    id: 'indie-flower',
    label: 'Indie Flower',
    category: 'handwriting',
    cssFamily: "'Indie Flower', cursive",
    styleNote: 'Relaxed organic journal script',
    sampleLine: 'Personal reflections, reading logs & morning pages.',
  },
  {
    id: 'dancing-script',
    label: 'Dancing Script',
    category: 'handwriting',
    cssFamily: "'Dancing Script', cursive",
    styleNote: 'Fluid fountain-pen calligraphy',
    sampleLine: 'Chapter titles, epigraphs & archival signatures.',
  },
  {
    id: 'serif',
    label: 'Fraunces Serif',
    category: 'editorial',
    cssFamily: "var(--folio-font-serif)",
    styleNote: 'High-contrast editorial monograph face',
    sampleLine: 'Long-form essays, theses & primary citations.',
  },
  {
    id: 'sans',
    label: 'Plus Jakarta Sans',
    category: 'editorial',
    cssFamily: "var(--folio-font-sans)",
    styleNote: 'Swiss grotesque precision sans',
    sampleLine: 'Structured briefs, tables & clean studio hierarchies.',
  },
  {
    id: 'mono',
    label: 'JetBrains Mono',
    category: 'editorial',
    cssFamily: "var(--folio-font-mono)",
    styleNote: 'Tabular monospace technical face',
    sampleLine: 'S = -k_B * sum(p_i * ln(p_i)) // v1.04',
  },
];

export const HANDWRITING_FONTS = FOLIO_FONTS.filter((f) => f.category === 'handwriting');
export const EDITORIAL_FONTS = FOLIO_FONTS.filter((f) => f.category === 'editorial');

export function getFontCssFamily(id?: FontFamilyId | string): string {
  const match = FOLIO_FONTS.find((f) => f.id === id);
  return match ? match.cssFamily : 'var(--folio-font-serif)';
}

export function getFontLabel(id?: FontFamilyId | string): string {
  const match = FOLIO_FONTS.find((f) => f.id === id);
  return match ? match.label : 'Fraunces Serif';
}
