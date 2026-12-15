import type { WalletTicket } from './commerce/contracts';
// Estado global unificado de AFORO Fusion:
// - Eventos (carga/error/listo)
// - Carrito lateral (persistido y sincronizado entre pestañas)
// - Guardados / favoritos (persistidos y sincronizados entre pestañas)
// - Billetera de entradas demo «Mis Entradas» con QR (persistida y sincronizada entre pestañas)
// - Modal rápido de ficha y plano de sectores (quickEventSlug - conservado como referencia)
// - Ciudad global activa
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import type { AforoEvent } from '../data/events';
import { INITIAL_DEMO_TICKETS, type DemoUserTicket } from '../data/editorial';
import { currentSearch } from '../router';
import { initialCatalog, fetchEvents } from '../data/repository';
import { DEMO_REFERENCE_DATE } from './hero';
import { addLine, removeLine, sanitizeLines, setQty as setLineQty, type CartLine } from './cart';
import { demoCommerce, cartSignature } from './commerce/demo';
import { mergeTickets } from './commerce/wallet';
import type { DemoOrder } from './commerce/contracts';
import { CoreError,coreRequest,identityEnabled } from './commerce/core-client';
import { canOperateAsBuyer, useSession } from './identity/session';
import { formatLongDate,formatTime } from './format';
import { navigate } from '../router';
import { confirmSelection,type PricedSelection } from './commerce/selection';
import { readLocationPreference, saveLocationPreference } from './location-pref';

export type EventsState =
  | { status: 'loading' }
  | { status: 'ready'; events: AforoEvent[] }
  | { status: 'error'; message: string };

export interface Store {
  eventsState: EventsState;
  events: AforoEvent[];
  reload: () => void;
  now: Date;
  lines: CartLine[];
  addToCart: (eventId: string, tierId: string, qty?: number) => void;
  setQty: (eventId: string, tierId: string, qty: number) => void;
  removeFromCart: (eventId: string, tierId: string) => void;
  clearCart: () => void;
  selectTickets: (items: PricedSelection[], action: 'add'|'reserve'|'checkout', onSuccess?:()=>void) => void;
  selectionState: {busy:boolean; error:string};
  cartUnitCents: (line:CartLine, fallback:number) => number;
  checkoutIntent: PricedSelection | null;
  clearCheckoutIntent: () => void;
  saved: ReadonlySet<string>;
  toggleSaved: (eventId: string) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  ticketsOpen: boolean;
  setTicketsOpen: (open: boolean) => void;
  tickets: DemoUserTicket[];
  addDemoTicket: (ticket: WalletTicket) => void;
  removeDemoTicket: (ticketId: string) => void;
  completeOrder: (order: DemoOrder) => void;
  commerceError: string | null;
  quickEvent: AforoEvent | null;
  openQuickEvent: (event: AforoEvent) => void;
  closeQuickEvent: () => void;
  globalCity: string;
  setGlobalCity: (city: string) => void;
}

export const CART_KEY = 'aforo.web11.cart.v1';
export const SAVED_KEY = 'aforo.web11.saved.v1';
export const TICKETS_KEY = 'aforo.web11.tickets.v1';

function parseRawJSON(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readJSON(key: string): unknown {
  try {
    return parseRawJSON(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* almacenamiento no disponible: la app sigue funcionando sin persistencia */
  }
}

export function parseStoredSaved(raw: unknown): Set<string> {
  return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
}

export function parseStoredTickets(raw: unknown): DemoUserTicket[] {
  if (Array.isArray(raw)) return raw.filter((ticket): ticket is DemoUserTicket => {
    if (!ticket || typeof ticket !== 'object') return false;
    const item=ticket as Record<string,unknown>;
    return ['ticketId','eventId','eventSlug','eventTitle','artist','city','venue','dateFormatted','doorsTime','zoneName','seatOrAccess','holderName','pulseHash','createdAt'].every(key=>typeof item[key]==='string')
      && typeof item.pricePaid==='number' && Number.isFinite(item.pricePaid)
      && (item.status==='ACTIVA_DEMO'||item.status==='USADA_DEMO');
  });
  return INITIAL_DEMO_TICKETS;
}

export interface StorageSyncHandlers {
  onLines: (lines: CartLine[]) => void;
  onSaved: (saved: ReadonlySet<string>) => void;
  onTickets: (tickets: DemoUserTicket[]) => void;
}

export interface StorageEventLike {
  key: string | null;
  newValue: string | null;
}

/**
 * Suscribe el estado de StoreProvider al evento nativo `storage` de Web Storage API
 * para sincronizar carrito, guardados y pases demo entre pestañas abiertas.
 */
export function subscribeCrossTabStorage(
  target: {
    addEventListener: (type: 'storage', listener: (e: StorageEventLike) => void) => void;
    removeEventListener: (type: 'storage', listener: (e: StorageEventLike) => void) => void;
  },
  handlers: StorageSyncHandlers,
): () => void {
  const onStorage = (e: StorageEventLike) => {
    if (e.key === CART_KEY) {
      handlers.onLines(sanitizeLines(parseRawJSON(e.newValue)));
    } else if (e.key === SAVED_KEY) {
      handlers.onSaved(parseStoredSaved(parseRawJSON(e.newValue)));
    } else if (e.key === TICKETS_KEY) {
      const parsed = parseRawJSON(e.newValue);
      handlers.onTickets(parseStoredTickets(parsed));
    }
  };
  target.addEventListener('storage', onStorage);
  return () => target.removeEventListener('storage', onStorage);
}

const Ctx = createContext<Store | null>(null);
const EMPTY: AforoEvent[] = [];

const cartPriceKey=(line:CartLine)=>line.eventId+'/'+line.tierId;

export function StoreProvider({ children }: PropsWithChildren) {
  const {profile,requireAccount,reconnect}=useSession();
  const [initialEvents] = useState(()=>initialCatalog(currentSearch()));
  const [eventsState, setEventsState] = useState<EventsState>(()=>initialEvents
    ? {status:'ready',events:initialEvents} : {status:'loading'});
  const [attempt, setAttempt] = useState(0);
  const [now] = useState(() => new Date(DEMO_REFERENCE_DATE));
  const [lines, setLines] = useState<CartLine[]>(() => sanitizeLines(readJSON(CART_KEY)));
  const latestLines=useRef(lines);
  latestLines.current=lines;
  const selectionBusy=useRef(false);
  const [selectionState,setSelectionState]=useState({busy:false,error:''});
  const [prices,setPrices]=useState<Readonly<Record<string,number>>>({});
  const cartUnitCents=useCallback((line:CartLine,fallback:number)=>prices[cartPriceKey(line)]??fallback,[prices]);
  const [checkoutIntent,setCheckoutIntent]=useState<PricedSelection|null>(null);
  const clearCheckoutIntent=useCallback(()=>setCheckoutIntent(null),[]);
  const [saved, setSaved] = useState<ReadonlySet<string>>(() => parseStoredSaved(readJSON(SAVED_KEY)));
  const [tickets, setTickets] = useState<DemoUserTicket[]>(() => parseStoredTickets(readJSON(TICKETS_KEY)));
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [ticketsOpen, setWalletOpen] = useState(false);
  const [accountTickets,setAccountTickets]=useState<{owner:string;entries:WalletTicket[]} | null>(null);
  const [hiddenTickets,setHiddenTickets]=useState<ReadonlySet<string>>(new Set());
  const [quickEvent, setQuickEvent] = useState<AforoEvent | null>(null);
  const [globalCity, setGlobalCityRaw] = useState<string>(() => {
    const savedPref = readLocationPreference();
    return savedPref?.city ?? savedPref?.unit ?? 'TODAS';
  });
  const setGlobalCity = useCallback((next: string) => {
    setGlobalCityRaw(next);
    if (!next || next.toUpperCase() === 'TODAS') {
      saveLocationPreference(null);
    } else {
      saveLocationPreference({ unit: next, city: next, source: 'manual' });
    }
  }, []);
  const [commerceError, setCommerceError] = useState<string | null>(null);

  // Reconciliación recuperable: los boletos y el recibo ya existen en una única escritura F4.
  // Si hubo recarga entre claves legadas, comparar antes/después evita consumir dos veces.
  const completeOrder = useCallback((order: DemoOrder) => {
    if (demoCommerce.getOrder(order.id)?.settled) return;
    try {
      const currentLines = sanitizeLines(readJSON(CART_KEY));
      const currentTickets = parseStoredTickets(readJSON(TICKETS_KEY));
      const settlement = demoCommerce.prepareSettlement(order.id,currentLines);
      const nextLines = cartSignature(currentLines) === settlement.beforeSignature
        ? settlement.after : currentLines;
      const nextTickets = mergeTickets(currentTickets, order.tickets);
      window.localStorage.setItem(TICKETS_KEY, JSON.stringify(nextTickets));
      window.localStorage.setItem(CART_KEY, JSON.stringify(nextLines));
      demoCommerce.markSettled(order.id);
      setTickets(nextTickets); setLines(nextLines); setCommerceError(null);
    } catch {
      const message = 'El pedido DEMO está guardado; no pudimos actualizar la billetera. Habilita el almacenamiento y recarga para recuperarlo.';
      setCommerceError(message); throw new Error(message);
    }
  }, []);

  useEffect(() => {
    if (attempt===0 && initialEvents) return;
    let cancelled = false;
    setEventsState({ status: 'loading' });
    const simulate =
      attempt === 0 && new URLSearchParams(window.location.search).get('simular') === 'error'
        ? 'error'
        : null;
    fetchEvents({ simulate })
      .then((events) => !cancelled && setEventsState({ status: 'ready', events }))
      .catch(
        (err: unknown) =>
          !cancelled &&
          setEventsState({
            status: 'error',
            message: err instanceof Error ? err.message : 'Error desconocido',
          }),
      );
    return () => {
      cancelled = true;
    };
  }, [attempt,initialEvents]);

  useEffect(() => writeJSON(CART_KEY, lines), [lines]);
  useEffect(() => writeJSON(SAVED_KEY, [...saved]), [saved]);
  useEffect(() => writeJSON(TICKETS_KEY, tickets), [tickets]);

  useEffect(() => {
    for (const order of demoCommerce.read().orders.filter(o=>!o.settled)) {
      try { completeOrder(order); } catch { break; }
    }
  }, [completeOrder]);

  useEffect(() => {
    return subscribeCrossTabStorage(window, {
      onLines: setLines,
      onSaved: setSaved,
      onTickets: setTickets,
    });
  }, []);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const addToCart = useCallback(
    (e: string, t: string, q = 1) => setLines((l) => addLine(l, e, t, q)),
    [],
  );
  const selectTickets=useCallback((items:PricedSelection[],action:'add'|'reserve'|'checkout',onSuccess?:()=>void)=>{
    if (!items.length || selectionBusy.current) return;
    setSelectionState({busy:false,error:''});
    if (!identityEnabled) {
      if (action!=='checkout') setLines(previous=>items.reduce((cart,{line})=>
        addLine(cart,line.eventId,line.tierId,line.qty),previous));
      onSuccess?.();
      if (action==='add') setCartOpen(true);
      else navigate('/checkout');
      return;
    }
    const location=window.location.href;
    const execute=async ()=>{
      if (selectionBusy.current) return;
      selectionBusy.current=true;
      setSelectionState({busy:true,error:''});
      try {
        if (items.length!==1) throw new Error('Elige un único sector para continuar.');
        const item=items[0]!;
        const before=latestLines.current;
        if (action==='reserve' && before.some(line=>line.eventId!==item.line.eventId || line.tierId!==item.line.tierId))
          throw new Error('Revisa tu carrito antes de reservar otro sector.');
        const current=before.find(line=>line.eventId===item.line.eventId && line.tierId===item.line.tierId);
        if (action==='checkout' && (before.length!==1 || current?.qty!==item.line.qty))
          throw new Error('El carrito cambió. Revisa tu selección y vuelve a intentarlo.');
        const quantity=action==='add'?(current?.qty??0)+item.line.qty:item.line.qty;
        const line={...item.line,qty:quantity};
        const price=await confirmSelection({...item,line});
        if (price===null || location!==window.location.href) return;
        if (before!==latestLines.current) throw new Error('El carrito cambió. Revisa tu selección y vuelve a intentarlo.');
        if (action!=='checkout') {
          const next=setLineQty(before,line.eventId,line.tierId,line.qty);
          latestLines.current=next;
          setLines(next);
        }
        setPrices(previous=>({...previous,[cartPriceKey(line)]:price}));
        onSuccess?.();
        if (action==='add') setCartOpen(true);
        else {
          setCheckoutIntent({line,unitCents:price});
          navigate('/checkout');
        }
      } catch (error) {
        if (error instanceof CoreError && error.code==='UNAUTHORIZED') {
          reconnect(resume);
          return;
        }
        setSelectionState({busy:false,error:error instanceof Error?error.message:'No se pudo revalidar la selección.'});
      } finally {
        selectionBusy.current=false;
        setSelectionState(previous=>({...previous,busy:false}));
      }
    };
    const resume=()=>void execute();
    if (requireAccount(resume,true,action==='reserve'?'registro':'ingresar')) resume();
  },[requireAccount,reconnect]);
  const setQty = useCallback((e:string,t:string,q:number)=>{
    const current=latestLines.current.find(line=>line.eventId===e && line.tierId===t);
    if (identityEnabled && q>(current?.qty??0)) {
      const tier=(eventsState.status==='ready'?eventsState.events:[]).find(event=>event.id===e)?.tiers.find(tier=>tier.id===t);
      if (tier) selectTickets([{line:{eventId:e,tierId:t,qty:q-(current?.qty??0)},unitCents:cartUnitCents({eventId:e,tierId:t,qty:q},Math.round(tier.price*100))}],'add');
      return;
    }
    setLines(lines=>setLineQty(lines,e,t,q));
  },[eventsState,selectTickets,cartUnitCents]);
  const removeFromCart = useCallback(
    (e: string, t: string) => setLines((l) => removeLine(l, e, t)),
    [],
  );
  const clearCart = useCallback(() => setLines([]), []);
  const toggleSaved = useCallback((id: string) => {
    const toggle=()=>
      setSaved((s) => {
        const next = new Set(s);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    if (requireAccount(toggle)) toggle();
  },[requireAccount]);

  const setTicketsOpen=useCallback((open:boolean)=>{
    if (!open || requireAccount(()=>setWalletOpen(true),true)) setWalletOpen(open);
  },[requireAccount]);

  const addDemoTicket = useCallback((ticket: WalletTicket) => {
    setTickets((prev) => prev.some(old=>old.ticketId===ticket.ticketId)?prev:[ticket, ...prev]);
  }, []);

  const removeDemoTicket = useCallback((ticketId: string) => {
    if (identityEnabled) setHiddenTickets(previous=>new Set([...previous,ticketId]));
    else setTickets((prev) => prev.filter((tk) => tk.ticketId !== ticketId));
  }, []);

  const openQuickEvent = useCallback((ev: AforoEvent) => setQuickEvent(ev), []);
  const closeQuickEvent = useCallback(() => setQuickEvent(null), []);

  const events = eventsState.status === 'ready' ? eventsState.events : EMPTY;
  useEffect(()=>{
    if (!identityEnabled || !canOperateAsBuyer(profile)) {
      setAccountTickets(null);
      if (identityEnabled && !profile) setWalletOpen(false);
      return;
    }
    if (!ticketsOpen || events.length===0) return;
    let active=true;
    coreRequest<{id:string;eventId:string;sectorId:string;orderId:string;token:string;unitCents:number;issuedAt:string;admittedAt?:string|null;revoked?:boolean}[]>('/tickets/mine')
      .then(rows=>{
        if (!active) return;
        const entries=rows.flatMap<WalletTicket>(row=>{
          const event=events.find(item=>item.id===row.eventId);
          if (!event) return [];
          return [{ticketId:row.id,eventId:event.id,eventSlug:event.slug,eventTitle:event.title,artist:event.artist,
            city:event.city,venue:event.venue,dateFormatted:formatLongDate(event.startsAt)+' · '+formatTime(event.startsAt),
            startsAt:event.startsAt,image:event.image,doorsTime:event.doors,
            zoneName:event.tiers.find(tier=>tier.id===row.sectorId)?.name??row.sectorId,
            seatOrAccess:row.revoked?'Entrada anulada':'Entrada académica',holderName:profile!.name,pricePaid:row.unitCents/100,
            status:row.admittedAt?'USADA_DEMO':'ACTIVA_DEMO',pulseHash:row.id,demoToken:row.token,orderId:row.orderId,createdAt:row.issuedAt}];
        });
        setAccountTickets({owner:profile!.id,entries});
        setCommerceError(null);
      }).catch(()=>{if(active) setCommerceError('No pudimos cargar tus entradas. Cierra y vuelve a abrir Wallet.');});
    return ()=>{active=false;};
  },[profile,ticketsOpen,events]);
  const visibleTickets=useMemo(()=>identityEnabled
    ? (canOperateAsBuyer(profile)&&accountTickets&&accountTickets.owner===profile?.id
      ? accountTickets.entries.filter(ticket=>!hiddenTickets.has(ticket.ticketId)):[])
    : tickets,[accountTickets,hiddenTickets,profile,tickets]);

  const value = useMemo<Store>(
    () => ({
      eventsState,
      events,
      reload,
      now,
      lines,
      addToCart,
      selectTickets,
      selectionState,
      cartUnitCents,
      checkoutIntent,
      clearCheckoutIntent,
      setQty,
      removeFromCart,
      clearCart,
      saved,
      toggleSaved,
      cartOpen,
      setCartOpen,
      searchOpen,
      setSearchOpen,
      ticketsOpen,
      setTicketsOpen,
      tickets:visibleTickets,
      addDemoTicket,
      removeDemoTicket,
      completeOrder,
      commerceError,
      quickEvent,
      openQuickEvent,
      closeQuickEvent,
      globalCity,
      setGlobalCity,
    }),
    [
      eventsState,
      events,
      reload,
      now,
      lines,
      addToCart,
      selectTickets,
      selectionState,
      cartUnitCents,
      checkoutIntent,
      clearCheckoutIntent,
      setQty,
      removeFromCart,
      clearCart,
      saved,
      toggleSaved,
      cartOpen,
      setCartOpen,
      searchOpen,
      setSearchOpen,
      ticketsOpen,
      setTicketsOpen,
      visibleTickets,
      addDemoTicket,
      removeDemoTicket,
      completeOrder,
      commerceError,
      quickEvent,
      openQuickEvent,
      closeQuickEvent,
      globalCity,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore debe usarse dentro de <StoreProvider>');
  return s;
}
