/**
 * @file ui/contraste.ts
 * Calcul de contraste WCAG 2.x (sans dépendance). Sert à valider les chartes des créateurs et les tests AAA.
 *   AAA : texte ≥ 7:1 (≥ 4,5:1 pour le grand texte) ; composants d'interface et focus ≥ 3:1.
 */
export interface Rgb { r: number; g: number; b: number }

/** « #abc », « #aabbcc » ou « rgb(1,2,3) » → composantes 0-255, ou null si illisible. */
export function lireCouleur(texte: string): Rgb | null {
  const t = texte.trim().toLowerCase();
  const court = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t);
  if (court) return { r: parseInt(court[1] + court[1], 16), g: parseInt(court[2] + court[2], 16), b: parseInt(court[3] + court[3], 16) };
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(t);
  if (long) return { r: parseInt(long[1], 16), g: parseInt(long[2], 16), b: parseInt(long[3], 16) };
  const f = /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})/.exec(t);
  if (f) return { r: Math.min(255, +f[1]), g: Math.min(255, +f[2]), b: Math.min(255, +f[3]) };
  return null;
}

function canal(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function luminance(c: Rgb): number {
  return 0.2126 * canal(c.r) + 0.7152 * canal(c.g) + 0.0722 * canal(c.b);
}

/** Rapport de contraste entre deux couleurs (1 à 21). NaN si une couleur est illisible. */
export function contraste(a: string, b: string): number {
  const ca = lireCouleur(a);
  const cb = lireCouleur(b);
  if (!ca || !cb) return NaN;
  const la = luminance(ca);
  const lb = luminance(cb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export type Niveau = 'AAA' | 'AA' | 'insuffisant';

/** Niveau atteint par un texte (grand = ≥ 24 px, ou ≥ 19 px en gras). */
export function niveauTexte(ratio: number, grand = false): Niveau {
  if (ratio >= (grand ? 4.5 : 7)) return 'AAA';
  if (ratio >= (grand ? 3 : 4.5)) return 'AA';
  return 'insuffisant';
}

/** Paires à contrôler pour une charte : [nom, avant-plan, arrière-plan, minimum]. */
export const MIN_TEXTE_AAA = 7;
export const MIN_COMPOSANT = 3;

export interface JeuCouleurs {
  fond: string; surface: string; encre: string; doux: string; trait: string;
  accent: string; surAccent: string; lien: string; focus: string; danger: string; succes: string;
}

export interface ProblemeContraste { paire: string; ratio: number; minimum: number }

/** Liste les paires qui n'atteignent pas WCAG AAA (liste vide = conforme). */
export function verifierJeu(j: JeuCouleurs): ProblemeContraste[] {
  const paires: [string, string, string, number][] = [
    ['encre sur fond', j.encre, j.fond, MIN_TEXTE_AAA],
    ['encre sur surface', j.encre, j.surface, MIN_TEXTE_AAA],
    ['texte secondaire sur fond', j.doux, j.fond, MIN_TEXTE_AAA],
    ['texte secondaire sur surface', j.doux, j.surface, MIN_TEXTE_AAA],
    ['texte du bouton sur accent', j.surAccent, j.accent, MIN_TEXTE_AAA],
    ['lien sur fond', j.lien, j.fond, MIN_TEXTE_AAA],
    ['lien sur surface', j.lien, j.surface, MIN_TEXTE_AAA],
    ['erreur sur fond', j.danger, j.fond, MIN_TEXTE_AAA],
    ['erreur sur surface', j.danger, j.surface, MIN_TEXTE_AAA],
    ['succès sur fond', j.succes, j.fond, MIN_TEXTE_AAA],
    ['bordure sur fond', j.trait, j.fond, MIN_COMPOSANT],
    ['bordure sur surface', j.trait, j.surface, MIN_COMPOSANT],
    ['anneau de focus sur fond', j.focus, j.fond, MIN_COMPOSANT],
    ['anneau de focus sur surface', j.focus, j.surface, MIN_COMPOSANT],
  ];
  const problemes: ProblemeContraste[] = [];
  for (const [paire, a, b, minimum] of paires) {
    const ratio = contraste(a, b);
    if (!(ratio >= minimum)) problemes.push({ paire, ratio: Number.isNaN(ratio) ? 0 : Math.round(ratio * 100) / 100, minimum });
  }
  return problemes;
}
