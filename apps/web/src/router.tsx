// Router mínimo basado en la History API (sin dependencias).
import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import { animateRouteFallback, navigateWithMotion } from './lib/navigation-motion';
import { isLegalPage, type LegalPageId } from './data/legal';

const listeners = new Set<() => void>();
let navigationRevision = 0;
function onHistoryNavigation(event: Event) {
  navigationRevision++;
  listeners.forEach(listener=>listener());
  if (event.type==='popstate' && !window.location.hash) animateRouteFallback();
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  window.addEventListener('popstate', onHistoryNavigation);
  window.addEventListener('hashchange', onHistoryNavigation);
  return () => {
    listeners.delete(cb);
    if (!listeners.size) {
      window.removeEventListener('popstate', onHistoryNavigation);
      window.removeEventListener('hashchange', onHistoryNavigation);
    }
  };
}

const snapshot = () =>
  window.location.pathname + window.location.search + window.location.hash;

export interface RouteLocation {
  path: string;
  search: string;
  hash: string;
}

export function parseRouteLocation(raw: string): RouteLocation {
  const hashIdx = raw.indexOf('#');
  const beforeHash = hashIdx < 0 ? raw : raw.slice(0, hashIdx);
  const hash = hashIdx < 0 ? '' : raw.slice(hashIdx);
  const searchIdx = beforeHash.indexOf('?');
  const path = searchIdx < 0 ? beforeHash : beforeHash.slice(0, searchIdx);
  const search = searchIdx < 0 ? '' : beforeHash.slice(searchIdx);
  return { path: path || '/', search, hash };
}

export function useRoute(): RouteLocation {
  const key = useSyncExternalStore(subscribe, snapshot, () => '/');
  return parseRouteLocation(key);
}

export interface NavigateOptions {
  replace?: boolean;
  /** Por defecto, al cambiar de ruta se vuelve arriba. Los filtros lo desactivan. */
  scroll?: boolean;
  source?: HTMLElement;
}

export function navigate(to: string, opts: NavigateOptions = {}): void {
  const parsed = parseRouteLocation(to);
  const samePath = parsed.path === window.location.pathname;
  const revision=++navigationRevision;
  const commit=()=>{
    if (revision!==navigationRevision) return;
    if (opts.replace) window.history.replaceState(null, '', to);
    else window.history.pushState(null, '', to);
    listeners.forEach(listener=>listener());
  };
  const afterUpdate=()=>{
    if (revision!==navigationRevision) return;
    if (opts.source && !samePath && !parsed.hash) document.querySelector<HTMLElement>('#contenido')?.focus({preventScroll:true});
    if (opts.scroll !== false && !samePath && !parsed.hash) window.scrollTo({top:0,left:0,behavior:'instant'});
  };
  const changesSearch=parsed.search!==window.location.search;
  const profile=samePath&&parsed.path==='/cuenta/perfil'&&changesSearch;
  const territorial=parsed.path==='/escena-local'&&(!samePath||changesSearch);
  const cover=!samePath&&/^\/eventos\/[a-z0-9-]+$/.test(parsed.path)
    ? opts.source?.closest('article')?.querySelector<HTMLElement>('[data-cover-source]')??undefined : undefined;
  if (opts.replace || parsed.hash || (samePath&&!profile&&!territorial)) { commit(); afterUpdate(); }
  else navigateWithMotion(cover?'cover':profile?'profile':territorial?'territory':'page',commit,afterUpdate,cover);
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
    const id=clean.slice('/legal/'.length);
    if (isLegalPage(id)) return {name:'legal',id};
  }
  const account=clean.slice('/cuenta/'.length);
  if (clean.startsWith('/cuenta/') && (account==='ingresar' || account==='registro' || account==='verificar'
    || account==='recuperar' || account==='restablecer' || account==='perfil')) return {name:'account',screen:account};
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
    href: to,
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
    navigate(to, { replace, scroll, source:e.currentTarget });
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
