/**
 * @file octet/navigateur.ts
 * Octet pour les pages HTML simples. Construit dans public/assets/alphabette-octet.js (bun run build:octet), chargé par
 * alphabette-barre.js à côté de la voix. Utilisable seul :
 *   <script src="https://alphabette.fr/assets/alphabette-octet.js" data-app="mon-app" defer></script>
 *   window.AlphabetteOctet.tacheTerminee()      // après une réussite
 *   window.AlphabetteOctet.afficher()           // après un « Masquer »
 */
import { afficherOctet, basculerAffichageOctet, monterOctet, signalerTacheTerminee, type ControleOctet, type VoixOctet } from './dock';
import { memoriserAvisEnvoye, lireMode } from './etat';

declare global { interface Window { AlphabetteOctet?: Record<string, unknown> } }

if (typeof window !== 'undefined' && !window.AlphabetteOctet) {
  const script = document.currentScript as HTMLScriptElement | null;
  let controle: ControleOctet | null = null;
  window.AlphabetteOctet = { afficher: afficherOctet, basculer: basculerAffichageOctet, tacheTerminee: signalerTacheTerminee, memoriserAvis: memoriserAvisEnvoye, mode: lireMode };
  const lancer = async () => {
    // Voix unique : celle d'alphabette-audio.js (chargée par la barre, sinon chargée ici), jamais une seconde copie.
    if (!window.alphabetteAudio && !document.getElementById('ab-audio-js') && script?.src) {
      const a = document.createElement('script'); a.id = 'ab-audio-js'; a.async = true; a.src = script.src.replace(/alphabette-octet\.js(\?.*)?$/, 'alphabette-audio.js');
      (document.head || document.documentElement).appendChild(a);
    }
    let apps: { key: string; name: string; url?: string; description?: string; status?: string }[] = [];
    try {
      const r = await fetch('https://alphabette.fr/api/apps', { credentials: 'omit' });
      const d = (await r.json()) as { apps?: { slug?: string; key?: string; name?: string; url?: string; description?: string; status?: string }[] } | { slug?: string; key?: string; name?: string; url?: string; description?: string; status?: string }[];
      const liste = Array.isArray(d) ? d : d.apps ?? [];
      apps = liste.filter((a) => a.name).map((a) => ({ key: String(a.key ?? a.slug ?? a.name), name: String(a.name), url: a.url, description: a.description, status: a.status }));
    } catch { /* hors ligne : pas de suggestion d'autre application */ }
    controle = monterOctet({ appCle: script?.dataset.app || '', apps, voix: () => (window as unknown as { alphabetteAudio?: VoixOctet }).alphabetteAudio });
  };
  // Le registre n'est lu qu'à la fin d'une tâche : on ne le demande pas avant que la page soit au repos.
  const demarrer = () => { const ric = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback; ric ? ric(() => void lancer()) : setTimeout(() => void lancer(), 500); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer, { once: true }); else demarrer();
  void controle;
}
