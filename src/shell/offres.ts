/**
 * @file offres.ts
 * Catalogue unique des offres d'Alphabette : quatre façons d'utiliser l'écosystème, toutes sans publicité.
 *
 *  1. Accès libre & BYOK    : gratuit, avec sa propre clé d'IA (la clé reste dans le navigateur).
 *  2. Formule Confort       : clés en main, crédits d'IA et hébergement gérés par Alphabette (15 €/an par appli).
 *  3. Soutien & Réseau      : adhésion volontaire (don, badge « Rejoindre le réseau »). Ne débloque rien.
 *  4. Options & licences    : options ciblées sur certaines applis (structure prête, aucune active) et licences
 *                             sur devis pour associations, collectivités et professionnels.
 *
 * Règles (CLAUDE.md) : un seul prix public, 15 € par an et par application, en centimes dans le code ; aucun prorata ;
 * aucun renouvellement automatique ; aucune publicité ; aucune formule groupée. Rien ici n'est un prix inventé :
 * une option ou une licence sans tarif publié s'affiche « sur devis » ou « bientôt », jamais avec un montant.
 */
import { PRICING, GRATUIT_JUSQU_AU } from './pricing';

export type IdOffre = 'libre' | 'confort' | 'soutien' | 'options';
export type StatutOffre = 'ouverte' | 'bientot' | 'sur-demande';
/** Où mène le bouton d'une offre (le panneau décide du lien réel). */
export type CibleOffre = 'cles' | 'paiement' | 'rejoindre' | 'dons' | 'contact';

export interface Offre {
  id: IdOffre;
  titre: string;
  /** Une phrase, sans jargon. */
  resume: string;
  pourQui: string;
  /** Ce que l'offre apporte. */
  inclus: string[];
  /** Ce qu'elle ne fait pas : dit clairement, jamais en petits caractères. */
  limites: string[];
  /** Prix lisible (« Gratuit », « 15 € par an et par application », « Libre »…). */
  prix: string;
  statut: StatutOffre;
  action: { libelle: string; cible: CibleOffre };
}

export const CONTACT_OFFRES = 'contact@alphabette.fr';
export const ADRESSE_RESEAU = 'https://alphabette.eu/rejoindre/';
export const PRIX_CONFORT_CENTIMES = PRICING.perAppPerYear * 100;

/** Engagements affichés en tête de la page des offres, identiques pour toutes les offres. */
export const ENGAGEMENTS: readonly string[] = [
  'Aucune publicité, jamais, et aucune revente de données.',
  'Aucun renouvellement automatique : rien n’est prélevé sans que vous l’ayez demandé.',
  'Aucune case pré-cochée, aucun compte à rebours, aucune fausse rareté.',
  'Vous pouvez continuer gratuitement : refuser ne coûte rien et ne cache aucune fonction de base.',
];

export const OFFRES: readonly Offre[] = [
  {
    id: 'libre',
    titre: 'Accès libre & BYOK',
    resume: 'Utilisez les applications gratuitement, avec votre propre clé d’IA si l’application en a besoin.',
    pourQui: 'Pour celles et ceux qui préfèrent garder la main, ou qui ont déjà une clé.',
    inclus: [
      'Toutes les applications ouvertes au public, sans compte obligatoire.',
      'Votre clé d’IA reste dans votre navigateur : elle n’est envoyée qu’à votre fournisseur, jamais à Alphabette.',
      'Les applications gratuites le restent, sans limite de durée.',
    ],
    limites: ['Vous gérez votre clé et sa consommation chez votre fournisseur.'],
    prix: 'Gratuit',
    statut: 'ouverte',
    action: { libelle: 'Ajouter ma clé', cible: 'cles' },
  },
  {
    id: 'confort',
    titre: 'Formule Confort',
    resume: 'Tout est prêt : les crédits d’IA et l’hébergement sont gérés pour vous, sans réglage technique.',
    pourQui: 'Pour celles et ceux qui veulent simplement que ça marche, sur l’application de leur choix.',
    inclus: [
      'Une application au choix, pendant 12 mois.',
      `${PRICING.trialDays} jours d’essai avant de payer, sans carte bancaire.`,
      'Crédits d’IA et infrastructure gérés par Alphabette.',
      'Sur 15 €, 10 € reviennent au créateur de l’application et 5 € à Alphabette.',
    ],
    limites: ['Paiement unique pour 12 mois : aucun renouvellement automatique, rien à résilier.'],
    prix: `${PRICING.perAppPerYear} € par an et par application`,
    statut: 'ouverte',
    action: { libelle: 'Voir la formule Confort', cible: 'paiement' },
  },
  {
    id: 'soutien',
    titre: 'Soutien & Réseau',
    resume: 'Aidez le projet à durer : un don libre, ou rejoignez le réseau d’entraide des créateurs.',
    pourQui: 'Pour celles et ceux qui veulent soutenir Alphabette ou faire connaître leur propre application.',
    inclus: [
      'Un don au montant de votre choix, par virement, sans frais de plateforme.',
      'Le parcours « Rejoindre le réseau » : un petit badge à poser dans votre application pour faire découvrir celles des autres.',
    ],
    limites: ['Un soutien ne débloque aucune application et ne crée aucun abonnement : c’est un geste volontaire.'],
    prix: 'Libre',
    statut: 'ouverte',
    action: { libelle: 'Rejoindre le réseau', cible: 'rejoindre' },
  },
  {
    id: 'options',
    titre: 'Options & licences',
    resume: 'Des options ciblées pour certaines applications, et des licences pour les structures.',
    pourQui: 'Pour les associations, les collectivités et les professionnels qui ont un besoin précis.',
    inclus: [
      'Options à la carte, activées application par application (aucune n’est ouverte aujourd’hui).',
      'Licences dédiées aux associations, aux collectivités et aux professionnels, sur devis.',
    ],
    limites: ['Aucune option n’est vendue tant qu’elle n’est pas annoncée ici avec son prix.'],
    prix: 'Sur devis',
    statut: 'sur-demande',
    action: { libelle: 'Nous écrire', cible: 'contact' },
  },
];

/* ───────────────────────────── options à la carte ───────────────────────────── */

export interface OptionCarte {
  id: string;
  /** Clé de l'application concernée (registre). */
  appKey: string;
  titre: string;
  resume: string;
  /** Prix en centimes (jamais un nombre à virgule). Absent = « sur devis ». */
  prixCentimes?: number;
  /** Une option n'est proposée au public que si elle est active. */
  actif: boolean;
}

/**
 * Registre des options. Vide au départ : pour activer une option, ajouter une entrée avec `actif: true`
 * (et `prixCentimes`), puis fusionner. Aucune autre ligne de code à toucher.
 */
export const OPTIONS_A_LA_CARTE: readonly OptionCarte[] = [];

export function optionsActives(liste: readonly OptionCarte[] = OPTIONS_A_LA_CARTE, appKey?: string): OptionCarte[] {
  return liste.filter((o) => o.actif && (!appKey || o.appKey === appKey));
}

export interface LicenceStructure {
  id: 'association' | 'collectivite' | 'professionnel';
  titre: string;
  resume: string;
}

/** Licences dédiées : toujours sur devis, jamais de prix public inventé. */
export const LICENCES: readonly LicenceStructure[] = [
  { id: 'association', titre: 'Associations', resume: 'Pour un club, une association de quartier, un centre social : accès pour vos adhérents.' },
  { id: 'collectivite', titre: 'Collectivités', resume: 'Pour une commune, un CCAS, un point d’accueil : accès pour vos usagers, avec un interlocuteur dédié.' },
  { id: 'professionnel', titre: 'Professionnels', resume: 'Pour un cabinet, une entreprise, un indépendant : usage professionnel et facturation.' },
];

/** Adresse de demande de devis, avec objet pré-rempli (aucune donnée personnelle dans le lien). */
export function lienDevis(licence: LicenceStructure['id']): string {
  const objet = encodeURIComponent(`Licence Alphabette — ${LICENCES.find((l) => l.id === licence)?.titre ?? licence}`);
  return `mailto:${CONTACT_OFFRES}?subject=${objet}`;
}

/* ───────────────────────────── état de l'accès ───────────────────────────── */

export interface EtatAcces {
  /** Une phrase de situation, lue telle quelle. */
  titre: string;
  detail: string;
  /** Vrai si rien n'est à payer pour le moment. */
  rienAPayer: boolean;
}

/** « 7 mai 2027 » : fin de l'offre de lancement. */
export function lancementEnCours(maintenant: number = Date.now()): boolean {
  return maintenant <= Date.parse(`${GRATUIT_JUSQU_AU.iso}T23:59:59Z`);
}

/**
 * Situation de la personne, déduite de ce que ce navigateur sait déjà (inscription, Pass). Aucune requête réseau.
 * `passFin` : fin d'un Pass actif (ms), `membre` : prénom d'une personne inscrite avec un code.
 */
export function etatAcces(o: { membre?: string | null; passFin?: number | null; maintenant?: number } = {}): EtatAcces {
  const maintenant = o.maintenant ?? Date.now();
  const date = (ms: number) => new Date(ms).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  if (o.passFin && o.passFin > maintenant) {
    return { titre: `Votre Pass est actif jusqu’au ${date(o.passFin)}`, detail: 'Il se termine seul : aucun prélèvement ne suivra.', rienAPayer: true };
  }
  if (o.membre) {
    return { titre: `${o.membre}, votre accès est offert`, detail: 'Vous êtes inscrit(e) avec un code d’invitation : rien à payer.', rienAPayer: true };
  }
  if (lancementEnCours(maintenant)) {
    return {
      titre: `Tout est gratuit jusqu’au ${GRATUIT_JUSQU_AU.libelle}`,
      detail: 'Rien à payer d’ici là. Vous pouvez choisir une offre dès maintenant, ou simplement continuer.',
      rienAPayer: true,
    };
  }
  return { titre: 'Vous utilisez Alphabette librement', detail: 'Les applications ouvertes restent accessibles avec votre propre clé.', rienAPayer: true };
}
