import { useState } from 'react';
import { Link, navigate, useRoute } from '../router';
import { cartCount } from '../lib/cart';
import { DEFAULT_FILTERS, filterEvents, serializeFilters } from '../lib/filters';
import { dateLabel } from '../lib/format';
import { useStore } from '../lib/store';
import { Brand } from './Brand';
import { Icon } from './Icon';
import { Marquee } from './Marquee';

function Ticker() {
  const { events, now } = useStore();
  const next = filterEvents(events, DEFAULT_FILTERS, now).slice(0, 8);
  const items = next.length
    ? next.map((e) => (
        <Link key={e.id} to={`/eventos/${e.slug}`} className="ticker__item" tabIndex={-1}>
          <b>{dateLabel(e)}</b> {e.title.toUpperCase()} <i>{e.city.toUpperCase()}</i>
        </Link>
      ))
    : [<span key="brand">AFORO · EL PULSO DE LO QUE VIVIMOS</span>];
  return (
    <div className="ticker" aria-label="Próximos eventos">
      <Marquee items={items} seconds={55} />
    </div>
  );
}

export function Header({ solid }: { solid: boolean }) {
  const { path } = useRoute();
  const [menuOpen, setMenuOpen] = useState(false);
  const {
    lines,
    saved,
    tickets,
    setCartOpen,
    setSearchOpen,
    setTicketsOpen,
  } = useStore();

  const count = cartCount(lines);
  const exploring = path.startsWith('/eventos');
  const inLocalScene = path === '/escena-local';

  const scrollToSection = (sectionId: string) => {
    setMenuOpen(false);
    if (path !== '/') {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 90);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="chrome w11-chrome" data-solid={solid}>
      <Ticker />
      <header className="bar w11-bar">
        <Brand />

        {/* Navegación comercial reorganizada: Cartelera | En tendencia | Ciudades | Escena Local (sin numeración decorativa) */}
        <nav className={`bar__nav w11-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Principal">
          <Link
            to="/eventos"
            className="bar__link"
            aria-current={exploring ? 'page' : undefined}
            onClick={() => setMenuOpen(false)}
          >
            Cartelera
          </Link>
          <button
            type="button"
            className="bar__link"
            onClick={() => scrollToSection('tendencia')}
          >
            En tendencia
          </button>
          <button
            type="button"
            className="bar__link"
            onClick={() => scrollToSection('ciudades')}
          >
            Ciudades
          </button>
          <Link
            to="/escena-local"
            className="bar__link w13-nav-local"
            aria-current={inLocalScene ? 'page' : undefined}
            onClick={() => setMenuOpen(false)}
          >
            <Icon name="pin" size={15} />
            Escena Local
          </Link>
          <Link to="/cuenta/ingresar" className="bar__link w11-nav__mobile-only" onClick={() => setMenuOpen(false)}>
            Cuenta DEMO
          </Link>
          <a href="/#/" className="bar__link w11-nav__mobile-only">
            ← Volver al Lab
          </a>
        </nav>

        <div className="bar__actions w11-actions">
          <button
            type="button"
            className="bar__search"
            onClick={() => setSearchOpen(true)}
            aria-label="Buscar eventos (atajo /)"
          >
            <Icon name="search" size={16} />
            <span className="bar__search-text">Buscar</span>
            <kbd className="kbd">/</kbd>
          </button>

          <button
            type="button"
            className="bar__tickets"
            onClick={() => setTicketsOpen(true)}
            aria-label={`Wallet — Mis entradas (${tickets.length})`}
          >
            <Icon name="ticket" size={16} />
            <span className="bar__tickets-label">Wallet</span>
            <span className="bar__tickets-badge">{tickets.length}</span>
          </button>

          <Link
            to={`/eventos${serializeFilters({ ...DEFAULT_FILTERS, saved: true })}`}
            className="icon-btn w11-saved-btn"
            aria-label={`Eventos guardados (${saved.size})`}
            title="Guardados"
          >
            <Icon name="heart" size={19} />
            {saved.size > 0 && <span className="badge badge--soft">{saved.size}</span>}
          </Link>

          <button
            type="button"
            className={`icon-btn ${count > 0 ? 'is-on' : ''}`}
            onClick={() => setCartOpen(true)}
            aria-label={`Abrir carrito (${count})`}
            title="Carrito"
          >
            <Icon name="bag" size={19} />
            {count > 0 && <span className="badge">{count}</span>}
          </button>

          <Link to="/cuenta/ingresar" className="w11-account-pill" title="Flujo de cuenta DEMO">
            Cuenta
          </Link>

          <a href="/#/" className="w11-lab-back" title="Acceso exclusivo del entorno experimental Lab">
            ← Lab
          </a>

          <button
            type="button"
            className="icon-btn w11-menu-toggle"
            aria-expanded={menuOpen}
            aria-label="Menú"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Icon name={menuOpen ? 'close' : 'list'} size={19} />
          </button>
        </div>
      </header>
    </div>
  );
}
