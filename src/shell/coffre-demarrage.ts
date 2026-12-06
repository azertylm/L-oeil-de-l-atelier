/**
 * @file coffre-demarrage.ts
 * Démarrage automatique du Passeport sur chaque page de l'écosystème (applis React et pages HTML) :
 * si un code Passeport est enregistré sur cet appareil, les réglages sont synchronisés au chargement, au retour sur
 * l'onglet et dès qu'un réglage change (thème, taille BIG, contraste, dictée, voix, clé API). Sans code : ne fait rien.
 *
 * Sobre et discret : aucune fenêtre, aucune visite guidée, aucun bruit en cas d'erreur (les réglages restent sur l'appareil ;
 * l'état est lisible sur /passeport/). Un seul appel réseau à la fois, jamais plus d'un toutes les 15 secondes.
 */
import { codeLocal, collecterReglages, poserAttributs, synchroniserCetAppareil, type ResultatSynchro } from './coffre';

export const EVENEMENT_PASSEPORT = 'alphabette:passeport';
export const CLE_STATUT = 'alphabette.passeport.statut';
const INTERVALLE_MS = 15_000;

export interface StatutPasseport { maj: number; etat: ResultatSynchro['etat'] | 'erreur'; message?: string }

/** Le service vit sur le Laboratoire (api/coffre.php) ; en local, sur la même origine. */
export function origineService(): string {
  if (typeof location === 'undefined') return 'https://alphabette.eu';
  return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? location.origin : 'https://alphabette.eu';
}

const STYLE_ID = 'ab-style-contraste';
/** « Contraste élevé » : texte secondaire à pleine encre et contour de focus épais (WCAG AAA). Idempotent. */
export function installerStyleContraste(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent =
    'html[data-ab-contraste="eleve"]{--ab-muted:#1e293b;--ab-trait:#0f172a}' +
    'html[data-ab-contraste="eleve"][data-ab-theme="nuit"]{--ab-muted:#f1f5f9;--ab-trait:#f8fafc}' +
    'html[data-ab-contraste="eleve"] :focus-visible{outline:3px solid currentColor!important;outline-offset:2px!important}' +
    'html[data-ab-contraste="eleve"] #ab-barres .ab-bar__sub,html[data-ab-contraste="eleve"] #ab-barres [class*="sous"]{opacity:1!important}';
  document.head.appendChild(s);
}

function enregistrerStatut(s: StatutPasseport): void { try { localStorage.setItem(CLE_STATUT, JSON.stringify(s)); } catch { /* rien */ } }
export function lireStatut(): StatutPasseport | null { try { return JSON.parse(localStorage.getItem(CLE_STATUT) || 'null'); } catch { return null; } }

/** Lance la synchronisation automatique. Renvoie une fonction d'arrêt. */
export function demarrerPasseport(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !codeLocal()) return () => {};
  installerStyleContraste();
  poserAttributs(collecterReglages());
  let enCours = false;
  let derniere = 0;
  let signature = '';

  const synchro = async (force = false): Promise<void> => {
    if (enCours || !codeLocal()) return;
    if (!force && Date.now() - derniere < INTERVALLE_MS) return;
    enCours = true;
    derniere = Date.now();
    try {
      const r = await synchroniserCetAppareil(origineService());
      signature = JSON.stringify(collecterReglages());
      if (r) {
        enregistrerStatut({ maj: Date.now(), etat: r.etat });
        if (r.etat === 'synchronise' || r.etat === 'fusionne') window.dispatchEvent(new CustomEvent(EVENEMENT_PASSEPORT, { detail: r }));
      }
    } catch (e) {
      enregistrerStatut({ maj: Date.now(), etat: 'erreur', message: e instanceof Error ? e.message : 'Synchronisation impossible.' });
    } finally { enCours = false; }
  };

  const debut = window.setTimeout(() => { void synchro(true); }, 1500); // après le premier affichage : ne gêne jamais le chargement
  const regard = window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (JSON.stringify(collecterReglages()) !== signature) void synchro();
  }, INTERVALLE_MS);
  const retour = () => { if (document.visibilityState === 'visible') void synchro(); };
  document.addEventListener('visibilitychange', retour);
  return () => { window.clearTimeout(debut); window.clearInterval(regard); document.removeEventListener('visibilitychange', retour); };
}
