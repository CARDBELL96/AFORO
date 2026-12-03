import { publicLabel } from '../lib/presentation';
import { useState, type CSSProperties } from 'react';
import { HERO_IMAGE, type GenreId } from '../data/events';
import { Link } from '../router';
import { PulseDivider } from '../components/Brand';
import { CategoriesMosaicSection } from '../components/CategoriesMosaicSection';
import { Icon } from '../components/Icon';
import { Marquee } from '../components/Marquee';
import { PeruDiscoverySection } from '../components/PeruDiscoverySection';
import { Photo } from '../components/Photo';
import { PulseCatalogSection } from '../components/PulseCatalogSection';
import { useDocumentTitle } from '../lib/hooks';
import { DEFAULT_FILTERS, filterEvents, genreLabel, isSoldOut, minPrice, serializeFilters, upcoming } from '../lib/filters';
import { dateLabel, dayParts, formatPrice, formatTime } from '../lib/format';
import { getHeroPalette, selectFeaturedEvent } from '../lib/hero';
import { useStore } from '../lib/store';

export function Home() {
  useDocumentTitle('AFORO — El pulso de lo que vivimos');
  const [selectedGenre, setSelectedGenre] = useState<GenreId | 'TODAS'>('TODAS');

  return (
    <>
      <Hero />
      <PulseCatalogSection
        externalGenreFilter={selectedGenre}
        onExternalGenreChange={setSelectedGenre}
      />
      <PulseDivider />
      <CategoriesMosaicSection
        selectedCategory={selectedGenre}
        onSelectCategory={setSelectedGenre}
      />
      <PulseDivider />
      <PeruDiscoverySection />
      <Closing />
    </>
  );
}

function Hero() {
  const { eventsState, events, now } = useStore();
  const loading = eventsState.status === 'loading';
  const featured = eventsState.status === 'ready' ? selectFeaturedEvent(events, now) : undefined;
  const next = featured ?? (eventsState.status === 'ready' ? filterEvents(events, DEFAULT_FILTERS, now)[0] : undefined);
  const dp = next ? dayParts(next.startsAt) : null;
  const palette = getHeroPalette(featured?.slug);
  const heroStyle = {
    '--hero-accent': palette.accent,
    '--hero-secondary': palette.secondary,
    '--hero-ambient': palette.ambient,
    '--hero-on-accent': palette.onAccent,
  } as CSSProperties;
  return (
    <section
      id="inicio"
      className={`hero${featured ? ' hero--featured' : ''}${featured?.image.photography ? ' hero--photographic' : ''}${loading ? ' hero--loading' : ''}`}
      style={heroStyle}
      data-featured-event={featured?.id}
      aria-labelledby="hero-h"
      aria-busy={loading}
    >
      {loading && <span className="sr-only" role="status">Cargando concierto destacado…</span>}
      <div className="hero__media">
        {featured ? (
          <Photo key={featured.id} image={featured.image} mode="photo" variant="hero" eager className="hero__img" />
        ) : !loading && (
          <Photo key="institutional" src={HERO_IMAGE.src} alt={HERO_IMAGE.alt} eager className="hero__img" />
        )}
        <div className="hero__grade" aria-hidden="true" />
      </div>

      <div className="wrap hero__inner">
        <div className="hero__copy">
          {featured ? (
            <>
              <p className="eyebrow hero__eyebrow">Selección AFORO · {genreLabel(featured.genre)}</p>
              <h1 id="hero-h" className="hero__title hero__title--event">{featured.title}</h1>
              {featured.kicker && <p className="hero__kicker">{featured.kicker}</p>}
              <p className="hero__meta">
                <time dateTime={featured.startsAt}>{dateLabel(featured)} · {dp?.year}</time>
                <span>{featured.city}</span>
                <span>{publicLabel(featured.venue)}</span>
              </p>
              <p className="hero__lede hero__artists">{publicLabel(featured.artist)}</p>
              <p className="hero__demo">Evento ficticio · Sin venta oficial</p>
              {featured.image.photography&&<a className="hero-credit-link" href={featured.image.photography.credit.details}>Créditos de la fotografía ↗</a>}
              <div className="hero__cta">
                <Link to={`/eventos/${featured.slug}#entradas`} newTab className="btn btn--accent btn--lg">
                  {isSoldOut(featured) ? 'Consultar plano' : 'Ver entradas'} <Icon name="arrow-right" size={20} />
                </Link>
                <Link to={`/eventos/${featured.slug}`} newTab className="btn btn--outline btn--lg">
                  Ver evento <Icon name="arrow-up-right" size={18} />
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="eyebrow eyebrow--lime hero__eyebrow">{loading ? 'Cargando selección AFORO…' : 'El pulso de lo que vivimos'}</p>
              <h1 id="hero-h" className="hero__title">
                <span className="hero__line">LA NOCHE</span>
                <span className="hero__line hero__line--accent">NO SE CUENTA.</span>
                <span className="hero__line hero__line--serif">se vive.</span>
              </h1>
              <p className="hero__lede">
                Conciertos, festivales, fiestas y carnavales de todo el Perú, en un solo lugar. Elige tu noche.
              </p>
              <div className="hero__cta">
                <Link to="/eventos" className="btn btn--accent btn--lg">
                  Explorar eventos <Icon name="arrow-right" size={20} />
                </Link>
                <Link
                  to={`/eventos${serializeFilters({ ...DEFAULT_FILTERS, when: 'weekend' })}`}
                  className="btn btn--outline btn--lg"
                >
                  Este fin de semana
                </Link>
              </div>
            </>
          )}
        </div>

        {next && dp ? (
          <div className="hero__next" aria-label={`${featured ? 'Entradas de' : 'Próximo evento:'} ${publicLabel(next.title)}`}>
            <Link to={`/eventos/${next.slug}`} newTab className="hero__next-main">
              <span className="hero__next-label">{featured ? 'Tu entrada al pulso' : 'Próximo en cartelera'}</span>
              <span className="hero__next-date">
                <b>{dp.day}</b>
                <span>{dp.month}</span>
              </span>
              <span className="hero__next-body">
                <strong>{featured ? (isSoldOut(featured) ? 'Sectores agotados' : `Desde ${formatPrice(minPrice(featured))}`) : next.title}</strong>
                <small>
                  {featured ? `${publicLabel(featured.doors)} · inicio ${formatTime(featured.startsAt)} h` : `${publicLabel(next.venue)}, ${next.city} · ${formatTime(next.startsAt)} h`}
                </small>
              </span>
              <Icon name="arrow-up-right" size={20} />
            </Link>
            <div className="hero__next-actions">
              <Link to={`/eventos/${next.slug}`} newTab className="hero__next-link">
                <span>Ver evento</span>
                <Icon name="arrow-up-right" size={13} />
              </Link>
              <Link to={`/eventos/${next.slug}#entradas`} newTab className="hero__next-buy">
                <span>Ver entradas</span>
                <Icon name="arrow-right" size={13} />
              </Link>
            </div>
          </div>
        ) : (
          <div className={`hero__next ${loading ? 'hero__next--loading skeleton' : 'hero__next--ghost'}`} aria-hidden="true" />
        )}
      </div>

      <div className="hero__strip" aria-hidden="true">
        <Marquee
          seconds={46}
          items={[
            'CHICHA',
            '✺',
            'ELECTRÓNICA',
            '✺',
            'SALSA',
            '✺',
            'CARNAVAL',
            '✺',
            'FESTIVALES',
            '✺',
            'INDIE',
            '✺',
            'ROCK',
            '✺',
            'CUMBIA',
            '✺',
            'URBANA',
            '✺',
          ]}
        />
      </div>
    </section>
  );
}

function Closing() {
  const { events, now } = useStore();
  const g = genreLabel('festivales');
  const total = upcoming(events, now).length;
  return (
    <section className="closing" aria-labelledby="cierre-h">
      <div className="wrap closing__inner">
        <h2 id="cierre-h" className="closing__title">
          Tu próxima noche ya está <em>en cartelera.</em>
        </h2>
        <div className="closing__cta">
          <Link to="/eventos" className="btn btn--accent btn--lg">
            Explorar {total || ''} eventos <Icon name="arrow-right" size={20} />
          </Link>
          <Link
            to={`/eventos${serializeFilters({ ...DEFAULT_FILTERS, genre: 'festivales' })}`}
            className="btn btn--outline btn--lg"
          >
            {g}
          </Link>
        </div>
      </div>
    </section>
  );
}
