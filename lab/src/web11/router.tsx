// Router aislado para AFORO Web 1.1 (Evolution Lab) sobre Hash API.
// Preserva exactamente el contrato de rutas de AFORO Web 1.0 + Escena Local sin afectar producción ni el portal lab/.
import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { isLegalPage, type LegalPageId } from './data/legal';

const listeners = new Set<() => void>();

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  window.addEventListener('hashchange', cb);
  window.addEventListener('popstate', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('hashchange', cb);
    window.removeEventListener('popstate', cb);
  };
}

const rawFromHash = () => {
  const h = window.location.hash;
  if (!h || h === '#') return '/';
  const sliced = h.startsWith('#/') ? h.slice(1) : '/' + h.slice(1);
  return sliced || '/';
};

export interface RouteLocation {
  path: string;
  search: string;
  hash: string;
}

export function parseRouteLocation(raw: string): RouteLocation {
  const cleanRaw = raw.startsWith('#') ? raw.slice(1) : raw;
  const hashIdx = cleanRaw.indexOf('#');
  const beforeHash = hashIdx < 0 ? cleanRaw : cleanRaw.slice(0, hashIdx);
  const hash = hashIdx < 0 ? '' : cleanRaw.slice(hashIdx);
  const searchIdx = beforeHash.indexOf('?');
  const path = searchIdx < 0 ? beforeHash : beforeHash.slice(0, searchIdx);
  const search = searchIdx < 0 ? '' : beforeHash.slice(searchIdx);
  return { path: path.startsWith('/') ? path : '/' + path, search, hash };
}

export function useRoute(): RouteLocation {
  const key = useSyncExternalStore(subscribe, rawFromHash, () => '/');
  return parseRouteLocation(key);
}

export function currentSearch(): string {
  return parseRouteLocation(rawFromHash()).search;
}

export interface NavigateOptions {
  replace?: boolean;
  scroll?: boolean;
}

export function toHashHref(to: string): string {
  if (to.startsWith('http://') || to.startsWith('https://') || to.startsWith('#')) return to;
  return '#' + (to.startsWith('/') ? to : '/' + to);
}

export function navigate(to: string, opts: NavigateOptions = {}): void {
  const parsed = parseRouteLocation(to);
  const current = parseRouteLocation(rawFromHash());
  const samePath = parsed.path === current.path;
  const nextHash = toHashHref(to);

  const commit = () => {
    if (opts.replace) {
      window.history.replaceState(null, '', window.location.pathname + nextHash);
    } else {
      window.history.pushState(null, '', window.location.pathname + nextHash);
    }
    listeners.forEach((l) => l());
    if (opts.scroll !== false && !samePath && !parsed.hash) {
      window.scrollTo({ top: 0, left: 0 });
    }
  };

  commit();
}

export type Match =
  | { name: 'home' }
  | { name: 'events' }
  | { name: 'local-scene' }
  | { name: 'event'; slug: string }
  | { name: 'checkout' }
  | { name: 'legal'; id: LegalPageId }
  | { name: 'account'; screen: 'ingresar' | 'registro' | 'verificar' | 'recuperar' | 'restablecer' | 'perfil' }
  | { name: 'confirmation'; orderId: string }
  | { name: 'notfound' };

export function matchRoute(path: string): Match {
  const { path: pathname } = parseRouteLocation(path);
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (clean === '/') return { name: 'home' };
  if (clean === '/eventos') return { name: 'events' };
  if (clean === '/escena-local') return { name: 'local-scene' };
  if (clean === '/checkout') return { name: 'checkout' };
  if (clean.startsWith('/legal/')) {
    const id = clean.slice('/legal/'.length);
    if (isLegalPage(id)) return { name: 'legal', id };
  }
  const account = clean.slice('/cuenta/'.length);
  if (
    clean.startsWith('/cuenta/') &&
    (account === 'ingresar' ||
      account === 'registro' ||
      account === 'verificar' ||
      account === 'recuperar' ||
      account === 'restablecer' ||
      account === 'perfil')
  ) {
    return { name: 'account', screen: account };
  }
  const order = /^\/compra\/(AFR-ORDER-[a-zA-Z0-9-]+)$/.exec(clean);
  if (order?.[1]) return { name: 'confirmation', orderId: order[1] };
  const m = /^\/eventos\/([a-z0-9-]+)$/.exec(clean);
  if (m && m[1]) return { name: 'event', slug: m[1] };
  return { name: 'notfound' };
}

export interface LinkProps {
  to: string;
  children?: ReactNode;
  className?: string;
  replace?: boolean;
  scroll?: boolean;
  newTab?: boolean;
  target?: string;
  rel?: string;
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
  [attr: string]: unknown;
}

export function resolveLinkAttrs({
  to,
  newTab,
  target,
  rel,
}: Pick<LinkProps, 'to' | 'newTab' | 'target' | 'rel'>) {
  const opensInNewTab = Boolean(newTab || target === '_blank');
  return {
    href: toHashHref(to),
    target: opensInNewTab ? '_blank' : target,
    rel: opensInNewTab ? 'noopener noreferrer' : rel,
    opensInNewTab,
  };
}

export function Link({
  to,
  children,
  className,
  replace,
  scroll,
  newTab,
  target,
  rel,
  onClick,
  ...rest
}: LinkProps) {
  const resolved = resolveLinkAttrs({ to, newTab, target, rel });
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (resolved.opensInNewTab) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    navigate(to, { replace, scroll });
  };
  return (
    <a
      href={resolved.href}
      target={resolved.target}
      rel={resolved.rel}
      className={className}
      onClick={handle}
      {...rest}
    >
      {children}
    </a>
  );
}
