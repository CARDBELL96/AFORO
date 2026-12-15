import { useEffect, useState } from 'react';
import { coreRequest } from '../lib/commerce/core-client';
import { canOperateAsBuyer, type Profile } from '../lib/identity/session';
import { formatLongDate, formatPrice } from '../lib/format';
import { useStore } from '../lib/store';
import { accountPath } from '../lib/identity/context';
import { Link } from '../router';

interface Entry { orderId:string; eventId:string; sectorId:string; unitCents:number; issuedAt:string; admittedAt?:string|null; revoked?:boolean }
export function usePurchaseEntries(profile: Profile) {
  const [result, setResult] = useState<{ owner:string; entries:Entry[] | null }>();
  const allowed=canOperateAsBuyer(profile);
  useEffect(()=>{
    if (!allowed || profile.role!=='FAN') return;
    let active=true;
    coreRequest<Entry[]>('/tickets/mine').then(entries=>{
      if (active) setResult({owner:profile.id,entries});
    }).catch(()=>{
      if (active) setResult({owner:profile.id,entries:null});
    });
    return ()=>{ active=false; };
  },[profile.id,profile.role,allowed]);
  return result?.owner===profile.id ? result.entries : undefined;
}

export function PurchaseHistory({profile, entries}: {profile:Profile; entries:ReturnType<typeof usePurchaseEntries>}) {
  const { events } = useStore();
  const allowed=canOperateAsBuyer(profile);
  if (profile.role!=='FAN') return <p>El historial de compras está disponible para cuentas de comprador.</p>;
  if (!allowed) return <Link to={accountPath('verificar','/cuenta/perfil?vista=compras',true)}>Verifica tu correo</Link>;
  if (entries===undefined) return <p role="status">Cargando compras…</p>;
  if (!entries) return <p role="alert">No pudimos cargar tus compras. Vuelve a intentarlo al recargar.</p>;
  const orders = new Map<string, Entry[]>();
  for (const entry of entries) {
    const group = orders.get(entry.orderId);
    if (group) group.push(entry);
    else orders.set(entry.orderId,[entry]);
  }
  return <section aria-label="Mis compras" className="account-purchases">
    {!orders.size && <p>Aún no tienes compras registradas.</p>}
    {[...orders].map(([id, entries])=>{
      const first=entries[0]!;
      const event=events.find(item=>item.id===first.eventId);
      const sector=event?.tiers.find(item=>item.id===first.sectorId)?.name??first.sectorId;
      return <article key={id}>
        <strong>{event?.title??first.eventId}</strong>
        <p>{formatLongDate(first.issuedAt)} · {sector}</p>
        <p>{entries.length} {entries.length===1?'entrada':'entradas'} · {formatPrice(entries.reduce((sum,item)=>sum+item.unitCents,0)/100)}</p>
        <small>Pedido {id.slice(0,8).toUpperCase()}</small>
      </article>;
    })}
  </section>;
}
