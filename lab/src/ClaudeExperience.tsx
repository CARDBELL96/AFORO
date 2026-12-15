import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import CircularCarousel from './vendor/react-bits/CircularCarousel';
import { discoveryCatalog, territories } from './catalog';
import { cityReferenceUbigeo } from './city-ubigeo';
import { qrPath, qrSize, specimenText } from './ticket';
import {
  eventDate,
  normalize,
  ordered,
  reliefNodes,
  showcase,
  views,
  type ShowcaseEvent,
  type ViewId,
} from './claude-data';
import './claude-experience.css';

interface Props {
  motion: boolean;
  reduced: boolean;
  onToggleMotion: () => void;
}

const priceLabel = (price: number) => (price === 0 ? 'Ingreso libre · QR DEMO' : `Desde S/ ${price}`);

/** Canvas 2D ligero de polvo atmosférico en Acto I (se pausa fuera del viewport, en tab oculta o sin movimiento). */
function PortalDust({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !active) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let visible = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particles = Array.from({ length: 46 }, (_, i) => ({
      x: ((i * 97) % 100) / 100,
      y: ((i * 53) % 100) / 100,
      r: 0.9 + (i % 4) * 0.6,
      vy: 0.00018 + (i % 5) * 0.00009,
      phase: i * 0.7,
      warm: i % 3 === 0,
    }));

    let t = 0;
    const draw = () => {
      raf = 0;
      if (!visible || document.hidden) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      t += 0.014;
      for (const p of particles) {
        p.y -= p.vy;
        if (p.y < -0.02) p.y = 1.02;
        const px = p.x * w + Math.sin(t + p.phase) * 16;
        const py = p.y * h;
        const alpha = 0.25 + 0.4 * Math.abs(Math.sin(t * 0.8 + p.phase));
        ctx.fillStyle = p.warm ? `rgba(255, 179, 98, ${alpha.toFixed(2)})` : `rgba(220, 248, 121, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };

    const wake = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(draw);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    io.observe(canvas);

    const onVis = () => {
      if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
      else wake();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', resize);
    wake();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', resize);
    };
  }, [active]);

  return <canvas ref={ref} className="ce-portal-canvas" aria-hidden="true" />;
}

/** Visualizador Canvas 2D de frecuencias visuales simuladas (sin audio ni micrófono). */
function SoundWave({ active, accent, freq, amp }: { active: boolean; accent: string; freq: number; amp: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let visible = true;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let phase = 0;
    const paint = () => {
      raf = 0;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const mid = h / 2;
      for (let layer = 0; layer < 3; layer++) {
        ctx.beginPath();
        const layerAmp = (amp * (1 - layer * 0.26)) * (h * 0.34);
        const layerFreq = (freq / 40) * (1 + layer * 0.35);
        for (let x = 0; x <= w; x += 4) {
          const norm = x / w;
          const env = Math.sin(norm * Math.PI);
          const y = mid + Math.sin(norm * Math.PI * 2 * layerFreq + phase * (1 + layer * 0.3)) * layerAmp * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = layer === 0 ? accent : layer === 1 ? 'rgba(244, 240, 232, 0.38)' : 'rgba(220, 248, 121, 0.25)';
        ctx.lineWidth = layer === 0 ? 2.4 : 1.25;
        ctx.stroke();
      }

      if (active && visible && !document.hidden) {
        phase += 0.045;
        raf = requestAnimationFrame(paint);
      }
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && active && !raf) raf = requestAnimationFrame(paint);
      else if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    io.observe(canvas);

    window.addEventListener('resize', resize);
    paint();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [active, accent, freq, amp]);

  return <canvas ref={ref} className="ce-sound-canvas" role="img" aria-label="Ondas visuales simuladas inspiradas en el evento seleccionado" />;
}

export default function ClaudeExperience({ motion, reduced, onToggleMotion }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [view, setView] = useState<ViewId>('cartelera');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [focusedEventId, setFocusedEventId] = useState<string>(showcase[0].id);
  const [playing, setPlaying] = useState(true);
  const [listMode, setListMode] = useState(false);

  // Estado territorial y buscador de los 420 eventos DEMO
  const [selectedNodeId, setSelectedNodeId] = useState('ayacucho');
  const [query, setQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('');

  // Controles de Universo Sonoro simulado
  const [freq, setFreq] = useState(128);
  const [amp, setAmp] = useState(0.75);

  const collection = useMemo(() => ordered(view), [view]);
  const currentView = views.find((v) => v.id === view) ?? views[0];
  const activeCarouselEvent: ShowcaseEvent = collection[selectedIndex] ?? collection[0];
  const spotlightEvent: ShowcaseEvent =
    showcase.find((e) => e.id === focusedEventId) ?? activeCarouselEvent;

  const carouselItems = useMemo(
    () =>
      collection.map((item) => ({
        src: item.art,
        alt: `${item.title} — ${item.genre} en ${item.city}`,
        title: item.title,
        subtitle: `${item.genre} · ${item.city}`,
      })),
    [collection],
  );

  // Sincronizar frecuencia sugerida y evento enfocado cuando cambia la selección del carrusel
  useEffect(() => {
    setFocusedEventId(activeCarouselEvent.id);
    setFreq(activeCarouselEvent.bpm);
  }, [activeCarouselEvent.id, activeCarouselEvent.bpm]);

  // Atajo de teclado '/' para ir al buscador de 420 eventos
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        document.getElementById('ce-territorio')?.scrollIntoView({ behavior: motion ? 'smooth' : 'auto' });
        setTimeout(() => searchInputRef.current?.focus(), 220);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [motion]);

  // Coreografía de scroll real con GSAP + ScrollTrigger (carga dinámica, limpieza total, respeta reduced motion)
  useEffect(() => {
    if (!motion || !portalRef.current) {
      portalRef.current?.style.setProperty('--ce-p', '0');
      return;
    }
    let alive = true;
    let revert: (() => void) | undefined;

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (!alive || !rootRef.current || !portalRef.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        ScrollTrigger.create({
          trigger: portalRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            portalRef.current?.style.setProperty('--ce-p', self.progress.toFixed(4));
          },
        });

        gsap.utils.toArray<HTMLElement>('.ce-reveal').forEach((section) => {
          gsap.fromTo(
            section,
            { y: 36, opacity: 0.01 },
            {
              y: 0,
              opacity: 1,
              duration: 0.9,
              ease: 'power3.out',
              scrollTrigger: {
                trigger: section,
                start: 'top 84%',
                once: true,
              },
            },
          );
        });
      }, rootRef);
      revert = () => ctx.revert();
    });

    return () => {
      alive = false;
      revert?.();
    };
  }, [motion]);

  // Tilt sutil del monolito del Acto I
  const onPortalMove = (e: PointerEvent<HTMLElement>) => {
    if (!motion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    e.currentTarget.style.setProperty('--ce-tx', x.toFixed(3));
    e.currentTarget.style.setProperty('--ce-ty', y.toFixed(3));
  };

  const onPortalLeave = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--ce-tx', '0');
    e.currentTarget.style.setProperty('--ce-ty', '0');
  };

  // Tilt holográfico del pase 3D (el QR interno permanece 100 % aislado en su bloque plano)
  const onPassMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!motion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    e.currentTarget.style.setProperty('--pass-x', x.toFixed(3));
    e.currentTarget.style.setProperty('--pass-y', y.toFixed(3));
  };

  const onPassLeave = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty('--pass-x', '0');
    e.currentTarget.style.setProperty('--pass-y', '0');
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: motion ? 'smooth' : 'auto' });
  };

  const openExperience = (event: ShowcaseEvent) => {
    setFocusedEventId(event.id);
    scrollTo('ce-ficha');
  };

  // Búsqueda real sobre los 420 eventos DEMO (normalizada sin acentos)
  const activeNode = reliefNodes.find((n) => n.id === selectedNodeId) ?? reliefNodes[0];
  const searchResults = useMemo(() => {
    const q = normalize(query);
    return discoveryCatalog
      .filter((item) => {
        if (selectedDept && item.department !== selectedDept) return false;
        if (selectedGenre && item.genre !== selectedGenre) return false;
        if (!q) return true;
        const hay = normalize(`${item.title} ${item.city} ${item.department} ${item.genre} ${item.venue} ${item.performers.join(' ')}`);
        return hay.includes(q);
      })
      .slice(0, 18);
  }, [query, selectedDept, selectedGenre]);

  const totalMatches = useMemo(() => {
    const q = normalize(query);
    return discoveryCatalog.filter((item) => {
      if (selectedDept && item.department !== selectedDept) return false;
      if (selectedGenre && item.genre !== selectedGenre) return false;
      if (!q) return true;
      const hay = normalize(`${item.title} ${item.city} ${item.department} ${item.genre} ${item.venue} ${item.performers.join(' ')}`);
      return hay.includes(q);
    }).length;
  }, [query, selectedDept, selectedGenre]);

  const activeDate = eventDate(activeCarouselEvent.offset);
  const spotDate = eventDate(spotlightEvent.offset);
  const useCarousel = motion && !listMode;

  const rootStyle = {
    '--ce-accent': activeCarouselEvent.accent,
    '--ce-accent-ink': activeCarouselEvent.accentInk,
    '--ce-deep': activeCarouselEvent.deep,
  } as CSSProperties;

  return (
    <div ref={rootRef} className="ce-root" data-motion={motion ? 'on' : 'off'} style={rootStyle}>
      {/* BARRA EDITORIAL FLOTANTE */}
      <header className="ce-nav" aria-label="Navegación AFORO Experience">
        <a className="ce-brand" href="#/claude-experience" aria-label="AFORO Claude Experience">
          <span className="ce-brand-dot" aria-hidden="true" />
          AFORO
          <small>EXPERIENCE 2.0</small>
        </a>

        <nav className="ce-nav-acts" aria-label="Actos de la experiencia">
          <button type="button" onClick={() => scrollTo('ce-portal')}>01 Portal</button>
          <button type="button" onClick={() => scrollTo('ce-cartelera')}>02 Cartelera 3D</button>
          <button type="button" onClick={() => scrollTo('ce-ficha')}>03 Identidad</button>
          <button type="button" onClick={() => scrollTo('ce-territorio')}>04 Perú</button>
          <button type="button" onClick={() => scrollTo('ce-sonido')}>05 Pulso</button>
        </nav>

        <div className="ce-nav-tools">
          <button
            type="button"
            className="ce-pill-btn"
            onClick={() => {
              scrollTo('ce-territorio');
              setTimeout(() => searchInputRef.current?.focus(), 260);
            }}
          >
            Buscar <span className="ce-kbd">/</span>
          </button>
          <button
            type="button"
            className="ce-pill-btn"
            aria-pressed={motion}
            disabled={reduced}
            onClick={onToggleMotion}
          >
            {reduced ? 'Reducido' : motion ? 'Movimiento' : 'Pausado'}
          </button>
          <a className="ce-pill-btn" href="#/">← Lab</a>
        </div>
      </header>

      {/* =================================================================
          ACTO I — PORTAL CINEMATOGRÁFICO MULTICAPA
         ================================================================= */}
      <section
        id="ce-portal"
        ref={portalRef}
        className="ce-portal"
        onPointerMove={onPortalMove}
        onPointerLeave={onPortalLeave}
        aria-labelledby="ce-hero-heading"
      >
        <div className="ce-portal-bg" aria-hidden="true">
          <img src="/media/claude/portal-stage.jpg" alt="" fetchPriority="high" />
        </div>
        <div className="ce-portal-vignette" aria-hidden="true" />
        <PortalDust active={motion} />

        <div className="ce-wrap ce-portal-grid">
          <div className="ce-portal-meta ce-mono">
            <span>AFORO EXPERIENCE 2.0 · EDICIÓN DEMO SIN VENTA OFICIAL</span>
            <span>
              EN FOCO: <strong>{activeCarouselEvent.title} · {activeCarouselEvent.city}</strong>
            </span>
          </div>

          <div className="ce-portal-word-left">
            <h1 id="ce-hero-heading" className="ce-hero-title">
              LA MÚSICA<br />
              <em>habita</em>
            </h1>
          </div>

          <div className="ce-monolith-wrap">
            <svg className="ce-orbital-svg" viewBox="0 0 400 400" fill="none" aria-hidden="true">
              <circle cx="200" cy="200" r="186" stroke="currentColor" strokeWidth="0.7" strokeDasharray="4 6" />
              <circle cx="200" cy="200" r="142" stroke="currentColor" strokeWidth="0.6" opacity="0.7" />
              <line x1="200" y1="8" x2="200" y2="392" stroke="currentColor" strokeWidth="0.45" opacity="0.45" />
              <line x1="8" y1="200" x2="392" y2="200" stroke="currentColor" strokeWidth="0.45" opacity="0.45" />
              <circle cx="200" cy="14" r="3.5" fill="var(--ce-lime)" />
              <circle cx="386" cy="200" r="3.5" fill="var(--ce-accent)" />
            </svg>

            <button
              type="button"
              className="ce-monolith"
              onClick={() => openExperience(activeCarouselEvent)}
              aria-label={`Explorar experiencia destacada: ${activeCarouselEvent.title}`}
            >
              <img src={activeCarouselEvent.art} alt={activeCarouselEvent.title} fetchPriority="high" />
              <span className="ce-monolith-tag">
                <span>
                  <strong>{activeCarouselEvent.title}</strong>
                  <span>{activeCarouselEvent.city} · {activeDate.day} {activeDate.month}</span>
                </span>
                <span className="ce-mono">↗</span>
              </span>
            </button>
          </div>

          <div className="ce-portal-word-right" aria-hidden="true">
            <p className="ce-hero-title">
              EL<br />
              PERÚ
            </p>
          </div>

          <div className="ce-portal-foot">
            <p className="ce-portal-editorial">
              Diez noches imaginadas con piel propia, veintiséis territorios y un escenario que muda de luz, ritmo y tipografía con cada sonido.
            </p>

            <button type="button" className="ce-cta-primary" onClick={() => scrollTo('ce-cartelera')}>
              Entrar a la cartelera 3D <span aria-hidden="true">↓</span>
            </button>

            <div className="ce-portal-stats">
              <div>
                <b>10</b>
                <span>AFICHES 3D</span>
              </div>
              <div>
                <b>420</b>
                <span>EVENTOS DEMO</span>
              </div>
              <div>
                <b>26</b>
                <span>TERRITORIOS</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACTO II — UNIVERSO CIRCULAR DE CARTELERA (CircularCarousel real)
         ================================================================= */}
      <section id="ce-cartelera" className="ce-universe" aria-labelledby="ce-cartelera-title">
        <div className="ce-wrap">
          <div className="ce-section-head ce-reveal">
            <div>
              <p className="ce-mono" style={{ color: 'var(--ce-accent)', marginBottom: '0.55rem' }}>
                ACTO 02 · CARTELERA TRIDIMENSIONAL INTERACTIVA
              </p>
              <h2 id="ce-cartelera-title">
                Un universo en <em>órbita</em>
              </h2>
            </div>

            <div className="ce-view-tabs" role="group" aria-label="Perspectivas del carrusel">
              {views.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="ce-view-tab"
                  aria-pressed={item.id === view}
                  onClick={() => {
                    setView(item.id);
                    setSelectedIndex(0);
                  }}
                >
                  <span>{item.num}</span> {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="ce-stage-shell">
            <div className="ce-stage-bar">
              <span className="ce-mono" style={{ color: 'var(--ce-muted)' }}>
                {currentView.hint} · Arrastra, usa flechas ← → o pulsa un afiche
              </span>

              <div className="ce-stage-controls">
                <button
                  type="button"
                  className="ce-pill-btn"
                  disabled={!useCarousel}
                  aria-pressed={playing && useCarousel}
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing && useCarousel ? '❚❚ Pausar giro' : '▶ Reproducir giro'}
                </button>
                <button
                  type="button"
                  className="ce-pill-btn"
                  aria-pressed={listMode || !motion}
                  disabled={!motion}
                  onClick={() => setListMode((l) => !l)}
                >
                  {listMode || !motion ? 'Vista lista activa' : 'Ver como lista'}
                </button>
              </div>
            </div>

            {useCarousel ? (
              <div className="ce-carousel-box">
                {view === 'orbita' && (
                  <div className="ce-orbit-core" aria-hidden="true">
                    <div className="ce-orbit-core-inner">
                      <h3>Cada escena, su propia órbita.</h3>
                      <p>Diez identidades musicales girando en vivo.</p>
                    </div>
                  </div>
                )}

                <CircularCarousel
                  key={view}
                  items={carouselItems}
                  preset={currentView.preset}
                  intro="rise"
                  cardWidth={view === 'territorio' ? 260 : view === 'agenda' ? 235 : 220}
                  aspectRatio={1}
                  speed={12}
                  gap={view === 'orbita' ? 30 : 25}
                  tilt={view === 'cartelera' ? -5 : view === 'orbita' ? -16 : undefined}
                  curve={view === 'orbita' ? 0 : 1}
                  perspective={view === 'cartelera' ? 2500 : undefined}
                  autoplay={playing ? 'drift' : 'off'}
                  interval={3}
                  direction="left"
                  momentum={0.6}
                  snap
                  pauseOnHover
                  focusOnClick
                  draggable
                  parallax={0.3}
                  stretch={0.5}
                  fadeColor={activeCarouselEvent.deep}
                  depthFade={0.55}
                  innerShade={0.6}
                  cornerRadius={14}
                  captions={false}
                  onChange={(idx) => setSelectedIndex(idx)}
                  onItemClick={(_, idx) => {
                    const chosen = collection[idx];
                    if (chosen) openExperience(chosen);
                  }}
                />
              </div>
            ) : (
              <div className="ce-flat-grid" role="list" aria-label="Cartelera en vista de lista accesible">
                {collection.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="listitem"
                    className="ce-flat-card"
                    aria-current={idx === selectedIndex ? 'true' : undefined}
                    onClick={() => {
                      setSelectedIndex(idx);
                      openExperience(item);
                    }}
                  >
                    <img src={item.art} alt={item.title} loading="lazy" />
                    <span className="ce-flat-card-body">
                      <span className="ce-mono" style={{ color: item.accent }}>{item.genre} · {item.city}</span>
                      <strong>{item.title}</strong>
                      <small style={{ color: 'var(--ce-muted)' }}>{priceLabel(item.price)}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Panel editorial sincronizado en vivo */}
            <div className="ce-sync-panel">
              <div className="ce-sync-index" aria-hidden="true">
                {String(selectedIndex + 1).padStart(2, '0')}
                <span style={{ fontSize: '0.45em', opacity: 0.45 }}>/{String(collection.length).padStart(2, '0')}</span>
              </div>

              <div className="ce-sync-main">
                <small className="ce-mono">{activeCarouselEvent.identityLabel}</small>
                <h3>{activeCarouselEvent.title}</h3>
                <p>{activeCarouselEvent.line}</p>
              </div>

              <div className="ce-sync-details">
                <div><span>Fecha DEMO:</span> <strong>{activeDate.full} · {activeCarouselEvent.time}</strong></div>
                <div><span>Lugar:</span> <strong>{activeCarouselEvent.venue} · {activeCarouselEvent.city}</strong></div>
                <div><span>Acceso:</span> <strong>{priceLabel(activeCarouselEvent.price)}</strong></div>
              </div>

              <button type="button" className="ce-cta-event" onClick={() => openExperience(activeCarouselEvent)}>
                Abrir identidad <span aria-hidden="true">↓</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACTO III — EXPERIENCIA INDIVIDUAL DEL EVENTO (6 IDENTIDADES + WALLET 3D)
         ================================================================= */}
      <section
        id="ce-ficha"
        className="ce-stage-overlay"
        data-identity={spotlightEvent.identity}
        style={
          {
            '--ev-accent': spotlightEvent.accent,
            '--ev-accent-ink': spotlightEvent.accentInk,
          } as CSSProperties
        }
        aria-labelledby="ce-ficha-title"
      >
        <div className="ce-wrap">
          <div className="ce-ev-top">
            <div>
              <p className="ce-mono" style={{ color: 'var(--ev-accent)' }}>
                ACTO 03 · EVENT EXPERIENCE DECLARATIVA ({spotlightEvent.identityLabel})
              </p>
              <p className="ce-ev-muted" style={{ fontSize: '0.88rem', marginTop: '0.2rem' }}>
                Cada evento transforma tipografía, atmósfera, textura y pase digital sin alterar el QR ni el flujo de compra.
              </p>
            </div>

            <div className="ce-ev-switcher" role="group" aria-label="Cambiar evento en escena">
              {showcase.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="ce-ev-chip"
                  aria-pressed={item.id === spotlightEvent.id}
                  onClick={() => setFocusedEventId(item.id)}
                >
                  {item.title}
                </button>
              ))}
            </div>
          </div>

          <div className="ce-ev-layout">
            {/* Columna izquierda: Afiche editorial */}
            <div className="ce-ev-poster-col">
              <div className="ce-ev-poster-frame">
                <img src={spotlightEvent.art} alt={`Afiche ilustrado de ${spotlightEvent.title}`} loading="lazy" />
              </div>
              <div className="ce-ev-manifesto ce-mono">
                <span>{spotlightEvent.manifesto}</span>
                <span>UBIGEO {spotlightEvent.ubigeo}</span>
              </div>
            </div>

            {/* Columna central: Narrativa, datos y lineup */}
            <div className="ce-ev-story-col">
              <div>
                <p className="ce-mono" style={{ color: 'var(--ev-accent)', marginBottom: '0.5rem' }}>
                  {spotlightEvent.code} · {spotlightEvent.department} · EVENTO FICTICIO DEMO
                </p>
                <h2 id="ce-ficha-title" className="ce-ev-title">{spotlightEvent.title}</h2>
                <p className="ce-serif ce-ev-muted" style={{ fontSize: '1.22rem', marginTop: '0.5rem' }}>
                  {spotlightEvent.line}
                </p>
              </div>

              <p className="ce-ev-story">{spotlightEvent.story}</p>

              <div className="ce-ev-meta-grid">
                <div className="ce-ev-card">
                  <small className="ce-mono">Fecha relativa DEMO</small>
                  <strong>{spotDate.full} · {spotlightEvent.time}</strong>
                </div>
                <div className="ce-ev-card">
                  <small className="ce-mono">Recinto referencial</small>
                  <strong>{spotlightEvent.venue}</strong>
                </div>
                <div className="ce-ev-card">
                  <small className="ce-mono">Tarifa referencial</small>
                  <strong>{priceLabel(spotlightEvent.price)}</strong>
                </div>
                <div className="ce-ev-card">
                  <small className="ce-mono">Aforo simulado</small>
                  <strong>{spotlightEvent.capacity.toLocaleString('es-PE')} asistentes</strong>
                </div>
              </div>

              <div>
                <p className="ce-mono" style={{ marginBottom: '0.65rem', opacity: 0.72 }}>
                  PROGRAMACIÓN DEMOSTRATIVA
                </p>
                <ul className="ce-ev-lineup">
                  {spotlightEvent.performers.map((perf) => (
                    <li key={perf.name}>
                      <span>
                        <b>{perf.name}</b>
                        <span className="ce-ev-muted" style={{ marginLeft: '0.65rem', fontSize: '0.84rem' }}>
                          {perf.role}
                        </span>
                      </span>
                      <span className="ce-mono" style={{ color: 'var(--ev-accent)' }}>{perf.set}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Columna derecha: AFORO Wallet 3D + QR inmutable protegido */}
            <aside className="ce-wallet-col" aria-label="Entrada digital coleccionable 3D">
              <div
                className="ce-pass-3d"
                onPointerMove={onPassMove}
                onPointerLeave={onPassLeave}
              >
                <div className="ce-pass-foil" aria-hidden="true" />
                <div className="ce-pass-head">
                  <span className="ce-mono" style={{ fontSize: '0.66rem' }}>AFORO WALLET</span>
                  <span className="ce-pass-seal">{spotlightEvent.ticketSeal}</span>
                </div>

                <div className="ce-pass-thumb">
                  <img src={spotlightEvent.art} alt="" loading="lazy" />
                </div>

                <div className="ce-pass-info">
                  <h4>{spotlightEvent.title}</h4>
                  <p>{spotDate.day} {spotDate.month} · {spotlightEvent.time} · {spotlightEvent.city}</p>
                  <p style={{ marginTop: '0.2rem', color: 'var(--ev-accent)' }}>{spotlightEvent.venue}</p>
                </div>

                {/* Bloque QR 100 % aislado: blanco puro, negro puro, quietZone intacto, sin filtros */}
                <div className="ce-pass-qr-zone">
                  <svg
                    viewBox={`0 0 ${qrSize} ${qrSize}`}
                    shapeRendering="crispEdges"
                    role="img"
                    aria-label={specimenText}
                  >
                    <rect width={qrSize} height={qrSize} fill="#ffffff" />
                    <path d={qrPath} fill="#000000" />
                  </svg>
                  <div className="ce-pass-qr-copy">
                    <strong>QR Protegido</strong>
                    <small>
                      Zona inmutable sin distorsión ni reflejos.<br />
                      Muestra DEMO · Sin validez de ingreso.
                    </small>
                  </div>
                </div>
              </div>

              <p className="ce-mono ce-ev-muted" style={{ fontSize: '0.62rem', textAlign: 'center' }}>
                Mueve el cursor sobre el pase para probar reflejo holográfico 3D
              </p>
            </aside>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACTO IV — PERÚ EN RELIEVE + BUSCADOR DE 420 EVENTOS DEMO
         ================================================================= */}
      <section id="ce-territorio" className="ce-territory" aria-labelledby="ce-territorio-title">
        <div className="ce-wrap">
          <div className="ce-section-head ce-reveal">
            <div>
              <p className="ce-mono" style={{ color: 'var(--ce-lime)', marginBottom: '0.5rem' }}>
                ACTO 04 · ESCENA LOCAL Y CATÁLOGO NACIONAL DEMO
              </p>
              <h2 id="ce-territorio-title">
                El Perú en <em>relieve</em>
              </h2>
            </div>
            <p className="ce-serif" style={{ color: 'var(--ce-muted)', maxWidth: '38ch', fontSize: '1.08rem' }}>
              Toca un nodo territorial o busca libremente entre los {discoveryCatalog.length} eventos demostrativos de todo el país.
            </p>
          </div>

          <div className="ce-relief-grid">
            {/* Maqueta artística topográfica */}
            <div
              className="ce-relief-map"
              style={{ '--spot-x': `${activeNode.x}%`, '--spot-y': `${activeNode.y}%` } as CSSProperties}
            >
              <img
                src="/media/claude/peru-topography.jpg"
                alt="Representación artística del relieve topográfico nocturno del Perú"
                loading="lazy"
              />
              <div className="ce-relief-spotlight" aria-hidden="true" />

              {reliefNodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  className="ce-relief-pin"
                  style={{ '--px': `${node.x}%`, '--py': `${node.y}%` } as CSSProperties}
                  aria-pressed={node.id === activeNode.id}
                  onClick={() => {
                    setSelectedNodeId(node.id);
                    setSelectedDept(node.department);
                    if (node.showcaseId) setFocusedEventId(node.showcaseId);
                  }}
                >
                  <i aria-hidden="true" />
                  {node.city}
                </button>
              ))}

              <div className="ce-relief-note ce-mono">
                <span>
                  {activeNode.city} ({activeNode.department}) · UBIGEO {cityReferenceUbigeo[activeNode.city] ?? activeNode.ubigeo} · {activeNode.tag}
                </span>
                <span>Vista artística · Google Maps será el mapa geográfico real</span>
              </div>
            </div>

            {/* Buscador Spotlight sobre el catálogo completo DEMO (420 eventos) */}
            <div className="ce-discovery-panel">
              <div className="ce-search-box">
                <span aria-hidden="true" style={{ color: 'var(--ce-lime)' }}>⌕</span>
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar por ciudad, género, recinto o artista (sin tildes)..."
                  aria-label="Buscar en los 420 eventos demostrativos"
                />
                {(query || selectedDept || selectedGenre) && (
                  <button
                    type="button"
                    className="ce-pill-btn"
                    onClick={() => {
                      setQuery('');
                      setSelectedDept('');
                      setSelectedGenre('');
                    }}
                  >
                    Limpiar
                  </button>
                )}
              </div>

              <div className="ce-filter-row" aria-label="Filtros rápidos de territorio y género">
                <button
                  type="button"
                  className="ce-pill-btn"
                  aria-pressed={selectedDept === ''}
                  onClick={() => setSelectedDept('')}
                >
                  Todo el Perú ({territories.length} reg.)
                </button>
                {['Lima', 'Cusco', 'Arequipa', 'Ayacucho', 'Loreto', 'Puno', 'La Libertad', 'Callao'].map((dept) => (
                  <button
                    key={dept}
                    type="button"
                    className="ce-pill-btn"
                    aria-pressed={selectedDept === dept}
                    onClick={() => setSelectedDept((d) => (d === dept ? '' : dept))}
                  >
                    {dept}
                  </button>
                ))}
              </div>

              <div className="ce-filter-row" aria-label="Filtros de género">
                {['Indie', 'Electrónica', 'Cultural', 'Rock', 'Jazz', 'Fusión'].map((g) => (
                  <button
                    key={g}
                    type="button"
                    className="ce-pill-btn"
                    aria-pressed={selectedGenre === g}
                    onClick={() => setSelectedGenre((cur) => (cur === g ? '' : g))}
                  >
                    {g}
                  </button>
                ))}
              </div>

              <p className="ce-mono" style={{ color: 'var(--ce-muted)' }}>
                {totalMatches} resultados DEMO {selectedDept ? `en ${selectedDept}` : 'en todo el país'}
                {selectedGenre ? ` · ${selectedGenre}` : ''} · Mostrando {searchResults.length}
              </p>

              <div className="ce-result-list" role="region" aria-label="Resultados de eventos DEMO">
                {searchResults.length ? (
                  searchResults.map((ev) => (
                    <a key={ev.id} className="ce-result-item" href={`#/evento/${ev.id}`}>
                      <span>
                        <strong>{ev.title}</strong>
                        <small>{ev.city} ({ev.department}) · {ev.genre} · {ev.venue}</small>
                      </span>
                      <span className="ce-mono" style={{ color: 'var(--ce-lime)' }}>
                        {ev.price === 0 ? 'LIBRE' : `S/ ${ev.price}`} ↗
                      </span>
                    </a>
                  ))
                ) : (
                  <p className="ce-serif" style={{ color: 'var(--ce-muted)', padding: '1rem 0' }}>
                    Ningún evento demostrativo coincide con esa búsqueda. Prueba otra ciudad o limpia los filtros.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          ACTO V — UNIVERSO SONORO SIMULADO + CIERRE
         ================================================================= */}
      <section id="ce-sonido" className="ce-sound" aria-labelledby="ce-sonido-title">
        <div className="ce-wrap">
          <div className="ce-sound-card ce-reveal">
            <div className="ce-sound-controls">
              <div>
                <p className="ce-mono" style={{ color: 'var(--ce-accent)' }}>
                  ACTO 05 · UNIVERSO SONORO · SEÑAL VISUAL SIMULADA (SIN AUDIO NI MICRÓFONO)
                </p>
                <h2 id="ce-sonido-title" style={{ fontFamily: 'var(--ce-display)', fontSize: 'clamp(1.6rem, 3vw, 2.5rem)', marginTop: '0.3rem' }}>
                  Frecuencia de <span className="ce-serif" style={{ color: 'var(--ce-accent)' }}>{spotlightEvent.title}</span>
                </h2>
              </div>

              <div className="ce-sound-sliders">
                <label>
                  Frecuencia ({freq} Hz sim.)
                  <input
                    type="range"
                    min={60}
                    max={220}
                    value={freq}
                    onChange={(e) => setFreq(Number(e.target.value))}
                  />
                </label>
                <label>
                  Amplitud ({Math.round(amp * 100)} %)
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.05}
                    value={amp}
                    onChange={(e) => setAmp(Number(e.target.value))}
                  />
                </label>
              </div>
            </div>

            <SoundWave active={motion} accent={spotlightEvent.accent} freq={freq} amp={amp} />
          </div>

          <footer className="ce-footer">
            <div>
              <strong style={{ fontFamily: 'var(--ce-display)', letterSpacing: '-0.03em' }}>AFORO® · CLAUDE EXPERIENCE</strong>
              <p style={{ marginTop: '0.2rem' }}>
                Prototipo artístico aislado en <code>lab/</code> · Eventos, artistas y pases ficticios (DEMO) · Sin venta oficial.
              </p>
            </div>

            <div className="ce-footer-links">
              <a href="#/">Portal Lab</a>
              <a href="#/motion-composition">Motion Composition</a>
              <a href="#/react-bits-lab">React Bits Lab</a>
              <a href="#/advanced-motion">Advanced Motion</a>
              <a href="/creditos.html">Créditos visuales ↗</a>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
}
