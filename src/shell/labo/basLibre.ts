/**
 * @file labo/basLibre.ts
 * alphabette.eu : plus aucun bouton flottant en bas de l'écran (le ⚙ « Confort » à gauche, la pilule « Pause / Masquer » d'Octet
 * à droite, la souris-lanceur). Les cartes et le bouton d'avis restent libres. Ces réglages passent dans le menu « … »
 * de la barre du bas ; les boutons d'origine existent toujours (cachés) : le menu ne fait que cliquer dessus.
 * Jamais appliqué hors alphabette.eu (la vitrine .fr garde sa présentation).
 */
import { surLeLaboratoire } from './confidentialite';

const CSS = 'html body .ab-socle-bouton,html body #octet-controls,html body div.ab-octet{display:none!important}';

export function libererBasEcran(): void {
  if (typeof document === 'undefined' || !surLeLaboratoire() || document.getElementById('abt-bas-libre')) return;
  const s = document.createElement('style'); s.id = 'abt-bas-libre'; s.textContent = CSS; document.head.appendChild(s);
}

const bouton = (id: string) => document.getElementById(id) as HTMLButtonElement | null;

/** Octet (mascotte) est-il chargé sur cette page avec ses réglages Pause / Masquer ? */
export function octetReglable(): boolean { return !!bouton('btn-octet-pause') && !!bouton('btn-octet-hide'); }
export function octetEnPause(): boolean { return bouton('btn-octet-pause')?.getAttribute('aria-pressed') === 'true'; }
export function octetMasque(): boolean { return bouton('btn-octet-hide')?.getAttribute('aria-pressed') === 'true'; }
export function basculerPauseOctet(): void { bouton('btn-octet-pause')?.click(); }
export function basculerMasqueOctet(): void { bouton('btn-octet-hide')?.click(); }

/** Tiroir « Réglages et confort » (public/assets/socle/tiroir-confort.js), s'il est chargé. */
export function confortDisponible(): boolean {
  return typeof (globalThis as { AlphabetteTiroir?: unknown }).AlphabetteTiroir !== 'undefined';
}
export function ouvrirConfort(): void {
  (globalThis as { AlphabetteTiroir?: { ouvrir: () => void } }).AlphabetteTiroir?.ouvrir();
}
