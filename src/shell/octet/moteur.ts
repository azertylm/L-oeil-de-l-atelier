/**
 * @file octet/moteur.ts
 * Décide si Octet a quelque chose à dire, et quoi. Fonction pure : aucune lecture de page, aucun réseau, facile à tester.
 *
 * Règles de bienveillance :
 *  · en pause ou masqué, ou en Mode Calme : Octet ne dit rien de lui-même ;
 *  · un seul message à la fois, jamais deux fois le même ;
 *  · priorité : retour sur une suggestion > accueil (première visite) > orientation (à la fin d'une tâche, au plus tous les 3 jours).
 */
import { abreger } from './contenu';
import { BIENVENUE } from './contenu';
import type { MemoireOctet, ModeOctet } from './etat';

export const DELAI_ORIENTATION_MS = 3 * 24 * 3600 * 1000;

export interface AppReco { key: string; name: string; url?: string; description?: string; status?: string }

export interface ChangementLabo { probleme?: string; amelioration?: string; avis?: string[] }
export interface ChangelogLabo { apps?: Record<string, { passage?: string; changements?: ChangementLabo[] }> }

export type EvenementOctet = 'ouverture' | 'tache-terminee';

export interface ContexteOctet {
  mode: ModeOctet;
  calme: boolean;
  evenement: EvenementOctet;
  maintenant: number;
  memoire: MemoireOctet;
  appCourante?: string;
  apps?: AppReco[];
  changelog?: ChangelogLabo | null;
  /** Déjà un message affiché pendant cette visite. */
  dejaParle?: boolean;
}

export type TypeMessage = 'retour' | 'bienvenue' | 'orientation';
export interface MessageOctet {
  type: TypeMessage;
  /** Identifiant stable (sert à ne pas répéter). */
  cle: string;
  titre: string;
  texte: string;
  lien?: { libelle: string; url: string };
}

/** Une amélioration née d'un avis de CETTE personne, jamais annoncée avant. */
export function retourSurSuggestion(m: MemoireOctet, changelog?: ChangelogLabo | null): MessageOctet | null {
  if (!changelog?.apps) return null;
  for (const avis of m.mesAvis) {
    if (m.annonces.includes(avis.id)) continue;
    const entree = changelog.apps[avis.app];
    const ch = entree?.changements?.find((c) => Array.isArray(c.avis) && c.avis.includes(avis.id) && c.amelioration);
    if (!ch) continue;
    // Une amélioration antérieure à l'avis ne peut pas en être la suite.
    if (entree?.passage && Date.parse(entree.passage) < Date.parse(avis.date)) continue;
    return {
      type: 'retour',
      cle: avis.id,
      titre: 'Votre idée a servi',
      texte: `Merci ! Vous aviez donné votre avis, et voici ce qui a changé : ${abreger(String(ch.amelioration), 220)}`,
    };
  }
  return null;
}

function jourDe(ms: number): number { return Math.floor(ms / 86400000); }

/** Une autre application, pas encore visitée, choisie sans hasard : même jour = même suggestion. */
export function suggererApp(apps: AppReco[], visites: string[], courante: string | undefined, maintenant: number): AppReco | null {
  const eligibles = apps.filter((a) => a.url && a.key !== courante && !visites.includes(a.key) && (!a.status || a.status === 'actif'));
  if (!eligibles.length) return null;
  return eligibles[jourDe(maintenant) % eligibles.length];
}

export function prochainMessage(c: ContexteOctet): MessageOctet | null {
  if (c.mode !== 'actif' || c.calme || c.dejaParle) return null;
  if (c.evenement === 'ouverture') {
    const retour = retourSurSuggestion(c.memoire, c.changelog);
    if (retour) return retour;
    if (!c.memoire.bienvenue) return { type: 'bienvenue', cle: 'bienvenue', titre: BIENVENUE.titre, texte: BIENVENUE.texte };
    return null;
  }
  if (c.evenement === 'tache-terminee') {
    if (c.memoire.orientation && c.maintenant - c.memoire.orientation < DELAI_ORIENTATION_MS) return null;
    const app = suggererApp(c.apps ?? [], c.memoire.visites, c.appCourante, c.maintenant);
    if (!app) return null;
    return {
      type: 'orientation',
      cle: `orientation-${app.key}`,
      titre: 'Une idée, si le cœur vous en dit',
      texte: `Bravo, c’est fait ! Si vous avez encore un peu de temps, ${app.name} pourrait vous plaire${app.description ? ` : ${abreger(app.description)}` : '.'}`,
      lien: { libelle: `Découvrir ${app.name}`, url: app.url as string },
    };
  }
  return null;
}
