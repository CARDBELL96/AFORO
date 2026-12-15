import { flushSync } from 'react-dom';

type Motion = 'page' | 'profile' | 'territory' | 'cover';
let active: ViewTransition | undefined;

export function animateRouteFallback(kind: Motion = 'page') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  requestAnimationFrame(()=>{
    document.querySelector<HTMLElement>(kind==='profile'?'.buyer-account__body':'#contenido')
      ?.animate?.([{opacity:.88,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
  });
}

export function navigateWithMotion(kind: Motion, update: () => void, afterUpdate: () => void, cover?: HTMLElement) {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { flushSync(update); afterUpdate(); return; }
  active?.skipTransition();
  if (!document.startViewTransition || document.visibilityState !== 'visible') {
    flushSync(update);
    afterUpdate();
    animateRouteFallback(kind);
    return;
  }
  root.dataset.aforoMotion=kind;
  if (cover) cover.style.viewTransitionName='aforo-cover';
  let destination: HTMLElement | null = null;
  const transition=document.startViewTransition(()=>{
    if (cover) cover.style.removeProperty('view-transition-name');
    flushSync(update);
    afterUpdate();
    if (kind==='cover') {
      destination=document.querySelector<HTMLElement>('.detail__img');
      if (destination) destination.style.viewTransitionName='aforo-cover';
    }
  });
  active=transition;
  void transition.ready.catch(()=>{});
  const clean=()=>{
    cover?.style.removeProperty('view-transition-name');
    destination?.style.removeProperty('view-transition-name');
    if (active===transition) { active=undefined; delete root.dataset.aforoMotion; }
  };
  void transition.finished.then(clean,clean);
}

const closing = new WeakMap<HTMLDialogElement, Animation>();
export function dismissWithMotion(dialog: HTMLDialogElement | null, close: () => void) {
  if (!dialog?.open || matchMedia('(prefers-reduced-motion: reduce)').matches || !dialog.animate) { close(); return; }
  if (closing.has(dialog)) return;
  const animation=dialog.animate([{opacity:1,scale:1},{opacity:0,scale:.985}],{duration:150,easing:'ease-in',fill:'forwards'});
  closing.set(dialog,animation);
  const finish = () => {
    animation.cancel();
    closing.delete(dialog);
    if (dialog.isConnected) close();
  };
  void animation.finished.then(finish, finish);
}
