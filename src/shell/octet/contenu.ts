/**
 * @file octet/contenu.ts
 * Ce qu'Octet dit : toujours en français simple, en phrases courtes, sans jargon. Chaque texte est lu tel quel par la voix
 * d'Alphabette. Chaque explication décrit une fonction qui existe vraiment (voir tests/octet/test_compagnon.mjs).
 * Règles d'écriture : docs/octet-voice.md. Aucun contenu venu de la communauté n'est affiché ici autrement que cité tel quel.
 */

export interface Sujet {
  cle: string;
  titre: string;
  /** Deux phrases au plus : lues d'abord, adaptées aux seniors et aux débutants. */
  simple: string;
  /** Pour aller plus loin, repliable. */
  detail: string;
}

export const SUJETS: readonly Sujet[] = [
  { cle: 'big', titre: 'Agrandir les lettres', simple: 'Touchez le bouton BIG en haut de l’écran : tout devient plus grand. Touchez-le encore pour agrandir davantage, puis une dernière fois pour revenir comme avant.', detail: 'Il y a trois tailles : normale, grande et très grande. Votre choix est gardé pour toutes les applications d’Alphabette, sur cet appareil.' },
  { cle: 'ecouter', titre: 'Écouter la page', simple: 'Touchez le petit haut-parleur : une voix lit la page à votre place. Touchez-le encore pour l’arrêter.', detail: 'C’est toujours la même voix chaleureuse dans toutes les applications. Si la voix ne démarre pas tout de suite, patientez quelques secondes : elle se prépare.' },
  { cle: 'nuit', titre: 'Écran sombre ou clair', simple: 'Le bouton lune ou soleil change les couleurs : fond sombre pour le soir, fond clair pour la journée.', detail: 'Le mode sombre s’appelle Onyx. Les lettres restent très contrastées dans les deux cas, pour se lire sans effort.' },
  { cle: 'simple', titre: 'Le mode simple', simple: 'Ouvrez le menu avec les trois points, puis choisissez « Mode simple » : tout est plus gros et plus calme.', detail: 'Vous pouvez en sortir quand vous voulez, au même endroit. Le mode Calme, dans le même menu, supprime les animations.' },
  { cle: 'cle-ia', titre: 'La clé d’IA, c’est quoi ?', simple: 'Certaines applications utilisent l’intelligence artificielle. Vous pouvez soit coller votre propre clé, soit choisir la formule Confort où tout est déjà prêt.', detail: 'Votre clé reste dans votre navigateur : elle n’est envoyée qu’à votre fournisseur d’IA, jamais à Alphabette. Pour l’ajouter : menu des trois points, puis « Clé d’IA ».' },
  { cle: 'offres', titre: 'Combien ça coûte ?', simple: 'Tout est gratuit jusqu’au 7 mai 2027. Ensuite, vous pouvez continuer librement avec votre propre clé.', detail: 'La formule Confort coûte 15 euros par an pour une application, sans renouvellement automatique. Il n’y a aucune publicité. Le bouton « Abonnement » en haut de l’écran présente les quatre offres.' },
  { cle: 'passeport', titre: 'Retrouver mes réglages ailleurs', simple: 'Le Passeport copie vos réglages, comme la taille des lettres, sur un autre appareil. Il suffit de scanner un code.', detail: 'Tout est chiffré sur votre appareil. Le code ne reste valable que deux minutes et ne marche qu’une seule fois.' },
  { cle: 'avis', titre: 'Donner mon avis', simple: 'Ouvrez le menu avec les trois points, puis « Donner mon avis ». Vous pouvez écrire votre idée, ou la dicter à voix haute.', detail: 'Chaque avis est lu. Quand une idée devient une amélioration, je vous le dirai ici.' },
  { cle: 'installer', titre: 'Mettre l’appli sur mon téléphone', simple: 'Dans le menu avec les trois points, choisissez « Installer sur mon téléphone » : l’icône arrive sur votre écran d’accueil.', detail: 'Pas besoin de magasin d’applications. Si rien ne s’installe, une page vous explique les étapes selon votre téléphone.' },
  { cle: 'octet', titre: 'Me mettre en pause ou me cacher', simple: 'Le bouton « Pause » m’empêche de parler tout seul. Le bouton « Masquer » me cache complètement.', detail: 'Pour me faire revenir : menu des trois points, puis « Afficher Octet ». Votre choix suit vos réglages d’un appareil à l’autre.' },
];

export const BIENVENUE = {
  titre: 'Bonjour, je suis Octet.',
  texte: 'Je suis la petite souris d’Alphabette. Si quelque chose vous semble compliqué, touchez-moi : je vous l’explique simplement, et je peux le lire à voix haute. Je ne parle jamais sans raison.',
};

export const LIBELLES = {
  bouton: 'Octet, votre guide',
  ecouter: 'Écouter',
  preparation: 'Préparation...',
  arreter: 'Arrêter',
  pause: 'Pause',
  reprendre: 'Reprendre',
  masquer: 'Masquer',
  fermer: 'Fermer',
  plus: 'Plus de détails',
  aide: 'Que puis-je vous expliquer ?',
  enPause: 'Je suis en pause : je ne parlerai pas tant que vous ne m’aurez pas rappelé.',
};

/** Coupe proprement une phrase du registre (jamais au milieu d'un mot). */
export function abreger(texte: string, max = 140): string {
  const t = texte.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const coupe = t.slice(0, max);
  return `${coupe.slice(0, Math.max(coupe.lastIndexOf(' '), 40))}…`;
}
