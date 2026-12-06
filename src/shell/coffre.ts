/**
 * @file coffre.ts
 * « Passeport Alphabette » — coffre de réglages chiffré de bout en bout, synchronisable entre appareils.
 *
 * Principe (local-first, zero-knowledge) :
 *  1. Le « code Passeport » (28 caractères, 140 bits) est tiré SUR L'APPAREIL. Il ne part jamais vers un serveur.
 *  2. De ce code, HKDF-SHA256 dérive trois valeurs indépendantes : un identifiant de coffre, un jeton d'accès
 *     (le serveur n'en garde que l'empreinte SHA-256) et une clé AES-GCM 256 bits qui ne quitte jamais l'appareil.
 *  3. Le serveur (serveur/php/coffre.php) ne reçoit qu'un bloc illisible (IV + texte chiffré). Il ne sait ni qui
 *     écrit, ni ce que contient le bloc, ni la clé : même une copie complète de la base ne révèle aucun réglage,
 *     aucune clé API.
 *  4. Chaque réglage porte sa date de modification : deux appareils qui écrivent en même temps sont fusionnés
 *     réglage par réglage (le plus récent gagne), jamais écrasés en bloc.
 *  5. Sans synchronisation, rien ne change : les réglages restent sur l'appareil (prefs.ts, routeurByok.ts).
 *
 * Aucune dépendance : Web Crypto seulement (navigateur et Node 18+).
 */
import { ecrirePrefs, lirePrefs, type Prefs } from './prefs';
import type { EtapeIA } from './passeport';

export const VERSION_COFFRE = 1;
export const ALPHABET_CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 signes, sans 0/O ni 1/I
export const LONGUEUR_CODE = 28;
export const TAILLE_MAX_BLOC = 32768;

export const CLE_CODE_LOCAL = 'alphabette.passeport.code';
export const CLE_COFFRE_LOCAL = 'alphabette.passeport.etat';
const CLE_IA = 'alphabette.ia.chaine';
const CLE_CALME = 'alphabette.calme';
const CLE_CODEX = 'alphabette.codex';
const DENSITES = ['normal', 'large', 'xlarge'];

/* ───────────────────────────── contenu ───────────────────────────── */

/** Tous les réglages que le Passeport suit d'une application à l'autre. */
export interface Reglages {
  theme?: 'jour' | 'nuit';
  density?: 'normal' | 'large' | 'xlarge';
  /** Niveau de contraste : « eleve » renforce textes secondaires et contours (WCAG AAA). */
  contraste?: 'normal' | 'eleve';
  lang?: 'fr' | 'en';
  simple?: boolean;
  calme?: boolean;
  favoris?: string[];
  /** Dictée vocale : langue et envoi automatique. */
  dictee?: { langue?: 'fr-FR' | 'en-GB'; auto?: boolean };
  /** Synthèse vocale (voix unique alphabetteAudio) : vitesse de lecture 0,6 à 1,4. */
  voix?: { vitesse?: number; lectureAuto?: boolean };
  /** Chaîne de clés API de l'utilisateur (BYOK). Chiffrée avant tout envoi, jamais lisible côté serveur. */
  ia?: EtapeIA[];
}

/** Un réglage et la date (ms) de sa dernière modification : sert à la fusion entre appareils. */
export interface Champ { v: unknown; t: number }
export interface Contenu { v: number; champs: Record<string, Champ> }

export const NOMS_CHAMPS = ['theme', 'density', 'contraste', 'lang', 'simple', 'calme', 'favoris', 'dictee', 'voix', 'ia'] as const;
export type NomChamp = (typeof NOMS_CHAMPS)[number];

/** Ne garde que des valeurs attendues : un coffre reçu est une donnée, jamais du code. */
export function nettoyerReglages(brut: unknown): Reglages {
  const b = (brut && typeof brut === 'object' ? brut : {}) as Record<string, unknown>;
  const r: Reglages = {};
  if (b.theme === 'jour' || b.theme === 'nuit') r.theme = b.theme;
  if (typeof b.density === 'string' && DENSITES.includes(b.density)) r.density = b.density as Reglages['density'];
  if (b.contraste === 'normal' || b.contraste === 'eleve') r.contraste = b.contraste;
  if (b.lang === 'fr' || b.lang === 'en') r.lang = b.lang;
  if (typeof b.simple === 'boolean') r.simple = b.simple;
  if (typeof b.calme === 'boolean') r.calme = b.calme;
  if (Array.isArray(b.favoris)) r.favoris = b.favoris.filter((x): x is string => typeof x === 'string' && /^[a-z0-9-]{1,60}$/.test(x)).slice(0, 5);
  if (b.dictee && typeof b.dictee === 'object') {
    const d = b.dictee as Record<string, unknown>;
    r.dictee = {};
    if (d.langue === 'fr-FR' || d.langue === 'en-GB') r.dictee.langue = d.langue;
    if (typeof d.auto === 'boolean') r.dictee.auto = d.auto;
  }
  if (b.voix && typeof b.voix === 'object') {
    const v = b.voix as Record<string, unknown>;
    r.voix = {};
    if (typeof v.vitesse === 'number' && v.vitesse >= 0.6 && v.vitesse <= 1.4) r.voix.vitesse = Math.round(v.vitesse * 100) / 100;
    if (typeof v.lectureAuto === 'boolean') r.voix.lectureAuto = v.lectureAuto;
  }
  if (Array.isArray(b.ia) && b.ia.length === 0) r.ia = []; // « clé retirée » : valeur explicite, sinon elle reviendrait d'un autre appareil
  else if (Array.isArray(b.ia)) {
    const etapes = b.ia
      .filter((e): e is Record<string, unknown> => Boolean(e) && typeof e === 'object')
      .filter((e) => typeof e.fournisseur === 'string' && /^[a-z]{2,20}$/.test(e.fournisseur as string) && typeof e.cle === 'string' && (e.cle as string).length >= 8 && (e.cle as string).length <= 400)
      .slice(0, 4)
      .map((e) => ({ fournisseur: e.fournisseur as string, cle: e.cle as string }));
    if (etapes.length) r.ia = etapes;
  }
  return r;
}

/** Contenu à partir de réglages et d'une date ; seuls les champs présents sont datés. */
export function versContenu(reglages: Reglages, maintenant = Date.now(), ancien?: Contenu): Contenu {
  const propres = nettoyerReglages(reglages);
  const champs: Record<string, Champ> = { ...(ancien?.champs ?? {}) };
  for (const nom of NOMS_CHAMPS) {
    const val = (propres as Record<string, unknown>)[nom];
    if (val === undefined) continue;
    if (JSON.stringify(champs[nom]?.v) === JSON.stringify(val)) continue; // inchangé : la date reste
    champs[nom] = { v: val, t: maintenant };
  }
  return { v: VERSION_COFFRE, champs };
}

export function depuisContenu(c: Contenu): Reglages {
  const brut: Record<string, unknown> = {};
  for (const nom of NOMS_CHAMPS) if (c.champs[nom]) brut[nom] = c.champs[nom].v;
  return nettoyerReglages(brut);
}

/** Fusion champ par champ : le plus récent gagne (égalité : l'appareil local). Opération idempotente et commutative. */
export function fusionner(local: Contenu, distant: Contenu): Contenu {
  const champs: Record<string, Champ> = {};
  for (const nom of NOMS_CHAMPS) {
    const a = local.champs[nom], b = distant.champs[nom];
    if (a && b) champs[nom] = b.t > a.t ? b : a;
    else if (a || b) champs[nom] = (a ?? b) as Champ;
  }
  return { v: VERSION_COFFRE, champs };
}

/* ───────────────────────────── base64url ───────────────────────────── */

export function b64u(octets: Uint8Array): string {
  let s = '';
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function deB64u(texte: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]*$/.test(texte)) throw new Error('Contenu illisible.');
  const b = atob(texte.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((texte.length + 3) % 4));
  const o = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
  return o;
}

/* ───────────────────────────── code Passeport et clés ───────────────────────────── */

/** Tire un code Passeport au hasard, sur l'appareil : 28 signes parmi 32 (140 bits). Tirage sans biais (rejet). */
export function genererCode(): string {
  let code = '';
  const tampon = new Uint8Array(64);
  while (code.length < LONGUEUR_CODE) {
    globalThis.crypto.getRandomValues(tampon);
    for (const o of tampon) {
      if (o < 224 && code.length < LONGUEUR_CODE) code += ALPHABET_CODE[o % 32]; // 224 = 7 × 32 : aucun biais
    }
  }
  return code;
}

/** « ABCD-EFGH-… » : 7 groupes de 4, plus faciles à recopier ou à dicter. */
export function formaterCode(code: string): string {
  return (code.match(/.{1,4}/g) ?? []).join('-');
}

/** Retire espaces, tirets, minuscules ; renvoie null si le code n'a pas la bonne forme (O, I, 0 et 1 n'existent pas dans un code). */
export function normaliserCode(saisie: string): string | null {
  const c = saisie.toUpperCase().replace(/[\s-]/g, '');
  return new RegExp(`^[${ALPHABET_CODE}]{${LONGUEUR_CODE}}$`).test(c) ? c : null;
}

export interface ClesCoffre {
  /** Adresse publique du coffre (inutile sans le jeton). */
  id: string;
  /** Preuve de connaissance du code ; le serveur n'en garde que l'empreinte. */
  jeton: string;
  cle: CryptoKey;
}

async function hkdf(code: string, info: string, octets: number): Promise<Uint8Array<ArrayBuffer>> {
  const sub = globalThis.crypto.subtle;
  const matiere = await sub.importKey('raw', new TextEncoder().encode(code), 'HKDF', false, ['deriveBits']);
  const bits = await sub.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('alphabette-passeport-v1'), info: new TextEncoder().encode(info) },
    matiere,
    octets * 8,
  );
  return new Uint8Array(bits);
}

/** Dérive identifiant, jeton et clé de chiffrement. Trois étiquettes distinctes : connaître l'un ne donne pas les autres. */
export async function deriverCles(code: string): Promise<ClesCoffre> {
  const [id, jeton, cleBrute] = await Promise.all([hkdf(code, 'id', 18), hkdf(code, 'acces', 32), hkdf(code, 'chiffrement', 32)]);
  const cle = await globalThis.crypto.subtle.importKey('raw', cleBrute, 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { id: b64u(id), jeton: b64u(jeton), cle };
}

/* ───────────────────────────── chiffrement du contenu ───────────────────────────── */

/** Chiffre le contenu. L'identifiant du coffre est lié au texte chiffré (donnée associée) : un bloc ne se rejoue pas ailleurs. */
export async function chiffrerContenu(contenu: Contenu, cles: ClesCoffre): Promise<string> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const clair = new TextEncoder().encode(JSON.stringify(contenu));
  const chiffre = new Uint8Array(await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(cles.id) }, cles.cle, clair));
  const bloc = new Uint8Array(iv.length + chiffre.length);
  bloc.set(iv, 0);
  bloc.set(chiffre, iv.length);
  const texte = b64u(bloc);
  if (texte.length > TAILLE_MAX_BLOC) throw new Error('Le Passeport est trop volumineux.');
  return texte;
}

export async function dechiffrerContenu(bloc: string, cles: ClesCoffre): Promise<Contenu> {
  let brut: Uint8Array<ArrayBuffer>;
  try { brut = deB64u(bloc); } catch { throw new Error('Le Passeport reçu est illisible.'); }
  if (brut.length < 13) throw new Error('Le Passeport reçu est incomplet.');
  try {
    const clair = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv: brut.slice(0, 12), additionalData: new TextEncoder().encode(cles.id) }, cles.cle, brut.slice(12));
    const c = JSON.parse(new TextDecoder().decode(clair)) as Contenu;
    if (c.v !== VERSION_COFFRE || typeof c.champs !== 'object' || !c.champs) throw new Error('version');
    const propre: Record<string, Champ> = {};
    for (const nom of NOMS_CHAMPS) {
      const ch = c.champs[nom];
      if (ch && typeof ch.t === 'number' && Number.isFinite(ch.t)) propre[nom] = { v: (nettoyerReglages({ [nom]: ch.v }) as Record<string, unknown>)[nom], t: ch.t };
    }
    for (const nom of Object.keys(propre)) if (propre[nom].v === undefined) delete propre[nom];
    return { v: VERSION_COFFRE, champs: propre };
  } catch {
    throw new Error('Impossible de déchiffrer : le code Passeport est faux ou le bloc a été modifié.');
  }
}

/* ───────────────────────────── lecture / application sur l'appareil ───────────────────────────── */

function lireLocal(cle: string): string | null { try { return localStorage.getItem(cle); } catch { return null; } }
function ecrireLocal(cle: string, v: string): void { try { localStorage.setItem(cle, v); } catch { /* navigation privée */ } }

const PREFS_ETENDUES = 'alphabette.reglages'; // contraste, dictée, voix (réglages absents de prefs.ts)

function lireEtendus(): Pick<Reglages, 'contraste' | 'dictee' | 'voix'> {
  try { return nettoyerReglages(JSON.parse(lireLocal(PREFS_ETENDUES) || '{}')); } catch { return {}; }
}

/** Réglages actuels de cet appareil (clés API comprises : elles ne partent que chiffrées). */
export function collecterReglages(): Reglages {
  const p: Prefs = lirePrefs();
  const brut: Record<string, unknown> = { theme: p.theme, density: p.density, lang: p.lang, simple: p.simple, calme: p.calme, favoris: p.favoris, ...lireEtendus() };
  // Pas de clé = pas de champ (un appareil sans clé ne doit jamais effacer celle des autres) ; le retrait volontaire passe par retirerCleIA().
  try { const chaine = JSON.parse(lireLocal(CLE_IA) || '[]'); if (Array.isArray(chaine) && chaine.length) brut.ia = chaine; } catch { /* aucune clé lisible */ }
  return nettoyerReglages(brut);
}

/** Applique des réglages sur cet appareil, pose les attributs de page, renvoie l'état précédent (pour « Annuler »). */
export function appliquerReglages(r: Reglages): Reglages {
  const avant = collecterReglages();
  const p = nettoyerReglages(r);
  const { contraste, dictee, voix, ia, ...base } = p;
  if (Object.keys(base).length) ecrirePrefs(base);
  if (base.calme !== undefined) ecrireLocal(CLE_CALME, base.calme ? 'oui' : 'non');
  if (contraste || dictee || voix) ecrireLocal(PREFS_ETENDUES, JSON.stringify({ ...lireEtendus(), ...(contraste ? { contraste } : {}), ...(dictee ? { dictee } : {}), ...(voix ? { voix } : {}) }));
  if (ia) ecrireLocal(CLE_IA, JSON.stringify(ia));
  poserAttributs(p);
  return avant;
}

/** Thème, taille et contraste sur <html> : les barres et le contenu les lisent (data-ab-*). */
export function poserAttributs(r: Reglages): void {
  if (typeof document === 'undefined') return;
  const h = document.documentElement;
  if (r.theme) h.setAttribute('data-ab-theme', r.theme);
  if (r.density) h.setAttribute('data-ab-density', r.density);
  if (r.contraste) h.setAttribute('data-ab-contraste', r.contraste);
}

/* ───────────────────────────── service (serveur/php/coffre.php) ───────────────────────────── */

export interface ReponseCoffre { version: number; bloc: string | null; maj: number | null }

async function appel(origine: string, corps: Record<string, unknown>): Promise<{ statut: number; d: Record<string, unknown> }> {
  let r: Response;
  try {
    r = await fetch(`${origine.replace(/\/$/, '')}/api/coffre.php`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
    });
  } catch {
    throw new Error('Le service Passeport ne répond pas : vos réglages restent sur cet appareil.');
  }
  const brut = await r.json().catch(() => null);
  const d = (brut && typeof brut === 'object' ? brut : {}) as Record<string, unknown>;
  return { statut: r.status, d };
}

export interface ResultatSynchro {
  etat: 'cree' | 'synchronise' | 'inchange' | 'fusionne';
  reglages: Reglages;
  version: number;
}

/**
 * Synchronise cet appareil : lit le coffre, fusionne avec les réglages locaux, écrit si quelque chose a changé.
 * 409 (un autre appareil a écrit entre-temps) : on relit, on refusionne, on réessaie (3 fois au plus).
 * Le contenu local n'est appliqué sur l'appareil qu'une fois la fusion faite : jamais de perte silencieuse.
 */
export async function synchroniser(code: string, origine: string, local: Contenu): Promise<{ contenu: Contenu; resultat: ResultatSynchro }> {
  const cles = await deriverCles(code);
  const memes = (x: Contenu, y: Contenu) => JSON.stringify(x.champs) === JSON.stringify(y.champs);
  let courant = local;
  for (let essai = 0; essai < 3; essai++) {
    const lu = await appel(origine, { action: 'lire', id: cles.id, jeton: cles.jeton });
    if (lu.statut === 429) throw new Error('Trop d’essais à la suite : patientez quelques minutes.');
    if (lu.statut === 403) throw new Error('Ce code Passeport ne correspond à aucun coffre : vérifiez-le.');
    if (lu.statut !== 200 && lu.statut !== 404) throw new Error(typeof lu.d.erreur === 'string' ? lu.d.erreur : 'Le Passeport est momentanément indisponible.');
    const version = lu.statut === 404 ? 0 : Number(lu.d.version ?? 0);
    const distant = lu.statut === 200 && typeof lu.d.bloc === 'string' ? await dechiffrerContenu(lu.d.bloc, cles) : null;
    const fusion = distant ? fusionner(courant, distant) : courant;
    // Le serveur est déjà à jour : rien à écrire.
    if (distant && memes(fusion, distant)) {
      return { contenu: fusion, resultat: { etat: memes(fusion, local) ? 'inchange' : 'synchronise', reglages: depuisContenu(fusion), version } };
    }
    const e = await appel(origine, { action: 'ecrire', id: cles.id, jeton: cles.jeton, si_version: version, bloc: await chiffrerContenu(fusion, cles) });
    if (e.statut === 200 || e.statut === 201) {
      return { contenu: fusion, resultat: { etat: version === 0 ? 'cree' : 'fusionne', reglages: depuisContenu(fusion), version: Number(e.d.version ?? version + 1) } };
    }
    if (e.statut === 409) { courant = fusion; continue; } // un autre appareil a écrit entre-temps : on relit et on refusionne
    if (e.statut === 403) throw new Error('Ce code Passeport ne correspond à aucun coffre : vérifiez-le.');
    if (e.statut === 429) throw new Error('Trop d’essais à la suite : patientez quelques minutes.');
    throw new Error(typeof e.d.erreur === 'string' ? e.d.erreur : 'La synchronisation a échoué.');
  }
  throw new Error('Deux appareils écrivaient en même temps : réessayez dans un instant.');
}

/** Supprime le coffre côté serveur (droit à l'effacement) ; l'appareil garde ses réglages. */
export async function supprimerCoffre(code: string, origine: string): Promise<void> {
  const cles = await deriverCles(code);
  const r = await appel(origine, { action: 'supprimer', id: cles.id, jeton: cles.jeton });
  if (r.statut !== 200 && r.statut !== 404) throw new Error(typeof r.d.erreur === 'string' ? r.d.erreur : 'Suppression impossible pour le moment.');
}

/* ───────────────────────────── état local de la synchronisation ───────────────────────────── */

export function codeLocal(): string | null {
  const c = lireLocal(CLE_CODE_LOCAL);
  return c && normaliserCode(c) ? c : null;
}

export function memoriserCode(code: string): void { ecrireLocal(CLE_CODE_LOCAL, code); }
export function oublierCode(): void { try { localStorage.removeItem(CLE_CODE_LOCAL); localStorage.removeItem(CLE_COFFRE_LOCAL); } catch { /* rien */ } }

export function contenuLocal(): Contenu {
  let ancien: Contenu | undefined;
  try { const j = JSON.parse(lireLocal(CLE_COFFRE_LOCAL) || 'null'); if (j && j.v === VERSION_COFFRE && j.champs) ancien = j as Contenu; } catch { /* premier passage */ }
  return versContenu(collecterReglages(), Date.now(), ancien);
}

export function memoriserContenu(c: Contenu): void { ecrireLocal(CLE_COFFRE_LOCAL, JSON.stringify(c)); }

/** Retire la clé API de cet appareil ET des autres : une « pierre tombale » datée (liste vide) l'emporte sur l'ancienne clé. */
export function retirerCleIA(maintenant = Date.now()): void {
  try { localStorage.removeItem(CLE_IA); } catch { /* rien */ }
  const c = contenuLocal();
  c.champs.ia = { v: [], t: maintenant };
  memoriserContenu(c);
}

/**
 * Rejoindre un coffre existant depuis un nouvel appareil : lit d'abord, ne crée JAMAIS. Une faute de frappe dans le code
 * est donc signalée au lieu de fabriquer un coffre vide à côté ; le code n'est retenu qu'une fois le coffre trouvé.
 */
export async function rejoindreCoffre(saisie: string, origine: string): Promise<ResultatSynchro> {
  const code = normaliserCode(saisie);
  if (!code) throw new Error('Ce code n’a pas la bonne forme : 28 lettres et chiffres (sans 0, 1, O ni I).');
  const cles = await deriverCles(code);
  const lu = await appel(origine, { action: 'lire', id: cles.id, jeton: cles.jeton });
  if (lu.statut === 404 || lu.statut === 403) throw new Error('Aucun Passeport trouvé pour ce code : vérifiez-le. Le coffre se crée sur le premier appareil.');
  if (lu.statut === 429) throw new Error('Trop d’essais à la suite : patientez quelques minutes.');
  if (lu.statut !== 200) throw new Error('Le Passeport est momentanément indisponible.');
  memoriserCode(code);
  const r = await synchroniserCetAppareil(origine);
  return r as ResultatSynchro;
}

/** Une synchronisation complète pour cet appareil, si un code Passeport y est enregistré ; sinon ne fait rien. */
export async function synchroniserCetAppareil(origine: string): Promise<ResultatSynchro | null> {
  const code = codeLocal();
  if (!code) return null;
  const { contenu, resultat } = await synchroniser(code, origine, contenuLocal());
  appliquerReglages(depuisContenu(contenu));
  memoriserContenu(contenu);
  return resultat;
}
