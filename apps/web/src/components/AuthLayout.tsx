import { useEffect, useRef, type ReactNode } from 'react';
import { EVENT_PHOTOGRAPHY } from '../data/photography';
import type { AccountScreen } from '../lib/identity/context';
import { Link } from '../router';
import { Brand } from './Brand';

const images: Record<AccountScreen, { event: string; position: string }> = {
  ingresar: { event: 'the-1975-aforo-sessions', position: '57% center' },
  registro: { event: 'rufus-du-sol-after-dark', position: '56% center' },
  verificar: { event: 'cigarettes-after-sex', position: '50% center' },
  recuperar: { event: 'cigarettes-after-sex', position: '60% center' },
  restablecer: { event: 'the-1975-aforo-sessions', position: '51% center' },
  perfil: { event: 'the-1975-aforo-sessions', position: '57% center' },
};

export function AuthLayout({ screen, destination, title, description, children }: {
  screen: AccountScreen;
  destination?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const profile = screen === 'perfil';
  const image = images[screen];
  const photo = EVENT_PHOTOGRAPHY[image.event];
  const back = destination?.startsWith('/checkout') ? 'Volver a la compra' : 'Volver a AFORO';

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [screen]);

  return <div className={profile ? 'account-shell account-shell--profile' : 'account-shell'}>
    {!profile && <header className="auth-header">
      <Brand />
      <Link className="account-back" to={destination ?? '/'}>
        <span aria-hidden="true">←</span> {back}
      </Link>
    </header>}
    <section className="account-page" aria-labelledby="identity-title">
      <div className="account-pane">
        <div className="account-content">
          <h1 id="identity-title" ref={heading} tabIndex={-1}>{title}</h1>
          <p className="account-description">{description}</p>
          {children}
        </div>
      </div>
      <figure className="account-photo">
        <picture>
          {photo.srcSet && <source media="(max-width: 780px)" srcSet={photo.srcSet} sizes="100vw" />}
          <img src={photo.portrait ?? photo.src} srcSet={photo.portraitSrcSet} sizes="50vw" alt=""
            style={{ objectPosition: image.position }} />
        </picture>
        <figcaption className="account-photo__caption">
          <strong>Nos vemos<br />en la música.</strong>
          <a href={photo.credit.details} aria-label={`Créditos fotográficos de ${photo.credit.author}`}>Créditos fotográficos</a>
        </figcaption>
      </figure>
    </section>
  </div>;
}
