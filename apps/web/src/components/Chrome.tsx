import { useRef, useState } from 'react';
import { Link, navigate, useRoute } from '../router';
import { cartCount } from '../lib/cart';
import { identityEnabled } from '../lib/commerce/core-client';
import { DEFAULT_FILTERS, filterEvents, serializeFilters } from '../lib/filters';
import { dateLabel } from '../lib/format';
import { useSession } from '../lib/identity/session';
import { useStore } from '../lib/store';
import { Brand, DiscoverMark } from './Brand';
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
  const { profile, loading, openAccount, logout } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const menu = useRef<HTMLDetailsElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  const closeMenu = () => menu.current?.removeAttribute('open');

  const signOut = async () => {
    setLoggingOut(true);
    setLogoutError('');
    try {
      await logout();
      closeMenu();
      if (path.startsWith('/cuenta/') || path === '/checkout') navigate('/');
      requestAnimationFrame(() => accountButton.current?.focus());
    } catch {
      setLogoutError('No pudimos cerrar la sesión. Inténtalo de nuevo.');
    } finally {
      setLoggingOut(false);
    }
  };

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
    const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
    setMenuOpen(false);
    if (path !== '/') {
      navigate('/');
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior });
      }, 90);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior });
    }
  };

  return (
    <div className="chrome w11-chrome" data-solid={solid} data-identity={identityEnabled || undefined}>
      <Ticker />
      <header className="bar w11-bar">
        <Brand />

        {/* Navegación editorial AFORO Web 2.0: Cartelera | En tendencia | Ciudades | Escena Local */}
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
            className="bar__link bar__discover-link"
            onClick={() => window.dispatchEvent(new CustomEvent('aforo:open-discover'))}
          >
            <DiscoverMark size={15} />
            Discover
          </button>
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
          {!identityEnabled && (
            <Link to="/cuenta/ingresar" className="bar__link w11-nav__mobile-only" onClick={() => setMenuOpen(false)}>
              Cuenta
            </Link>
          )}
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

          {identityEnabled ? (
            profile ? (
              <details
                className="account-menu w20-account-menu"
                ref={menu}
                onBlur={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget)) closeMenu();
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    closeMenu();
                    menu.current?.querySelector('summary')?.focus();
                  }
                }}
              >
                <summary className="icon-btn w20-account-trigger" aria-label="Menú de cuenta">
                  <Icon name="user" size={18} />
                </summary>
                <nav aria-label="Cuenta AFORO">
                  <Link to="/cuenta/perfil" onClick={closeMenu}>Mi perfil</Link>
                  <Link to="/cuenta/perfil?vista=compras" onClick={closeMenu}>Mis compras</Link>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      closeMenu();
                      setTicketsOpen(true);
                    }}
                  >
                    Mis entradas / Wallet
                  </button>
                  <button type="button" className="link-btn" disabled={loggingOut} onClick={() => void signOut()}>
                    {loggingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
                  </button>
                  {logoutError && <p role="alert">{logoutError}</p>}
                </nav>
              </details>
            ) : (
              <div className="account-guest w20-account-guest" aria-label="Cuenta AFORO">
                <button
                  className="account-guest__login"
                  type="button"
                  disabled={loading}
                  aria-label="Iniciar sesión"
                  ref={accountButton}
                  onClick={() => openAccount('ingresar')}
                >
                  <Icon name="user" size={16} />
                  <span className="account-guest__wide">Iniciar sesión</span>
                  <span className="account-guest__compact" aria-hidden="true">Entrar</span>
                </button>
                <button
                  className="account-guest__register"
                  type="button"
                  disabled={loading}
                  onClick={() => openAccount('registro')}
                >
                  Crear cuenta
                </button>
              </div>
            )
          ) : (
            <Link to="/cuenta/ingresar" className="w11-account-pill" title="Cuenta AFORO">
              Cuenta
            </Link>
          )}

          <button
            type="button"
            className={`icon-btn ${count > 0 ? 'is-on' : ''}`}
            onClick={() => setCartOpen(true)}
            aria-label={`Carrito (${count} ${count === 1 ? 'entrada' : 'entradas'})`}
            title="Carrito"
          >
            <Icon name="bag" size={19} />
            {(count > 0 || identityEnabled) && <span className="badge">{count}</span>}
          </button>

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
