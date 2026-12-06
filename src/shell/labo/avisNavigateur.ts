/**
 * Point d'entrée du bundle navigateur (public/assets/alphabette-avis.js) : le tiroir « Donner mon avis en 10 secondes »
 * pour les pages HTML simples (la barre alphabette-barre.js le charge au premier clic sur « 💬 Avis »).
 *   window.alphabetteAvis.ouvrir({ appId, nom, chemin })   ou   window.dispatchEvent(new CustomEvent('alphabette:avis', { detail }))
 */
import { installerTiroirAvis, ouvrirTiroirAvis, type CibleAvis } from './tiroirAvis';
import { proposerBulleRetour, surveillerUtilisation } from './retourTest';

declare global {
  interface Window { alphabetteAvis?: { ouvrir: (cible: CibleAvis) => void; surveiller: (cible: CibleAvis) => () => void; proposer: (cible: CibleAvis) => void } }
}
window.alphabetteAvis = { ouvrir: ouvrirTiroirAvis, surveiller: surveillerUtilisation, proposer: proposerBulleRetour };
installerTiroirAvis();
