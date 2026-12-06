/**
 * @file octet/etat.ts
 * Mémoire d'Octet, en deux étages :
 *  1. LE CHOIX de la personne (actif / en pause / masqué) → préférences d'Alphabette (`Prefs.octet`) : cookie partagé .fr/.eu
 *     et Passeport. Un « Masquer » fait sur un site vaut donc partout, et suit la personne sur son autre appareil.
 *  2. LA MÉMOIRE de ce navigateur (`localStorage`, jamais envoyée ni transférée) : message de bienvenue déjà vu, retours déjà
 *     annoncés, avis envoyés, applications déjà visitées. Quelques dizaines d'octets, aucune donnée personnelle.
 */
import { ecrirePrefs, lirePrefs } from '../prefs';

export type ModeOctet = 'actif' | 'pause' | 'masque';
export const EVENEMENT_OCTET = 'alphabette:octet';
const CLE = 'alphabette.octet';

export interface AvisEnvoye { id: string; app: string; date: string }

export interface MemoireOctet {
  v: 1;
  /** Date (ISO) du premier accueil. Absente : jamais accueilli. */
  bienvenue?: string;
  /** Identifiants des messages d'aide déjà ouverts. */
  vus: string[];
  /** Avis dont l'amélioration a déjà été annoncée. */
  annonces: string[];
  /** Avis envoyés depuis ce navigateur (30 au plus, les plus récents). */
  mesAvis: AvisEnvoye[];
  /** Dernière suggestion d'une autre application (ms). */
  orientation?: number;
  /** Applications déjà ouvertes depuis ce navigateur (40 au plus). */
  visites: string[];
}

const VIDE = (): MemoireOctet => ({ v: 1, vus: [], annonces: [], mesAvis: [], visites: [] });

/** La mascotte animée (public/shared/octet-widget.js) garde ses propres boutons Pause/Masquer ici : on les respecte, un seul état pour la personne. */
const CLE_MASCOTTE = 'alphabette_octet_pref';

function lireMascotte(): { paused?: boolean; hidden?: boolean } & Record<string, unknown> {
  try { const b = JSON.parse(localStorage.getItem(CLE_MASCOTTE) || 'null'); return b && typeof b === 'object' ? b : {}; } catch { return {}; }
}

/** alphabette.fr : Octet est toujours affiché et actif, sans réglage « Pause » ni « Masquer » (ordre de Valentin, 02/12/2026). */
export function surAlphabetteFr(): boolean {
  const l = globalThis.location;
  return !!l && /(^|\.)alphabette\.fr$/i.test(l.hostname);
}

/** Les personnes peuvent-elles mettre Octet en pause ou le masquer ici ? Non sur alphabette.fr. */
export function octetMasquableIci(): boolean { return !surAlphabetteFr(); }

/** Efface un ancien « masqué / en pause » mémorisé : sur alphabette.fr, Octet reste visible pour tout le monde. */
function nettoyerMasquageFr(): void {
  try {
    const m = lireMascotte();
    if (m.hidden || m.paused) localStorage.setItem(CLE_MASCOTTE, JSON.stringify({ ...m, hidden: false, paused: false }));
    if (lirePrefs().octet && lirePrefs().octet !== 'actif') ecrirePrefs({ octet: 'actif' });
  } catch { /* ignoré */ }
}

export function lireMode(): ModeOctet {
  if (surAlphabetteFr()) { nettoyerMasquageFr(); return 'actif'; }
  const m = lirePrefs().octet;
  const mascotte = lireMascotte();
  if (m === 'masque' || mascotte.hidden === true) return 'masque';
  if (m === 'pause' || mascotte.paused === true) return 'pause';
  return 'actif';
}

export function ecrireMode(mode: ModeOctet): void {
  ecrirePrefs({ octet: mode });
  // La mascotte animée suit au prochain chargement de page (même choix, un seul état).
  try { localStorage.setItem(CLE_MASCOTTE, JSON.stringify({ ...lireMascotte(), paused: mode === 'pause', hidden: mode === 'masque' })); } catch { /* ignoré */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENEMENT_OCTET, { detail: { mode } }));
}

export function lireMemoire(): MemoireOctet {
  try {
    const b = JSON.parse(localStorage.getItem(CLE) || 'null') as Partial<MemoireOctet> | null;
    if (!b || b.v !== 1) return VIDE();
    const liste = (x: unknown, max: number) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string' && s.length < 80).slice(-max) : []);
    return {
      v: 1,
      bienvenue: typeof b.bienvenue === 'string' ? b.bienvenue : undefined,
      vus: liste(b.vus, 40),
      annonces: liste(b.annonces, 60),
      mesAvis: Array.isArray(b.mesAvis)
        ? b.mesAvis.filter((a): a is AvisEnvoye => !!a && typeof a.id === 'string' && /^[\w-]{3,60}$/.test(a.id) && typeof a.app === 'string' && typeof a.date === 'string').slice(-30)
        : [],
      orientation: typeof b.orientation === 'number' ? b.orientation : undefined,
      visites: liste(b.visites, 40),
    };
  } catch {
    return VIDE();
  }
}

export function ecrireMemoire(changement: Partial<MemoireOctet>): MemoireOctet {
  const m = { ...lireMemoire(), ...changement };
  try { localStorage.setItem(CLE, JSON.stringify(m)); } catch { /* navigation privée : Octet oublie, sans gravité */ }
  return m;
}

const ajouter = (liste: string[], x: string) => (liste.includes(x) ? liste : [...liste, x]);

export function noterVu(cle: string): void { const m = lireMemoire(); ecrireMemoire({ vus: ajouter(m.vus, cle) }); }
export function noterAnnonce(id: string): void { const m = lireMemoire(); ecrireMemoire({ annonces: ajouter(m.annonces, id) }); }
export function noterVisite(app: string): void {
  if (!app) return;
  const m = lireMemoire();
  if (!m.visites.includes(app)) ecrireMemoire({ visites: [...m.visites, app].slice(-40) });
}

/** À appeler quand un avis vient d'être envoyé (ou une suggestion) : Octet pourra dire quand elle aboutit. */
export function memoriserAvisEnvoye(id: string, app: string): void {
  if (!/^[\w-]{3,60}$/.test(id)) return;
  const m = lireMemoire();
  if (m.mesAvis.some((a) => a.id === id)) return;
  ecrireMemoire({ mesAvis: [...m.mesAvis, { id, app: String(app || '').slice(0, 60), date: new Date().toISOString() }].slice(-30) });
}
