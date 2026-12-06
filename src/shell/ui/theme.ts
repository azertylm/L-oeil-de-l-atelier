/**
 * @file ui/theme.ts
 * Basculement fluide entre le mode clair vibrant et le mode sombre « Onyx » (= `data-ab-theme="nuit"` de la base commune).
 * Le choix est mémorisé avec les autres préférences d'Alphabette (cookie partagé .fr/.eu + Passeport) et relu par `useTheme`.
 * Aucune animation si la personne a demandé moins de mouvement ou activé le Mode Calme.
 */
import { ecrirePrefs, lirePrefs } from '../prefs';

export type ModeUI = 'clair' | 'onyx';
export const EVENEMENT_MODE = 'alphabette:mode';

export function modeCourant(racine: HTMLElement = document.documentElement): ModeUI {
  return racine.dataset.abTheme === 'nuit' ? 'onyx' : 'clair';
}

function sansMouvement(): boolean {
  try {
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) || lirePrefs().calme === true;
  } catch {
    return false;
  }
}

/** Mode préféré au départ : celui mémorisé, sinon celui de l'appareil. */
export function modeInitial(): ModeUI {
  const t = lirePrefs().theme;
  if (t === 'nuit') return 'onyx';
  if (t === 'jour') return 'clair';
  try { return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'onyx' : 'clair'; } catch { return 'clair'; }
}

function poser(mode: ModeUI, racine: HTMLElement) {
  racine.dataset.abTheme = mode === 'onyx' ? 'nuit' : 'jour';
  racine.style.colorScheme = mode === 'onyx' ? 'dark' : 'light';
}

/** Change de mode, avec un fondu doux quand c'est permis. Renvoie le mode posé. */
export function definirMode(mode: ModeUI, o: { memoriser?: boolean; anime?: boolean } = {}): ModeUI {
  const racine = document.documentElement;
  const anime = o.anime !== false && !sansMouvement();
  const vt = (document as Document & { startViewTransition?: (cb: () => void) => unknown }).startViewTransition;
  if (anime && typeof vt === 'function') vt.call(document, () => poser(mode, racine));
  else if (anime) {
    racine.classList.add('abui-fondu');
    poser(mode, racine);
    setTimeout(() => racine.classList.remove('abui-fondu'), 350);
  } else poser(mode, racine);
  if (o.memoriser !== false) ecrirePrefs({ theme: mode === 'onyx' ? 'nuit' : 'jour' });
  window.dispatchEvent(new CustomEvent(EVENEMENT_MODE, { detail: { mode } }));
  // Les composants React de la base commune relisent le thème sur cet événement.
  window.dispatchEvent(new CustomEvent('alphabette:passeport', { detail: { source: 'ui' } }));
  return mode;
}

export function basculerMode(): ModeUI {
  return definirMode(modeCourant() === 'onyx' ? 'clair' : 'onyx');
}
