/**
 * @file labo/retourTest.ts
 * Micro-bulle d'Octet au retour d'un test (alphabette.eu) — zéro harcèlement.
 *  · `noterTest()` mémorise (localStorage) qu'on a cliqué « ▶ Tester » pour une appli, sans avis encore donné ;
 *  · au retour sur le hub, ou après 45 s d'utilisation de l'appli, UNE bulle fermable : « Alors, [Nom] t'a semblé comment ? (10 sec) » ;
 *  · une seule fois par appli : affichée, fermée ou avis donné → plus jamais ;
 *  · aucune donnée envoyée, aucun pistage : tout reste dans ce navigateur.
 */
import { surLeLaboratoire } from './confidentialite';
import { ouvrirTiroirAvis, type CibleAvis } from './tiroirAvis';

const CLE = 'alphabette.labo.retour';
export const DELAI_UTILISATION_MS = 45_000;
type Etat = 'teste' | 'clos';
interface Entree { nom: string; chemin: string; t: number; etat: Etat }
type Memoire = Record<string, Entree>;

function lire(): Memoire { try { const v = JSON.parse(localStorage.getItem(CLE) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
function ecrire(m: Memoire): void { try { localStorage.setItem(CLE, JSON.stringify(m)); } catch { /* navigation privée */ } }
function avisDejaDonne(appId: string): boolean {
  try { const l = JSON.parse(localStorage.getItem('labo_limites_v1') || 'null'); return !!l && (l.avis?.[appId] ?? 0) > 0; } catch { return false; }
}

/** Le visiteur vient de cliquer « ▶ Tester » (ou ouvre l'appli) : on s'en souvient, sauf s'il a déjà tout dit. */
export function noterTest(c: CibleAvis): void {
  if (!surLeLaboratoire() || !c.appId) return;
  const m = lire();
  if (m[c.appId]?.etat === 'clos') return;
  m[c.appId] = { nom: c.nom, chemin: c.chemin || '', t: Date.now(), etat: avisDejaDonne(c.appId) ? 'clos' : 'teste' };
  ecrire(m);
}
function clore(appId: string, nom = '', chemin = ''): void {
  const m = lire(); m[appId] = { nom: m[appId]?.nom || nom, chemin: m[appId]?.chemin || chemin, t: Date.now(), etat: 'clos' }; ecrire(m);
}

let bulle: HTMLElement | null = null;
const CSS = `.abt-retour{position:fixed;z-index:9995;left:8px;right:8px;top:calc(var(--ab-barres-h,104px) + 8px);max-width:360px;margin-left:auto;display:flex;gap:10px;align-items:flex-start;
padding:10px 10px 12px 12px;border-radius:16px;border:2px solid var(--abr-bord);background:var(--abr-bg);color:var(--abr-txt);box-shadow:0 8px 24px rgb(0 0 0/.25);font:16px/1.35 system-ui,-apple-system,sans-serif}
.abt-retour img{flex:none;width:44px;border-radius:50%;background:#fffaf0}.abt-retour__corps{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.abt-retour p{margin:0;font-weight:700;font-size:1rem}.abt-retour__ok{min-height:48px;border:0;border-radius:12px;padding:0 14px;font:inherit;font-weight:800;cursor:pointer;background:var(--abr-acc);color:var(--abr-acc-txt)}
.abt-retour__x{flex:none;min-width:48px;min-height:48px;margin:-6px -4px 0 0;border:0;background:transparent;color:var(--abr-txt);font-size:1.5rem;cursor:pointer;border-radius:12px}
.abt-retour button:focus-visible{outline:3px solid var(--abr-txt);outline-offset:2px}
.abt-retour{--abr-bg:#fff;--abr-txt:#0b1220;--abr-bord:#312e81;--abr-acc:#312e81;--abr-acc-txt:#fff}
html[data-ab-theme='nuit'] .abt-retour{--abr-bg:#0b1220;--abr-txt:#f8fafc;--abr-bord:#fde047;--abr-acc:#fde047;--abr-acc-txt:#0b1220}
@media (prefers-reduced-motion:no-preference){.abt-retour{animation:abtr .25s ease-out}@keyframes abtr{from{opacity:0;transform:translateY(-8px)}}}`;

function montrer(c: Required<Pick<CibleAvis, 'appId' | 'nom'>> & CibleAvis): void {
  if (bulle || document.querySelector('dialog.abt[open]')) return;
  const m = lire(); if (m[c.appId]?.etat === 'clos' || avisDejaDonne(c.appId)) return;
  clore(c.appId, c.nom, c.chemin || ''); // « une seule fois » : dès l'affichage
  if (!document.getElementById('abt-retour-css')) { const s = document.createElement('style'); s.id = 'abt-retour-css'; s.textContent = CSS; document.head.appendChild(s); }
  const b = document.createElement('div');
  b.className = 'abt-retour'; b.setAttribute('role', 'status'); b.setAttribute('aria-live', 'polite'); b.setAttribute('data-octet-ignore', '');
  const img = document.createElement('img'); img.src = '/assets/octet/octet-icone.webp'; img.alt = ''; img.width = 44; img.height = 44;
  img.addEventListener('error', () => img.remove());
  const corps = document.createElement('div'); corps.className = 'abt-retour__corps';
  const p = document.createElement('p'); p.textContent = `Alors, ${c.nom} t'a semblé comment ? (10 sec)`;
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'abt-retour__ok'; ok.textContent = '💬 Donner mon avis';
  const x = document.createElement('button'); x.type = 'button'; x.className = 'abt-retour__x'; x.textContent = '×'; x.setAttribute('aria-label', 'Fermer la bulle d’Octet');
  const fermer = () => { b.remove(); bulle = null; };
  ok.addEventListener('click', () => { fermer(); ouvrirTiroirAvis({ appId: c.appId, nom: c.nom, chemin: c.chemin }); });
  x.addEventListener('click', fermer);
  b.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });
  corps.append(p, ok); b.append(img, corps, x);
  document.body.appendChild(b); bulle = b;
}

/** Montre la bulle maintenant, si l'appli n'a pas déjà eu la sienne (appelé par la barre autonome après ses 45 s). */
export function proposerBulleRetour(c: CibleAvis): void {
  if (surLeLaboratoire() && c.appId) montrer({ ...c, appId: c.appId });
}

/** Sur le hub : au retour d'un test (chargement ou retour sur l'onglet), propose UNE bulle pour la dernière appli testée. */
export function installerRetourTest(): () => void {
  if (typeof window === 'undefined' || !surLeLaboratoire()) return () => {};
  let minuteur = 0;
  const verifier = () => {
    if (document.visibilityState !== 'visible') return;
    const m = lire();
    const [id, e] = Object.entries(m).filter(([, v]) => v.etat === 'teste' && Date.now() - v.t > 8_000).sort((a, b) => b[1].t - a[1].t)[0] ?? [];
    if (id && e) { window.clearTimeout(minuteur); minuteur = window.setTimeout(() => montrer({ appId: id, nom: e.nom, chemin: e.chemin }), 1500); }
  };
  verifier();
  document.addEventListener('visibilitychange', verifier);
  window.addEventListener('pageshow', verifier);
  const apresAvis = (ev: Event) => { const d = (ev as CustomEvent<{ appId?: string; nom?: string }>).detail; if (d?.appId) clore(d.appId, d.nom); bulle?.remove(); bulle = null; };
  window.addEventListener('alphabette:avis-envoye', apresAvis);
  return () => { window.clearTimeout(minuteur); document.removeEventListener('visibilitychange', verifier); window.removeEventListener('pageshow', verifier); window.removeEventListener('alphabette:avis-envoye', apresAvis); };
}

/** Dans une appli (barre .eu) : après 45 s réellement passées sur la page, UNE bulle pour l'appli en cours. */
export function surveillerUtilisation(c: CibleAvis): () => void {
  if (typeof window === 'undefined' || !surLeLaboratoire() || !c.appId) return () => {};
  const cible = { ...c, appId: c.appId };
  let vu = 0, depuis = document.visibilityState === 'visible' ? Date.now() : 0;
  const id = window.setInterval(() => {
    if (depuis) { vu += Date.now() - depuis; depuis = Date.now(); }
    if (vu >= DELAI_UTILISATION_MS) { window.clearInterval(id); montrer(cible); }
  }, 1000);
  const vis = () => { if (document.visibilityState === 'visible') depuis = Date.now(); else { if (depuis) vu += Date.now() - depuis; depuis = 0; } };
  document.addEventListener('visibilitychange', vis);
  return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', vis); };
}
