import { coreEnabled } from './lib/commerce/core-client';
import { lazy, Suspense, useEffect } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Chrome';
import { Footer } from './components/Footer';
import { FloatingDiscover } from './components/FloatingDiscover';
import { SearchOverlay } from './components/SearchOverlay';
import { Home } from './pages/Home';
import { PageMetadata } from './lib/seo';
import { matchRoute, useRoute } from './router';
import { useScrolled } from './lib/hooks';
import { useStore } from './lib/store';
import { useSession } from './lib/identity/session';

const EventDetail=lazy(()=>import('./pages/EventDetail').then(module=>({default:module.EventDetail})));
const Events=lazy(()=>import('./pages/Events').then(module=>({default:module.Events})));
const Legal=lazy(()=>import('./pages/Legal').then(module=>({default:module.Legal})));
const NotFound=lazy(()=>import('./pages/NotFound').then(module=>({default:module.NotFound})));

const Checkout=lazy(()=>import('./pages/Checkout').then(module=>({default:module.Checkout})));
const CoreCheckout=lazy(()=>import('./pages/CoreCheckout').then(module=>({default:module.CoreCheckout})));
const Confirmation=lazy(()=>import('./pages/Confirmation').then(module=>({default:module.Confirmation})));
const LocalScenePage=lazy(()=>import('./pages/LocalScenePage').then(module=>({default:module.LocalScenePage})));
const AccountDialog=lazy(()=>import('./components/AccountDialog').then(module=>({default:module.AccountDialog})));
const AccountPage=lazy(()=>import('./pages/Account').then(module=>({default:module.AccountPage})));
const TicketsModal=lazy(()=>import('./components/TicketsModal').then(module=>({default:module.TicketsModal})));
const EventQuickModal=lazy(()=>import('./components/EventQuickModal').then(module=>({default:module.EventQuickModal})));

export function App() {
  const { path } = useRoute();
  const route = matchRoute(path);
  const scrolled = useScrolled(40);
  const { prompt } = useSession();
  const { setSearchOpen, ticketsOpen, cartOpen, searchOpen, quickEvent } = useStore();
  const credentialScreen = route.name === 'account' && route.screen !== 'perfil';
  const suppressDiscover = Boolean(
    ticketsOpen || cartOpen || searchOpen || quickEvent || prompt || route.name === 'checkout',
  );

  // Atajo "/" para buscar (salvo si ya se está escribiendo en un campo).
  useEffect(() => {
    if (credentialScreen || prompt) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing =
        t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'SELECT' ||
          t.isContentEditable);
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [credentialScreen, prompt, setSearchOpen]);

  const overHero = route.name === 'home' || route.name === 'event' || route.name === 'local-scene';

  return (
    <>
      <a href="#contenido" className="skip">Saltar al contenido</a>
      {!credentialScreen && <Header solid={scrolled || !overHero} />}
      <main id="contenido" tabIndex={-1}>
        <Suspense fallback={<p className="wrap legal-page route-loading" role="status">Cargando página…</p>}>
        {route.name === 'home' && <Home />}
        {route.name === 'events' && <Events />}
        {route.name === 'local-scene' && <LocalScenePage />}
        {route.name === 'event' && <EventDetail slug={route.slug} />}
        {route.name === 'checkout' && (coreEnabled ? <CoreCheckout /> : <Checkout />)}
        {route.name === 'account' && <AccountPage key={route.screen} screen={route.screen} />}
        {route.name === 'legal' && <Legal id={route.id} />}
        {route.name === 'confirmation' && <Confirmation orderId={route.orderId} />}
        {route.name === 'notfound' && <NotFound />}
        </Suspense>
      </main>
      <PageMetadata route={route} />
      {!credentialScreen && <>
        <Footer />
        <SearchOverlay />
        <CartDrawer />
        {quickEvent && <Suspense fallback={<span className="sr-only" role="status">Abriendo ficha del evento…</span>}><EventQuickModal /></Suspense>}
        {prompt && <Suspense fallback={<span role="status" className="sr-only">Abriendo autenticación…</span>}>
          <AccountDialog key={prompt.id} id={prompt.id} initial={prompt.screen} />
        </Suspense>}
        {ticketsOpen && <Suspense fallback={<span className="sr-only" role="status">Abriendo mis entradas…</span>}><TicketsModal /></Suspense>}
        <FloatingDiscover suppressed={suppressDiscover} />
      </>}
    </>
  );
}
