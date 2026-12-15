import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import CircularCarousel, { type CircularCarouselPreset } from './vendor/react-bits/CircularCarousel';
import { discoveryCatalog, territories } from './catalog';
import { cityReferenceUbigeo } from './city-ubigeo';
import { events, type LabEvent } from './model';
import { qrPath, qrSize } from './ticket';
import './advanced-motion.css';

const experiments = [
  ['cinematic-portal', 'Cinematic Portal'], ['react-bits-lab', 'Circular Event Universe'],
  ['liquid-transitions', 'Liquid & Image Transitions'], ['peru-inmersivo', 'Perú Inmersivo'],
  ['wallet-3d', 'AFORO Wallet 3D'], ['sound-universe', 'Sound Universe'],
  ['motion-composition', 'Composición integrada'],
] as const;
const presets = ['cylinder', 'orbit', 'wheel', 'panorama'] as const;
const tones = { pulse: '#582718', indie: '#37352e', signal: '#35215b', local: '#64421d', culture: '#603016', club: '#122c58' };
const imageFor = (event: LabEvent) => `/media/${event.cover}-640.webp`;
const eventHref = (event: LabEvent) => `#/evento/${event.id}`;
const dateLabel = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'UTC' });

export function isMotionRoute(path: string) {
  return path === '/advanced-motion' || experiments.some(([id]) => path === '/' + id);
}

function Portal({ motion, embedded = false }: { motion: boolean; embedded?: boolean }) {
  const scene = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!motion) return;
    const update = () => {
      const element = scene.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight || document.hidden) return;
      element.style.setProperty('--travel', String(Math.min(1, Math.max(0, -rect.top / (rect.height * .62)))));
    };
    document.addEventListener('scroll', update, { passive: true });
    document.addEventListener('visibilitychange', update);
    addEventListener('resize', update);
    update();
    return () => {
      document.removeEventListener('scroll', update);
      document.removeEventListener('visibilitychange', update);
      removeEventListener('resize', update);
      scene.current?.style.removeProperty('--travel');
    };
  }, [motion]);
  return <section className="am-portal" ref={scene}>
    <div className="am-portal-stage">
      <div className="am-backdrop" aria-hidden="true" />
      <div className="am-beam" aria-hidden="true" />
      <div className="am-portal-opening" aria-hidden="true"><img src="/media/cut-opening.webp" alt="" fetchPriority="high" /></div>
      <div className="am-shutter" aria-hidden="true" />
      <div className="am-pulse" aria-hidden="true" />
      <div className="am-portal-title"><small>AFORO / ESCENA EN VIVO</small><h1>Umbral<span>.</span></h1><p>Del silencio al primer golpe.</p></div>
      {embedded ? <button className="am-forward" type="button" onClick={() => {
        const universe = document.getElementById('am-universe');
        universe?.focus({ preventScroll: true });
        universe?.scrollIntoView({ behavior: motion ? 'smooth' : 'instant' });
      }}>Entrar en la cartelera ↓</button> : <a className="am-forward" href="#/react-bits-lab">Ver cartelera 3D →</a>}
    </div>
  </section>;
}

function Universe({ motion, embedded = false }: { motion: boolean; embedded?: boolean }) {
  const [preset, setPreset] = useState<CircularCarouselPreset>('cylinder');
  const [field, setField] = useState<'genre' | 'city' | 'category'>('genre');
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [flat, setFlat] = useState(false);
  const options = useMemo(() => [...new Set(discoveryCatalog.map(event => event[field]))].sort((a, b) => a.localeCompare(b, 'es')), [field]);
  const collection = useMemo(() => {
    const filtered = filter ? discoveryCatalog.filter(event => event[field] === filter) : [...events, ...discoveryCatalog];
    return (preset === 'wheel' ? [...filtered].sort((a, b) => a.day.localeCompare(b.day)) : filtered).slice(0, 10);
  }, [filter, field, preset]);
  const items = useMemo(() => collection.map(event => ({ src: imageFor(event), title: event.title, subtitle: `${event.genre} / ${event.city}` })), [collection]);
  const active = collection[selected] ?? collection[0];
  const focused = Math.min(selected, collection.length - 1);
  const changePreset = (next: CircularCarouselPreset) => {
    if (!filter && (next === 'panorama' || next === 'orbit')) setField(next === 'panorama' ? 'city' : 'genre');
    setPreset(next);
    setSelected(0);
  };
  return <section id="am-universe" tabIndex={-1} className="am-universe" style={{ '--am-tone': tones[active.cover] } as CSSProperties}>
    <div className="am-universe-meta"><div><small>CARTELERA DEMO</small>{embedded ? <h2>Universo circular</h2> : <h1>Universo circular</h1>}</div>
      <div className="am-controls" role="group" aria-label="Perspectiva">{presets.map(item =>
        <button type="button" key={item} aria-pressed={item === preset} onClick={() => changePreset(item)}>{item}</button>)}</div>
    </div>
    <div className="am-tools">
      <label>Colección <select value={field} onChange={e => { setField(e.target.value as typeof field); setFilter(''); setSelected(0); }}>
        <option value="genre">Género</option><option value="city">Ciudad</option><option value="category">Categoría</option>
      </select></label>
      <label>Filtrar <select value={filter} onChange={e => { setFilter(e.target.value); setSelected(0); }}><option value="">Todos</option>
        {options.map(option => <option key={option}>{option}</option>)}
      </select></label>
      <button type="button" disabled={!motion || flat} aria-pressed={playing && motion && !flat} onClick={() => setPlaying(!playing)}>{playing && motion ? 'Pausar giro' : 'Reproducir giro'}</button>
      <button type="button" aria-pressed={flat || !motion} disabled={!motion} onClick={() => setFlat(!flat)}>{flat || !motion ? 'Vista de lista' : 'Usar vista de lista'}</button>
    </div>
    {motion && !flat && <div className="am-carousel">
      <CircularCarousel items={items} preset={preset} intro="rise" cardWidth={200} aspectRatio={.81}
        speed={14} gap={25} tilt={preset === 'cylinder' ? -5 : undefined} perspective={2500}
        autoplay={playing ? 'drift' : 'off'} momentum={.6} snap pauseOnHover focusOnClick draggable
        parallax={.3} stretch={.5} depthFade={.55} innerShade={.6} captions={false}
        onChange={setSelected} onItemClick={(_, index) => { location.hash = eventHref(collection[index]); }} />
    </div>}
    <div className="am-universe-caption">
      <div><small>{active.genre} · {active.city} · {dateLabel.format(new Date(active.day + 'T12:00:00Z'))}</small><h2>{active.title}</h2><p>{active.performers.join(' · ')}</p></div>
      <a className="am-ticket-link" href={eventHref(active)}><img src={imageFor(active)} alt="" style={{ viewTransitionName: `event-${active.id}` }} /> Ver ficha ↗</a>
    </div>
    <details className="am-list" open={flat || !motion || undefined}><summary>Eventos de esta colección ({collection.length})</summary>
      <ul>{collection.map((event, index) => <li key={event.id}><a aria-current={index === focused ? 'true' : undefined} href={eventHref(event)}>{event.title} <small>{event.genre} · {event.city}</small></a></li>)}</ul>
    </details>
    <a className="am-credit" href="/creditos.html">Créditos de las fotografías de archivo</a>
  </section>;
}

function Liquid({ motion }: { motion: boolean }) {
  const [index, setIndex] = useState(0);
  const [spread, setSpread] = useState(52);
  const [pressed, setPressed] = useState(false);
  const filter = useId();
  const next = (index + 1) % events.length;
  return <section className="am-study">
    <h1>Revelado líquido</h1>
    <div className="am-liquid" style={{ '--am-reveal': spread + '%' } as CSSProperties}>
      <img src={imageFor(events[index])} alt="Fotografía de archivo, capa de fondo" />
      <img className="am-liquid-top" src={imageFor(events[next])} alt="Fotografía de archivo, capa revelada"
        style={motion && pressed ? { filter: `url(#${filter})` } : undefined} />
      <svg width="0" height="0" aria-hidden="true"><defs><filter id={filter}><feTurbulence baseFrequency=".019 .052" numOctaves="2" seed="12" result="warp" /><feDisplacementMap in="SourceGraphic" in2="warp" scale="46" /></filter></defs></svg>
    </div>
    <div className="am-controls"><label>Revelar fotografía <input type="range" value={spread} onChange={e => setSpread(+e.target.value)}
      onPointerDown={() => setPressed(true)} onPointerUp={() => setPressed(false)} onPointerCancel={() => setPressed(false)}
      onLostPointerCapture={() => setPressed(false)} /></label>
      <button type="button" onClick={() => { setIndex(next); setSpread(52); }}>Cambiar fotografía</button></div>
    <a className="am-credit" href="/creditos.html">Créditos visuales</a>
  </section>;
}

const regions = territories.flatMap<{ label: string; department: string; cities: readonly string[] }>(([name, ...cities]) => name === 'Lima'
  ? [{ label: 'Lima Metropolitana', department: name, cities: ['Lima'] }, { label: 'Lima Provincias', department: name, cities: ['Huacho'] }]
  : [{ label: name, department: name, cities }]);

function Peru({ motion }: { motion: boolean }) {
  const [region, setRegion] = useState('Ayacucho');
  const [city, setCity] = useState('');
  const selected = regions.find(item => item.label === region)!;
  const listing = discoveryCatalog.filter(event => event.department === selected.department &&
    selected.cities.includes(event.city) && (!city || event.city === city)).slice(0, 5);
  const activeCity = city || selected.cities[0];
  return <section className="am-study am-peru">
    <h1>Perú inmersivo</h1>
    <div className="am-controls"><label>Territorio <select value={region} onChange={e => { setRegion(e.target.value); setCity(''); }}>
      {regions.map(item => <option key={item.label}>{item.label}</option>)}</select></label>
      <label>Ciudad <select value={city} onChange={e => setCity(e.target.value)}><option value="">Todas</option>{selected.cities.map(item => <option key={item}>{item}</option>)}</select></label></div>
    <div className="am-territory" key={activeCity} data-motion={motion ? 'yes' : 'no'}>
      {region === 'Ayacucho' && <img src="/media/local-1280.webp" alt="Fotografía de archivo del carnaval ayacuchano" loading="lazy" />}
      <span>Escena artística · {region}</span><strong>{activeCity}</strong>
    </div>
    <p>Vista artística · UBIGEO distrital de referencia {cityReferenceUbigeo[activeCity]}. La agenda contiene eventos ficticios.</p>
    <ul className="am-agenda">{listing.map(event => <li key={event.id}><a href={eventHref(event)}>{event.title}</a><small>{event.city} · {dateLabel.format(new Date(event.day + 'T12:00:00Z'))}</small></li>)}</ul>
    <a href="#/escena-local">Abrir agenda, filtros y mapa conceptual ↗</a>
  </section>;
}

function Wallet({ motion }: { motion: boolean }) {
  const [index, setIndex] = useState(0);
  const [turned, setTurned] = useState(false);
  const event = events[index];
  return <section className="am-study"><h1>Entrada coleccionable</h1>
    <div className="am-controls"><label>Evento <select value={index} onChange={e => setIndex(+e.target.value)}>
      {events.map((item, key) => <option key={item.id} value={key}>{item.title}</option>)}</select></label>
      <button type="button" aria-pressed={turned} onClick={() => setTurned(!turned)}>Girar afiche</button></div>
    <div className="am-wallet"><div className="am-wallet-art" data-turned={turned} data-motion={motion ? 'yes' : 'no'}
      style={{ '--am-tone': tones[event.cover] } as CSSProperties} onPointerMove={e => {
        if (!motion || e.pointerType !== 'mouse') return;
        const bounds = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--am-glint', ((e.clientX - bounds.left) / bounds.width * 100) + '%');
      }}><img src={imageFor(event)} alt="" /><div><small>AFORO / COLECCIÓN DEMO</small><h2>{event.title}</h2><p>{event.city} · {event.venue}</p></div></div>
      <figure className="am-code"><svg aria-label="QR de muestra sin validez" role="img" viewBox={`0 0 ${qrSize} ${qrSize}`} shapeRendering="crispEdges"><rect width={qrSize} height={qrSize} fill="#fff" /><path fill="#000" d={qrPath} /></svg><figcaption>Sin validez de ingreso</figcaption></figure>
    </div>
  </section>;
}

function Sound({ motion }: { motion: boolean }) {
  const [frequency, setFrequency] = useState(4);
  const [amplitude, setAmplitude] = useState(48);
  const [color, setColor] = useState('#d8f36a');
  const samples = Array.from({ length: 97 }, (_, i) => [i * 10, 140 + Math.sin(i * Math.PI / 48 * frequency) * amplitude * Math.sin(i * Math.PI / 96)]);
  return <section className="am-study"><h1>Universo sonoro</h1><p>Señal visual simulada · sin audio</p>
    <svg className="am-sound" data-motion={motion ? 'yes' : 'no'} role="img" aria-label="Representación visual de una onda simulada" viewBox="0 0 960 280">
      <path d="M0 140H960" stroke="#666" /><g style={{ color }}>{[.45, .72, 1].map(scale =>
        <polyline key={scale} points={samples.map(([x, y]) => `${x},${140 + (y - 140) * scale}`).join(' ')} fill="none" stroke="currentColor" strokeWidth={scale * 3} opacity={scale} />)}
        {samples.filter((_, i) => i % 2 === 0).map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill="currentColor" />)}</g>
    </svg>
    <div className="am-controls"><label>Frecuencia <input type="range" min="1" max="10" value={frequency} onChange={e => setFrequency(+e.target.value)} /></label>
      <label>Amplitud <input type="range" min="10" max="108" value={amplitude} onChange={e => setAmplitude(+e.target.value)} /></label>
      <label>Color <input type="color" value={color} onChange={e => setColor(e.target.value)} /></label></div>
  </section>;
}

export function AdvancedMotion({ path, motion }: { path: string; motion: boolean }) {
  return <div className="am-lab">
    <nav className="am-nav" aria-label="Experimentos"><a href="#/advanced-motion">Advanced Motion Lab</a><a href="#/corte-creativo">Corte anterior ↗</a></nav>
    {path === '/advanced-motion' && <section className="am-study am-hub"><h1>El laboratorio del movimiento.</h1><ol>{experiments.map(([id, label]) => <li key={id}><a href={`#/${id}`}>{label}<span aria-hidden="true">↗</span></a></li>)}</ol></section>}
    {path === '/cinematic-portal' && <Portal motion={motion} />}
    {path === '/react-bits-lab' && <Universe motion={motion} />}
    {path === '/liquid-transitions' && <Liquid motion={motion} />}
    {path === '/peru-inmersivo' && <Peru motion={motion} />}
    {path === '/wallet-3d' && <Wallet motion={motion} />}
    {path === '/sound-universe' && <Sound motion={motion} />}
    {path === '/motion-composition' && <><Portal motion={motion} embedded /><Universe motion={motion} embedded /></>}
  </div>;
}


