/** Proyección visual: conserva literalmente los datos y estados guardados. */
export function publicLabel(value:string):string {
  return value.replace(/escenario\s+demo\b/gi,'Escenario referencial')
    .replace(/\(\s*demo\s*\)/gi,'').replace(/\bDEMO\b/gi,'')
    .replace(/\s*([·|—–-])\s*$/g,'').replace(/^\s*[·|—–-]\s*/g,'')
    .replace(/\s{2,}/g,' ').trim();
}
export function ticketReference(id:string):string {
  const suffix=id.replace(/-/g,'').slice(-8);
  if(/^[a-f0-9]{8}$/i.test(suffix))return `Entrada · ${suffix.toUpperCase()}`;
  let hash=2166136261;for(const char of id)hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return `Entrada · ${(hash>>>0).toString(16).padStart(8,'0').toUpperCase()}`;
}
