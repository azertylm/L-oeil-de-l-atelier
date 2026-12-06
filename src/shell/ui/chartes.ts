/**
 * @file ui/chartes.ts
 * Chartes graphiques d'Alphabette UI : `fr` (La Vitrine), `eu` (Le Laboratoire), neutre, ou une charte de créateur.
 * Une charte posée change à la fois les composants (`--abui-*`) et la double barre (`--abu-*`, `data-univers`).
 * Une charte de créateur n'est acceptée que si chaque paire atteint WCAG AAA : sinon `ErreurCharte` liste les paires fautives.
 */
import { lireCouleur, verifierJeu, type JeuCouleurs, type ProblemeContraste } from './contraste';

export type NomCharte = 'neutre' | 'fr' | 'eu';

/** Couleurs d'un mode, plus celles de la barre supérieure (fond sombre ou clair, texte lisible dessus). */
export interface JeuCharte extends JeuCouleurs { barreFond: string; barreEncre: string }

export interface CharteSurMesure {
  /** Nom court, lettres et chiffres (sert d'identifiant). */
  nom: string;
  /** Famille de police CSS, facultative. */
  police?: string;
  jour: JeuCharte;
  onyx: JeuCharte;
}

export class ErreurCharte extends Error {
  constructor(public problemes: ProblemeContraste[]) {
    super(`Charte refusée (WCAG AAA) : ${problemes.map((p) => `${p.paire} ${p.ratio}:1 (minimum ${p.minimum}:1)`).join(' ; ')}`);
  }
}

/** Univers de la double barre qui correspond à chaque charte d'origine. */
export const UNIVERS_DE_CHARTE: Record<NomCharte, 'vitrine' | 'labo' | null> = { neutre: null, fr: 'vitrine', eu: 'labo' };

const CLES: (keyof JeuCharte)[] = ['fond', 'surface', 'encre', 'doux', 'trait', 'accent', 'surAccent', 'lien', 'focus', 'danger', 'succes', 'barreFond', 'barreEncre'];

/** Problèmes d'une charte de créateur, mode clair puis Onyx (liste vide = acceptée). */
export function validerCharte(c: CharteSurMesure): ProblemeContraste[] {
  const problemes: ProblemeContraste[] = [];
  for (const [mode, jeu] of [['clair', c.jour], ['Onyx', c.onyx]] as const) {
    for (const k of CLES) if (!lireCouleur(String(jeu?.[k] ?? ''))) problemes.push({ paire: `${mode} : couleur « ${k} » illisible`, ratio: 0, minimum: 0 });
    if (!problemes.length) for (const p of verifierJeu(jeu)) problemes.push({ ...p, paire: `${mode} : ${p.paire}` });
  }
  return problemes;
}

const nomSur = (n: string) => /^[a-z0-9-]{2,30}$/i.test(n);
const policeSure = (p: string) => /^[\w\s,'"-]{1,120}$/.test(p);

function bloc(selecteur: string, j: JeuCharte, police?: string): string {
  const v: [string, string][] = [
    ['--abui-fond', j.fond], ['--abui-surface', j.surface], ['--abui-encre', j.encre], ['--abui-doux', j.doux], ['--abui-trait', j.trait],
    ['--abui-accent', j.accent], ['--abui-sur-accent', j.surAccent], ['--abui-lien', j.lien], ['--abui-focus', j.focus],
    ['--abui-danger', j.danger], ['--abui-succes', j.succes],
    // Double barre : mêmes couleurs, relues par pop/barres.css.
    ['--abu-eco-fond', j.barreFond], ['--abu-eco-encre', j.barreEncre], ['--abu-eco-doux', j.barreEncre], ['--abu-fond', j.fond], ['--abu-encre', j.encre],
    ['--abu-doux', j.doux], ['--abu-trait', j.trait], ['--abu-puce', j.surface], ['--abu-puce-h', j.surface], ['--abu-accent', j.accent],
    ['--abu-sur-accent', j.surAccent], ['--abu-don', j.accent], ['--abu-big', j.accent], ['--abu-or', j.accent], ['--abu-or-encre', j.surAccent], ['--abu-or-clair', j.accent],
  ];
  if (police) { v.push(['--abui-police', police], ['--abu-police', police]); }
  return `${selecteur}{${v.map(([k, x]) => `${k}:${x}`).join(';')}}`;
}

/**
 * Pose une charte sur la page. Une charte de créateur est vérifiée avant d'être écrite (ErreurCharte si elle n'est pas AAA).
 * Renvoie le nom de la charte posée.
 */
export function appliquerCharte(charte: NomCharte | CharteSurMesure, racine: HTMLElement = document.documentElement): string {
  const doc = racine.ownerDocument;
  doc.getElementById('abui-charte-perso')?.remove();
  if (typeof charte === 'string') {
    if (charte === 'neutre') { delete racine.dataset.abuiCharte; delete racine.dataset.univers; }
    else { racine.dataset.abuiCharte = charte; racine.dataset.univers = UNIVERS_DE_CHARTE[charte] ?? ''; }
    return charte;
  }
  if (!nomSur(charte.nom)) throw new Error('Le nom d’une charte tient en lettres, chiffres et tirets (2 à 30).');
  if (charte.police && !policeSure(charte.police)) throw new Error('Police refusée : seuls des noms de familles sont acceptés.');
  const problemes = validerCharte(charte);
  if (problemes.length) throw new ErreurCharte(problemes);
  const style = doc.createElement('style');
  style.id = 'abui-charte-perso';
  style.textContent = bloc("html[data-abui-charte='perso']", charte.jour, charte.police) + bloc("html[data-abui-charte='perso'][data-ab-theme='nuit']", charte.onyx);
  doc.head.appendChild(style);
  racine.dataset.abuiCharte = 'perso';
  racine.dataset.univers = 'perso';
  return charte.nom;
}
