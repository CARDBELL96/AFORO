import { useEffect, useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const canMove = () => !document.hidden && !reduced();

export function useMotionSurface() {
  const surface = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = surface.current;
    if (!node) return;
    let visible = !("IntersectionObserver" in window);
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { node.dataset.playing = String(visible && canMove()); };
    const observer = visible ? null : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer?.observe(node);
    sync();
    document.addEventListener("visibilitychange",sync);
    media.addEventListener("change",sync);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange",sync);
      media.removeEventListener("change",sync);
    };
  },[]);
  return surface;
}

function play(node: HTMLElement, frames:Keyframe[], token="--motion-enter") {
  if (!canMove() || !node.animate) return;
  const style = getComputedStyle(node);
  const animation = node.animate(frames,{
    duration:parseFloat(style.getPropertyValue(token)),
    easing:style.getPropertyValue("--motion-curve").trim(),
  });
  const media=matchMedia("(prefers-reduced-motion: reduce)");
  const stop=()=>animation.cancel();
  media.addEventListener("change",stop);
  document.addEventListener("visibilitychange",stop);
  void animation.finished.catch(()=>{}).then(()=>{
    media.removeEventListener("change",stop);
    document.removeEventListener("visibilitychange",stop);
  });
  return stop;
}

// No remonta el formulario ni el lienzo durante un cambio de etapa.
export function useScene<T extends HTMLElement>(state:string|number) {
  const ref=useRef<T>(null);
  const previous=useRef(state);
  useLayoutEffect(()=>{
    const element=ref.current;
    const back=typeof state==="number" && Number(previous.current)>state;
    previous.current=state;
    if (!element) return;
    return play(element,[
      {opacity:.5,transform:back?"translateX(calc(-1 * var(--motion-step)))":"translateX(var(--motion-step))"},
      {opacity:1,transform:"translateX(0)"}
    ]);
  },[state]);
  return ref;
}

export function useCoverFlight(id:string,origin?:DOMRect) {
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const target=ref.current;
    if (!target || !origin || !canMove() || origin.bottom<0 || origin.top>innerHeight) return;
    const end=target.getBoundingClientRect();
    if (!end.width || !end.height || !origin.width) return;
    const x=origin.x-end.x+(origin.width-end.width)/2;
    const y=origin.y-end.y+(origin.height-end.height)/2;
    const ratio=Math.min(2,Math.sqrt(origin.width*origin.height/(end.width*end.height)));
    return play(target,[
      {transform:"translate("+x+"px,"+y+"px) scale("+ratio+")",opacity:.72},
      {transform:"none",opacity:1}
    ],"--motion-share");
  },[id,origin]);
  return ref;
}

// El cambio de estado se ejecuta incluso si el navegador omite la transición.
export function enterEditor(source:HTMLButtonElement, change:()=>void) {
  const apply=()=>{
    if(!source.isConnected) return;
    flushSync(change);
    document.querySelector<HTMLElement>(".creation-mode [aria-pressed=true]")?.focus({preventScroll:true});
  };
  if (!canMove() || !document.startViewTransition) return apply();
  source.dataset.chosen="true";
  const transition=document.startViewTransition(apply);
  const interrupt=()=>transition.skipTransition();
  const media=matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change",interrupt);
  window.addEventListener("hashchange",interrupt);
  document.addEventListener("visibilitychange",interrupt);
  void transition.ready.catch(()=>{});
  void transition.finished.finally(()=>{
    delete source.dataset.chosen;
    media.removeEventListener("change",interrupt);
    window.removeEventListener("hashchange",interrupt);
    document.removeEventListener("visibilitychange",interrupt);
  });
}
