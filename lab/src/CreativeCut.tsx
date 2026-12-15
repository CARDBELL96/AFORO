import { useEffect, useRef, useState } from 'react';
import { events } from './model';
import './creative-cut.css';

const lineup = events.slice(0, 3);
const dateFormat = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function CreativeCut({ motion }: { motion: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const program = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState(0);
  const event = lineup[selected];
  useEffect(() => {
    if (!stage.current || !motion) return;
    let active = true;
    let dispose: (() => void) | undefined;
    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (!active || !stage.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        gsap.timeline({ scrollTrigger: { trigger: '.cut-opening', start: 'top top', end: 'bottom top', scrub: true } })
          .to('.cut-image', { yPercent: 13, scale: 1.09, ease: 'none' }, 0)
          .to('.cut-text', { y: -72, opacity: .38, ease: 'none' }, 0)
          .to('.cut-aperture', { y: 32, opacity: .2, ease: 'none' }, 0);
        gsap.fromTo('.cut-seam', { scaleX: .12 }, {
          scaleX: 1, ease: 'none',
          scrollTrigger: { trigger: '.cut-interlude', start: 'top bottom', end: 'top 43%', scrub: true },
        });
      }, stage.current);
      dispose = () => context.revert();
    }).catch(() => { /* La secuencia sigue siendo navegable sin animation engine. */ });
    return () => { active = false; dispose?.(); };
  }, [motion]);

  return <div className="cut" ref={stage}>
    <section className="cut-opening" aria-labelledby="cut-title">
      <div className="cut-media">
        <img className="cut-image" src="/media/cut-opening.webp" width="1672" height="941" alt="" fetchPriority="high" decoding="async" />
      </div>
      <div className="cut-aperture" aria-hidden="true"><span /><span /><span /></div>
      <div className="cut-edge"><span>AFORO / ESCENA EN VIVO</span><a href="#/experiencia">Comparar con Lab 1.1 ↗</a></div>
      <div className="cut-text">
        <p className="cut-label">ANTES DEL PRIMER ACORDE</p>
        <h1 id="cut-title">La noche<br /><em>nos llama.</em></h1>
        <p>Ese instante en que se apagan las luces y todo el mundo se acerca un poco más.</p>
      </div>
      <button type="button" className="cut-enter" onClick={() => {
        program.current?.focus({ preventScroll: true });
        program.current?.scrollIntoView({ behavior: motion ? 'smooth' : 'instant' });
      }}>
        <span aria-hidden="true">↓</span> Entrar a la cartelera
      </button>
    </section>
    <section ref={program} className="cut-interlude" tabIndex={-1} aria-labelledby="cut-program">
      <div className="cut-seam" aria-hidden="true" />
      <p className="cut-label">CARTELERA · EVENTOS DEMO</p>
      <h2 id="cut-program">El sonido <em>toma cuerpo.</em></h2>
      <div className="cut-lineup">
        <ul className="cut-index" aria-label="Seleccionar evento">
          {lineup.map((item, index) => <li key={item.id}>
            <button type="button" aria-pressed={index === selected} onClick={() => setSelected(index)}>
              <span className="cut-number" aria-hidden="true">0{index + 1}</span>
              <span><strong>{item.title}</strong><small>{dateFormat.format(new Date(item.day))} · {item.city} · {item.genre}</small></span>
              <span aria-hidden="true">↗</span>
            </button>
          </li>)}
        </ul>
        <article className="cut-feature" aria-label="Evento seleccionado">
          <div className="cut-poster" data-poster={event.cover} style={{ viewTransitionName: `event-${event.id}` }}>
            <img src={`/media/${event.cover}-640.webp`} srcSet={`/media/${event.cover}-640.webp 640w, /media/${event.cover}-1280.webp 1280w`} sizes="(max-width: 750px) 90vw, 46vw" alt="" loading="lazy" />
            <div className="cut-poster-type" aria-hidden="true"><span>{event.venue}</span><strong>{event.title}</strong></div>
          </div>
          <p className="cut-credit">Fotografía de archivo · <a href="/creditos.html">Créditos visuales</a></p>
          <a href={`#/evento/${event.id}`}>Ver ficha de {event.title} <span aria-hidden="true">→</span></a>
        </article>
      </div>
    </section>
  </div>;
}
