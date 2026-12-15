import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { getHeroShowcaseEvents } from '../data/peru-territory';
import { coreEnabled } from '../lib/commerce/core-client';
import { genreLabel, minPrice } from '../lib/filters';
import { dateLabel, formatPrice, formatTime } from '../lib/format';
import { publicLabel } from '../lib/presentation';
import { useStore } from '../lib/store';
import { Link } from '../router';
import { Icon } from './Icon';

const AUTOPLAY_MS = 7000;

function normalizeCompare(v: string): string {
  return v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export function CinematicHero() {
  const { events, eventsState } = useStore();
  const slides = useMemo(() => getHeroShowcaseEvents(events), [events]);
  const total = slides.length;

  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [cycleEpoch, setCycleEpoch] = useState(0);

  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [paused, setPaused] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  // Pausa accesible acotada SOLO al rail inferior de controles (nunca a toda la fotografía del hero)
  const [controlsInteracting, setControlsInteracting] = useState(false);
  const [hoveredSeg, setHoveredSeg] = useState<number | null>(null);
  const [tabVisible, setTabVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden,
  );

  const heroRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const activeSlideRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (index >= total && total > 0) setIndex(0);
  }, [index, total]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotion = () => {
      setReduced(mq.matches);
      if (mq.matches) setPaused(true);
    };
    const onVis = () => {
      const visible = !document.hidden;
      setTabVisible(visible);
      if (visible) {
        setCycleEpoch((e) => e + 1);
      }
    };
    mq.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      mq.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const safeIdx = total > 0 ? Math.min(index, total - 1) : 0;
  const active = slides[safeIdx] ?? slides[0];
  const prevSlide = prevIndex !== null && prevIndex !== safeIdx ? slides[prevIndex] : null;
  const nextIndex = total > 0 ? (safeIdx + 1) % total : 0;
  const nextSlide = total > 1 ? slides[nextIndex] : null;

  // Precargar únicamente el siguiente evento destacado
  useEffect(() => {
    if (!nextSlide) return;
    const nextSrc = nextSlide.image.photography?.hero ?? nextSlide.image.photography?.src ?? nextSlide.image.responsive?.src ?? nextSlide.image.photo;
    const preloader = new Image();
    preloader.decoding = 'async';
    preloader.src = nextSrc;
  }, [nextSlide]);

  const stepTo = useCallback(
    (targetRaw: number, dirOverride?: 1 | -1) => {
      if (total <= 1) return;
      const target = ((targetRaw % total) + total) % total;
      setIndex((current) => {
        if (target === current) return current;
        setPrevIndex(current);
        setDirection(
          dirOverride ?? (target > current || (current === total - 1 && target === 0) ? 1 : -1),
        );
        return target;
      });
      setCycleEpoch((e) => e + 1);
    },
    [total],
  );

  const running = !paused && !controlsInteracting && !reduced && tabVisible && total > 1;

  // Temporizador determinista de 7 s
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      setIndex((current) => {
        setPrevIndex(current);
        setDirection(1);
        return (current + 1) % total;
      });
      setCycleEpoch((e) => e + 1);
    }, AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [running, safeIdx, cycleEpoch, total]);

  // Limpiar slide saliente tras terminar el crossfade
  useEffect(() => {
    if (prevIndex === null) return;
    const t = window.setTimeout(() => setPrevIndex(null), 950);
    return () => window.clearTimeout(t);
  }, [prevIndex, safeIdx]);

  // Parallax controlado con GSAP ScrollTrigger (carga diferida)
  useEffect(() => {
    if (reduced || !heroRef.current) return;
    let alive = true;
    let revert: (() => void) | undefined;

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (!alive || !heroRef.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        ScrollTrigger.create({
          trigger: heroRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            heroRef.current?.style.setProperty('--hero-parallax', self.progress.toFixed(4));
          },
        });
      }, heroRef);
      revert = () => ctx.revert();
    });

    return () => {
      alive = false;
      revert?.();
    };
  }, [reduced]);

  // Transición cinematográfica GSAP coordinada (máscara + profundidad + tipografía)
  useEffect(() => {
    if (reduced || !tabVisible || !active) return;
    let alive = true;
    let slideTween: { kill: () => void } | null = null;
    let copyTween: { kill: () => void } | null = null;

    void import('gsap').then(({ gsap }) => {
      if (!alive) return;
      if (activeSlideRef.current) {
        const fromClip = direction > 0 ? 'inset(0% 0% 0% 10%)' : 'inset(0% 10% 0% 0%)';
        slideTween = gsap.fromTo(
          activeSlideRef.current,
          { clipPath: fromClip, opacity: 0.25, scale: 1.08, xPercent: direction * 2.2 },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            opacity: 1,
            scale: 1.01,
            xPercent: 0,
            duration: 0.9,
            ease: 'power3.out',
            overwrite: 'auto',
          },
        );
      }
      if (copyRef.current) {
        const nodes = copyRef.current.querySelectorAll('[data-hero-anim]');
        copyTween = gsap.fromTo(
          nodes,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.58, stagger: 0.055, ease: 'power3.out', overwrite: 'auto' },
        );
      }
    });

    return () => {
      alive = false;
      slideTween?.kill();
      copyTween?.kill();
    };
  }, [safeIdx, direction, reduced, tabVisible, active?.id]);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepTo(safeIdx + 1, 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepTo(safeIdx - 1, -1);
    }
  };

  if (!active) {
    return (
      <section id="inicio" className="w12-hero w12-hero--skeleton" aria-label="Cargando conciertos destacados">
        <div className="wrap w12-hero__content">
          <div className="w12-hero__stage">
            <p className="w12-eyebrow">AFORO · CARTELERA EN VIVO</p>
            <h1 id="hero-h" className="w12-hero__title">
              {eventsState.status === 'loading' ? 'Preparando escenario…' : 'El pulso de lo que vivimos.'}
            </h1>
            <div className="w12-hero__cta-row">
              <Link to="/eventos" className="btn btn--accent btn--lg">
                Explorar cartelera <Icon name="arrow-right" size={19} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const price = minPrice(active);
  const activeSrc = active.image.photography?.hero ?? active.image.photography?.src ?? active.image.responsive?.src ?? active.image.photo;
  const activePos = active.image.photography?.position ?? '58% 34%';
  const prevSrc = prevSlide
    ? prevSlide.image.photography?.hero ?? prevSlide.image.photography?.src ?? prevSlide.image.responsive?.src ?? prevSlide.image.photo
    : null;
  const prevPos = prevSlide?.image.photography?.position ?? '58% 34%';

  const cleanTitle = publicLabel(active.title);
  const cleanArtist = publicLabel(active.artist);
  const artistAlreadyInTitle =
    cleanArtist.length > 0 && normalizeCompare(cleanTitle).includes(normalizeCompare(cleanArtist));
  const subtitleLine = artistAlreadyInTitle || !cleanArtist ? active.kicker : cleanArtist;
  const isLongTitle = cleanTitle.length > 26;
  const previewEvent = hoveredSeg !== null ? slides[hoveredSeg] : nextSlide;

  return (
    <section
      id="inicio"
      ref={heroRef}
      className="w12-hero"
      data-autoplay={running ? 'running' : 'paused'}
      data-slide-index={safeIdx}
      aria-roledescription="carrusel"
      aria-label="Conciertos destacados en portada"
      onKeyDown={onKeyDown}
    >
      <div className="w12-hero__backdrop" aria-hidden="true">
        {prevSrc && (
          <div key={`prev-${prevSlide?.id}`} className="w12-hero__slide w12-hero__slide--leaving">
            <img src={prevSrc} alt="" style={{ objectPosition: prevPos }} decoding="async" />
          </div>
        )}
        <div
          key={`cur-${active.id}`}
          ref={activeSlideRef}
          className="w12-hero__slide is-active"
        >
          <img
            src={activeSrc}
            alt=""
            style={{ objectPosition: activePos }}
            fetchPriority={safeIdx === 0 ? 'high' : 'auto'}
            decoding="async"
          />
        </div>
        <div className="w12-hero__scrim" />
        <div className="w12-hero__rim" />
      </div>

      <div className="wrap w12-hero__content">
        <div ref={copyRef} className="w12-hero__stage">
          <div className="w12-hero__kicker" data-hero-anim>
            <span className="w12-hero__pill">
              {coreEnabled && !active.academicDemo ? 'SELECCIÓN EDITORIAL · CARTELERA ACTIVA' : 'SELECCIÓN EDITORIAL · DEMO'}
            </span>
            <span className="w12-hero__genre">{genreLabel(active.genre)}</span>
            <span className="w12-hero__counter" aria-live="polite">
              {String(safeIdx + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
          </div>

          <h1
            id="hero-h"
            className={`w12-hero__title ${isLongTitle ? 'w12-hero__title--long' : ''}`}
            data-hero-anim
          >
            {cleanTitle}
          </h1>

          <p className="w12-hero__artist" data-hero-anim>
            {subtitleLine}
          </p>

          <div className="w12-hero__facts" data-hero-anim>
            <span>
              <Icon name="pin" size={15} />
              <strong>{active.city}</strong>
              {active.venue ? ` · ${publicLabel(active.venue)}` : ''}
            </span>
            <span className="w12-hero__dot" aria-hidden="true" />
            <span>
              <Icon name="clock" size={15} />
              {dateLabel(active)} · {formatTime(active.startsAt)} h
            </span>
            <span className="w12-hero__dot" aria-hidden="true" />
            <span className="w12-hero__price">
              {price === 0 ? 'Ingreso libre · QR' : `Desde ${formatPrice(price)}`}
            </span>
          </div>

          <div className="w12-hero__cta-row" data-hero-anim>
            <Link to={`/eventos/${active.slug}`} className="btn btn--accent btn--lg w12-hero__cta">
              Ver evento <Icon name="arrow-right" size={19} />
            </Link>
            <span className="w12-hero__disclaimer">
              {coreEnabled
                ? 'Catálogo académico conectado a API Core · Pagos simulados y Sandbox'
                : 'Evento demostrativo · Sin ranking real ni venta oficial'}
            </span>
          </div>
        </div>

        {total > 1 && (
          <div className="w14-hero__controls">
            <div
              className="w14-hero__bars"
              role="tablist"
              aria-label="Elegir concierto destacado en portada"
              onMouseEnter={() => setControlsInteracting(true)}
              onMouseLeave={() => {
                setControlsInteracting(false);
                setHoveredSeg(null);
              }}
            >
              {slides.map((ev, i) => {
                const isCurrent = i === safeIdx;
                const isDone = i < safeIdx;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Concierto ${i + 1} de ${total}: ${publicLabel(ev.title)} — ${publicLabel(ev.artist)} (${ev.city})`}
                    title={`${String(i + 1).padStart(2, '0')}. ${publicLabel(ev.artist)} — ${publicLabel(ev.title)} (${ev.city})`}
                    className={`w14-hero__seg ${isCurrent ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
                    style={{ '--dur': `${AUTOPLAY_MS}ms` } as CSSProperties}
                    onMouseEnter={() => setHoveredSeg(i)}
                    onFocus={() => setHoveredSeg(i)}
                    onBlur={() => setHoveredSeg(null)}
                    onClick={() => stepTo(i)}
                  >
                    <span className="w14-hero__seg-track">
                      <span
                        key={isCurrent ? `run-${safeIdx}-${cycleEpoch}-${running}` : `idle-${i}`}
                        className={`w14-hero__seg-fill ${isCurrent && running ? 'is-running' : ''}`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="w14-hero__meta-bar">
              <p className="w14-hero__next" aria-live="polite">
                {hoveredSeg !== null && previewEvent ? (
                  <>
                    <span>{String(hoveredSeg + 1).padStart(2, '0')} / {String(total).padStart(2, '0')} ·</span>{' '}
                    <strong>{publicLabel(previewEvent.artist || previewEvent.title)}</strong> · {publicLabel(previewEvent.title)} ({previewEvent.city})
                  </>
                ) : previewEvent ? (
                  <>
                    <span>Siguiente:</span> <strong>{publicLabel(previewEvent.artist || previewEvent.title)}</strong> · {previewEvent.city}
                  </>
                ) : null}
              </p>

              <div className="w12-hero__nav-btns">
                <button
                  type="button"
                  className="w12-hero__ctrl"
                  aria-label={paused ? 'Reanudar reproducción automática' : 'Pausar reproducción automática'}
                  aria-pressed={paused}
                  onClick={() => {
                    setControlsInteracting(false);
                    setPaused((p) => !p);
                    setCycleEpoch((e) => e + 1);
                  }}
                  disabled={reduced}
                >
                  {paused ? '▶' : '❚❚'}
                </button>
                <button
                  type="button"
                  className="w12-hero__ctrl"
                  aria-label="Concierto anterior"
                  onClick={() => stepTo(safeIdx - 1, -1)}
                >
                  <Icon name="arrow-left" size={18} />
                </button>
                <button
                  type="button"
                  className="w12-hero__ctrl"
                  aria-label="Siguiente concierto"
                  onClick={() => stepTo(safeIdx + 1, 1)}
                >
                  <Icon name="arrow-right" size={18} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
