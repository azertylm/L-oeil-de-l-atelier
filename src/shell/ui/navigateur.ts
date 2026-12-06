/**
 * @file ui/navigateur.ts
 * Alphabette UI pour les pages HTML sans React (et pour les créateurs d'alphabette.eu).
 * Construit dans public/assets/alphabette-ui.js (bun run build:ui), avec la feuille alphabette-ui.css :
 *
 *   <link rel="stylesheet" href="https://alphabette.fr/assets/alphabette-ui.css">
 *   <script src="https://alphabette.fr/assets/alphabette-ui.js" defer></script>
 *   <button class="abui-btn" data-abui-mode>Clair / Onyx</button>
 *   <input id="idee" class="abui-saisie"><button class="abui-btn abui-micro" data-abui-dicter="#idee" aria-label="Dicter">🎙</button>
 *   <button class="abui-btn" data-ab-ecouter-cible="#texte">Écouter</button>   (voix unique d'Alphabette)
 *   window.AlphabetteUI.appliquerCharte('eu')
 */
import { appliquerCharte, validerCharte, ErreurCharte } from './chartes';
import { basculerMode, definirMode, modeCourant, modeInitial } from './theme';
import { contraste, niveauTexte, verifierJeu } from './contraste';
import { demarrerDictee, dicteePossible, type Dictee } from '../audio/dictee';
import { installerAudioAlphabette } from '../audio/passerelle';

let actif: { dictee: Dictee; bouton: HTMLElement } | null = null;

function arreterDictee() {
  actif?.dictee.arreter();
  actif = null;
}

function installerDictee() {
  document.addEventListener('click', (e) => {
    const bouton = (e.target as Element | null)?.closest<HTMLElement>('[data-abui-dicter]');
    if (!bouton) return;
    const cible = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(bouton.dataset.abuiDicter || '');
    if (!cible) return;
    if (actif?.bouton === bouton) { arreterDictee(); return; }
    arreterDictee();
    const base = cible.value ? `${cible.value} ` : '';
    const fin = () => { bouton.setAttribute('aria-pressed', 'false'); if (actif?.bouton === bouton) actif = null; };
    const dictee = demarrerDictee({
      onTexte: (t) => { cible.value = base + t; cible.dispatchEvent(new Event('input', { bubbles: true })); },
      onEtat: (s) => bouton.setAttribute('aria-pressed', String(s === 'ecoute')),
      onErreur: (m) => { const z = document.getElementById(bouton.dataset.abuiMessage || ''); if (z) z.textContent = m; },
      onFin: fin,
    });
    actif = { dictee, bouton };
  });
  // Sans moyen de dicter, le bouton disparaît plutôt que de promettre ce qu'il ne sait pas faire.
  if (!dicteePossible()) document.querySelectorAll<HTMLElement>('[data-abui-dicter]').forEach((b) => b.setAttribute('hidden', ''));
}

function installerMode() {
  document.addEventListener('click', (e) => {
    const bouton = (e.target as Element | null)?.closest<HTMLElement>('[data-abui-mode]');
    if (!bouton) return;
    const mode = basculerMode();
    bouton.setAttribute('aria-pressed', String(mode === 'onyx'));
  });
}

const api = { appliquerCharte, validerCharte, ErreurCharte, definirMode, basculerMode, modeCourant, modeInitial, contraste, niveauTexte, verifierJeu, dicteePossible, version: 1 };

declare global { interface Window { AlphabetteUI?: typeof api } }

if (typeof window !== 'undefined' && !window.AlphabetteUI) {
  window.AlphabetteUI = api;
  const lancer = () => {
    document.documentElement.classList.add('abui');
    if (!document.documentElement.dataset.abTheme) definirMode(modeInitial(), { memoriser: false, anime: false });
    const ch = document.documentElement.dataset.abuiCharte;
    if (document.querySelector('script[data-charte]')) appliquerCharte((document.querySelector('script[data-charte]') as HTMLElement).dataset.charte as 'fr' | 'eu' | 'neutre');
    else if (ch === 'fr' || ch === 'eu') appliquerCharte(ch);
    installerDictee();
    installerMode();
    installerAudioAlphabette();
    window.dispatchEvent(new CustomEvent('alphabette:ui-pret'));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lancer, { once: true });
  else lancer();
}
