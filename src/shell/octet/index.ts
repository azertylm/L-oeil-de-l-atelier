export { monterOctet, signalerTacheTerminee, afficherOctet, basculerAffichageOctet, ID_OCTET, EVENEMENT_TACHE, type OptionsOctet, type ControleOctet } from './dock';
export { OctetGuide, type OctetGuideProps } from './OctetGuide';
export { lireMode as lireModeOctet, ecrireMode as ecrireModeOctet, memoriserAvisEnvoye, lireMemoire as lireMemoireOctet, EVENEMENT_OCTET, type ModeOctet, type MemoireOctet } from './etat';
export { prochainMessage, retourSurSuggestion, suggererApp, DELAI_ORIENTATION_MS, type AppReco, type ChangelogLabo, type ContexteOctet, type MessageOctet } from './moteur';
export { SUJETS, BIENVENUE, LIBELLES as LIBELLES_OCTET, abreger, type Sujet } from './contenu';
export { chargerChangelog } from './suivi';
