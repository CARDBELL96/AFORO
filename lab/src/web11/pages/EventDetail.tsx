import { publicLabel } from '../lib/presentation';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Link, useRoute } from '../router';
import { Icon } from '../components/Icon';
import { DemoNotice, EditorialCard, SaveButton, saleBadgeClass } from '../components/EventCard';
import { Photo, PhotoCredit } from '../components/Photo';
import { Marquee } from '../components/Marquee';
import { ErrorState } from '../components/States';
import { TicketPicker } from '../components/TicketPicker';
import { DeferredVenue } from '../components/DeferredVenue';
import { getExperienceTheme } from '../lib/experience-themes';
import { useDocumentTitle } from '../lib/hooks';
import { DEFAULT_FILTERS, filterEvents, genreLabel, isSoldOut, minPrice } from '../lib/filters';
import { dayParts, formatLongDate, formatPrice, formatTime } from '../lib/format';
import { useStore } from '../lib/store';
import { NotFound } from './NotFound';

export function EventDetail({ slug }: { slug: string }) {
  const { eventsState, events, now, reload } = useStore();
  const { hash } = useRoute();
  const event = events.find((e) => e.slug === slug);
  useDocumentTitle(event ? `${publicLabel(event.title)} — ${event.city} · AFORO` : 'AFORO');

  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const entradasSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!event) return;
    const firstAvailable = event.tiers.find((t) => t.status !== 'sold_out') ?? event.tiers[0];
    setSelectedTierId(firstAvailable ? firstAvailable.id : '');
  }, [event]);

  // Posicionamiento y foco automático en #entradas cuando se abre /eventos/:slug#entradas (FR-009, SC-004)
  useEffect(() => {
    if (eventsState.status !== 'ready' || !event || hash !== '#entradas') return;
    const raf = requestAnimationFrame(() => {
      const target = document.getElementById('entradas') ?? entradasSectionRef.current;
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        target.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [eventsState.status, event, hash]);

  if (eventsState.status === 'loading') return <DetailSkeleton />;
  if (eventsState.status === 'error') {
    return (
      <div className="wrap section">
        <ErrorState onRetry={reload} message={eventsState.message} />
      </div>
    );
  }
  if (!event) {
    return (
      <NotFound
        title="Ese evento no existe"
        text="Puede que el enlace esté mal escrito o que el evento ya haya terminado."
      />
    );
  }

  const dp = dayParts(event.startsAt);
  const soldOut = isSoldOut(event);
  const theme = getExperienceTheme(event);
  const selectedTier = event.tiers.find((t) => t.id === selectedTierId) ?? event.tiers[0];
  const more = filterEvents(events, DEFAULT_FILTERS, now)
    .filter((e) => e.id !== event.id)
    .sort(
      (a, b) =>
        Number(b.genre === event.genre) - Number(a.genre === event.genre) ||
        Number(b.city === event.city) - Number(a.city === event.city),
    )
    .slice(0, 4);

  const experienceStyle = {
    '--ev-accent': theme.accent,
    '--ev-accent-ink': theme.accentInk,
    '--ev-deep': theme.deep,
  } as CSSProperties;

  return (
    <article
      className="detail w11-detail"
      data-accent={event.accent}
      data-identity={theme.identity}
      style={experienceStyle}
    >
      {/* Cabecera editorial proporcionada con identidad visual declarativa EventExperienceV1 y acceso a #entradas */}
      <header className="detail__hero w11-detail__hero">
        <div className="detail__media">
          <Photo image={event.image} mode="photo" eager className="detail__img" />
          <div className="detail__grade" aria-hidden="true" />
        </div>
        <div className="wrap detail__top">
          <div className="detail__top-nav">
            <Link to="/eventos" className="back">
              <Icon name="arrow-left" size={18} /> Todos los eventos
            </Link>
            <div className="detail__top-badges">
              <span className="aforo-badge w11-identity-badge">{theme.label}</span>
              <span className={`aforo-badge ${saleBadgeClass(event.sale)}`}>
                {publicLabel(event.saleLabel)}
              </span>
              <span className="aforo-badge aforo-badge--neutral">{event.code}</span>
            </div>
          </div>

          <div className="detail__titleblock">
            <p className="eyebrow eyebrow--lime">
              {genreLabel(event.genre)} · {event.city} ({event.district}) · {publicLabel(event.artist)}
            </p>
            <h1 className="detail__title">{publicLabel(event.title)}</h1>
            <p className="detail__kicker">{event.kicker}</p>
            <DemoNotice />
            <div className="detail__hero-actions">
              <a
                href="#entradas"
                className="btn btn--accent"
                onClick={(e: MouseEvent<HTMLAnchorElement>) => {
                  e.preventDefault();
                  const el = document.getElementById('entradas');
                  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  el?.focus({ preventScroll: true });
                }}
              >
                {soldOut ? 'Ver plano y sectores' : 'Ir a zonas y entradas'}{' '}
                <Icon name="arrow-right" size={18} />
              </a>
              <span className="detail__hero-meta">
                {publicLabel(event.venue)} · {publicLabel(event.doors)}
              </span>
            </div>
          </div>

          <div className="detail__datebadge" aria-label={`Fecha: ${formatLongDate(event.startsAt)}`}>
            <span>{dp.weekday}</span>
            <b>{dp.day}</b>
            <span>{dp.month}</span>
          </div>
        </div>
      </header>

      <div className="wrap"><PhotoCredit image={event.image} /></div>
      <div className="detail__strip" aria-hidden="true">
        <Marquee
          seconds={50}
          items={[...event.tags.map((t) => t.toUpperCase()), event.city.toUpperCase(), '✺'].flatMap(
            (t) => [t, '✺'],
          )}
        />
      </div>

      {/* Ficha técnica del concierto y recinto en la parte superior del cuerpo */}
      <div className="wrap detail__facts-wrap">
        <dl className="facts" aria-label="Información general del concierto y recinto">
          <div className="facts__item">
            <dt>Cuándo y Apertura</dt>
            <dd>
              {formatLongDate(event.startsAt)}
              <br />
              <span>
                {publicLabel(event.doors)} · inicio {formatTime(event.startsAt)} h
              </span>
            </dd>
          </div>
          <div className="facts__item">
            <dt>Recinto y Ubicación</dt>
            <dd>
              {publicLabel(event.venue)} ({event.district}, {event.city})
              <br />
              <span>
                {event.address} · {event.coordinates}
              </span>
            </dd>
          </div>
          <div className="facts__item">
            <dt>Edad e Ingreso</dt>
            <dd>
              {publicLabel(event.ageRule)}
              <br />
              <span>Control de acceso con DNI físico · Pases de demostración, sin validez de ingreso</span>
            </dd>
          </div>
          <div className="facts__item">
            <dt>Entradas y Estado</dt>
            <dd>
              {soldOut ? 'Aforo agotado' : `Desde ${formatPrice(minPrice(event))}`}
              <br />
              <span>{event.editorialTag} · Selección ilustrativa, sin reserva ni cobro</span>
            </dd>
          </div>
        </dl>
      </div>

      {/* Estación principal de recinto, plano interactivo y selección de entradas (#entradas) */}
      <div
        id="entradas"
        ref={entradasSectionRef}
        tabIndex={-1}
        className="wrap detail__grid"
        aria-label="Estación de recinto, plano de zonas y selección de entradas"
      >
        <div className="detail__main">
          {/* Plano espacial interactivo del recinto sincronizado bidireccionalmente con TicketPicker */}
          <section className="detail__map-section" aria-labelledby="plano-h">
            <div className="detail__map-head">
              <div>
                <span className="aforo-section__index">
                  01 // ELIGE TU LUGAR
                </span>
                <h2 id="plano-h" className="display display--sm">
                  Mapa del recinto
                </h2>
              </div>
              {selectedTier && (
                <div className="detail__active-tier-pill" aria-live="polite">
                  <span>SECTOR ACTIVO:</span>
                  <strong>
                    {publicLabel(selectedTier.name)} · {formatPrice(selectedTier.price)}
                  </strong>
                </div>
              )}
            </div>
            <DeferredVenue
              event={event}
              selectedTierId={selectedTierId}
              onSelectTier={setSelectedTierId}
            />
          </section>

          <section className="prose" aria-labelledby="sobre-h">
            <span className="aforo-section__index">02 // RESEÑA EDITORIAL & ACÚSTICA</span>
            <h2 id="sobre-h" className="display display--sm">
              Sobre el concierto
            </h2>
            {event.description.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <div className="detail__acoustic-note">
              <span className="aforo-mono-tag">LA EXPERIENCIA</span>
              <p>{event.acoustic}</p>
            </div>
          </section>

          <section aria-labelledby="lineup-h">
            <span className="aforo-section__index">03 // CARTEL Y HORARIOS</span>
            <h2 id="lineup-h" className="display display--sm">
              Programación referencial · Sin confirmación
            </h2>
            <ol className="lineup">
              {event.lineup.map((l) => (
                <li key={l.name} className={`lineup__row ${l.headliner ? 'is-head' : ''}`}>
                  <span className="lineup__name">{publicLabel(l.name)}</span>
                  {l.time && <span className="lineup__time">{l.time}</span>}
                </li>
              ))}
            </ol>
          </section>

          <Actions slug={event.slug} title={publicLabel(event.title)} event={event} />
        </div>

        <aside className="detail__aside" aria-label="Selección y compra de entradas">
          <TicketPicker
            event={event}
            selectedTierId={selectedTierId}
            onSelectTier={setSelectedTierId}
          />
        </aside>
      </div>

      {/* Otros conciertos relacionados con enlaces diferenciados en nueva pestaña */}
      {more.length > 0 && (
        <section className="aforo-section detail__more" aria-labelledby="mas-h">
          <div className="wrap">
            <div className="aforo-section__header">
              <div className="aforo-section__header-left">
                <span className="aforo-section__index">
                  CIRCUITO RELACIONADO · CONTINÚA EXPLORANDO
                </span>
                <h2 id="mas-h" className="aforo-section__title">
                  OTROS CONCIERTOS EN PULSO
                </h2>
              </div>
              <div className="aforo-section__header-right">
                <p className="aforo-section__subtitle">
                  Otras noches recomendadas por cercanía sonora o geográfica dentro del catálogo de
                  demostración.
                </p>
                <Link to="/eventos" className="btn btn--ghost">
                  Ver todos los conciertos <Icon name="arrow-right" size={18} />
                </Link>
              </div>
            </div>

            <div className="aforo-editorial-grid">
              {more.map((e, idx) => (
                <EditorialCard
                  key={e.id}
                  event={e}
                  index={idx}
                  variant="editorial-wide"
                />
              ))}
            </div>
          </div>
        </section>
      )}


    </article>
  );
}

function Actions({
  slug,
  title,
  event,
}: {
  slug: string;
  title: string;
  event: Parameters<typeof SaveButton>[0]['event'];
}) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const share = async () => {
    const url = `${window.location.origin}/eventos/${slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${title} — AFORO`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied('ok');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setCopied('fail');
    }
    window.setTimeout(() => setCopied('idle'), 2400);
  };
  return (
    <div className="actions">
      <SaveButton event={event} className="save--text" />
      <button type="button" className="btn btn--ghost" onClick={share}>
        <Icon name={copied === 'ok' ? 'check' : 'share'} size={18} />{' '}
        {copied === 'ok' ? 'Enlace copiado' : 'Compartir'}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied === 'ok'
          ? 'Enlace copiado al portapapeles'
          : copied === 'fail'
          ? 'No se pudo copiar el enlace'
          : ''}
      </span>
      {copied === 'fail' && (
        <span className="actions__err">
          No se pudo copiar. Copia el enlace desde la barra del navegador.
        </span>
      )}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="detail" aria-busy="true">
      <span className="sr-only" role="status">
        Cargando evento…
      </span>
      <div className="detail__hero detail__hero--skeleton skeleton" />
      <div className="wrap detail__grid">
        <div className="detail__main">
          <div className="skeleton skeleton--line" style={{ width: '60%', height: 28 }} />
          <div className="skeleton skeleton--line" style={{ width: '90%', marginTop: 16 }} />
          <div className="skeleton skeleton--line" style={{ width: '80%', marginTop: 10 }} />
        </div>
        <div className="detail__aside">
          <div className="skeleton" style={{ height: 320, borderRadius: 18 }} />
        </div>
      </div>
    </div>
  );
}
