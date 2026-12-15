import { useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { discoveryCatalog, searchGenres, categories, emptyFilters, normalize, pageSize, searchCatalog, suggestions, territories, venueNames, weekendRange, type CatalogEvent, type Filters } from './catalog';
import type { Cover } from './model';
import './discovery.css';

const date = (day: string) => new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(day));
const money = (price: number) => `S/ ${price}`;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function Picture({ cover, eager = false }: { cover: Cover; eager?: boolean }) {
  return <img alt="" src={`/media/${cover}-640.webp`} srcSet={`/media/${cover}-640.webp 640w, /media/${cover}-1280.webp 1280w`}
    sizes={eager ? '(max-width: 700px) 100vw, 58vw' : '(max-width: 700px) 48vw, 30vw'}
    loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" />;
}

function Result({ event }: { event: CatalogEvent }) {
  return <article className={`atlas-card atlas-card-${event.variant}`}>
    <a href={`#/evento/${event.id}`} aria-label={`${event.title}, ${event.city}`}>
      <div className="atlas-card-photo" style={{ viewTransitionName: `event-${event.id}` }}><Picture cover={event.cover} /></div>
      <div className="atlas-card-meta"><span>{event.genre}</span><span>{date(event.day)}</span></div>
      <h3>{event.title}</h3>
      <div className="atlas-card-place"><span>{event.city} · {event.venue}</span><span>{money(event.price)}</span></div>
    </a>
  </article>;
}

export function Hybrid({ motion }: { motion: boolean }) {
  const [frequency, setFrequency] = useState(55);
  const wave = Array.from({ length: 43 }, (_, i) => {
    const y = Math.sin(i / (2.5 + frequency / 16)) * Math.sin(i * Math.PI / 42) * 32;
    return `${i * 9},${(42 + y).toFixed(1)}`;
  }).join(' ');
  return <div className="atlas atlas-home">
    <div className="atlas-strip"><span>AFORO EXPERIENCE 2.0</span><a href="#/">Comparar propuestas originales ↗</a></div>
    <section className="atlas-hero" data-hybrid-motion={motion ? 'on' : 'off'}>
      <div className="atlas-hero-photo"><Picture cover="pulse" eager /><span>FOTOGRAFÍA DE ARCHIVO</span></div>
      <div className="atlas-hero-copy">
        <p className="atlas-kicker">EL PERÚ SUENA EN VIVO</p>
        <h1>El ruido<br />nos <em>reúne.</em></h1>
        <p>Descubre qué suena cerca y encuentra tu próxima noche entre escenarios, barrios y ciudades.</p>
        <div className="atlas-hero-actions"><a className="atlas-primary" href="#/buscar">Explorar cartelera ↗</a><a href="#/escena-local">Escena Local</a></div>
      </div>
    </section>
    <div className="atlas-frequency">
      <div><strong>En sintonía</strong><span>Control visual · sin audio</span></div>
      <svg viewBox="0 0 378 84" aria-hidden="true"><polyline points={wave} fill="none" stroke="currentColor" strokeWidth="2" /></svg>
      <label>Frecuencia <output>{frequency}</output><input type="range" min="20" max="99" value={frequency} onChange={event => setFrequency(+event.target.value)} /></label>
    </div>
    <section className="atlas-width atlas-feature"><div className="atlas-title"><h2>En cartelera</h2><a href="#/buscar">Ver {discoveryCatalog.length} eventos demo ↗</a></div>
      <div className="atlas-grid">{['Ayacucho', 'Lima', 'Cusco'].map((city, index) => <Result key={city}
        event={discoveryCatalog.find(event => event.city === city && event.cover === (['local', 'signal', 'culture'] as const)[index]) ?? discoveryCatalog.find(event => event.city === city)!} />)}</div>
    </section>
    <section className="atlas-width atlas-cities">
      <div className="atlas-city-photo"><Picture cover="local" /></div>
      <div><p className="atlas-kicker">ESCENA LOCAL</p><h2>La ciudad es el escenario.</h2><p>Abre la agenda de Ayacucho o cambia de departamento para seguir la música.</p><a className="atlas-primary" href="#/escena-local">Explorar ciudades ↗</a></div>
    </section>
  </div>;
}

function SearchBox({ value, onChange, history, onSave }: { value: string; onChange: (value: string) => void; history: readonly string[]; onSave: (value: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = [...new Set([...(value.trim() ? [] : history), ...suggestions(value)])].slice(0, 6);
  const visible = open && options.length > 0;
  const submit = (term: string) => { onChange(term); onSave(term); setActive(-1); setOpen(false); };
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') { setOpen(false); setActive(-1); return; }
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length) {
      event.preventDefault();
      setOpen(true);
      setActive(current => current < 0 ? event.key === 'ArrowDown' ? 0 : Math.max(0, options.length - 1)
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (event.key === 'Enter' && visible && options[active]) {
      event.preventDefault(); submit(options[active]);
    }
  };
  return <form className="atlas-search" onSubmit={(event: FormEvent) => { event.preventDefault(); submit(value); }}>
    <label htmlFor={id}>Buscar eventos</label>
    <div><input id={id} role="combobox" aria-expanded={visible} aria-autocomplete="list" aria-controls={id + '-options'}
      aria-activedescendant={visible && options[active] ? id + '-' + active : undefined}
      placeholder="Evento, ciudad, género o recinto" value={value} onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)} onKeyDown={onKey}
      onChange={event => { onChange(event.target.value); setActive(-1); setOpen(true); }} />
    <button type="submit">Buscar ↗</button></div>
    <ul id={id + '-options'} hidden={!visible} role="listbox" aria-label="Sugerencias">
      {options.map((term, index) => <li key={term} id={id + '-' + index} role="option" aria-selected={index === active}
        onMouseDown={event => event.preventDefault()} onClick={() => submit(term)}>{term}</li>)}
    </ul>
  </form>;
}

function ConceptMap({ events, city, selected, select }: {
  events: readonly CatalogEvent[]; city: string; selected: number | null; select: (index: number) => void;
}) {
  const count = (index: number) => events.filter(event => event.venueIndex === index).length;
  return <div className="atlas-map" aria-label={`Mapa conceptual de ${city}`}>
    <svg viewBox="0 0 620 360" preserveAspectRatio="none" aria-hidden="true"><path d="M-15 296Q105 118 268 195T640 56 M195 -15L148 100 224 170 185 385 M398 -10L313 72 340 150 470 378 M-10 121L138 80 282 147 630 100 M22 350L238 245 422 232 630 275 M80 -20L75 110 21 300 M532 -15L520 105 557 220 595 370"/></svg>
    <div className="atlas-map-caption"><strong>{city || 'Vista territorial'}</strong><span>Mapa conceptual · distancias simuladas</span></div>
    {venueNames.map((venue, index) => <button type="button" key={venue} className={`atlas-marker position-${index}`}
      disabled={!count(index)} aria-pressed={selected === index} onClick={() => select(index)}>
      <b>{count(index)}</b><span>{venue}</span></button>)}
  </div>;
}

function localToday() {
  const value = today();
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : new Date().toISOString().slice(0, 10);
}

export function Discovery({ local = false, history, saveHistory }: {
  local?: boolean; history: readonly string[]; saveHistory: (term: string) => void;
}) {
  const [filters, setFilters] = useState<Filters>(() => local ? { ...emptyFilters, department: 'Ayacucho', city: 'Ayacucho' } : emptyFilters);
  const [page, setPage] = useState(0);
  const [map, setMap] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(() => !matchMedia('(max-width: 760px)').matches);
  const [marker, setMarker] = useState<number | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const region = useMemo(() => searchCatalog({ ...emptyFilters, department: filters.department, city: filters.city }), [filters.department, filters.city]);
  const matches = useMemo(() => searchCatalog(filters), [filters]);
  const results = map && marker !== null ? matches.filter(event => event.venueIndex === marker) : matches;
  const numberOfPages = Math.ceil(results.length / pageSize);
  const nearbyCities: readonly string[] = territories.find(([name]) => name === filters.department)?.slice(1) ?? [];
  const dateRange = weekendRange(localToday());
  const weekend = region.filter(event => event.day >= dateRange.from && event.day <= dateRange.to).slice(0, 4);
  const venues = [...new Set(region.map(event => event.venue))];
  const talent = [...new Set(region.flatMap(event => event.performers))].slice(0, 6);
  const update = (patch: Partial<Filters>) => {
    setPage(0); setMarker(null); setFilters(current => ({ ...current, ...patch }));
  };
  const reset = () => update(local ? { ...emptyFilters, department: filters.department, city: filters.city } : emptyFilters);
  const goTo = (next: number) => { setPage(next); resultsHeading.current?.focus(); };
  const cityVariant = Math.max(0, nearbyCities.indexOf(filters.city));
  const territoryColor = (Math.max(0, territories.findIndex(item => item[0] === filters.department)) + cityVariant) % 4;
  return <div className={`atlas atlas-discovery atlas-region-${territoryColor}`}>
    <div className="atlas-strip"><a href="#/experiencia">← Experience 1.1</a><a href={local ? '#/escena-local-original' : '#/'}>{local ? 'Escena Local original' : 'Propuestas originales'} ↗</a></div>
    <section className="atlas-result-hero atlas-width">
      <p className="atlas-kicker">{local ? 'CULTURA POR TERRITORIO' : 'AFORO / CARTELERA EXPERIMENTAL'}</p>
      <h1>{local ? filters.city || filters.department || 'Escena Local' : 'Busca tu próxima noche.'}</h1>
      <p>{local ? 'Escena Local · Descubre fechas, espacios y talento regional.' : 'Busca por artista, género, lugar o título. Todos los eventos y precios son sintéticos.'}</p>
    </section>
    <section className="atlas-width atlas-controls" aria-label="Controles de descubrimiento">
      <SearchBox value={filters.query} onChange={query => update({ query })} history={history} onSave={saveHistory} />
      <details className="atlas-filter-panel" open={filtersOpen} onToggle={event => setFiltersOpen(event.currentTarget.open)}>
        <summary>Filtros de cartelera</summary>
        <div className="atlas-filters">
        <label>Departamento o Callao<select value={filters.department} onChange={event => update({ department: event.target.value, city: '' })}>
          <option value="">Todo el Perú</option>{territories.map(([name]) => <option key={name}>{name}</option>)}</select></label>
        <label>Ciudad<select disabled={!filters.department} value={filters.city} onChange={event => update({ city: event.target.value })}>
          <option value="">Todas las ciudades</option>{nearbyCities.map(city => <option key={city}>{city}</option>)}</select></label>
        <label>Género<select value={filters.genre} onChange={event => update({ genre: event.target.value })}>
          <option value="">Todos</option>{searchGenres.map(genre => <option key={genre}>{genre}</option>)}</select></label>
        <label>Categoría<select value={filters.category} onChange={event => update({ category: event.target.value })}>
          <option value="">Todas</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
        <label>Desde<input type="date" value={filters.from} onChange={event => update({ from: event.target.value })} /></label>
        <label>Hasta<input type="date" min={filters.from || undefined} value={filters.to} onChange={event => update({ to: event.target.value })} /></label>
        <label>Precio máximo<select value={filters.price} onChange={event => update({ price: event.target.value })}>
          <option value="">Cualquiera</option>{[30, 50, 80, 120].map(price => <option value={price} key={price}>{money(price)}</option>)}</select></label>
        {local && <label>Distancia simulada<select value={filters.distance} onChange={event => update({ distance: event.target.value })}>
          <option value="">Cualquiera</option>{[2, 5, 10].map(km => <option value={km} key={km}>Hasta {km} km</option>)}</select></label>}
        </div>
        <button type="button" className="atlas-clear" onClick={reset}>Limpiar filtros</button>
      </details>
    </section>
    <section className="atlas-width atlas-results">
      <div className="atlas-title">
        <h2 tabIndex={-1} ref={resultsHeading}>{local ? 'Próximos eventos' : 'Resultados'}</h2>
        <div><output aria-live="polite">{results.length} eventos demo</output>{local && <button type="button" onClick={() => { setMap(!map); setMarker(null); setPage(0); }}>
          {map ? 'Ver lista' : 'Ver mapa'}</button>}</div>
      </div>
      {map && <ConceptMap events={matches} city={filters.city || filters.department} selected={marker} select={index => { setMarker(marker === index ? null : index); setPage(0); }} />}
      {results.length ? <div className="atlas-grid">{results.slice(page * pageSize, (page + 1) * pageSize).map(event => <Result key={event.id} event={event} />)}</div>
        : <div className="atlas-empty"><strong>{filters.to && filters.from && filters.to < filters.from ? 'Revisa el rango de fechas.' : 'No encontramos eventos con estos filtros.'}</strong>
          <p>Prueba con otra ciudad o amplía el rango de fecha y precio.</p><button type="button" onClick={reset}>Restablecer filtros</button></div>}
      {numberOfPages > 1 && <nav className="atlas-pagination" aria-label="Páginas de resultados">
        <button type="button" disabled={!page} onClick={() => goTo(page - 1)}>← Anterior</button><span>{page + 1} de {numberOfPages}</span>
        <button type="button" disabled={page + 1 >= numberOfPages} onClick={() => goTo(page + 1)}>Siguiente →</button></nav>}
    </section>
    {local && <section className="atlas-width atlas-local-notes">
      <div><h2>Agenda del fin de semana</h2><p>{date(dateRange.from)} – {date(dateRange.to)}</p>
        {weekend.length ? <ul>{weekend.map(event => <li key={event.id}><a href={`#/evento/${event.id}`}>{event.title} ↗</a></li>)}</ul>
          : <p>No hay fechas demo este fin de semana en la región seleccionada.</p>}</div>
      <div><h2>Recintos destacados</h2><ul>{venues.map(venue => <li key={venue}>{venue}</li>)}</ul></div>
      <div><h2>Talento regional</h2><ul>{talent.map(name => <li key={name}>{name}</li>)}</ul></div>
    </section>}
  </div>;
}

export function rememberSearch(saved: readonly string[], query: string) {
  const term = query.trim();
  return term ? [term, ...saved.filter(item => normalize(item) !== normalize(term))].slice(0, 5) : saved;
}

