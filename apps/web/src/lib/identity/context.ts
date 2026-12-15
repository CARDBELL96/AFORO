import { parseRouteLocation } from '../../router';

export type AccountScreen = 'ingresar' | 'registro' | 'verificar' | 'recuperar' | 'restablecer' | 'perfil';

export function safeReturn(raw: string | null): string | undefined {
  if (!raw?.startsWith('/') || /[\\\x00-\x20]/.test(raw)) return;
  const {path} = parseRouteLocation(raw);
  if (path==='/' || path==='/checkout' || path==='/eventos' || path==='/cuenta/perfil' || /^\/eventos\/[a-z0-9-]+$/.test(path)) return raw;
}

export function accountPath(screen: AccountScreen, returnTo?: string, verified=false) {
  const query=new URLSearchParams();
  const destination=safeReturn(returnTo??null);
  if (destination) query.set('volver',destination);
  if (verified) query.set('verificar','1');
  return '/cuenta/'+screen+(query.size?'?'+query:'');
}
