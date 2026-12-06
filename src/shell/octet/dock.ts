/**
 * @file octet/dock.ts
 * Octet, compagnon d'aide de l'écosystème : une seule implémentation, sans framework (≈ quelques Ko), utilisée par le shell React
 * (OctetGuide.tsx) et par les pages HTML simples (navigateur.ts → public/assets/alphabette-octet.js).
 *
 * Contraintes tenues ici :
 *  · léger : aucun minuteur périodique, aucune animation, une seule requête (suivi.ts) et seulement si besoin ;
 *  · respectueux : jamais de fenêtre bloquante ni de prise de focus ; rien de spontané en pause, masqué ou en Mode Calme ;
 *  · contrôlable : « Pause » et « Masquer » sont dans la bulle ET dans le panneau, en un clic ; le choix est mémorisé dans
 *    les préférences partagées (Passeport) ;
 *  · voix unique : la lecture passe par alphabetteAudio (jamais speechSynthesis).
 */
import type { InstantaneAudio } from '../audio/alphabetteAudio';
import { lirePrefs } from '../prefs';
import { BIENVENUE, LIBELLES, SUJETS, type Sujet } from './contenu';
import { EVENEMENT_OCTET, octetMasquableIci, ecrireMemoire, ecrireMode, lireMemoire, lireMode, noterAnnonce, noterVisite, noterVu, type ModeOctet } from './etat';
import { prochainMessage, type AppReco, type EvenementOctet, type MessageOctet } from './moteur';
import { chargerChangelog } from './suivi';
import { CSS_OCTET } from './style';

export const ID_OCTET = 'ab-octet';
export const EVENEMENT_TACHE = 'alphabette:tache-terminee';
const ICONE = 'https://alphabette.fr/assets/octet/octet-icone.webp';
/** Délai avant le tout premier accueil : on laisse d'abord la personne lire la page. */
const DELAI_ACCUEIL_MS = 6000;

/** La voix unique d'Alphabette, telle que la voit Octet (alphabetteAudio) : fournie par l'application, jamais recréée ici. */
export interface VoixOctet {
  basculer: (texte: string, id?: string) => unknown;
  stop: () => void;
  lireEtat: () => InstantaneAudio;
  abonner: (f: () => void) => () => void;
}

export interface OptionsOctet {
  /** Voix unique ; une fonction permet d'attendre son chargement (pages HTML simples). Sans voix, les boutons « Écouter » n'apparaissent pas. */
  voix?: VoixOctet | (() => VoixOctet | undefined);
  /** Clé de l'application courante (pour ne pas la suggérer et la noter comme visitée). */
  appCle?: string;
  /** Applications de l'écosystème (registre), pour l'orientation douce. */
  apps?: AppReco[] | (() => AppReco[]);
  /** Pour les tests. */
  document?: Document;
}

export interface ControleOctet {
  detruire: () => void;
  /** Annonce « tâche terminée » : Octet peut alors suggérer une autre application. */
  tacheTerminee: () => void;
  mode: () => ModeOctet;
}

type Attrs = Record<string, string | boolean | undefined>;
function h(doc: Document, tag: string, attrs: Attrs = {}, enfants: (Node | string | null)[] = []): HTMLElement {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'text') e.textContent = String(v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of enfants) if (c) e.append(c);
  return e;
}

export function monterOctet(opts: OptionsOctet = {}): ControleOctet {
  const doc = opts.document ?? document;
  const win = doc.defaultView ?? window;
  const ecouteurs: [EventTarget, string, EventListener][] = [];
  const ecouter = (cible: EventTarget, type: string, fn: EventListener) => { cible.addEventListener(type, fn); ecouteurs.push([cible, type, fn]); };
  const voix = (): VoixOctet | undefined => (typeof opts.voix === 'function' ? opts.voix() : opts.voix);
  const apps = () => (typeof opts.apps === 'function' ? opts.apps() : opts.apps ?? []);

  let racine: HTMLElement | null = null;
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  let aParle = false;
  let detruit = false;
  let sujetOuvert: Sujet | null = null;

  if (opts.appCle) noterVisite(opts.appCle);

  const calme = () => {
    try { return lirePrefs().calme === true || Boolean(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches); } catch { return false; }
  };

  function styleInjecte() {
    if (doc.getElementById('ab-octet-css')) return;
    const s = doc.createElement('style');
    s.id = 'ab-octet-css';
    s.textContent = CSS_OCTET;
    (doc.head || doc.documentElement).appendChild(s);
  }

  function arreterVoix() {
    const v = voix();
    if (v && v.lireEtat().proprietaire === ID_OCTET) v.stop();
  }

  /** Bouton « Écouter » relié à la voix unique : 3 états (Écouter · Préparation... · Arrêter). */
  function boutonEcouter(texte: () => string): HTMLElement | null {
    const v = voix();
    if (!v) return null;
    const b = h(doc, 'button', { type: 'button', class: 'ab-octet__btn ab-octet__btn--2', text: LIBELLES.ecouter });
    const maj = () => {
      const s = v.lireEtat();
      const etat = s.proprietaire === ID_OCTET ? s.etat : 'repos';
      b.textContent = etat === 'preparation' ? LIBELLES.preparation : etat === 'lecture' ? LIBELLES.arreter : LIBELLES.ecouter;
      b.setAttribute('aria-pressed', String(etat !== 'repos'));
      b.setAttribute('aria-busy', String(etat === 'preparation'));
    };
    b.addEventListener('click', () => v.basculer(texte(), ID_OCTET));
    const desabonner = v.abonner(maj);
    const obs = new (win as typeof window).MutationObserver(() => { if (!b.isConnected) { desabonner(); obs.disconnect(); } });
    obs.observe(doc.body, { childList: true, subtree: true });
    maj();
    return b;
  }

  function commandes(): HTMLElement {
    if (!octetMasquableIci()) return h(doc, 'div', { class: 'ab-octet__rang' }, []);
    const mode = lireMode();
    const pause = h(doc, 'button', { type: 'button', class: 'ab-octet__btn ab-octet__btn--2', 'data-octet': 'pause', 'aria-pressed': String(mode === 'pause'), text: mode === 'pause' ? LIBELLES.reprendre : LIBELLES.pause });
    pause.addEventListener('click', () => { arreterVoix(); ecrireMode(lireMode() === 'pause' ? 'actif' : 'pause'); });
    const masquer = h(doc, 'button', { type: 'button', class: 'ab-octet__btn ab-octet__btn--2', 'data-octet': 'masquer', text: LIBELLES.masquer });
    masquer.addEventListener('click', () => { arreterVoix(); ecrireMode('masque'); });
    return h(doc, 'div', { class: 'ab-octet__rang' }, [pause, masquer]);
  }

  function fermerBulle() { racine?.querySelector<HTMLElement>('.ab-octet__bulle')?.setAttribute('hidden', ''); }

  function bouton(): HTMLButtonElement { return racine!.querySelector('.ab-octet__bouton') as HTMLButtonElement; }
  function panneau(): HTMLElement { return racine!.querySelector('.ab-octet__panneau') as HTMLElement; }

  function fermerPanneau(rendreFocus = true) {
    panneau().setAttribute('hidden', '');
    bouton().setAttribute('aria-expanded', 'false');
    sujetOuvert = null;
    if (rendreFocus) bouton().focus();
  }

  function dessinerPanneau() {
    const p = panneau();
    p.textContent = '';
    const titre = h(doc, 'h2', { id: 'ab-octet-titre', tabindex: '-1', text: sujetOuvert ? sujetOuvert.titre : LIBELLES.aide });
    p.append(titre);
    if (lireMode() === 'pause') p.append(h(doc, 'p', { class: 'ab-octet__doux', text: LIBELLES.enPause }));
    if (sujetOuvert) {
      const s = sujetOuvert;
      p.append(h(doc, 'p', { text: s.simple }));
      const detail = h(doc, 'details', {}, [h(doc, 'summary', { text: LIBELLES.plus }), h(doc, 'p', { text: s.detail })]);
      const ecouter1 = boutonEcouter(() => (detail.hasAttribute('open') ? `${s.simple} ${s.detail}` : s.simple));
      if (ecouter1) p.append(ecouter1);
      p.append(detail);
      const retour = h(doc, 'button', { type: 'button', class: 'ab-octet__btn ab-octet__btn--2', text: '← Autres sujets' });
      retour.addEventListener('click', () => { arreterVoix(); sujetOuvert = null; dessinerPanneau(); (panneau().querySelector('h2') as HTMLElement).focus(); });
      p.append(retour);
    } else {
      const liste = h(doc, 'ul', { class: 'ab-octet__liste' });
      for (const s of SUJETS) {
        const b = h(doc, 'button', { type: 'button', class: 'ab-octet__btn ab-octet__btn--2', text: s.titre });
        b.addEventListener('click', () => { sujetOuvert = s; noterVu(s.cle); dessinerPanneau(); (panneau().querySelector('h2') as HTMLElement).focus(); });
        liste.append(h(doc, 'li', {}, [b]));
      }
      p.append(liste);
    }
    const pied = h(doc, 'div', { class: 'ab-octet__pied' }, [commandes()]);
    const fermer = h(doc, 'button', { type: 'button', class: 'ab-octet__btn', text: LIBELLES.fermer });
    fermer.addEventListener('click', () => { arreterVoix(); fermerPanneau(); });
    pied.append(fermer);
    p.append(pied);
  }

  function ouvrirPanneau(sujet?: Sujet) {
    fermerBulle();
    sujetOuvert = sujet ?? null;
    dessinerPanneau();
    panneau().removeAttribute('hidden');
    bouton().setAttribute('aria-expanded', 'true');
    (panneau().querySelector('h2') as HTMLElement).focus();
  }

  /** Message spontané : une bulle calme, qui ne prend pas le focus et reste jusqu'à ce qu'on la ferme. */
  function afficherMessage(m: MessageOctet) {
    if (!racine || aParle) return;
    aParle = true;
    const bulle = racine.querySelector('.ab-octet__bulle') as HTMLElement;
    bulle.textContent = '';
    bulle.append(h(doc, 'h3', { text: m.titre }), h(doc, 'p', { text: m.texte }));
    if (m.lien) bulle.append(h(doc, 'p', {}, [h(doc, 'a', { class: 'ab-octet__lien', href: m.lien.url, text: m.lien.libelle })]));
    const rang = h(doc, 'div', { class: 'ab-octet__rang' }, [boutonEcouter(() => `${m.titre}. ${m.texte}`)]);
    const ok = h(doc, 'button', { type: 'button', class: 'ab-octet__btn', text: m.type === 'bienvenue' ? 'Merci, j’ai compris' : LIBELLES.fermer });
    ok.addEventListener('click', () => { arreterVoix(); fermerBulle(); });
    rang.append(ok);
    bulle.append(rang, commandes());
    bulle.removeAttribute('hidden');
    if (m.type === 'bienvenue') ecrireMemoire({ bienvenue: new Date().toISOString() });
    else if (m.type === 'retour') noterAnnonce(m.cle);
    else ecrireMemoire({ orientation: Date.now() });
  }

  async function proposer(evenement: EvenementOctet) {
    if (detruit || !racine) return;
    const memoire = lireMemoire();
    const changelog = evenement === 'ouverture' ? await chargerChangelog() : null;
    if (detruit) return;
    const m = prochainMessage({ mode: lireMode(), calme: calme(), evenement, maintenant: Date.now(), memoire, appCourante: opts.appCle, apps: apps(), changelog, dejaParle: aParle });
    if (m) afficherMessage(m);
  }

  function construire() {
    if (racine) return;
    styleInjecte();
    const img = h(doc, 'img', { src: ICONE, alt: '', width: '34', height: '34', decoding: 'async', 'aria-hidden': 'true' }) as HTMLImageElement;
    img.addEventListener('error', () => { const e = h(doc, 'span', { 'aria-hidden': 'true', text: '🐭' }); img.replaceWith(e); });
    const b = h(doc, 'button', { type: 'button', class: 'ab-octet__bouton', 'aria-expanded': 'false', 'aria-controls': 'ab-octet-panneau', 'aria-label': LIBELLES.bouton, title: LIBELLES.bouton }, [img]);
    b.addEventListener('click', () => (panneau().hasAttribute('hidden') ? ouvrirPanneau() : (arreterVoix(), fermerPanneau())));
    const bulle = h(doc, 'div', { class: 'ab-octet__bulle', role: 'status', hidden: true });
    const p = h(doc, 'section', { class: 'ab-octet__panneau', id: 'ab-octet-panneau', role: 'region', 'aria-labelledby': 'ab-octet-titre', hidden: true });
    racine = h(doc, 'div', { id: ID_OCTET, class: 'ab-octet', translate: 'no', 'data-no-print': '' }, [bulle, p, b]);
    racine.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Escape' && !panneau().hasAttribute('hidden')) { e.stopPropagation(); arreterVoix(); fermerPanneau(); } });
    doc.body.append(racine);
  }

  /** Applique le mode choisi : masqué = retiré de la page ; en pause = visible mais muet. */
  function appliquer() {
    const mode = lireMode();
    if (mode === 'masque') {
      arreterVoix();
      racine?.remove();
      racine = null;
      return;
    }
    construire();
    racine!.setAttribute('data-etat', mode);
    if (!panneau().hasAttribute('hidden')) dessinerPanneau();
    const bulle = racine!.querySelector('.ab-octet__bulle') as HTMLElement;
    if (mode === 'pause') bulle.setAttribute('hidden', '');
  }

  ecouter(win, EVENEMENT_OCTET, () => { appliquer(); if (lireMode() === 'actif' && !aParle) planifierAccueil(); });
  ecouter(win, 'alphabette:passeport', () => appliquer());
  ecouter(win, EVENEMENT_TACHE, () => { void proposer('tache-terminee'); });

  function planifierAccueil() {
    if (minuteur) clearTimeout(minuteur);
    minuteur = setTimeout(() => void proposer('ouverture'), DELAI_ACCUEIL_MS);
  }

  appliquer();
  if (lireMode() === 'actif') planifierAccueil();

  return {
    detruire() {
      detruit = true;
      if (minuteur) clearTimeout(minuteur);
      for (const [c, t, f] of ecouteurs) c.removeEventListener(t, f);
      arreterVoix();
      racine?.remove();
      racine = null;
      doc.getElementById('ab-octet-css')?.remove();
    },
    tacheTerminee: () => { void proposer('tache-terminee'); },
    mode: lireMode,
  };
}

/** À appeler quand la personne vient de réussir ce qu'elle était venue faire (envoi, export, résultat affiché). */
export function signalerTacheTerminee(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENEMENT_TACHE));
}

/** Rouvre Octet après un « Masquer » (menu ⋯ → « Afficher Octet »). */
export function afficherOctet(): void { ecrireMode('actif'); }
export function basculerAffichageOctet(): ModeOctet { const m = lireMode() === 'masque' ? 'actif' : 'masque'; ecrireMode(m); return m; }

export { BIENVENUE };
