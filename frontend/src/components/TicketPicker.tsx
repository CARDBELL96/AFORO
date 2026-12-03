import { publicLabel } from '../lib/presentation';
import { useEffect, useState, useRef, type CSSProperties } from 'react';
import type { AforoEvent } from '../data/events';
import { MAX_PER_TIER } from '../lib/cart';
import { formatPrice } from '../lib/format';
import { useStore } from '../lib/store';
import { Icon } from './Icon';
import { useDialog } from '../lib/hooks';
import { displayTier, sectorColor } from '../lib/venue';
import { Stepper } from './Stepper';
import { identityEnabled } from '../lib/commerce/core-client';

interface TicketPickerProps {
  event: AforoEvent;
  selectedTierId?: string;
  onSelectTier?: (tierId: string) => void;
}

/**
 * Estación de selección de sectores y compra en página completa (/eventos/:slug#entradas).
 * Reutiliza e integra los mejores elementos de TicketPicker (talón troquelado de Claude)
 * y el desglose de selección existente; la emisión pertenece al checkout F4.
 */
export function TicketPicker({ event, selectedTierId, onSelectTier }: TicketPickerProps) {
  const { selectTickets, selectionState } = useStore();
  const firstAvailable = event.tiers.find((t) => t.status !== 'sold_out');
  const [qty, setQty] = useState<Record<string, number>>(() =>
    firstAvailable ? { [firstAvailable.id]: 1 } : {},
  );
  const [panelOpen, setPanelOpen] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  useDialog(panelRef, panelOpen, () => setPanelOpen(false));
  useEffect(() => { const mq = matchMedia('(min-width: 1020px)'); const close = () => { if (mq.matches) setPanelOpen(false); }; mq.addEventListener('change', close); return () => mq.removeEventListener('change', close); }, []);
  const [holderName, setHolderName] = useState<string>('VALERIA MENDOZA · DEMO');

  useEffect(() => {
    const first = event.tiers.find((t) => t.status !== 'sold_out');
    setQty(first ? { [first.id]: 1 } : {});
  }, [event.id, event.tiers]);

  // Cuando el usuario selecciona un sector en el plano SVG, garantizamos al menos 1 entrada activa en ese sector
  useEffect(() => {
    if (!selectedTierId) return;
    const tier = event.tiers.find((t) => t.id === selectedTierId);
    if (!tier || tier.status === 'sold_out') return;
    setQty((prev) => {
      if ((prev[selectedTierId] ?? 0) > 0) return prev;
      return identityEnabled ? { [selectedTierId]: 1 } : { ...prev, [selectedTierId]: 1 };
    });
  }, [selectedTierId, event.tiers]);

  const chosen = event.tiers.filter((t) => t.status !== 'sold_out' && (qty[t.id] ?? 0) > 0);
  const total = chosen.reduce((sum, t) => sum + t.price * (qty[t.id] ?? 0), 0);
  const count = chosen.reduce((n, t) => n + (qty[t.id] ?? 0), 0);

  const submit = (action:'add'|'reserve') => {
    selectTickets(chosen.map(tier=>({line:{eventId:event.id,tierId:tier.id,qty:qty[tier.id]??0},
      unitCents:Math.round(tier.price*100)})),action,()=>setPanelOpen(false));
  };


  return (
    <>
      <div className="mobilebar"><div><small>{count} entradas seleccionadas</small><strong>{formatPrice(total)}</strong></div><button className="btn btn--accent" onClick={()=>setPanelOpen(true)}>Ver entradas</button></div>
      {panelOpen && <button className="ticket-backdrop" aria-label="Cerrar selección" onClick={()=>setPanelOpen(false)} />}
    <section ref={panelRef} role={panelOpen?"dialog":undefined} aria-modal={panelOpen||undefined} className={`stub ticket-panel ${panelOpen?"is-open":""}`} data-accent={event.accent} aria-labelledby="stub-title">
      <button className="ticket-close" onClick={()=>setPanelOpen(false)} data-autofocus>Cerrar selección ×</button>
      <header className="stub__head">
        <div>
          <span className="stub__eyebrow">TU PRÓXIMA EXPERIENCIA</span>
          <h2 id="stub-title" className="stub__title">
            Zonas y Entradas
          </h2>
        </div>
        <span className="stub__demo" title="Entorno de simulación sin cobro real">
          SIMULACIÓN
        </span>
      </header>

      <div className="stub__demo-banner" role="note" aria-label="Aviso de modo demostración">
        <strong>Simulación académica · Sin venta oficial.</strong> Tu selección no reserva entradas ni realiza cobros.
      </div>

      <ul className="tiers" aria-label="Sectores del recinto">
        {event.tiers.map((t, idx) => {
          const soldOut = t.status === 'sold_out';
          const active = selectedTierId === t.id;
          return (
            <li
              key={t.id}
              style={{'--sector-color':sectorColor(t.id)} as CSSProperties}
              className={`tier ${soldOut ? 'is-soldout' : ''} ${active ? 'is-active' : ''}`}
              onClick={() => {
                if (!soldOut) onSelectTier?.(t.id);
              }}
            >
              <div className="tier__info">
                <p className="tier__name">
                  <button type="button" disabled={soldOut} aria-pressed={selectedTierId===t.id} onClick={()=>onSelectTier?.(t.id)}><span className="tier__num">0{idx + 1}</span> {displayTier(t.name)}</button>
                </p>
                <p className="tier__note">{soldOut ? 'Sector agotado' : t.note}</p>
                <div className="tier__bar" aria-hidden="true">
                  <span
                    className={`tier__bar-fill ${t.status === 'few' ? 'is-few' : ''}`}
                    style={{ width: `${t.remaining}%` }}
                  />
                </div>
                <p className="tier__cap">
                  {soldOut ? 'Agotado' : t.status==='few' ? 'Últimas entradas' : `${t.remaining}% disponible · ilustrativo`}

                </p>
              </div>
              <p className="tier__price">{formatPrice(t.price)}</p>
              {soldOut ? (
                <span className="tier__flag">Agotado</span>
              ) : (
                <Stepper
                  value={qty[t.id] ?? 0}
                  max={identityEnabled?4:MAX_PER_TIER}
                  onChange={(v) => {
                    onSelectTier?.(t.id);
                    setQty((q) => identityEnabled ? { [t.id]:v } : { ...q, [t.id]: v });
                  }}
                  label={`${displayTier(t.name)} de ${publicLabel(event.title)}`}
                />
              )}
            </li>
          );
        })}
      </ul>

      <div className="stub__rules" aria-label="Condiciones de compra">
        <span>Máx. {identityEnabled?4:MAX_PER_TIER} entradas por sector</span>
        <span>·</span>
        <span>{publicLabel(event.ageRule)}</span>
        <span>·</span>
        <span>{publicLabel(event.doors)}</span>
      </div>

      <div className="stub__perf" aria-hidden="true" />

      <div className="stub__foot">
        <div className="stub__summary" aria-live="polite">
          <div className="stub__summary-head">
            <span className="stub__eyebrow">TU SELECCIÓN</span>
            <span>
              {count > 0
                ? `${count} ${count === 1 ? 'entrada seleccionada' : 'entradas seleccionadas'}`
                : 'Ningún sector activo'}
            </span>
          </div>

          {chosen.length > 0 ? (
            <ul className="stub__summary-list">
              {chosen.map((t) => {
                const n = qty[t.id] ?? 0;
                return (
                  <li key={t.id} className="stub__summary-item">
                    <span>
                      <b>{n}×</b> {displayTier(t.name)} <small>({formatPrice(t.price)} c/u)</small>
                    </span>
                    <strong>{formatPrice(t.price * n)}</strong>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="stub__summary-empty">
              {firstAvailable
                ? 'Haz clic en una zona del plano o usa los controles (+) para elegir tus entradas.'
                : 'Todas las localidades de este evento figuran agotadas.'}
            </p>
          )}

          <p className="stub__checkout-note">Indicarás los asistentes al continuar la compra.</p>

          <div className="stub__total">
            <span>Total estimado (sin cobro real)</span>
            <strong>{formatPrice(total)}</strong>
          </div>
        </div>

        {selectionState.error&&<p className="commerce-alert" role="alert">{selectionState.error}</p>}
        <div className="stub__actions">
          <button
            type="button"
            className="btn btn--solid btn--block"
            disabled={count === 0 || selectionState.busy}
            onClick={()=>submit('add')}
          >
            {firstAvailable ? 'Agregar al carrito' : 'Entradas agotadas'}{' '}
            <Icon name="arrow-right" size={18} />
          </button>
          {identityEnabled && firstAvailable && <button className="btn btn--outline btn--block" type="button"
            disabled={count===0 || selectionState.busy} onClick={()=>submit('reserve')}>Reservar</button>}

        </div>

        <p className="stub__fine">
          La emisión de boletos DEMO se completa desde el checkout. Sin cobros ni validez de ingreso.
        </p>
      </div>
    </section>
    </>
  );
}
