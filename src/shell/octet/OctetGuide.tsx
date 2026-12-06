/**
 * @file octet/OctetGuide.tsx
 * Octet pour les applications React : monte le compagnon (dock.ts) sans rien rendre dans l'arbre React.
 *   <OctetGuide appCle="iadebat" apps={apps} />   (déjà inclus par <AppShell>, désactivable avec octet={false})
 */
import { useEffect, useRef } from 'react';
import { alphabetteAudio } from '../audio/alphabetteAudio';
import { monterOctet } from './dock';
import type { AppReco } from './moteur';

export interface OctetGuideProps { appCle?: string; apps?: AppReco[] }

export function OctetGuide({ appCle, apps }: OctetGuideProps) {
  const liste = useRef<AppReco[]>(apps ?? []);
  liste.current = apps ?? [];
  useEffect(() => {
    const c = monterOctet({ appCle, apps: () => liste.current, voix: alphabetteAudio });
    return () => c.detruire();
  }, [appCle]);
  return null;
}
