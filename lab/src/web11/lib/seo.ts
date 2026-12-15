import { useEffect } from 'react';
import type { Match } from '../router';

export function PageMetadata({ route }: { route: Match }) {
  useEffect(() => {
    const label: Record<Match['name'], string> = {
      home: 'AFORO Web 1.1 — Evolution Lab',
      events: 'Explorar 420 eventos DEMO · AFORO Web 1.1',
      'local-scene': 'Escena Local · Perú en relieve · AFORO Web 1.1',
      event: 'Evento · AFORO Web 1.1',
      checkout: 'Checkout DEMO · AFORO Web 1.1',
      account: 'Cuenta DEMO · AFORO Web 1.1',
      legal: 'Información legal · AFORO Web 1.1',
      confirmation: 'Confirmación DEMO · AFORO Web 1.1',
      notfound: 'Página no encontrada · AFORO Web 1.1',
    };
    if (route.name !== 'event') document.title = label[route.name];
  }, [route]);
  return null;
}
