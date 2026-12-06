/**
 * @file ui/composants.tsx
 * Composants React d'Alphabette UI : boutons, champs, cartes, modale, dictée vocale et lecture à voix haute.
 * Tout est accessible au clavier et au lecteur d'écran, avec des zones tactiles ≥ 48 px (voir tokens.css).
 */
import { useCallback, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { demarrerDictee, dicteePossible, type Dictee } from '../audio/dictee';
import { BoutonEcouter } from '../audio/BoutonEcouter';

type VarianteBouton = 'principal' | 'secondaire' | 'fantome' | 'danger';
const CLASSE_VARIANTE: Record<VarianteBouton, string> = { principal: '', secondaire: ' abui-btn--secondaire', fantome: ' abui-btn--fantome', danger: ' abui-btn--danger' };

export interface BoutonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variante?: VarianteBouton; bloc?: boolean }

/** Bouton : toujours un vrai <button>, texte visible ; un bouton « seulement icône » exige un `aria-label`. */
export function Bouton({ variante = 'principal', bloc, className, type = 'button', children, ...rest }: BoutonProps) {
  return (
    <button type={type} className={`abui abui-btn${CLASSE_VARIANTE[variante]}${bloc ? ' abui-btn--bloc' : ''}${className ? ` ${className}` : ''}`} {...rest}>
      {children}
    </button>
  );
}

interface ChampBase { label: string; aide?: string; erreur?: string }

function useIdsChamp() {
  const id = useId();
  return { id, aide: `${id}-aide`, erreur: `${id}-erreur` };
}

function decrire(ids: { aide: string; erreur: string }, aide?: string, erreur?: string) {
  const d = [aide ? ids.aide : '', erreur ? ids.erreur : ''].filter(Boolean).join(' ');
  return { 'aria-describedby': d || undefined, 'aria-invalid': erreur ? true : undefined };
}

/** Champ de texte : étiquette toujours visible (jamais un simple placeholder), aide et erreur annoncées. */
export function ChampTexte({ label, aide, erreur, className, ...rest }: ChampBase & InputHTMLAttributes<HTMLInputElement>) {
  const ids = useIdsChamp();
  return (
    <div className="abui abui-champ">
      <label className="abui-champ__label" htmlFor={ids.id}>{label}</label>
      {aide && <span id={ids.aide} className="abui-champ__aide">{aide}</span>}
      <input id={ids.id} className={`abui-saisie${className ? ` ${className}` : ''}`} {...decrire(ids, aide, erreur)} {...rest} />
      {erreur && <span id={ids.erreur} className="abui-champ__erreur" role="alert">{erreur}</span>}
    </div>
  );
}

export function ChampZone({ label, aide, erreur, className, ...rest }: ChampBase & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ids = useIdsChamp();
  return (
    <div className="abui abui-champ">
      <label className="abui-champ__label" htmlFor={ids.id}>{label}</label>
      {aide && <span id={ids.aide} className="abui-champ__aide">{aide}</span>}
      <textarea id={ids.id} className={`abui-saisie${className ? ` ${className}` : ''}`} {...decrire(ids, aide, erreur)} {...rest} />
      {erreur && <span id={ids.erreur} className="abui-champ__erreur" role="alert">{erreur}</span>}
    </div>
  );
}

export function CaseACocher({ label, ...rest }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const id = useId();
  return (
    <div className="abui abui-case">
      <input id={id} type="checkbox" {...rest} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

export function Carte({ titre, niveau = 3, children, className }: { titre?: string; niveau?: 2 | 3 | 4; children: ReactNode; className?: string }) {
  const T = `h${niveau}` as 'h2' | 'h3' | 'h4';
  return (
    <section className={`abui abui-carte${className ? ` ${className}` : ''}`}>
      {titre && <T className="abui-carte__titre">{titre}</T>}
      {children}
    </section>
  );
}

const FOCALISABLES = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

export interface ModaleProps { titre: string; ouverte: boolean; onFermer: () => void; children: ReactNode; pied?: ReactNode; libelleFermer?: string }

/**
 * Fenêtre modale : role="dialog" aria-modal, focus placé sur le titre à l'ouverture, Tab piégé, Échap et clic à côté ferment,
 * le focus revient au bouton d'origine. Défilement de la page bloqué pendant l'ouverture.
 */
export function Modale({ titre, ouverte, onFermer, children, pied, libelleFermer = 'Fermer' }: ModaleProps) {
  const idTitre = useId();
  const boite = useRef<HTMLDivElement>(null);
  const titreRef = useRef<HTMLHeadingElement>(null);
  const origine = useRef<Element | null>(null);

  useEffect(() => {
    if (!ouverte) return;
    origine.current = document.activeElement;
    titreRef.current?.focus();
    const avant = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = avant;
      (origine.current as HTMLElement | null)?.focus?.();
    };
  }, [ouverte]);

  const touche = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onFermer(); return; }
    if (e.key !== 'Tab' || !boite.current) return;
    const f = Array.from(boite.current.querySelectorAll<HTMLElement>(FOCALISABLES));
    if (!f.length) return;
    const premier = f[0], dernier = f[f.length - 1], actif = document.activeElement;
    if (e.shiftKey && (actif === premier || actif === titreRef.current)) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && actif === dernier) { e.preventDefault(); premier.focus(); }
  }, [onFermer]);

  if (!ouverte) return null;
  return (
    <div className="abui abui-modale__fond" onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer(); }}>
      <div ref={boite} className="abui-modale" role="dialog" aria-modal="true" aria-labelledby={idTitre} onKeyDown={touche}>
        <h2 id={idTitre} ref={titreRef} tabIndex={-1} className="abui-modale__titre">{titre}</h2>
        {children}
        <div className="abui-modale__pied">
          {pied}
          <Bouton variante="secondaire" onClick={onFermer}>{libelleFermer}</Bouton>
        </div>
      </div>
    </div>
  );
}

/** Lecture à voix haute avec la voix unique d'Alphabette (« Écouter » / « Préparation... » / « Arrêter »). */
export { BoutonEcouter as BoutonLire } from '../audio/BoutonEcouter';

export interface BoutonDicterProps {
  /** Reçoit le texte dicté (provisoire puis final). */
  onTexte: (texte: string, final: boolean) => void;
  onErreur?: (message: string) => void;
  className?: string;
  libelles?: { repos?: string; ecoute?: string; transcription?: string };
}

/**
 * Bouton de dictée vocale : micro du navigateur, sinon enregistrement transcrit côté serveur (voir audio/dictee.ts).
 * Le bouton n'apparaît pas si l'appareil n'a aucun moyen de dicter. L'état est annoncé aux lecteurs d'écran.
 */
export function BoutonDicter({ onTexte, onErreur, className, libelles }: BoutonDicterProps) {
  const [etat, setEtat] = useState<'repos' | 'ecoute' | 'transcription'>('repos');
  const [message, setMessage] = useState('');
  const dictee = useRef<Dictee | null>(null);
  useEffect(() => () => dictee.current?.arreter(), []);
  if (typeof window !== 'undefined' && !dicteePossible()) return null;
  const mots = { repos: libelles?.repos ?? 'Dicter', ecoute: libelles?.ecoute ?? 'Arrêter la dictée', transcription: libelles?.transcription ?? 'Transcription en cours…' };
  const clic = () => {
    if (etat === 'ecoute') { dictee.current?.arreter(); return; }
    if (etat === 'transcription') return;
    setMessage('');
    dictee.current = demarrerDictee({
      onTexte,
      onEtat: setEtat,
      onErreur: (m) => { setMessage(m); onErreur?.(m); },
    });
  };
  return (
    <>
      <Bouton variante="secondaire" className={`abui-micro${className ? ` ${className}` : ''}`} aria-pressed={etat === 'ecoute'} aria-busy={etat === 'transcription'} aria-label={mots[etat]} title={mots[etat]} onClick={clic}>
        <span aria-hidden="true">{etat === 'ecoute' ? '■' : etat === 'transcription' ? '…' : '🎙'}</span>
      </Bouton>
      <span className="abui-sr" role="status">{etat === 'ecoute' ? 'Je vous écoute.' : etat === 'transcription' ? mots.transcription : message}</span>
    </>
  );
}

/** Champ de texte avec dictée : le texte dicté s'ajoute à ce qui est déjà écrit. */
export function ChampDicte({ label, aide, erreur, value, onChange, ...rest }: ChampBase & { value: string; onChange: (valeur: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const ids = useIdsChamp();
  const base = useRef('');
  return (
    <div className="abui abui-champ">
      <label className="abui-champ__label" htmlFor={ids.id}>{label}</label>
      {aide && <span id={ids.aide} className="abui-champ__aide">{aide}</span>}
      <div className="abui-champ__ligne">
        <input id={ids.id} className="abui-saisie" value={value} onChange={(e) => onChange(e.target.value)} {...decrire(ids, aide, erreur)} {...rest} />
        <span onPointerDown={() => { base.current = value ? `${value} ` : ''; }} style={{ display: 'contents' }}>
          <BoutonDicter onTexte={(t) => onChange(base.current + t)} />
        </span>
      </div>
      {erreur && <span id={ids.erreur} className="abui-champ__erreur" role="alert">{erreur}</span>}
    </div>
  );
}
