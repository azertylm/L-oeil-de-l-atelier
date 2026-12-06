/**
 * Alphabette UI — socle d'interface partagé (WCAG AAA), importable par toute application :
 *
 *   import { Bouton, ChampDicte, Modale, appliquerCharte, basculerMode } from '@alphabette/shell/ui';
 *   import '@alphabette/shell/ui.css';
 *
 * Pour une page sans React : <script src="https://alphabette.fr/assets/alphabette-ui.js"> (voir docs/ALPHABETTE-UI.md).
 */
export { Bouton, ChampTexte, ChampZone, CaseACocher, Carte, Modale, BoutonLire, BoutonDicter, ChampDicte, type BoutonProps, type ModaleProps, type BoutonDicterProps } from './composants';
export { appliquerCharte, validerCharte, ErreurCharte, UNIVERS_DE_CHARTE, type NomCharte, type CharteSurMesure, type JeuCharte } from './chartes';
export { modeCourant, modeInitial, definirMode, basculerMode, EVENEMENT_MODE, type ModeUI } from './theme';
export { contraste, niveauTexte, verifierJeu, lireCouleur, MIN_TEXTE_AAA, MIN_COMPOSANT, type JeuCouleurs, type ProblemeContraste, type Niveau } from './contraste';
export { paletteBarre, appliquerCouleursBarre, contrasteBarre, hexVersHsl, hslVersHex, type PaletteBarre } from './barreCouleur';
