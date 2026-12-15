import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { covers, cities, events, genres, contrast, filterEvents, initialExperience, moveSection, readableInk, safeColor, sectionLabels, templates, type Cover, type EventExperienceV1, type LabEvent, type Section } from './model';
import { qrPath, qrSize } from './ticket';
import { discoveryCatalog, type CatalogEvent } from './catalog';
import { Discovery, Hybrid, rememberSearch } from './Discovery';
import { CreativeCut } from './CreativeCut';
import { AdvancedMotion, isMotionRoute } from './AdvancedMotion';
import './base.css';
import './experiences.css';

const ClaudeExperience = lazy(() => import('./ClaudeExperience'));

const concepts = [
  { path: 'cinematic-pulse', number: '01', title: 'Cinematic Pulse', label: 'Luz, escala y emoción', photo: 'pulse' },
  { path: 'underground-culture', number: '02', title: 'Underground Culture', label: 'Música al margen', photo: 'culture' },
  { path: 'sound-motion', number: '03', title: 'Sound & Motion', label: 'Ritmo hecho imagen', photo: 'signal' },
] as const;
type Concept = typeof concepts[number];
const photoAlt: Record<Cover, string> = { pulse: 'Banda iluminada en un festival nocturno', indie: 'Vocalista frente al micrófono en un concierto', signal: 'Luces y siluetas en un escenario electrónico', local: 'Celebración del carnaval de Ayacucho', culture: 'Músicos en directo', club: 'Batería iluminada con luz azul' };
const route = () => location.hash.slice(1) || '/';
const eventLink = (event: LabEvent) => `#/evento/${event.id}`;
const dateLabel = (date: string) => new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(date));

function Photo({ cover, priority = false }: { cover: Cover; priority?: boolean }) {
  return <img src={`/media/${cover}-640.webp`} srcSet={`/media/${cover}-640.webp 640w, /media/${cover}-1280.webp 1280w`}
    sizes={priority ? '(max-width: 760px) 100vw, 75vw' : '(max-width: 760px) 90vw, 35vw'}
    alt={photoAlt[cover]} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async" />;
}

function App() {
  const [path, setPath] = useState(route);
  const [motion, setMotion] = useState(true);
  const [history, setHistory] = useState<readonly string[]>([]);
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(path);
  const transitionInProgress = useRef(false);
  const motionOn = motion && !reduced;
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    const update = () => {
      const next = route();
      if (next === path) return;
      const render = () => { flushSync(() => setPath(next)); };
      const immersive = ['/underground-culture', '/buscar', '/escena-local', '/experiencia', '/corte-creativo'];
      if (motionOn && !transitionInProgress.current && (immersive.includes(path) || immersive.includes(next) || isMotionRoute(path) || isMotionRoute(next)) && document.startViewTransition) {
        transitionInProgress.current = true;
        const transition = document.startViewTransition(() => {
          if (route() === next) render();
        });
        const release = () => { transitionInProgress.current = false; };
        void transition.finished.then(release, release);
      } else render();
    };
    addEventListener('hashchange', update);
    return () => removeEventListener('hashchange', update);
  }, [path, motionOn]);
  useEffect(() => {
    if (previousPath.current === path) return;
    previousPath.current = path;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [path]);

  const concept = concepts.find(item => '/' + item.path === path);
  const event = events.find(item => path === '/evento/' + item.id) ?? discoveryCatalog.find(item => path === '/evento/' + item.id);
  const saveHistory = (term: string) => setHistory(current => rememberSearch(current, term));
  const isClaudeExperience = path === '/claude-experience';
  return <div className="app" data-motion={motionOn ? 'on' : 'off'}>
    {!isClaudeExperience && <header className="masthead">
      <a className="brand" href="#/" aria-label="AFORO Creative Lab, inicio">AFORO<span>®</span></a>
      <nav aria-label="Navegación principal">{path === '/corte-creativo' ? <a href="#/">Propuestas</a> : <><a href="#/claude-experience">Claude Experience</a><a href="#/corte-creativo">Corte creativo</a><a href="#/buscar">Buscar</a><a href="#/escena-local">Escena Local</a><a href="#/">Propuestas</a></>}</nav>
      <button type="button" className="motion-switch" aria-pressed={motionOn} disabled={reduced} onClick={() => setMotion(!motion)}>
        <i aria-hidden="true" /> {reduced ? 'Movimiento reducido' : motionOn ? 'Movimiento activo' : 'Movimiento pausado'}
      </button>
    </header>}
    <main id="contenido" data-route={path} ref={main} tabIndex={-1} key={path}>
      {isClaudeExperience ? <Suspense fallback={<div className="page-width" style={{ paddingBlock: '5rem' }}>Cargando experiencia…</div>}><ClaudeExperience motion={motionOn} reduced={reduced} onToggleMotion={() => setMotion(!motion)} /></Suspense> :
        concept ? <ConceptPage concept={concept} motion={motionOn} /> :
        event ? <EventPage event={event} /> :
        isMotionRoute(path) ? <AdvancedMotion path={path} motion={motionOn} /> :
        path === '/corte-creativo' ? <CreativeCut motion={motionOn} /> :
        path === '/experiencia' ? <Hybrid motion={motionOn} /> :
        path === '/buscar' ? <Discovery history={history} saveHistory={saveHistory} /> :
        path === '/escena-local' ? <Discovery local history={history} saveHistory={saveHistory} /> :
        path === '/escena-local-original' ? <LocalScene /> :
        path === '/event-experience' ? <EventIndex /> : <Portal />}
    </main>
    {!isClaudeExperience && <footer><a className="brand" href="#/">AFORO<span>®</span></a><p>Laboratorio creativo · Eventos ficticios · Sin venta</p><a href="/creditos.html">Créditos visuales ↗</a></footer>}
  </div>;
}

function Portal() {
  return <>
    <section className="portal-hero">
      <div className="portal-image"><Photo cover="pulse" priority /></div>
      <div className="portal-copy">
        <p className="kicker">AFORO EXPERIENCE 2.0 <span>/</span> FASE 01</p>
        <h1>LA MÚSICA<br/>TOMA <em>FORMA.</em></h1>
        <p className="lede">Tres maneras de vivir un concierto antes de que suene la primera nota.</p>
        <a className="button primary" href="/web-1-1.html">AFORO Web 1.1 — Evolution Lab <span>↗</span></a>
        <a className="button portal-evolution" href="#/claude-experience">Claude Experience (Ref. Neon) ↗</a>
        <a className="button portal-evolution" href="#/cinematic-pulse">Cinematic Pulse ↗</a>
        <a className="button portal-evolution" href="#/experiencia">Ver Experience 1.1 ↗</a>
        <a className="button portal-evolution" href="#/corte-creativo">Ver corte creativo ↗</a>
        <a className="button portal-evolution" href="#/advanced-motion">Advanced Motion Lab ↗</a>
      </div>
      <span className="image-caption">FOTOGRAFÍA DE ARCHIVO / ESCENA EN VIVO</span>
    </section>
    <section className="portal-choices page-width" aria-labelledby="proposal-title">
      <div className="section-heading"><h2 id="proposal-title">Tres direcciones</h2><span>PROTOTIPOS INTERACTIVOS</span></div>
      <div className="proposal-grid">{concepts.map(item => <a key={item.path} href={`#/${item.path}`} className={`proposal tone-${item.number}`}>
        <div className="proposal-photo"><Photo cover={item.photo} /></div><small>{item.number} / {item.label}</small><strong>{item.title}</strong><span className="jump" aria-hidden="true">↗</span>
      </a>)}</div>
    </section>
  </>;
}

function Wave({ frequency }: { frequency: number }) {
  return <svg className="wave" viewBox="0 0 900 380" aria-hidden="true">{Array.from({ length: 9 }, (_, line) => {
    const points = Array.from({ length: 110 }, (_, i) => {
      const x = i * 900 / 109;
      const taper = Math.sin(i * Math.PI / 109);
      return `${x.toFixed(0)},${(190 + Math.sin(i * (frequency / 1700) + line * 0.41) * taper * (26 + line * 13) + line * 3).toFixed(1)}`;
    }).join(' ');
    return <polyline key={line} points={points} fill="none" stroke="currentColor" strokeOpacity={0.25 + line * .075} />;
  })}</svg>;
}

function ConceptPage({ concept, motion }: { concept: Concept; motion: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const [genre, setGenre] = useState('');
  const [frequency, setFrequency] = useState(92);
  const [spotlight, setSpotlight] = useState<LabEvent>(events[1]);
  const pulse = concept.number === '01', underground = concept.number === '02';
  useEffect(() => {
    if (!pulse || !motion || !root.current) return;
    let alive = true;
    let cleanup: (() => void) | undefined;
    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (!alive || !root.current) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        gsap.fromTo('.pulse-photo img', { yPercent: -4 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: '.concept-hero', start: 'top top', end: 'bottom top', scrub: true } });
        gsap.fromTo('.concept-hero h1', { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: .8, ease: 'power3.out' });
        gsap.fromTo('.editorial-image img', { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: '.concept-editorial', start: 'top bottom', end: 'bottom top', scrub: true } });
      }, root.current);
      cleanup = () => context.revert();
    }).catch(() => { /* La composición estática es el fallback. */ });
    return () => { alive = false; cleanup?.(); };
  }, [pulse, motion]);
  return <div className={`concept concept-${concept.number}`} ref={root}>
    <div className="concept-subnav page-width"><a href="#/">← Selector de propuestas</a><a href="#/escena-local">Escena Local ↗</a></div>
    <section className="concept-hero">
      {pulse ? <div className="pulse-photo"><Photo cover="pulse" priority /></div> :
        underground ? <div className="poster-collage"><Photo cover="culture" priority /><Photo cover="club" /></div> : <Wave frequency={frequency} />}
      <div className="concept-head page-width"><p className="kicker">{concept.number} / {concept.label}</p>
        <h1>{pulse ? <>SIENTE<br/>LA NOCHE.</> : underground ? <>LA CALLE<br/>SUENA.</> : <>TODO<br/>VIBRA.</>}</h1>
        <p>{pulse ? 'Baja la luz. Sube el volumen.' : underground ? 'Clubes pequeños, ideas enormes.' : 'Encuentra el ritmo que mueve tu próxima noche.'}</p>
        <button type="button" className="button primary" onClick={() => gallery.current?.scrollIntoView({ behavior: motion ? 'smooth' : 'instant' })}>Explorar cartelera ↓</button>
      </div>
      {!pulse && !underground && <label className="frequency">Frecuencia visual <output>{frequency} Hz</output><input type="range" min="42" max="190" value={frequency} onChange={event => setFrequency(+event.target.value)} /></label>}
    </section>
    <section className="concept-events page-width" ref={gallery}>
      <div className="section-heading"><h2>{underground ? 'En circulación' : 'Próximas fechas'}</h2><span>EVENTOS DEMO</span></div>
      <div className="filters">{['', ...genres].map(item => <button type="button" key={item} aria-pressed={genre === item} onClick={() => setGenre(item)}>{item || 'Todos'}</button>)}</div>
      {pulse || underground ? <div className={underground ? 'festival-rail' : 'event-grid'} tabIndex={underground ? 0 : undefined} aria-label="Galería de eventos">
        {filterEvents('', genre).map(item => <EventCard key={item.id} event={item} shared={underground} />)}
      </div> : <div className="sound-gallery"><div>{filterEvents('', genre).map(item => <button type="button" key={item.id} aria-pressed={spotlight.id === item.id} onClick={() => setSpotlight(item)}>{item.title}<span>↗</span></button>)}</div>
        <EventCard event={filterEvents('', genre).find(item => item.id === spotlight.id) ?? filterEvents('', genre)[0]} /></div>}
    </section>
    <section className="concept-editorial page-width"><div className="editorial-image"><Photo cover={pulse ? 'indie' : 'local'} /></div><div>
      <p className="kicker">{pulse ? 'AFORO WALLET' : 'ESCENA LOCAL'}</p>
      <h2>{pulse ? 'Tu noche, en una entrada.' : 'La música se hace cerca.'}</h2>
      <p>{pulse ? 'Explora cómo podría verse una entrada de colección en la billetera de AFORO.' : 'Explora ciudades, recintos y talento con el mapa conceptual del laboratorio.'}</p>
      <a className="button primary" href={pulse ? '#/evento/atlas-nocturno' : '#/escena-local'}>{pulse ? 'Ver entrada de muestra' : 'Explorar Escena Local'} ↗</a>
    </div></section>
  </div>;
}

function EventCard({ event, shared = false }: { event: LabEvent; shared?: boolean }) {
  return <a className="event-card" href={eventLink(event)}><div style={shared ? { viewTransitionName: `event-${event.id}` } : undefined}><Photo cover={event.cover} /></div>
    <small>{dateLabel(event.day)} · {event.city} · {event.genre}</small><strong>{event.title}</strong><span aria-hidden="true">↗</span></a>;
}

function LocalScene() {
  const [city, setCity] = useState('Ayacucho');
  const [genre, setGenre] = useState('');
  const [since, setSince] = useState('');
  const [selected, setSelected] = useState('');
  const list = filterEvents(city, genre, since);
  const active = list.find(item => item.id === selected) ?? list[0];
  const venues = [...new Set(filterEvents(city, '').map(item => item.venue))];
  return <section className="local-page page-width">
    <p className="kicker">AFORO / DESCUBRIMIENTO CULTURAL</p><h1>Escena Local</h1>
    <p className="lede">La música empieza en tu ciudad. Explora una agenda ficticia y conoce sus espacios.</p>
    <div className="local-filters"><label>Ciudad<select value={city} onChange={e => { setCity(e.target.value); setSelected(''); }}>{cities.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Género<select value={genre} onChange={e => setGenre(e.target.value)}><option value="">Todos</option>{genres.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Desde<input type="date" value={since} onChange={e => setSince(e.target.value)} /></label></div>
    <div className="map-layout"><div className="map">
      <svg viewBox="0 0 440 275" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 187Q110 60 200 144T460 70M70 -15L120 110 98 303M250 -10L194 56 277 139 340 291M0 220L180 187 300 220 460 189M20 50L210 40 470 62" /></svg>
      <p>MAPA CONCEPTUAL · DEMO</p>{venues.map((venue, index) => {
        const item = list.find(event => event.venue === venue);
        return <button type="button" key={venue} className={`pin pin-${index}`} disabled={!item} aria-pressed={active?.venue === venue}
          onClick={() => item && setSelected(item.id)}>{venue}</button>;
      })}</div><div>{active ? <EventCard event={active} /> : <p role="status">No hay fechas demo para estos filtros.</p>}</div></div>
    <div className="section-heading"><h2>Agenda de {city}</h2><span aria-live="polite">{list.length} EVENTOS DEMO</span></div>
    <ul className="local-agenda">{list.map(item => <li key={item.id}><button type="button" aria-pressed={item.id === active?.id} onClick={() => setSelected(item.id)}>{dateLabel(item.day)} · {item.title}</button><a href={eventLink(item)}>Ficha ↗</a></li>)}</ul>
    <div className="section-heading"><h2>Talento local</h2><span>ELENCO FICTICIO</span></div>
    <div className="talent">{[...new Set(filterEvents(city, '').flatMap(item => item.performers))].map(name => <span key={name}>{name}</span>)}</div>
  </section>;
}

function EventIndex() {
  return <section className="local-page page-width"><p className="kicker">AFORO / EVENT EXPERIENCE</p>
    <h1>Una escena.<br/>Otra identidad.</h1><p className="lede">Elige una ficha y prueba su dirección artística en el personalizador.</p>
    <div className="event-grid">{events.slice(0, 3).map(event => <EventCard key={event.id} event={event} />)}</div></section>;
}

function EventPage({ event }: { event: LabEvent | CatalogEvent }) {
  const [config, setConfig] = useState(() => initialExperience(event));
  const [editing, setEditing] = useState(false);
  const background = safeColor(config.palette.background, '#101114');
  const accent = safeColor(config.palette.accent, '#d8f36a');
  const listing = 'price' in event ? event : undefined;
  const ink = readableInk(background);
  const style = { '--exp-bg': background, '--exp-ink': ink, '--exp-accent': contrast(background, accent) >= 4.5 ? accent : ink, '--exp-block': accent, '--exp-block-ink': readableInk(accent) } as CSSProperties;
  const update = (patch: Partial<EventExperienceV1>) => setConfig(value => ({ ...value, ...patch }));
  const renderSection = (section: Section) => {
    if (section === 'story') return <p className="event-story">{event.story}</p>;
    if (section === 'lineup') return <ul className={`lineup lineup-${config.lineup ?? 'list'}`}>{event.performers.map((name, index) => <li key={name}>
      {config.lineup !== 'list' && <span>{String(index + 1).padStart(2, '0')}</span>}{name}</li>)}</ul>;
    if (section === 'venue') return <p>{event.venue} · {event.city} <a href="#/escena-local">Explorar la escena ↗</a></p>;
    return <div className={`ticket ticket-${config.ticketIdentity.style}`}><div><small>AFORO WALLET / MUESTRA</small><strong>{event.title}</strong><p>{dateLabel(event.day)} · {event.venue}</p><small>Sin validez de ingreso</small></div>
      <svg role="img" aria-label="QR de muestra sin validez" viewBox={`0 0 ${qrSize} ${qrSize}`} shapeRendering="crispEdges"><rect width={qrSize} height={qrSize} fill="#fff"/><path d={qrPath} fill="#000"/></svg></div>;
  };
  return <article className={`event-experience ${config.template} font-${config.typography}`} data-event-experience data-intensity={config.motion.intensity} style={style}>
    <div className="event-top page-width"><a href={listing ? '#/buscar' : '#/event-experience'}>{listing ? '← Cartelera' : '← Experiencias'}</a><button type="button" className="button" aria-expanded={editing} aria-controls="customizer" onClick={() => setEditing(!editing)}>Personalizar</button></div>
    {editing && <section className="customizer page-width" id="customizer" aria-label="Personalizador experimental">
      <label>Dirección artística<select value={config.template} onChange={e => update({ template: e.target.value as EventExperienceV1['template'] })}>{templates.map((item, index) => <option value={item} key={item}>{['Cinematográfica', 'Club electrónico', 'Crónica cultural', 'Afiche editorial'][index]}</option>)}</select></label>
      <label>Fondo<input type="color" value={background} onChange={e => update({ palette: { ...config.palette, background: e.target.value } })} /></label>
      <label>Acento<input type="color" value={accent} onChange={e => update({ palette: { ...config.palette, accent: e.target.value } })} /></label>
      <label>Tipografía<select value={config.typography} onChange={e => update({ typography: e.target.value as EventExperienceV1['typography'] })}><option value="condensed">Condensada</option><option value="serif">Editorial</option><option value="system">Sans</option><option value="mono">Monoespaciada</option></select></label>
      <label>Movimiento<select value={config.motion.intensity} onChange={e => update({ motion: { intensity: e.target.value as EventExperienceV1['motion']['intensity'] } })}><option value="none">Ninguno</option><option value="subtle">Sutil</option><option value="expressive">Expresivo</option></select></label>
      <label>Portada<select value={config.media.cover} onChange={e => update({ media: { ...config.media, cover: e.target.value as Cover } })}>{covers.map((item, index) => <option value={item} key={item}>{['Festival nocturno', 'Vocalista', 'Escenario electrónico', 'Carnaval', 'Banda en vivo', 'Batería'][index]}</option>)}</select></label>
      <label>Tratamiento fotográfico<select value={config.media.treatment ?? 'natural'} onChange={e => update({ media: { ...config.media, treatment: e.target.value as EventExperienceV1['media']['treatment'] } })}><option value="natural">Natural</option><option value="monochrome">Monocromo</option><option value="contrast">Contraste alto</option></select></label>
      <label>Presentación de artistas<select value={config.lineup ?? 'list'} onChange={e => update({ lineup: e.target.value as EventExperienceV1['lineup'] })}><option value="list">Lista editorial</option><option value="timeline">Secuencia</option><option value="spotlight">Protagonistas</option></select></label>
      <label>Entrada<select value={config.ticketIdentity.style} onChange={e => update({ ticketIdentity: { style: e.target.value as EventExperienceV1['ticketIdentity']['style'] } })}><option value="minimal-dark">Minimalista</option><option value="collector-foil">Colección</option><option value="festival-pass">Festival</option></select></label>
      <div className="order"><b>Orden de secciones</b>{config.composition.sectionOrder.map((item, index, order) => <div key={item}><span>{sectionLabels[item]}</span>
        {[-1, 1].map(offset => <button type="button" key={offset} disabled={index + offset < 0 || index + offset >= order.length} aria-label={`${offset < 0 ? 'Subir' : 'Bajar'} ${sectionLabels[item]}`} onClick={() => update({ composition: { sectionOrder: moveSection(order, index, offset) } })}>{offset < 0 ? '↑' : '↓'}</button>)}</div>)}</div>
      <button type="button" className="button" onClick={() => setConfig(initialExperience(event))}>Restaurar propuesta</button>
    </section>}
    <header className="event-hero page-width" data-genre={event.genre} key={config.media.cover}><div><p className="kicker">{event.genre} / EVENTO DEMO</p><h1>{event.title}</h1><p>{dateLabel(event.day)} · {event.city}</p>{listing && <small>{listing.category} · S/ {listing.price} de muestra</small>}</div><div className="event-cover" data-treatment={config.media.treatment} style={{ viewTransitionName: `event-${event.id}` }}><Photo cover={config.media.cover} priority /></div></header>
    <div className="page-width event-sections">{config.composition.sectionOrder.map(section => <section key={section} data-section={section}><h2>{sectionLabels[section]}</h2>{renderSection(section)}</section>)}</div>
  </article>;
}

createRoot(document.getElementById('root')!).render(<App />);

