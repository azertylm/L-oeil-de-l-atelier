/**
 * @file octet/suivi.ts
 * Suivi des retours : Octet compare les avis envoyés depuis CE navigateur (etat.ts) au journal public des améliorations
 * (`changelog-labo.json`, écrit seulement pour un changement réellement en ligne). Une seule requête, seulement si la
 * personne a déjà donné un avis, seulement sur alphabette.eu, mise en cache 6 h dans l'onglet.
 */
import { surLeLaboratoire } from '../labo/confidentialite';
import { lireMemoire } from './etat';
import type { ChangelogLabo } from './moteur';

export const URL_CHANGELOG = '/api/labo/changelog-labo.json';
const CLE_CACHE = 'alphabette.octet.changelog';
const DUREE_CACHE = 6 * 3600 * 1000;

export async function chargerChangelog(): Promise<ChangelogLabo | null> {
  if (!surLeLaboratoire() || lireMemoire().mesAvis.length === 0) return null;
  try {
    const c = JSON.parse(sessionStorage.getItem(CLE_CACHE) || 'null') as { t: number; d: ChangelogLabo } | null;
    if (c && Date.now() - c.t < DUREE_CACHE) return c.d;
  } catch { /* pas de cache : on interroge */ }
  try {
    const r = await fetch(URL_CHANGELOG, { cache: 'no-cache', credentials: 'omit' });
    if (!r.ok) return null;
    const d = (await r.json()) as ChangelogLabo;
    try { sessionStorage.setItem(CLE_CACHE, JSON.stringify({ t: Date.now(), d })); } catch { /* trop gros ou refusé : tant pis */ }
    return d;
  } catch {
    return null;
  }
}
