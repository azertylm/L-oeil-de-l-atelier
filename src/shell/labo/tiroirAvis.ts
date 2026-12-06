/**
 * @file labo/tiroirAvis.ts
 * « Donner mon avis en 10 secondes » : tiroir express d'alphabette.eu (le Laboratoire).
 *
 * UN seul composant pour toutes les applis : le hub (cartes), les applis React (barre commune, menu « … »)
 * et les pages HTML simples (alphabette-barre.js, via le bundle alphabette-avis.js) l'ouvrent tous par
 * `ouvrirTiroirAvis({ appId, nom, chemin })` ou par l'événement `alphabette:avis`.
 *
 *  · bottom sheet sous 720 px, modale centrée de 480 px au plus au-dessus ; <dialog>.showModal() : la fenêtre et son fond
 *    passent dans la « couche supérieure » du navigateur, donc au-dessus de tout (barres, Octet, ⚙, Pause / Masquer) ;
 *  · note en 1 tap (5 visages = 2/4/6/8/10 sur 10), 6 puces rapides (plusieurs possibles), commentaire facultatif, dictée 🎤 ;
 *  · une note ou une puce suffit ; rien d'obligatoire, aucun compte, aucun e-mail ;
 *  · format de sauvegarde inchangé : `rating` 1-5 (étoiles = note sur 10 ÷ 2), `category` déduite des puces, `comment`
 *    commençant par « [🐞 Bug repéré, …] » pour que les agents comprennent le retour, plus `tags` (champ additif, liste blanche) ;
 *  · tout est dans le navigateur : seul le brouillon et le pseudo volontaire restent dans localStorage.
 */
import { envoyerAvisLabo, soutenirTicket, ticketsOuverts, type CategorieAvis } from './avis';
import { surLeLaboratoire } from './confidentialite';

export interface CibleAvis {
  /** Identifiant de l'appli dans le registre (ou sa clé) ; à défaut le serveur la retrouve par `chemin`. */
  appId?: string;
  chemin?: string;
  nom: string;
}

export interface NoteRapide { etoiles: 1 | 2 | 3 | 4 | 5; sur10: 2 | 4 | 6 | 8 | 10; emoji: string; libelle: string }
/** Note sur 10 affichée → étoiles attendues par le serveur (1 à 5) : 2→1, 4→2, 6→3, 8→4, 10→5. */
export const NOTES: readonly NoteRapide[] = [
  { etoiles: 1, sur10: 2, emoji: '😕', libelle: 'À revoir' },
  { etoiles: 2, sur10: 4, emoji: '😐', libelle: 'Moyen' },
  { etoiles: 3, sur10: 6, emoji: '🙂', libelle: 'Bien' },
  { etoiles: 4, sur10: 8, emoji: '😊', libelle: 'Très bien' },
  { etoiles: 5, sur10: 10, emoji: '🤩', libelle: 'Top !' },
];

export interface Puce { id: string; emoji: string; texte: string; categorie: CategorieAvis }
export const PUCES: readonly Puce[] = [
  { id: 'utile', emoji: '✨', texte: 'Super utile', categorie: 'Autre' },
  { id: 'bug', emoji: '🐞', texte: 'Bug repéré', categorie: 'Bug' },
  { id: 'idee', emoji: '💡', texte: 'Idée d’ajout', categorie: 'Idée' },
  { id: 'mobile', emoji: '📱', texte: 'Souci mobile', categorie: 'Design' },
  { id: 'lisibilite', emoji: '👁️', texte: 'Lisibilité', categorie: 'Design' },
  { id: 'complique', emoji: '🐢', texte: 'Trop compliqué', categorie: 'Design' },
];

const RANG: Record<CategorieAvis, number> = { Bug: 3, Design: 2, Idée: 1, Autre: 0 };
/** Catégorie du serveur déduite des puces : Bug > Design (mobile, lisibilité, complexité) > Idée > Autre. */
export function categorieDepuisPuces(ids: readonly string[]): CategorieAvis {
  let meilleure: CategorieAvis = 'Autre';
  for (const p of PUCES) if (ids.includes(p.id) && RANG[p.categorie] > RANG[meilleure]) meilleure = p.categorie;
  return meilleure;
}

/** « [🐞 Bug repéré, 📱 Souci mobile] Le bouton dépasse » : les puces en tête du texte, dans l'ordre d'affichage. */
export function composerCommentaire(ids: readonly string[], texte: string): string {
  const choisies = PUCES.filter((p) => ids.includes(p.id)).map((p) => `${p.emoji} ${p.texte}`);
  const t = texte.trim();
  return [choisies.length ? `[${choisies.join(', ')}]` : '', t].filter(Boolean).join(' ');
}

/** Même règle que feedback.php (pseudo_propre) : '' = valable. */
export function refusPseudo(p: string): string {
  const t = p.trim();
  if (!t) return '';
  if (/@|https?:|www\.|\.(fr|com|eu|net|org)\b|\d{5,}/iu.test(t)) return 'Le pseudo ne doit contenir ni e-mail, ni adresse, ni numéro.';
  if (!/^[\p{L}\p{N} ._'’-]{2,24}$/u.test(t)) return 'Le pseudo : 2 à 24 lettres ou chiffres (espaces, points, tirets permis).';
  return '';
}

/* ---------- Limites locales : mêmes clés que le hub (src/labo/labo.ts), le serveur limite aussi ---------- */
const CLE_LIMITES = 'labo_limites_v1';
const CLE_HEURE = 'labo_avis_heure';
const CLE_PSEUDO = 'labo_pseudo';
const CLE_BROUILLON = 'alphabette.avis.brouillon';
const ICONES: Record<string, string> = { Bug: '🐞', Idée: '💡', Design: '🎨', Autre: '💬' };
export const AVIS_PAR_JOUR = 3;
export const AVIS_PAR_HEURE = 3;
/** Un humain ne choisit pas une note et n'envoie pas en moins de ce délai : au-dessous, envoi ignoré en silence (anti-robot). */
const DELAI_HUMAIN_MS = 1200;

const aujourdhui = () => new Date().toISOString().slice(0, 10);
function lire<T>(cle: string, defaut: T): T {
  try { const v = JSON.parse(localStorage.getItem(cle) || 'null'); return (v ?? defaut) as T; } catch { return defaut; }
}
function ecrire(cle: string, valeur: unknown): void {
  try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch { /* navigation privée : tant pis */ }
}
interface Limites { jour: string; avis: Record<string, number>; plus1: string[]; ab: string[] }
function limites(): Limites {
  const l = lire<Limites | null>(CLE_LIMITES, null);
  if (l && l.jour === aujourdhui()) return { jour: l.jour, avis: l.avis ?? {}, plus1: l.plus1 ?? [], ab: l.ab ?? [] };
  return { jour: aujourdhui(), avis: {}, plus1: l?.plus1 ?? [], ab: l?.ab ?? [] };
}
const avisCetteHeure = (): number[] => lire<number[]>(CLE_HEURE, []).filter((t) => typeof t === 'number' && Date.now() - t < 3_600_000);
function noterEnvoi(cle: string): void {
  const l = limites(); l.avis[cle] = (l.avis[cle] ?? 0) + 1; ecrire(CLE_LIMITES, l);
  ecrire(CLE_HEURE, [...avisCetteHeure(), Date.now()]);
}

interface Brouillon { etoiles: number | null; puces: string[]; texte: string; t: number }
const lireBrouillon = (cle: string): Brouillon | null => {
  const b = lire<Record<string, Brouillon>>(CLE_BROUILLON, {})[cle];
  return b && Date.now() - b.t < 86_400_000 ? b : null;
};
function ecrireBrouillon(cle: string, b: Brouillon | null): void {
  const tous = lire<Record<string, Brouillon>>(CLE_BROUILLON, {});
  if (b && (b.etoiles !== null || b.puces.length || b.texte)) tous[cle] = b; else delete tous[cle];
  ecrire(CLE_BROUILLON, tous);
}

/* ---------- Dictée vocale native (Web Speech), masquée si le navigateur ne sait pas ---------- */
interface Reconnaissance {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void; stop(): void;
}
function moteurDictee(): (new () => Reconnaissance) | null {
  const w = globalThis as unknown as { SpeechRecognition?: new () => Reconnaissance; webkitSpeechRecognition?: new () => Reconnaissance };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/* ---------- Style : injecté une seule fois (marche dans le hub, les applis React et les pages HTML) ---------- */
const CSS = `
.abt{--abt-bg:#fff;--abt-txt:#111827;--abt-mut:#374151;--abt-bord:#4b5563;--abt-acc:#312e81;--abt-sur:#fff;--abt-sel:#e0e7ff;--abt-selt:#1e1b4b;--abt-err:#991b1b;--abt-ok:#14532d;
 border:0;padding:0;background:transparent;color:var(--abt-txt);max-width:none;max-height:none;font:16px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
html[data-ab-theme='nuit'] .abt{--abt-bg:#0f172a;--abt-txt:#f8fafc;--abt-mut:#cbd5e1;--abt-bord:#a9b6c9;--abt-acc:#fde047;--abt-sur:#0b1220;--abt-sel:#1e293b;--abt-selt:#fef9c3;--abt-err:#fecaca;--abt-ok:#bbf7d0}
.abt::backdrop{background:rgba(2,6,23,.66)}
.abt *,.abt *::before{box-sizing:border-box}
.abt__boite{background:var(--abt-bg);color:var(--abt-txt);display:flex;flex-direction:column;gap:10px;max-height:90dvh;overflow-y:auto;overscroll-behavior:contain;padding:8px 16px 0;box-shadow:0 -8px 30px rgba(0,0,0,.35)}
.abt__poignee{align-self:center;width:44px;height:5px;border-radius:3px;background:var(--abt-bord);opacity:.55;flex:none}
.abt__haut{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}
.abt__titre{margin:0;font-size:1.2rem;line-height:1.2;font-weight:800;overflow-wrap:anywhere}
.abt__sous{margin:2px 0 0;font-size:.95rem;color:var(--abt-mut)}
.abt__fermer{flex:none;width:48px;height:48px;border-radius:12px;border:2px solid var(--abt-bord);background:transparent;color:var(--abt-txt);font-size:1.25rem;font-weight:800;cursor:pointer}
.abt button:focus-visible,.abt summary:focus-visible,.abt textarea:focus-visible,.abt input:focus-visible{outline:3px solid var(--abt-acc);outline-offset:2px}
html[data-ab-theme='nuit'] .abt button:focus-visible,html[data-ab-theme='nuit'] .abt summary:focus-visible,html[data-ab-theme='nuit'] .abt textarea:focus-visible,html[data-ab-theme='nuit'] .abt input:focus-visible{outline-color:#fff}
.abt__sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.abt fieldset{border:0;margin:0;padding:0;min-width:0}
.abt__notes{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.abt__note{min-width:0;min-height:60px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;border:2px solid var(--abt-bord);border-radius:14px;background:transparent;color:var(--abt-txt);font:inherit;cursor:pointer;padding:4px 0}
.abt__note-emoji{font-size:1.5rem;line-height:1.1}
.abt__note-num{font-size:1rem;font-weight:800}
.abt__note[aria-pressed='true']{border:4px solid var(--abt-acc);background:var(--abt-sel);color:var(--abt-selt);padding:2px 0}
.abt__etiquette{margin:0;min-height:1.4em;font-weight:800;text-align:center;color:var(--abt-txt)}
.abt__notes--secoue{animation:abt-secoue .4s}
@keyframes abt-secoue{20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
.abt__puces{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.abt__puce{min-width:0;min-height:48px;border:2px solid var(--abt-bord);border-radius:12px;background:transparent;color:var(--abt-txt);font:inherit;font-size:.9rem;font-weight:700;cursor:pointer;padding:4px 6px;line-height:1.15;overflow-wrap:anywhere}
.abt__puce[aria-pressed='true']{border:4px solid var(--abt-acc);background:var(--abt-sel);color:var(--abt-selt);padding:2px 4px}
.abt__champ-haut{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}
.abt__champ-haut label{font-weight:700;font-size:.95rem}
.abt__dicter{min-height:44px;border:2px solid var(--abt-bord);border-radius:999px;background:transparent;color:var(--abt-txt);font:inherit;font-size:.9rem;font-weight:700;padding:0 12px;cursor:pointer;white-space:nowrap}
.abt__dicter[aria-pressed='true']{border-color:var(--abt-err);color:var(--abt-err);border-width:3px}
.abt__texte{width:100%;font:inherit;font-size:1rem;line-height:1.35;border:2px solid var(--abt-bord);border-radius:12px;padding:8px 10px;background:var(--abt-bg);color:var(--abt-txt);resize:vertical;min-height:64px}
.abt__dictee{margin:4px 0 0;font-size:.9rem;font-weight:700;color:var(--abt-err)}
.abt__signature>summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:700;font-size:.95rem;color:var(--abt-mut)}
.abt__signature input{width:100%;min-height:48px;font:inherit;font-size:1rem;border:2px solid var(--abt-bord);border-radius:12px;padding:0 10px;background:var(--abt-bg);color:var(--abt-txt)}
.abt__msg{margin:0;min-height:0;font-size:.95rem;font-weight:700}
.abt__msg--erreur{color:var(--abt-err)}
.abt__idees{border:2px solid var(--abt-bord);border-radius:12px;padding:0 10px}
.abt__idees>summary{min-height:48px;display:flex;align-items:center;cursor:pointer;font-weight:700;font-size:.95rem;color:var(--abt-txt)}
.abt__idees ul{list-style:none;margin:0 0 8px;padding:0;display:flex;flex-direction:column;gap:6px}
.abt__idees li{display:flex;align-items:center;gap:8px;font-size:.95rem;line-height:1.3}
.abt__idees li span{flex:1;min-width:0;overflow-wrap:anywhere}
.abt__plus1{flex:none;min-width:64px;min-height:48px;border-radius:12px;border:2px solid var(--abt-acc);background:transparent;color:var(--abt-acc);font:inherit;font-weight:800;cursor:pointer}
.abt__plus1:disabled{background:var(--abt-acc);color:var(--abt-acc-txt);cursor:default}
.abt__plus1:focus-visible{outline:3px solid var(--abt-txt);outline-offset:2px}
.abt__pied{position:sticky;bottom:0;background:var(--abt-bg);padding:8px 0 calc(10px + env(safe-area-inset-bottom,0px));margin-top:auto}
.abt__envoyer{width:100%;min-height:52px;border:0;border-radius:14px;background:var(--abt-acc);color:var(--abt-sur);font:inherit;font-size:1.1rem;font-weight:900;cursor:pointer}
.abt__envoyer[disabled]{opacity:.75;cursor:progress}
.abt__piege{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}
.abt__merci{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:14px 0 0}
.abt__merci-icone{font-size:3rem;line-height:1}
.abt__merci h2{margin:0;font-size:1.4rem}
.abt__merci p{margin:0;font-size:1.05rem}
.abt__deja{margin:0;font-size:.9rem;color:var(--abt-mut)}
@media (max-width:719px){
 .abt{width:100%;margin:auto 0 0;animation:abt-monte .22s ease-out}
 .abt__boite{border-radius:20px 20px 0 0}
}
@media (min-width:720px){
 .abt{width:min(480px,calc(100vw - 24px));margin:auto}
 .abt__boite{border-radius:20px;padding:16px 20px 0}
 .abt__poignee{display:none}
}
@keyframes abt-monte{from{transform:translateY(40px);opacity:.6}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.abt,.abt__notes--secoue{animation:none!important}}
html[data-ab-density='large'] .abt__puces,html[data-ab-density='xlarge'] .abt__puces{grid-template-columns:repeat(2,minmax(0,1fr))}
html[data-ab-density='large'] .abt__note-num,html[data-ab-density='xlarge'] .abt__note-num{font-size:.95rem}
`;

type Attrs = Record<string, string | boolean | undefined>;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, enfants: (Node | string)[] = []): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'text') e.textContent = String(v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, String(v));
  }
  for (const c of enfants) e.append(c);
  return e;
}

let dialogue: HTMLDialogElement | null = null;
let fermeture: (() => void) | null = null;

/** Ouvre le tiroir, pré-ciblé sur l'application donnée. Sans effet hors alphabette.eu. */
export function ouvrirTiroirAvis(cible: CibleAvis): void {
  if (typeof document === 'undefined' || !surLeLaboratoire()) return;
  fermeture?.();
  if (!document.getElementById('abt-css')) {
    const s = document.createElement('style'); s.id = 'abt-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const cle = cible.appId || cible.chemin || cible.nom;
  const nom = cible.nom || 'cette application';

  const d = h('dialog', { class: 'abt', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'abt-titre' });
  const boite = h('div', { class: 'abt__boite' });
  d.appendChild(boite);
  const annonce = h('div', { class: 'abt__sr', 'aria-live': 'polite', 'aria-atomic': 'true' });
  d.appendChild(annonce);
  const dire = (t: string) => { annonce.textContent = ''; window.setTimeout(() => { annonce.textContent = t; }, 30); };

  let etoiles: number | null = null;
  let puces: string[] = [];
  let ecoute: Reconnaissance | null = null;
  let envoye = false;
  const ouvertLe = Date.now();

  const brouillon = lireBrouillon(cle);
  if (brouillon) { etoiles = brouillon.etoiles; puces = brouillon.puces.filter((p) => PUCES.some((x) => x.id === p)); }

  const fermer = () => { if (d.open) d.close(); };
  const nettoyer = () => { try { ecoute?.stop(); } catch { /* déjà arrêtée */ } ecoute = null; d.remove(); if (fermeture === fermer) fermeture = null; if (dialogue === d) dialogue = null; };
  fermeture = fermer;
  d.addEventListener('close', nettoyer);
  d.addEventListener('click', (e) => { if (e.target === d) fermer(); });

  /* -- en-tête -- */
  const boutonFermer = h('button', { type: 'button', class: 'abt__fermer', 'aria-label': 'Fermer', text: '✕' });
  boutonFermer.addEventListener('click', fermer);
  boite.append(
    h('div', { class: 'abt__poignee', 'aria-hidden': 'true' }),
    h('div', { class: 'abt__haut' }, [
      h('div', {}, [h('h2', { class: 'abt__titre', id: 'abt-titre', text: `Votre avis sur ${nom}` }), h('p', { class: 'abt__sous', text: '10 secondes pour améliorer cette appli' })]),
      boutonFermer,
    ]),
  );

  const form = h('form', { novalidate: true, style: 'display:contents' });
  boite.appendChild(form);

  /* -- étape 1 : note en un tap -- */
  const groupeNotes = h('fieldset', { class: 'abt__notes' }, [h('legend', { class: 'abt__sr', text: 'Votre note sur 10' })]);
  const etiquette = h('p', { class: 'abt__etiquette' });
  const boutonsNotes = NOTES.map((n) => {
    const b = h('button', { type: 'button', class: 'abt__note', 'aria-pressed': 'false', 'aria-label': `${n.sur10} sur 10, ${n.libelle}` }, [
      h('span', { class: 'abt__note-emoji', 'aria-hidden': 'true', text: n.emoji }),
      h('span', { class: 'abt__note-num', 'aria-hidden': 'true', text: String(n.sur10) }),
    ]);
    b.addEventListener('click', () => { etoiles = etoiles === n.etoiles ? null : n.etoiles; majNote(true); sauver(); effacerMessage(); });
    groupeNotes.appendChild(b);
    return b;
  });
  const majNote = (parler: boolean) => {
    NOTES.forEach((n, i) => boutonsNotes[i].setAttribute('aria-pressed', String(etoiles === n.etoiles)));
    const n = NOTES.find((x) => x.etoiles === etoiles);
    etiquette.textContent = n ? `${n.emoji} ${n.libelle} · ${n.sur10}/10` : '';
    if (parler) dire(n ? `Note choisie : ${n.sur10} sur 10, ${n.libelle}.` : 'Note retirée.');
  };
  form.append(groupeNotes, etiquette);

  /* -- étape 2 : puces rapides (plusieurs possibles) -- */
  const groupePuces = h('fieldset', { class: 'abt__puces' }, [h('legend', { class: 'abt__sr', text: 'Ce qui ressort (plusieurs choix possibles)' })]);
  const boutonsPuces = PUCES.map((p) => {
    const b = h('button', { type: 'button', class: 'abt__puce', 'aria-pressed': 'false', text: `${p.emoji} ${p.texte}` });
    b.addEventListener('click', () => {
      puces = puces.includes(p.id) ? puces.filter((x) => x !== p.id) : [...puces, p.id];
      majPuces(); sauver(); effacerMessage();
      dire(`${p.texte} ${puces.includes(p.id) ? 'sélectionné' : 'retiré'}.`);
    });
    groupePuces.appendChild(b);
    return b;
  });
  const majPuces = () => PUCES.forEach((p, i) => boutonsPuces[i].setAttribute('aria-pressed', String(puces.includes(p.id))));
  form.appendChild(groupePuces);

  /* -- étape 3 : commentaire facultatif + dictée -- */
  const zone = h('textarea', { class: 'abt__texte', id: 'abt-texte', rows: '2', maxlength: '800', placeholder: 'Un détail, un bug ou une idée ? (facultatif)', autocomplete: 'off' });
  zone.value = brouillon?.texte ?? '';
  zone.addEventListener('input', () => { sauver(); effacerMessage(); });
  const etatDictee = h('p', { class: 'abt__dictee', hidden: true, 'aria-live': 'polite' });
  const entete = h('div', { class: 'abt__champ-haut' }, [h('label', { for: 'abt-texte', text: 'Votre commentaire (facultatif)' })]);
  const Moteur = moteurDictee();
  let boutonDicter: HTMLButtonElement | null = null;
  if (Moteur) {
    boutonDicter = h('button', { type: 'button', class: 'abt__dicter', 'aria-pressed': 'false', text: '🎤 Dicter' });
    boutonDicter.addEventListener('click', () => (ecoute ? arreterDictee() : demarrerDictee()));
    entete.appendChild(boutonDicter);
  }
  const arreterDictee = () => { try { ecoute?.stop(); } catch { /* déjà arrêtée */ } };
  const finDictee = () => {
    ecoute = null;
    if (boutonDicter) { boutonDicter.setAttribute('aria-pressed', 'false'); boutonDicter.textContent = '🎤 Dicter'; }
    etatDictee.hidden = true; etatDictee.textContent = '';
    sauver();
  };
  const demarrerDictee = () => {
    if (!Moteur) return;
    try {
      const r = new Moteur();
      r.lang = 'fr-FR'; r.continuous = false; r.interimResults = false;
      const base = zone.value.trim();
      r.onresult = (e) => {
        let dit = '';
        for (let i = e.resultIndex; i < e.results.length; i++) dit += e.results[i][0].transcript;
        if (dit.trim()) { zone.value = [base, dit.trim()].filter(Boolean).join(' ').slice(0, 800); sauver(); }
      };
      r.onerror = (e) => {
        const refus = e.error === 'not-allowed' || e.error === 'service-not-allowed';
        etatDictee.hidden = false;
        etatDictee.textContent = refus ? 'Micro refusé : autorisez-le dans le navigateur, ou écrivez simplement.' : 'La dictée s’est arrêtée. Réessayez, ou écrivez.';
        dire(etatDictee.textContent);
        ecoute = null;
        if (boutonDicter) { boutonDicter.setAttribute('aria-pressed', 'false'); boutonDicter.textContent = '🎤 Dicter'; }
      };
      r.onend = finDictee;
      ecoute = r;
      r.start();
      if (boutonDicter) { boutonDicter.setAttribute('aria-pressed', 'true'); boutonDicter.textContent = '🔴 Arrêter'; }
      etatDictee.hidden = false;
      etatDictee.textContent = '🔴 Écoute en cours… Appuyez pour arrêter';
      dire('Écoute en cours. Appuyez sur Arrêter pour terminer.');
    } catch {
      ecoute = null;
      if (boutonDicter) boutonDicter.hidden = true; // pas de dictée possible ici : on masque sans bruit
    }
  };
  form.append(h('div', {}, [entete, zone, etatDictee]));

  /* -- signature facultative, repliée -- */
  const champPseudo = h('input', { type: 'text', maxlength: '24', autocomplete: 'off', spellcheck: 'false', placeholder: 'Facultatif, ex. : Mouette34', 'aria-label': 'Pseudo (facultatif)' });
  try { champPseudo.value = localStorage.getItem(CLE_PSEUDO) ?? ''; } catch { /* rien */ }
  const signature = h('details', { class: 'abt__signature' }, [
    h('summary', { text: 'Signer votre avis (facultatif)' }),
    h('p', { class: 'abt__deja', text: 'Public : un surnom suffit, ni nom complet ni e-mail. Sans pseudo, votre avis reste anonyme.' }),
    champPseudo,
  ]);
  if (champPseudo.value) signature.open = true;
  form.appendChild(signature);

  // Idées déjà proposées par d'autres visiteurs : un visiteur sans inspiration peut en soutenir une en 1 tap.
  const idees = h('details', { class: 'abt__idees', hidden: true });
  form.appendChild(idees);
  void ticketsOuverts(cle).then((tous) => {
    if (!d.isConnected) return;
    const propres = tous.map((t) => ({ ...t, texte: t.comment.replace(/^\[[^\]]*\]\s*/, '').trim() })).filter((t) => t.texte)
      .sort((a, b) => (b.timestamp ?? '').localeCompare(a.timestamp ?? '')).slice(0, 3);
    if (!propres.length) return;
    const liste = h('ul', {});
    propres.forEach((t) => {
      const deja = limites().plus1.includes(t.id);
      const b = h('button', { type: 'button', class: 'abt__plus1', 'aria-label': `Je veux ça aussi : ${t.texte.slice(0, 60)}`, text: `+1 · ${t.upvotes}` });
      if (deja) { b.disabled = true; b.textContent = `✓ ${t.upvotes}`; }
      b.addEventListener('click', () => {
        b.disabled = true;
        soutenirTicket(t.id).then((r) => {
          const l = limites(); if (!l.plus1.includes(t.id)) l.plus1.push(t.id); ecrire(CLE_LIMITES, l);
          b.textContent = `✓ ${r.upvotes}`; dire('Merci, votre soutien est pris en compte.');
        }).catch(() => { b.disabled = false; dit('Soutien impossible pour le moment. Réessayez.', true); });
      });
      liste.appendChild(h('li', {}, [h('span', { text: `${ICONES[t.category] ?? '💬'} ${t.texte.length > 90 ? t.texte.slice(0, 89) + '…' : t.texte}` }), b]));
    });
    idees.append(h('summary', { text: `💡 Soutenir une idée déjà proposée (${propres.length})` }), liste);
    idees.hidden = false;
  }).catch(() => { /* serveur muet : on n'affiche rien */ });

  const piege = h('input', { class: 'abt__piege', type: 'text', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', name: 'site_web' });
  form.appendChild(piege);
  const dejaDonne = limites().avis[cle] ?? 0;
  if (dejaDonne > 0) form.appendChild(h('p', { class: 'abt__deja', text: `Merci : vous avez déjà donné ${dejaDonne} avis aujourd’hui sur ${nom}. Vous pouvez en ajouter un autre.` }));

  /* -- envoi -- */
  const message = h('p', { class: 'abt__msg', role: 'status', 'aria-live': 'polite' });
  const effacerMessage = () => { message.textContent = ''; message.className = 'abt__msg'; };
  const dit = (t: string, erreur = false) => { message.textContent = t; message.className = erreur ? 'abt__msg abt__msg--erreur' : 'abt__msg'; };
  const boutonEnvoyer = h('button', { type: 'submit', class: 'abt__envoyer', text: '🚀 Envoyer mon avis' });
  form.append(message, h('div', { class: 'abt__pied' }, [boutonEnvoyer]));

  function sauver() { ecrireBrouillon(cle, envoye ? null : { etoiles, puces, texte: zone.value, t: Date.now() }); }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (boutonEnvoyer.disabled) return; // anti double-clic
    if (etoiles === null && puces.length === 0) {
      dit('Choisissez juste une note en haut pour valider !', true);
      dire('Choisissez juste une note en haut pour valider.');
      groupeNotes.classList.remove('abt__notes--secoue'); void groupeNotes.offsetWidth; groupeNotes.classList.add('abt__notes--secoue');
      boutonsNotes[0].focus();
      return;
    }
    const refus = refusPseudo(champPseudo.value);
    if (refus) { signature.open = true; dit(refus, true); champPseudo.focus(); return; }
    if (limites().avis[cle] >= AVIS_PAR_JOUR) { dit(`Merci ! Vous avez déjà donné ${AVIS_PAR_JOUR} avis aujourd’hui sur ${nom}. Revenez demain.`, true); return; }
    if (avisCetteHeure().length >= AVIS_PAR_HEURE) { dit(`Merci ! Vous avez déjà envoyé ${AVIS_PAR_HEURE} avis cette heure-ci. Revenez dans un moment.`, true); return; }
    arreterDictee();
    boutonEnvoyer.disabled = true; boutonEnvoyer.textContent = 'Envoi en cours…'; dire('Envoi en cours.');
    try {
      if (piege.value.trim() || Date.now() - ouvertLe < DELAI_HUMAIN_MS) {
        // Robot probable : même remerciement, rien n'est envoyé.
      } else {
        const pseudo = champPseudo.value.trim();
        await envoyerAvisLabo({
          app_id: cible.appId,
          chemin: cible.chemin,
          rating: etoiles,
          category: categorieDepuisPuces(puces),
          comment: composerCommentaire(puces, zone.value),
          tags: puces,
          version_tested: 'main',
          source: 'formulaire',
          site_web: piege.value,
          ...(pseudo ? { pseudo } : {}),
        });
        noterEnvoi(cle);
        try { if (pseudo) localStorage.setItem(CLE_PSEUDO, pseudo); else localStorage.removeItem(CLE_PSEUDO); } catch { /* rien */ }
      }
      envoye = true; ecrireBrouillon(cle, null);
      window.dispatchEvent(new CustomEvent('alphabette:avis-envoye', { detail: { appId: cible.appId, nom, etoiles, sur10: etoiles ? etoiles * 2 : null } }));
      montrerMerci();
    } catch (err) {
      boutonEnvoyer.disabled = false; boutonEnvoyer.textContent = 'Réessayer';
      const t = err instanceof Error && err.message ? err.message : 'L’envoi n’a pas abouti.';
      dit(`${t} Rien n’est perdu : touchez Réessayer.`, true);
      dire('L’envoi n’a pas abouti. Touchez Réessayer.');
    }
  });

  function montrerMerci() {
    const retour = h('button', { type: 'button', class: 'abt__envoyer', text: `Retourner sur ${nom}` });
    retour.addEventListener('click', fermer);
    const n = NOTES.find((x) => x.etoiles === etoiles);
    boite.textContent = '';
    boite.append(
      h('div', { class: 'abt__haut' }, [h('span'), (() => { const f = h('button', { type: 'button', class: 'abt__fermer', 'aria-label': 'Fermer', text: '✕' }); f.addEventListener('click', fermer); return f; })()]),
      h('div', { class: 'abt__merci' }, [
        h('div', { class: 'abt__merci-icone', 'aria-hidden': 'true', text: '✅' }),
        h('h2', { id: 'abt-titre', text: 'Merci ! Votre avis est bien pris en compte.' }),
        h('p', { text: `Il aidera directement le Laboratoire Alphabette à améliorer ${nom} lors de la prochaine évolution.` }),
        n ? h('p', { class: 'abt__deja', text: `Votre note : ${n.emoji} ${n.sur10}/10` }) : h('span'),
      ]),
      h('div', { class: 'abt__pied' }, [retour]),
    );
    dire(`Merci ! Votre avis est bien pris en compte. Il aidera le Laboratoire à améliorer ${nom}.`);
    retour.focus();
  }

  majNote(false); majPuces();
  document.body.appendChild(d);
  dialogue = d;
  // Piège de focus : Tab / Maj+Tab bouclent dans le tiroir (le reste de la page est inerte).
  d.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = Array.from(d.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([tabindex="-1"]), textarea, summary, a[href]'))
      .filter((x) => !x.hidden && x.offsetParent !== null);
    if (!f.length) return;
    const premier = f[0], dernier = f[f.length - 1], actif = document.activeElement;
    if (e.shiftKey && (actif === premier || !d.contains(actif))) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && (actif === dernier || !d.contains(actif))) { e.preventDefault(); premier.focus(); }
  });
  if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
  (etoiles === null ? boutonsNotes[2] : boutonsNotes[etoiles - 1]).focus();
}

/** Écoute l'événement `alphabette:avis` ({ appId, nom, chemin }) : pour les boutons qui ne peuvent pas importer ce module. */
export function installerTiroirAvis(): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { __abtInstalle?: boolean };
  if (w.__abtInstalle) return;
  w.__abtInstalle = true;
  window.addEventListener('alphabette:avis', (e) => {
    const c = (e as CustomEvent<CibleAvis>).detail;
    if (c && typeof c.nom === 'string') ouvrirTiroirAvis(c);
  });
}
