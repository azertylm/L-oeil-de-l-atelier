/**
 * @file coffre-navigateur.ts
 * Version « script » du Passeport pour les pages HTML sans React : construite dans public/assets/alphabette-passeport.js
 * (bun run build:passeport). Charge et lance la synchronisation si un code est enregistré ; expose window.ABPasseport
 * pour la page /passeport/. Chargé aussi par alphabette-barre.js sur toutes les pages de l'écosystème.
 */
import {
  appliquerReglages, codeLocal, collecterReglages, formaterCode, genererCode, memoriserCode, memoriserContenu, normaliserCode, oublierCode,
  rejoindreCoffre, supprimerCoffre, synchroniserCetAppareil, contenuLocal, retirerCleIA, VERSION_COFFRE,
} from './coffre';
import { demarrerPasseport, installerStyleContraste, lireStatut, origineService, EVENEMENT_PASSEPORT } from './coffre-demarrage';

const ABPasseport = {
  VERSION_COFFRE, EVENEMENT_PASSEPORT,
  origine: origineService,
  codeActuel: codeLocal,
  formaterCode,
  statut: lireStatut,
  reglages: collecterReglages,
  /** Applique et mémorise des réglages ; la synchronisation automatique les envoie dans les 15 secondes. */
  regler(r: Parameters<typeof appliquerReglages>[0]) { const avant = appliquerReglages(r); installerStyleContraste(); memoriserContenu(contenuLocal()); return avant; },
  /** Retire la clé API partout (appareil et coffre). */
  retirerCle() { retirerCleIA(); },
  /** Premier appareil : tire un code, l'enregistre, crée le coffre chiffré. */
  async creer() {
    const code = genererCode();
    memoriserCode(code);
    try { const r = await synchroniserCetAppareil(origineService()); return { code, formate: formaterCode(code), resultat: r }; }
    catch (e) { oublierCode(); throw e; }
  },
  /** Autre appareil : rejoint un coffre existant (ne crée jamais de coffre). */
  async rejoindre(saisie: string) { const r = await rejoindreCoffre(saisie, origineService()); demarrer(); return r; },
  async synchroniser() { return synchroniserCetAppareil(origineService()); },
  /** Quitte le Passeport sur cet appareil : le code est oublié ici, les réglages restent, le coffre du serveur aussi. */
  quitter() { oublierCode(); },
  /** Droit à l'effacement : détruit le coffre du serveur, puis oublie le code ici. */
  async supprimer() { const c = codeLocal(); if (c) await supprimerCoffre(c, origineService()); oublierCode(); },
  normaliserCode,
};

let arret: (() => void) | null = null;
function demarrer(): void { arret?.(); arret = demarrerPasseport(); }

declare global { interface Window { ABPasseport?: typeof ABPasseport; __abPasseport?: boolean } }
if (typeof window !== 'undefined' && !window.__abPasseport) {
  window.__abPasseport = true;
  window.ABPasseport = ABPasseport;
  demarrer();
}
