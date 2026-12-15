import type { AforoEvent } from '../data/events';
import type { CatalogCitySummary } from '../data/peru-territory';
import { genreLabel, minPrice } from '../lib/filters';
import { dateLabel, formatPrice } from '../lib/format';
import { publicLabel } from '../lib/presentation';
import { Link } from '../router';
import { Icon } from './Icon';

export interface TerritorialPanoramaStripProps {
  id: string;
  /** Identificador canónico interno de la unidad territorial (TERRITORY_QUOTAS.id). */
  unitId: string;
  /** Grupo lógico (destacado o desplegable) solo para trazabilidad semántica; no altera estilos. */
  group: 'featured' | 'remaining';
  title: string;
  kicker: string;
  subtitle: string;
  image: string;
  imagePosition: string;
  imageLoading?: 'eager' | 'lazy';
  eventCount: number;
  /** Metadatos internos conservados en atributos data-* sin exponerse como códigos administrativos en la UI comercial. */
  ubigeoCode: string;
  territoryUnit: string;
  isOpen: boolean;
  /** Deshabilita la tabulación cuando la franja pertenece al bloque aún contraído del directorio. */
  tabDisabled?: boolean;
  onToggle: () => void;
  previewEvents: AforoEvent[];
  cities?: readonly CatalogCitySummary[];
  catalogHref: string;
  catalogCtaLabel: string;
  sceneHref: string;
  sceneCtaLabel: string;
}

/**
 * Componente panorámico único para todo el directorio territorial de AFORO Web 2.0 (heredado de Web 1.6.1).
 * Todas las franjas (destacadas y restantes) comparten exactamente las mismas dimensiones,
 * tipografía, espaciado, tratamiento fotográfico, contador, flecha y expansión animada.
 */
export function TerritorialPanoramaStrip({
  id,
  unitId,
  group,
  title,
  kicker,
  subtitle,
  image,
  imagePosition,
  imageLoading = 'lazy',
  eventCount,
  ubigeoCode,
  territoryUnit,
  isOpen,
  tabDisabled = false,
  onToggle,
  previewEvents,
  cities,
  catalogHref,
  catalogCtaLabel,
  sceneHref,
  sceneCtaLabel,
}: TerritorialPanoramaStripProps) {
  const panelInteractiveTabIndex = !tabDisabled && isOpen ? 0 : -1;

  return (
    <article
      role="listitem"
      data-territory-id={unitId}
      data-territory-group={group}
      data-dir-unit={territoryUnit}
      data-ubigeo={ubigeoCode}
      className={`w12-strip w16-pano-strip ${isOpen ? 'is-open' : ''}`}
    >
      <button
        type="button"
        className="w12-strip__trigger"
        aria-expanded={isOpen}
        aria-controls={`strip-panel-${id}`}
        tabIndex={tabDisabled ? -1 : 0}
        onClick={onToggle}
      >
        <div className="w12-strip__bg" aria-hidden="true">
          <img
            src={image}
            alt=""
            style={{ objectPosition: imagePosition }}
            loading={imageLoading}
          />
          <div className="w12-strip__scrim" />
        </div>

        <div className="wrap w12-strip__bar">
          <div className="w12-strip__identity">
            <span className="w12-strip__idx">{kicker}</span>
            <h3 className="w12-strip__name">{title.toUpperCase()}</h3>
            <p className="w12-strip__sub">{subtitle}</p>
          </div>

          <div className="w12-strip__right">
            <span className="w12-strip__count">
              <strong>{eventCount}</strong> {eventCount === 1 ? 'evento' : 'eventos'}
            </span>
            <span className="w12-strip__chevron" aria-hidden="true">
              <Icon name={isOpen ? 'minus' : 'arrow-up-right'} size={20} />
            </span>
          </div>
        </div>
      </button>

      <div id={`strip-panel-${id}`} className="w12-strip__panel" aria-hidden={!isOpen}>
        <div className="w12-strip__panel-inner">
          <div className="wrap w12-strip__body">
            {cities && cities.length > 0 && (
              <div className="w16-pano-cities" role="group" aria-label={`Provincias y ciudades en ${title}`}>
                {cities.map((c) => (
                  <Link
                    key={`${c.city}-${c.ubigeo}`}
                    to={`/escena-local?region=${encodeURIComponent(territoryUnit)}&province=${encodeURIComponent(c.province)}&city=${encodeURIComponent(c.city)}`}
                    className="w16-pano-city-chip"
                    data-ubigeo={c.ubigeo}
                    tabIndex={panelInteractiveTabIndex}
                  >
                    <span>
                      <strong>{c.city}</strong>
                      <small>Prov. {c.province}</small>
                    </span>
                    <b>{c.count} →</b>
                  </Link>
                ))}
              </div>
            )}

            {previewEvents.length > 0 ? (
              <div className="w12-strip__cards">
                {previewEvents.map((ev) => {
                  const price = minPrice(ev);
                  return (
                    <Link
                      key={ev.id}
                      to={`/eventos/${ev.slug}`}
                      className="w12-strip-card"
                      tabIndex={panelInteractiveTabIndex}
                    >
                      <div className="w12-strip-card__media">
                        <img
                          src={ev.image.photography?.src ?? ev.image.photo}
                          alt={publicLabel(ev.title)}
                          loading="lazy"
                        />
                        <span className="w12-strip-card__badge">{genreLabel(ev.genre)}</span>
                      </div>
                      <div className="w12-strip-card__copy">
                        <small>
                          {dateLabel(ev)} · {publicLabel(ev.venue)}
                        </small>
                        <h4>{publicLabel(ev.title)}</h4>
                        <p>{publicLabel(ev.artist)}</p>
                        <span className="w12-strip-card__price">
                          {price === 0 ? 'Ingreso libre · QR' : `Desde ${formatPrice(price)}`}
                          <Icon name="arrow-up-right" size={14} />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="w20-strip-empty">
                <p>
                  Aún no hay conciertos publicados en <strong>{title}</strong> en esta cartelera. Cuando un organizador publique desde AFORO Studio, aparecerán aquí automáticamente.
                </p>
              </div>
            )}

            <div className="w12-strip__footer">
              <Link to={catalogHref} className="btn btn--accent" tabIndex={panelInteractiveTabIndex}>
                {catalogCtaLabel} <Icon name="arrow-right" size={17} />
              </Link>
              <Link to={sceneHref} className="btn btn--ghost" tabIndex={panelInteractiveTabIndex}>
                <Icon name="pin" size={16} /> {sceneCtaLabel}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
