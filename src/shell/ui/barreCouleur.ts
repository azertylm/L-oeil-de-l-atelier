/**
 * @file ui/barreCouleur.ts
 * Couleurs de la double barre, dérivées de la couleur d'identité de CHAQUE application (WCAG AAA garanti).
 *
 * À partir d'une couleur d'accent (`data-accent`, `AlphaAppConfig.accent`), on calcule — pour chaque thème (jour / Onyx)
 * et chaque site (.fr / .eu) — une palette complète de la double barre, puis on l'écrit en variables CSS sur <html> :
 *
 *   --app-bar-primary    fond de la barre supérieure (plein, soutenu)
 *   --app-bar-secondary  fond de la barre de l'application (même famille, nuance voisine)
 *   --app-bar-text       texte et icônes de la barre supérieure
 *   --app-bar-doux       texte secondaire de la barre supérieure
 *   --app-bar-text-2     texte et icônes de la barre de l'application (titre, boutons)
 *   --app-bar-muted-2    sous-titre de la barre de l'application
 *   --app-bar-border     séparation entre les deux barres et bordures des boutons
 *   --app-bar-chip / --app-bar-chip-h   fond des boutons (repos / survol)
 *   --app-bar-accent / --app-bar-on-accent   bouton actif (BIG, mode actif, onglet sélectionné) et son texte
 *   --app-bar-site-on / --app-bar-on-site-on  site courant dans la barre supérieure et son texte
 *   --app-bar-focus / --app-bar-focus-2       anneau de focus (barre supérieure / barre de l'application)
 *
 * Règles tenues pour TOUTE couleur d'accent (voir tests/ui/test_barre_couleur.mjs, qui balaie toutes les teintes) :
 *   texte ≥ 7:1 sur chaque fond sur lequel il se pose ; bordures, bouton actif et focus ≥ 3:1 (≥ 4,5:1 visé) ;
 *   .eu toujours plus clair que .fr (fond de chaque barre), en jour comme en Onyx.
 *
 * Ce fichier est recopié tel quel dans public/assets/alphabette-barre.js (entre les repères BARRE-COULEUR) par
 * scripts/sync-barre-couleur.mjs : une seule source. Il ne dépend de rien d'autre.
 */

type Theme = 'jour' | 'nuit';
type Site = 'fr' | 'eu';

export interface PaletteBarre {
  primary: string; secondary: string; text: string; doux: string; text2: string; muted2: string; border: string;
  chip: string; chipH: string; accent: string; onAccent: string; siteOn: string; onSiteOn: string; focus: string; focus2: string;
}

const MIN = 7.2; // marge au-dessus de 7:1 : l'arrondi en hexadécimal ne fait jamais tomber sous le seuil
const MIN_UI = 3.2;
const BLANC = '#ffffff';

function borne(v: number, a: number, b: number): number { return Math.max(a, Math.min(b, v)); }

function hexVersRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** « #rrggbb » → teinte (0-360), saturation et clarté (0-1). */
export function hexVersHsl(hex: string): { h: number; s: number; l: number } {
  const rgb = hexVersRgb(hex) || [37, 99, 235];
  const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  let h = 0, s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s, l };
}

/** Teinte (0-360), saturation et clarté (0-100) → « #rrggbb ». */
export function hslVersHex(h: number, s: number, l: number): string {
  const S = borne(s, 0, 1), L = borne(l, 0, 100) / 100, c = (1 - Math.abs(2 * L - 1)) * S;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = L - c / 2;
  const hh = ((h % 360) + 360) % 360;
  const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  const hx = (v: number) => ('0' + Math.round((v + m) * 255).toString(16)).slice(-2);
  return '#' + hx(r) + hx(g) + hx(b);
}

function luminance(hex: string): number {
  const rgb = hexVersRgb(hex) || [0, 0, 0];
  const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}

/** Rapport de contraste WCAG entre deux couleurs « #rrggbb » (1 à 21). */
export function contrasteBarre(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Cherche, de `depart` vers `limite`, la première clarté dont la couleur tient `min` contre TOUS les fonds. */
function clarteTenant(h: number, s: number, depart: number, limite: number, fonds: string[], min: number): string {
  const pas = limite >= depart ? 1 : -1;
  let l = depart;
  for (;;) {
    const c = hslVersHex(h, s, l);
    if (fonds.every((f) => contrasteBarre(c, f) >= min) || l === limite) return c;
    l += pas;
  }
}

/** Plus grande clarté (0-100) d'une teinte qui garde `min` contre le blanc : plafond des fonds sombres sous texte clair. */
function plafondSousBlanc(h: number, s: number, min: number): number {
  let l = 45;
  while (l > 5 && contrasteBarre(BLANC, hslVersHex(h, s, l)) < min) l--;
  return l;
}

/** Palette de la double barre pour une couleur d'accent, un thème et un site. */
export function paletteBarre(couleur: string, theme: Theme, site: Site): PaletteBarre {
  const base = hexVersHsl(couleur);
  const h = base.h;
  const eu = site === 'eu';
  if (theme === 'jour') {
    // Jour : les DEUX barres restent dans la même teinte profonde (pétrole pour le hub), texte blanc, avec un écart subtil
    // entre barre supérieure et barre de l'application (plus de cassure foncé / pastel). .fr = exposition basse, .eu = relevée.
    const S = borne(base.s, 0.4, 0.7);
    let lmax = 40;
    while (lmax > 8 && contrasteBarre(BLANC, hslVersHex(h, S, lmax)) < MIN) lmax--;
    const pFr = Math.max(6, Math.round(lmax * 0.5));
    const pEu = Math.min(lmax - 1, Math.max(pFr + 4, lmax - 8));
    const P = eu ? pEu : pFr;
    const L2 = Math.min(lmax, P + 5);
    const primary = hslVersHex(h, S, P);
    const secondary = hslVersHex(h, S * 0.95, L2);
    const chip = hslVersHex(h, S * 0.9, Math.max(3, L2 - 5));
    const chipH = hslVersHex(h, S * 0.9, Math.max(2, L2 - 9));
    const fonds = [secondary, chip, chipH];
    const doux = clarteTenant(h, S * 0.5, 90, 99, [primary], MIN);
    const muted2 = clarteTenant(h, S * 0.5, 88, 99, fonds, MIN);
    const border = clarteTenant(h, S * 0.7, 55, 95, [secondary, chip], MIN_UI + 0.8);
    const accent = hslVersHex(h, S * 0.8, 90);
    const onAccent = clarteTenant(h, S, 16, 3, [accent], 7.4);
    return { primary, secondary, text: BLANC, doux, text2: BLANC, muted2, border, chip, chipH, accent, onAccent, siteOn: accent, onSiteOn: onAccent, focus: BLANC, focus2: BLANC };
  }
  // Onyx : fonds sombres mais nettement teintés (jamais gris neutre), .eu relevé par rapport à .fr.
  const S = borne(base.s * 0.8, 0.3, 0.55); // feutré : jamais criard sur fond sombre
  // Chaque fond est plafonné pour que le texte clair garde 7:1 même sur les teintes lumineuses (orange, jaune, vert) ;
  // .fr = 70 % du plafond au plus : l'écart .eu / .fr reste garanti pour toute teinte.
  const niveau = (s: number, cibleEu: number, cibleFr: number, min: number): number => {
    const c = plafondSousBlanc(h, s, min);
    return eu ? Math.min(cibleEu, c) : Math.min(cibleFr, Math.round(c * 0.7));
  };
  const primary = hslVersHex(h, S, Math.max(4, niveau(S, 19, 12, 7.4)));
  const secondary = hslVersHex(h, S * 0.9, Math.max(5, niveau(S * 0.9, 25, 17, 7.4)));
  const chipH = hslVersHex(h, S * 0.8, Math.max(7, niveau(S * 0.8, 35, 29, 7.4)));
  const chip = hslVersHex(h, S * 0.8, Math.max(5, niveau(S * 0.8, 30, 24, 7.4)));
  const text = clarteTenant(h, S * 0.3, 95, 99, [primary], MIN);
  const doux = clarteTenant(h, S * 0.5, 84, 99, [primary], MIN);
  const fonds = [secondary, chip, chipH];
  const text2 = clarteTenant(h, S * 0.2, 94, 100, fonds, MIN);
  const muted2 = clarteTenant(h, S * 0.5, 80, 99, fonds, MIN);
  const border = clarteTenant(h, S, 40, 90, [secondary, chip], MIN_UI + 0.8);
  const onAccent = hslVersHex(h, S, 6);
  const accent = clarteTenant(h, S + 0.1, 70, 98, [onAccent], 7.4);
  const siteOn = accent;
  const onSiteOn = onAccent;
  return { primary, secondary, text, doux, text2, muted2, border, chip, chipH, accent, onAccent, siteOn, onSiteOn, focus: BLANC, focus2: BLANC };
}

const VARIABLES: Array<[string, keyof PaletteBarre]> = [
  ['--app-bar-primary', 'primary'], ['--app-bar-secondary', 'secondary'], ['--app-bar-text', 'text'], ['--app-bar-doux', 'doux'],
  ['--app-bar-text-2', 'text2'], ['--app-bar-muted-2', 'muted2'], ['--app-bar-border', 'border'], ['--app-bar-chip', 'chip'],
  ['--app-bar-chip-h', 'chipH'], ['--app-bar-accent', 'accent'], ['--app-bar-on-accent', 'onAccent'], ['--app-bar-site-on', 'siteOn'],
  ['--app-bar-on-site-on', 'onSiteOn'], ['--app-bar-focus', 'focus'], ['--app-bar-focus-2', 'focus2'],
];

/** Fond de la barre supérieure (= --abu-eco-fond de pop/barres.css) par thème et site, pour <meta name="theme-color">. */
const COULEUR_SYSTEME: Record<string, string> = { jourfr: '#33200f', joureu: '#4a2f1b', nuitfr: '#1a0f08', nuiteu: '#2a1a0f' };

/**
 * Pose la palette sur <html> (variables CSS + `data-app-bar`), met à jour <meta name="theme-color"> (barre système d'Android)
 * et suit le thème : un changement jour ↔ Onyx (`data-ab-theme`) ou de site (`data-univers`) recalcule tout aussitôt.
 * Les couleurs changent par transition CSS (aucun éclair neutre) : voir barres.css.
 * Renvoie une fonction qui arrête le suivi.
 */
export function appliquerCouleursBarre(accent: string, racine?: HTMLElement): () => void {
  if (typeof document === 'undefined') return () => {};
  const r = racine || document.documentElement;
  const poser = () => {
    const theme: Theme = r.getAttribute('data-ab-theme') === 'nuit' ? 'nuit' : 'jour';
    const univers = r.getAttribute('data-univers');
    const site: Site = univers === 'labo' || (!univers && /(^|\.)alphabette\.eu$/i.test(location.hostname)) ? 'eu' : 'fr';
    const p = paletteBarre(accent || '#2563eb', theme, site);
    VARIABLES.forEach((v) => r.style.setProperty(v[0], p[v[1]]));
    r.setAttribute('data-app-bar', site);
    let meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; (document.head || r).appendChild(meta); }
    // Barre système (Android) : même brun que la barre supérieure (palette chaude de barres.css), jamais la teinte de l'appli.
    const couleurSysteme = COULEUR_SYSTEME[theme + site];
    if (meta.content !== couleurSysteme) meta.content = couleurSysteme;
  };
  poser();
  if (typeof MutationObserver === 'undefined') return () => {};
  const obs = new MutationObserver(poser);
  obs.observe(r, { attributes: true, attributeFilter: ['data-ab-theme', 'data-univers'] });
  return () => obs.disconnect();
}
