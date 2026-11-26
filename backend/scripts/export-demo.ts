import { writeFileSync } from 'node:fs';
import { EVENTS } from '../../frontend/src/data/events';

const catalog=EVENTS.map(event=>({
  id:event.id,slug:event.slug,title:event.title,
  sectors:event.tiers.map(tier=>({
    id:tier.id,name:tier.name,priceCents:Math.round(tier.price*100),capacity:tier.status==='sold_out'?0:100
  }))
}));
writeFileSync('dist/demo-catalog.json',JSON.stringify(catalog));
console.log('Snapshot DEMO de despliegue: '+catalog.length+' propuestas.');
